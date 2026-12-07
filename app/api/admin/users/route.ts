import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { hashPassword, requireRole } from '@/lib/auth';
import { tableMissing } from '@/lib/storeLeads/server';
import { CARE_MISSING_MSG, findActiveCentre } from '@/lib/care/server';
import { normalizeUsername, parseRole, validateName, validatePassword, validateUsername } from '@/lib/userRules';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requireRole(request, 'ADMIN');
  if (!auth.ok) return auth.response;

  const [users, leadCounts] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ active: 'desc' }, { role: 'asc' }, { name: 'asc' }],
      select: { id: true, username: true, name: true, role: true, active: true, lastLoginAt: true, createdAt: true },
    }),
    prisma.lead.groupBy({ by: ['userId'], _count: { _all: true }, where: { userId: { not: null } } }),
  ]);
  const countBy = new Map(leadCounts.map(c => [c.userId, c._count._all]));

  // Which Service Centre each Service user belongs to. The list still loads if the Care tables are not there yet.
  let accounts: { userId: string; posCode: string; centreName: string; isManager: boolean }[] = [];
  let centresReady = true;
  try {
    accounts = await prisma.careAccount.findMany({ select: { userId: true, posCode: true, centreName: true, isManager: true } });
  } catch (error) {
    if (!tableMissing(error)) throw error;
    centresReady = false;
  }
  const centreBy = new Map(accounts.map(a => [a.userId, { posCode: a.posCode, centreName: a.centreName, isManager: a.isManager }]));
  const centres = await prisma.store.findMany({ where: { category: 'Care', status: 'Active' }, orderBy: [{ city: 'asc' }, { posCode: 'asc' }], select: { posCode: true, storeName: true, city: true } });

  return NextResponse.json({
    users: users.map(u => ({ ...u, leadCount: countBy.get(u.id) ?? 0, centre: centreBy.get(u.id) ?? null })),
    centres,
    centresReady,
  });
}

/** Body: { username, name, role, password }, and for a Service user also { centrePosCode, isManager }. */
export async function POST(request: NextRequest) {
  const auth = await requireRole(request, 'ADMIN');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => ({}));
    const username = normalizeUsername(String(body.username ?? ''));
    const name = String(body.name ?? '').replace(/\s+/g, ' ').trim();
    const role = parseRole(body.role);
    const password = String(body.password ?? '');

    const problem = validateUsername(username) ?? validateName(name) ?? validatePassword(password) ?? (role ? null : 'Choose a role.');
    if (problem || !role) return NextResponse.json({ error: problem ?? 'Choose a role.' }, { status: 400 });

    let centre: Awaited<ReturnType<typeof findActiveCentre>> = null;
    if (role === 'SERVICE') {
      const code = String(body.centrePosCode ?? '').trim();
      if (!code) return NextResponse.json({ error: 'Choose the Service Centre this person works at.' }, { status: 400 });
      centre = await findActiveCentre(code);
      if (!centre) return NextResponse.json({ error: 'That Service Centre was not found or is not active.' }, { status: 400 });
    }

    try {
      // A Service user and their centre are saved together, so a login can never be left without its centre.
      const user = await prisma.user.create({
        data: {
          username, name, role, passwordHash: await hashPassword(password),
          ...(centre ? { careAccount: { create: { posCode: centre.posCode, centreName: centre.storeName, isManager: body.isManager === true } } } : {}),
        },
        select: { id: true, username: true, name: true, role: true, active: true },
      });
      return NextResponse.json({ success: true, user });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return NextResponse.json({ error: `The username "${username}" is already taken.` }, { status: 409 });
      }
      if (tableMissing(err)) return NextResponse.json({ error: CARE_MISSING_MSG }, { status: 503 });
      throw err;
    }
  } catch (error) {
    console.error('POST /api/admin/users error:', error);
    return NextResponse.json({ error: 'Failed to create the user' }, { status: 500 });
  }
}
