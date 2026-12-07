import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireStoreAccess, tableMissing, type StoreGuard } from '@/lib/storeLeads/server';
import { centreOfUser } from '@/lib/care/server';
import { cleanName, nameKey } from '@/lib/storeLeads/assign';
import { ASSIGN_MISSING_MSG } from '@/lib/storeLeads/assignServer';

export const dynamic = 'force-dynamic';

/** A store or centre login only ever touches its own list; an admin says which one (?posCode= or body.posCode). */
const listOf = (guard: Extract<StoreGuard, { ok: true }>, asked: unknown): string => guard.posCode ?? String(asked ?? '').trim();

async function names(posCode: string) {
  return prisma.storeExecutive.findMany({ where: { posCode, active: true }, orderBy: { name: 'asc' }, select: { id: true, name: true } });
}

function fail(error: unknown, what: string) {
  if (tableMissing(error)) return NextResponse.json({ error: ASSIGN_MISSING_MSG, tableMissing: true }, { status: 503 });
  console.error(`${what} /api/store/executives error:`, (error as Error)?.message);
  return NextResponse.json({ error: 'The list of names could not be updated.' }, { status: 500 });
}

/** The names to pick from, and whether this person may change an existing assignment. */
export async function GET(request: NextRequest) {
  const guard = await requireStoreAccess(request);
  if (!guard.ok) return guard.response;
  const posCode = listOf(guard, request.nextUrl.searchParams.get('posCode'));
  if (!posCode) return NextResponse.json({ error: 'Choose a store (posCode).' }, { status: 400 });
  try {
    const canReassign = guard.user.role !== 'SERVICE' || !!(await centreOfUser(guard.user.id))?.isManager;
    return NextResponse.json({ executives: await names(posCode), canReassign });
  } catch (error) {
    return fail(error, 'GET');
  }
}

/** Add a name. Body: { name }. */
export async function POST(request: NextRequest) {
  const guard = await requireStoreAccess(request);
  if (!guard.ok) return guard.response;
  const body = await request.json().catch(() => ({}));
  const posCode = listOf(guard, body?.posCode);
  const name = cleanName(body?.name);
  if (!posCode) return NextResponse.json({ error: 'Choose a store (posCode).' }, { status: 400 });
  if (!name) return NextResponse.json({ error: 'Enter a name of 2 to 60 characters.' }, { status: 400 });
  try {
    const key = nameKey(name);
    // A name that was removed comes back with the spelling typed now; one already on the list keeps its own.
    await prisma.storeExecutive.updateMany({ where: { posCode, nameKey: key, active: false }, data: { name, active: true } });
    await prisma.storeExecutive.upsert({ where: { posCode_nameKey: { posCode, nameKey: key } }, create: { posCode, name, nameKey: key }, update: {} });
    return NextResponse.json({ executives: await names(posCode) });
  } catch (error) {
    return fail(error, 'POST');
  }
}

/** Take a name off the list. Body: { id }. Leads already carrying the name keep it. */
export async function DELETE(request: NextRequest) {
  const guard = await requireStoreAccess(request);
  if (!guard.ok) return guard.response;
  const body = await request.json().catch(() => ({}));
  const posCode = listOf(guard, body?.posCode);
  if (!posCode) return NextResponse.json({ error: 'Choose a store (posCode).' }, { status: 400 });
  try {
    await prisma.storeExecutive.updateMany({ where: { id: String(body?.id ?? ''), posCode }, data: { active: false } });
    return NextResponse.json({ executives: await names(posCode) });
  } catch (error) {
    return fail(error, 'DELETE');
  }
}
