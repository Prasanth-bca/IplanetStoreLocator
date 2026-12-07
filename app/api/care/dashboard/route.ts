import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { reminderLevel } from '@/lib/storeLeads/rules';
import { ensureReminders, MAX_ROWS, rangeFrom, tableMissing } from '@/lib/storeLeads/server';
import { tallyCentre, tallyPerson } from '@/lib/care/rules';
import { CARE_MISSING_MSG, categoryPosCodes, centreOfUser, toCareLeads } from '@/lib/care/server';
import { executiveReport } from '@/lib/storeLeads/assign';
import { currentAssignees } from '@/lib/storeLeads/assignServer';

export const dynamic = 'force-dynamic';

/**
 * A Service user's dashboard for a day, month or range: their own numbers and their centre's, plus who is waiting
 * right now. A centre manager also gets one row per person at the centre. Nothing about other centres is returned.
 */
export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  if (auth.user.role !== 'SERVICE') return NextResponse.json({ error: 'This page is for Service Centre logins.' }, { status: 403 });
  const range = rangeFrom(request.nextUrl.searchParams);
  if (!range) return NextResponse.json({ error: 'Use date=YYYY-MM-DD or month=YYYY-MM' }, { status: 400 });

  try {
    const centre = await centreOfUser(auth.user.id);
    if (!centre) return NextResponse.json({ error: 'This login is not linked to a Service Centre. Ask the admin.' }, { status: 403 });
    await ensureReminders().catch(() => 0);
    const now = new Date();
    const careOnly = await categoryPosCodes('Care');
    const [rows, waiting, team] = await Promise.all([
      // Everything this centre received or sent in the period (and anything this person shared before moving here).
      prisma.storeLead.findMany({
        where: { assignedAt: { gte: range.start, lt: range.end }, posCode: careOnly, OR: [{ posCode: centre.posCode }, { careSource: { is: { fromPosCode: centre.posCode } } }, { sharedById: auth.user.id }] },
        select: { id: true, posCode: true, sharedById: true, conversion: true },
        orderBy: { assignedAt: 'desc' },
        take: MAX_ROWS,
      }),
      prisma.storeLead.findMany({ where: { posCode: centre.posCode, firstResponseAt: null, conversion: null }, select: { assignedAt: true, firstResponseAt: true, conversion: true } }),
      centre.isManager
        ? prisma.careAccount.findMany({ where: { posCode: centre.posCode }, select: { userId: true, isManager: true, user: { select: { name: true, active: true } } } })
        : Promise.resolve([]),
    ]);
    const leads = await toCareLeads(rows);
    const received = rows.filter((r) => r.posCode === centre.posCode);
    const assignees = await currentAssignees(received.map((r) => r.id));
    return NextResponse.json({
      serverNow: now.toISOString(),
      range: range.label,
      centre,
      executives: assignees ? executiveReport(received.map((r) => ({ posCode: r.posCode, conversion: r.conversion, assignee: assignees.get(r.id) }))) : null,
      mine: tallyPerson(leads, auth.user.id, centre.posCode),
      centreTotals: tallyCentre(leads, centre.posCode),
      waiting: { total: waiting.length, over20: waiting.filter((w) => reminderLevel(w, now) >= 1).length, over40: waiting.filter((w) => reminderLevel(w, now) >= 2).length },
      team: centre.isManager
        ? team.map((t) => ({ userId: t.userId, name: t.user.name, active: t.user.active, isManager: t.isManager, ...tallyPerson(leads, t.userId, centre.posCode) })).sort((a, b) => b.converted - a.converted || b.shared - a.shared || a.name.localeCompare(b.name))
        : null,
    });
  } catch (error) {
    if (tableMissing(error)) return NextResponse.json({ error: CARE_MISSING_MSG, tableMissing: true }, { status: 503 });
    console.error('GET /api/care/dashboard error:', (error as Error)?.message);
    return NextResponse.json({ error: 'The dashboard could not be loaded.' }, { status: 500 });
  }
}
