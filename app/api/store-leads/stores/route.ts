import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { tableMissing } from '@/lib/storeLeads/server';
import { parseCategory, shareCategory } from '@/lib/care/rules';
import { centreOfUser } from '@/lib/care/server';

export const dynamic = 'force-dynamic';

/**
 * Active destinations for the "Select store / centre" box, each marked with whether it has a login (only those can
 * receive leads). A CEC user gets Retail stores, a Service user Care centres, an admin whichever ?category= asks for.
 */
export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  if (auth.user.role === 'STORE') return NextResponse.json({ error: 'You don’t have permission to do this.' }, { status: 403 });
  const category = shareCategory(auth.user.role, parseCategory(request.nextUrl.searchParams.get('category')));
  try {
    const stores = await prisma.store.findMany({ where: { category, status: 'Active' }, orderBy: [{ city: 'asc' }, { storeName: 'asc' }], select: { posCode: true, storeName: true, city: true, area: true, pincode: true } });
    let withAccount = new Set<string>();
    let accountsReady = true;
    let ownPosCode: string | null = null;
    try {
      const rows = category === 'Care'
        ? await prisma.careAccount.findMany({ where: { user: { active: true } }, select: { posCode: true } })
        : await prisma.storeAccount.findMany({ select: { posCode: true } });
      withAccount = new Set(rows.map((a) => a.posCode));
      if (auth.user.role === 'SERVICE') ownPosCode = (await centreOfUser(auth.user.id))?.posCode ?? null;
    } catch (e) {
      if (tableMissing(e)) accountsReady = false;
      else throw e;
    }
    return NextResponse.json({ category, accountsReady, ownPosCode, stores: stores.map((s) => ({ ...s, hasAccount: withAccount.has(s.posCode) })) });
  } catch (error) {
    console.error('GET /api/store-leads/stores error:', (error as Error)?.message);
    return NextResponse.json({ error: 'The store list could not be loaded.' }, { status: 500 });
  }
}
