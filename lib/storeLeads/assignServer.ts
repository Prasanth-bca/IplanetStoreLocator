/** Server-side helpers for "Assign To". Everything degrades to "not available" until its tables exist. */

import { prisma } from '@/lib/prisma';
import { tableMissing } from './server';
import { NOBODY, type AssignType, type Assignee } from './assign';

export const ASSIGN_MISSING_MSG = 'Assign To is not set up yet. Ask the admin to run prisma/manual/lead_assignment.sql.';

/** The current assignee of each lead, or null if the table is not there yet (callers then show nothing). */
export async function currentAssignees(leadIds: string[]): Promise<Map<string, Assignee> | null> {
  try {
    const rows = await prisma.leadAssignment.findMany({ where: { storeLeadId: { in: leadIds } }, orderBy: { seq: 'asc' }, select: { storeLeadId: true, seq: true, executiveName: true, type: true, at: true } });
    return new Map(rows.map((r) => [r.storeLeadId, { name: r.executiveName, type: r.type as AssignType, at: r.at.toISOString(), seq: r.seq }]));
  } catch (e) {
    if (tableMissing(e)) return null;
    throw e;
  }
}

/** Adds `assignee` to each serialized lead. When the table is missing the leads are returned unchanged. */
export async function withAssignees<T extends { id: string }>(leads: T[]): Promise<(T & { assignee?: Assignee })[]> {
  const map = await currentAssignees(leads.map((l) => l.id));
  return map ? leads.map((l) => ({ ...l, assignee: map.get(l.id) ?? NOBODY })) : leads;
}
