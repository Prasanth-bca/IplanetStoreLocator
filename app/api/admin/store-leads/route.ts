import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireRole } from '@/lib/auth';
import { reminderLevel, statusOf, summarise, summariseBy, minutesWaiting } from '@/lib/storeLeads/rules';
import { ensureReminders, MAX_ROWS, MISSING_MSG, rangeFrom, serializeLead, tableMissing, withLast } from '@/lib/storeLeads/server';
import { parseCategory } from '@/lib/care/rules';
import { CARE_MISSING_MSG, careReport, categoryPosCodes, toCareLeads } from '@/lib/care/server';
import { withAssignees } from '@/lib/storeLeads/assignServer';
import { executiveReport } from '@/lib/storeLeads/assign';

export const dynamic = 'force-dynamic';

/**
 * Admin: the leads of one category (?category=Retail, the default, or Care) for a day, month or range
 * (?date= / ?month= / ?from=&to= / ?all=1), with optional ?posCode= ?userId= ?status=, consolidated numbers overall,
 * per store and per sharer, who is waiting beyond 20 and 40 minutes (right now, any date), and the reminder history.
 * For Care it also returns the centre-by-centre and user-by-user figures under `care`.
 */
export async function GET(request: NextRequest) {
  const auth = await requireRole(request, 'ADMIN');
  if (!auth.ok) return auth.response;
  const sp = request.nextUrl.searchParams;
  const range = rangeFrom(sp);
  if (!range) return NextResponse.json({ error: 'Use date=YYYY-MM-DD or month=YYYY-MM' }, { status: 400 });

  const category = parseCategory(sp.get('category'));
  try {
    await ensureReminders().catch(() => 0);
    const now = new Date();
    const posCode = sp.get('posCode')?.trim();
    const userId = sp.get('userId')?.trim();
    const ofCategory = { posCode: await categoryPosCodes(category) };
    const onePos = posCode ? { posCode: { equals: posCode, mode: 'insensitive' as const } } : {};
    const rows = await prisma.storeLead.findMany({
      where: {
        assignedAt: { gte: range.start, lt: range.end },
        AND: [ofCategory, onePos],
        // A Service user both shares and works leads, so for Care a person filter covers either.
        ...(userId ? (category === 'Care' ? { OR: [{ sharedById: userId }, { activities: { some: { byUserId: userId, kind: { not: 'ASSIGNED' } } } }] } : { sharedById: userId }) : {}),
      },
      include: withLast,
      orderBy: { assignedAt: 'desc' },
      take: MAX_ROWS + 1,
    });
    const truncated = rows.length > MAX_ROWS;
    const all = truncated ? rows.slice(0, MAX_ROWS) : rows;
    const status = sp.get('status');
    const leads = status ? all.filter((l) => statusOf(l) === status || (status === 'OVERDUE' && serializeLead(l, now, 'admin').overdueFollowUp) || (status === 'WAITING20' && reminderLevel(l, now) >= 1) || (status === 'WAITING40' && reminderLevel(l, now) >= 2)) : all;

    // Waiting RIGHT NOW (any date), because an unanswered lead matters whenever it was shared.
    const waiting = await prisma.storeLead.findMany({
      where: { firstResponseAt: null, conversion: null, ...ofCategory },
      select: { id: true, posCode: true, storeName: true, customerName: true, assignedAt: true, firstResponseAt: true, conversion: true },
      orderBy: { assignedAt: 'asc' },
      take: 500,
    });

    const [stores, sales, notes] = await Promise.all([
      prisma.storeLead.groupBy({ by: ['posCode', 'storeName'], where: ofCategory, _count: { _all: true }, orderBy: { posCode: 'asc' } }),
      prisma.storeLead.groupBy({ by: ['sharedById', 'sharedByName'], where: ofCategory, _count: { _all: true }, orderBy: { sharedByName: 'asc' } }),
      prisma.leadNotification.findMany({
        where: { dueAt: { gte: range.start, lt: range.end }, AND: [ofCategory, onePos] },
        include: { storeLead: { select: { customerName: true, requirement: true, storeName: true, firstResponseAt: true, assignedAt: true } } },
        orderBy: { dueAt: 'desc' },
        take: 300,
      }),
    ]);

    let care: Awaited<ReturnType<typeof careReport>> | null = null;
    if (category === 'Care') {
      const period = await prisma.storeLead.findMany({ where: { assignedAt: { gte: range.start, lt: range.end }, ...ofCategory }, select: { id: true, posCode: true, sharedById: true, conversion: true }, orderBy: { assignedAt: 'desc' }, take: MAX_ROWS });
      care = await careReport(await toCareLeads(period), posCode, userId);
    }

    const named = await withAssignees(all.map((l) => serializeLead(l, now, 'admin')));
    const assignReady = named.length === 0 || named[0].assignee !== undefined;
    const shownIds = new Set(leads.map((l) => l.id));

    return NextResponse.json({
      category,
      care,
      executives: assignReady ? executiveReport(named.map((l) => ({ posCode: l.posCode ?? '', conversion: l.conversion, assignee: l.assignee }))) : null,
      serverNow: now.toISOString(),
      range: range.label,
      total: leads.length,
      truncated,
      summary: summarise(all, now),
      byStore: summariseBy(all, (l) => l.posCode, (l) => `${l.posCode} · ${l.storeName}`, now).map((g) => ({ posCode: g.key, label: g.label, ...g.summary })),
      bySales: summariseBy(all, (l) => l.sharedById ?? 'unknown', (l) => l.sharedByName, now).map((g) => ({ userId: g.key, label: g.label, ...g.summary })),
      waitingNow: {
        total: waiting.length,
        over20: waiting.filter((w) => reminderLevel(w, now) >= 1).length,
        over40: waiting.filter((w) => reminderLevel(w, now) >= 2).length,
        leads: waiting.filter((w) => reminderLevel(w, now) >= 1).slice(0, 50).map((w) => ({ id: w.id, posCode: w.posCode, storeName: w.storeName, customerName: w.customerName, minutes: minutesWaiting(w.assignedAt, now), level: reminderLevel(w, now) })),
      },
      filters: care?.filters ?? { stores: stores.map((s) => ({ posCode: s.posCode, label: `${s.posCode} · ${s.storeName}`, count: s._count._all })), sales: sales.filter((s) => s.sharedById).map((s) => ({ id: s.sharedById as string, label: s.sharedByName, count: s._count._all })) },
      notifications: notes.map((n) => ({
        id: n.id, kind: n.kind, posCode: n.posCode, storeName: n.storeLead.storeName, customerName: n.storeLead.customerName, requirement: n.storeLead.requirement,
        dueAt: n.dueAt.toISOString(), createdAt: n.createdAt.toISOString(), readAt: n.readAt?.toISOString() ?? null, readByName: n.readByName,
        answeredAt: n.storeLead.firstResponseAt?.toISOString() ?? null, assignedAt: n.storeLead.assignedAt.toISOString(),
      })),
      leads: named.filter((l) => shownIds.has(l.id)),
    });
  } catch (error) {
    if (tableMissing(error)) return NextResponse.json({ error: category === 'Care' ? CARE_MISSING_MSG : MISSING_MSG, tableMissing: true }, { status: 503 });
    console.error('GET /api/admin/store-leads error:', (error as Error)?.message);
    return NextResponse.json({ error: 'The store leads could not be loaded.' }, { status: 500 });
  }
}
