import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/adminAuth';
import { canAccess, isAppPage } from '@/lib/access';

/**
 * First line of defence: the signed session says who is signed in and with what role, and the
 * access rules decide which pages and APIs that role may use. The API routes check the database
 * again (person still active, role current), so this layer can be cheap and run at the edge.
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // The cron URL has no browser session: it checks its own secret in the route.
  // GET /api/theme is public so the login page and every signed-in role share the admin's chosen theme.
  if (
    pathname === '/login' ||
    pathname === '/api/login' ||
    pathname === '/api/cron/lead-reminders' ||
    (pathname === '/api/theme' && (request.method === 'GET' || request.method === 'HEAD'))
  ) {
    return NextResponse.next();
  }

  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  const isApi = pathname.startsWith('/api/');

  if (!session) {
    if (isApi) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const loginUrl = new URL('/login', request.url);
    // Only remember real pages; an unknown address would just sign you in and then 404.
    if (isAppPage(pathname)) loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (!canAccess(session.role, pathname, request.method)) {
    if (isApi) return NextResponse.json({ error: 'You don’t have permission to do this.' }, { status: 403 });
    return NextResponse.redirect(new URL('/', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|icon.png|images/).*)']
};
