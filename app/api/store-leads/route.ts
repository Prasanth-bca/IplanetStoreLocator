import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { checkShare, statusOf, summarise, summariseBy } from '@/lib/storeLeads/rules';
import { MAX_ROWS, MISSING_MSG, rangeFrom, serializeLead, tableMissing, withLast } from '@/lib/storeLeads/server';
import { parseCategory, shareCategory } from '@/lib/care/rules';
import { CARE_MISSING_MSG, categoryPosCodes, centreOfUser } from '@/lib/care/server';
import { withAssignees } from '@/lib/storeLeads/assignServer';

export const dynamic = 'force-dynamic';

/**
 * A customer lead shared directly with one destination: a CEC user sends to a Retail store, a Service user to a Care
 * centre, an admin to either. It goes to the destination's Received Leads and keeps who shared it, who got it and the
 * exact time. A retail lead is also recorded in the sender's Lead History; a Care lead records the sending centre.
 * `clientId` makes it safe to send twice: the second call returns the first lead instead of creating another.
 */
export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  if (auth.user.role === 'STORE') return NextResponse.json({ errors: ['A store login can’t share leads.'] }, { status: 403 });

  let care = auth.user.role === 'SERVICE';
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return NextResponse.json({ errors: ['Invalid request.'] }, { status: 400 });
    const c = checkShare(body as Record<string, unknown>);
    if (!c.ok) return NextResponse.json({ errors: c.errors }, { status: 400 });
    const d = c.data;

    // The sending centre of a Service user comes from their login, never from the browser.
    const from = auth.user.role === 'SERVICE' ? await centreOfUser(auth.user.id) : null;
    if (auth.user.role === 'SERVICE' && !from) return NextResponse.json({ errors: ['This login is not linked to a Service Centre. Ask the admin.'] }, { status: 403 });

    // The destination's name and category also come from the database.
    const only = auth.user.role === 'ADMIN' || auth.user.role === 'SALES' ? {} : { category: shareCategory(auth.user.role) };
    const store = await prisma.store.findFirst({
      where: { posCode: { equals: d.posCode, mode: 'insensitive' }, status: 'Active', ...only },
      select: { posCode: true, storeName: true, category: true },
    });
    if (!store) return NextResponse.json({ errors: [`That ${care ? 'Service Centre' : 'store'} was not found or is not active.`] }, { status: 404 });
    care = store.category === 'Care';
    const canReceive = care
      ? (await prisma.careAccount.count({ where: { posCode: store.posCode, user: { active: true } } })) > 0
      : !!(await prisma.storeAccount.findUnique({ where: { posCode: store.posCode }, select: { id: true } }));
    if (!canReceive) return NextResponse.json({ errors: [`${store.storeName} (${store.posCode}) doesn’t have a ${care ? 'centre' : 'store'} login yet, so it can’t receive leads. Ask the admin to create it.`] }, { status: 409 });

    const existing = await prisma.storeLead.findUnique({ where: { clientId: d.clientId }, select: { id: true } });
    if (existing) return NextResponse.json({ success: true, duplicate: true, id: existing.id });

    try {
      const created = await prisma.$transaction(async (tx) => {
        // A retail lead is also recorded in the existing Lead History (channel "store"). Care leads are kept apart from it.
        const lead = care
          ? null
          : await tx.lead.create({
              data: { clientId: `sl-${d.clientId}`, customerName: d.customerName, customerMobile: d.customerMobile, storeName: store.storeName, posCode: store.posCode, product: d.requirement, remarks: d.remarks, channel: 'store', userId: auth.user.id, userName: auth.user.name },
            });
        const sl = await tx.storeLead.create({
          data: {
            clientId: d.clientId, customerName: d.customerName, customerMobile: d.customerMobile, requirement: d.requirement, remarks: d.remarks, posCode: store.posCode, storeName: store.storeName,
            sharedById: auth.user.id, sharedByName: auth.user.name, leadId: lead?.id ?? null,
          },
        });
        if (care && from) await tx.careLeadSource.create({ data: { storeLeadId: sl.id, fromPosCode: from.posCode, fromName: from.centreName } });
        await tx.leadActivity.create({ data: { storeLeadId: sl.id, byUserId: auth.user.id, byName: auth.user.name, kind: 'ASSIGNED', note: d.remarks } });
        return sl;
      });
      return NextResponse.json({ success: true, duplicate: false, id: created.id, assignedAt: created.assignedAt.toISOString(), storeName: store.storeName }, { status: 201 });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        const again = await prisma.storeLead.findUnique({ where: { clientId: d.clientId }, select: { id: true } });
        return NextResponse.json({ success: true, duplicate: true, id: again?.id });
      }
      throw err;
    }
  } catch (error) {
    if (tableMissing(error)) return NextResponse.json({ errors: [care ? CARE_MISSING_MSG : MISSING_MSG] }, { status: 503 });
    console.error('POST /api/store-leads error:', (error as Error)?.message);
    return NextResponse.json({ errors: ['The lead could not be shared. Please try again.'] }, { status: 500 });
  }
}

/**
 * The leads the signed-in person has shared, with each lead's latest outcome, for one day (?date=), month (?month=) or
 * range (?from=&to=) (default today; ?all=1 for everything). Optional ?posCode= and ?status=; an admin picks ?category=.
 * Only their own, except that a Service Centre manager also sees what everyone at their centre shared.
 */
export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  if (auth.user.role === 'STORE') return NextResponse.json({ error: 'You don’t have permission to do this.' }, { status: 403 });

  const sp = request.nextUrl.searchParams;
  const range = rangeFrom(sp);
  if (!range) return NextResponse.json({ error: 'Use date=YYYY-MM-DD or month=YYYY-MM' }, { status: 400 });
  const category = shareCategory(auth.user.role, parseCategory(sp.get('category')));
  try {
    const now = new Date();
    const posCode = sp.get('posCode')?.trim();
    const centre = auth.user.role === 'SERVICE' ? await centreOfUser(auth.user.id) : null;
    const rows = await prisma.storeLead.findMany({
      where: {
        assignedAt: { gte: range.start, lt: range.end },
        ...(centre?.isManager ? { OR: [{ sharedById: auth.user.id }, { careSource: { is: { fromPosCode: centre.posCode } } }] } : { sharedById: auth.user.id }),
        AND: [{ posCode: await categoryPosCodes(category) }, ...(posCode ? [{ posCode: { equals: posCode, mode: 'insensitive' as const } }] : [])],
      },
      include: withLast,
      orderBy: { assignedAt: 'desc' },
      take: MAX_ROWS + 1,
    });
    const truncated = rows.length > MAX_ROWS;
    const all = truncated ? rows.slice(0, MAX_ROWS) : rows;
    const status = sp.get('status');
    const leads = status ? all.filter((l) => statusOf(l) === status) : all;
    return NextResponse.json({
      serverNow: now.toISOString(),
      category,
      team: !!centre?.isManager,
      range: range.label,
      total: leads.length,
      truncated,
      summary: summarise(all, now),
      byStore: summariseBy(all, (l) => l.posCode, (l) => `${l.posCode} · ${l.storeName}`, now).map((g) => ({ posCode: g.key, label: g.label, ...g.summary })),
      leads: await withAssignees(leads.map((l) => serializeLead(l, now, 'sales'))),
    });
  } catch (error) {
    if (tableMissing(error)) return NextResponse.json({ error: category === 'Care' ? CARE_MISSING_MSG : MISSING_MSG, tableMissing: true }, { status: 503 });
    console.error('GET /api/store-leads error:', (error as Error)?.message);
    return NextResponse.json({ error: 'Your shared leads could not be loaded.' }, { status: 500 });
  }
}
