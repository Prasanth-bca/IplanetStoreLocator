import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireStoreAccess, tableMissing } from '@/lib/storeLeads/server';
import { centreOfUser } from '@/lib/care/server';
import { checkAssign, cleanName, nameKey, NOBODY, type Assignee, type AssignType } from '@/lib/storeLeads/assign';
import { ASSIGN_MISSING_MSG, currentAssignees } from '@/lib/storeLeads/assignServer';

export const dynamic = 'force-dynamic';

/**
 * Name (or un-name) who is handling a received lead. Body: { executiveId?, name?, expectedSeq, confirmed? }.
 * With neither executiveId nor name the lead becomes Unassigned. It changes nothing else about the lead: it is not a
 * follow-up, so reminders keep running until someone actually responds.
 */
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const guard = await requireStoreAccess(request);
  if (!guard.ok) return guard.response;
  try {
    const lead = await prisma.storeLead.findUnique({ where: { id: params.id }, select: { id: true, posCode: true } });
    if (!lead || (!guard.isAdmin && lead.posCode.toLowerCase() !== (guard.posCode ?? '').toLowerCase())) return NextResponse.json({ error: 'That lead was not found.' }, { status: 404 });

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

    const map = await currentAssignees([lead.id]);
    if (!map) return NextResponse.json({ error: ASSIGN_MISSING_MSG }, { status: 503 });
    const current: Assignee = map.get(lead.id) ?? NOBODY;

    let name: string | null = null;
    let type: AssignType = 'NONE';
    let executiveId: string | null = null;
    if (body.executiveId) {
      const person = await prisma.storeExecutive.findFirst({ where: { id: String(body.executiveId), posCode: lead.posCode, active: true } });
      if (!person) return NextResponse.json({ error: 'That name is no longer on the list.' }, { status: 400 });
      [name, type, executiveId] = [person.name, 'REGISTERED', person.id];
    } else if (String(body.name ?? '').trim()) {
      name = cleanName(body.name);
      if (!name) return NextResponse.json({ error: 'Enter a name of 2 to 60 characters.' }, { status: 400 });
      type = 'MANUAL';
      // A typed name that is already on the list counts as that listed person.
      const listed = await prisma.storeExecutive.findFirst({ where: { posCode: lead.posCode, nameKey: nameKey(name), active: true } });
      if (listed) [name, type, executiveId] = [listed.name, 'REGISTERED', listed.id];
    }

    const canReassign = guard.user.role !== 'SERVICE' || !!(await centreOfUser(guard.user.id))?.isManager;
    const check = checkAssign(current, name, { expectedSeq: Number(body.expectedSeq ?? 0), confirmed: body.confirmed === true }, { canReassign });
    if (!check.ok) return NextResponse.json({ error: check.error, needsConfirm: check.needsConfirm, assignee: current }, { status: check.status });

    try {
      const row = await prisma.leadAssignment.create({
        data: { storeLeadId: lead.id, seq: current.seq + 1, executiveName: name, type, executiveId, byUserId: guard.user.id, byName: guard.isAdmin ? `${guard.user.name} (admin)` : guard.user.name },
      });
      return NextResponse.json({ assignee: { name, type, at: row.at.toISOString(), seq: row.seq } });
    } catch (e) {
      // Someone else saved the same change number first.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const now = (await currentAssignees([lead.id]))?.get(lead.id) ?? NOBODY;
        return NextResponse.json({ error: now.name ? `${now.name} was just assigned to this lead.` : 'The name on this lead was just changed.', assignee: now }, { status: 409 });
      }
      throw e;
    }
  } catch (error) {
    if (tableMissing(error)) return NextResponse.json({ error: ASSIGN_MISSING_MSG }, { status: 503 });
    console.error('POST /api/store/leads/[id]/assign error:', (error as Error)?.message);
    return NextResponse.json({ error: 'The name could not be saved. Please try again.' }, { status: 500 });
  }
}
