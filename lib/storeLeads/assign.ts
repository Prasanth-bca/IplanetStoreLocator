/** Rules for the optional "Assign To". Pure, so the API, the pages and the tests share one definition. */

export type AssignType = 'REGISTERED' | 'MANUAL' | 'NONE';

export interface Assignee {
  /** Null means "Unassigned". */
  name: string | null;
  type: AssignType;
  at: string | null;
  /** Counts the changes; a request must quote the one it saw. */
  seq: number;
}

export const NOBODY: Assignee = { name: null, type: 'NONE', at: null, seq: 0 };

export const TYPE_LABEL: Record<AssignType, string> = { REGISTERED: 'Registered', MANUAL: 'Manual', NONE: 'Unassigned' };

export const nameKey = (name: string): string => name.replace(/\s+/g, ' ').trim().toLowerCase();

/** A tidied executive name, or null if it is not usable. */
export function cleanName(raw: unknown): string | null {
  const name = String(raw ?? '').replace(/\s+/g, ' ').trim();
  return name.length >= 2 && name.length <= 60 && /[a-zA-Z\u00C0-\u024F\u0900-\u0DFF]/.test(name) ? name : null;
}

export type AssignCheck = { ok: true } | { ok: false; status: 400 | 403 | 409; error: string; needsConfirm?: boolean };

/**
 * May this change be made? `next` is the new name (null removes it). Naming an unassigned lead is open to anyone who
 * may work it; changing or removing a name needs `confirmed`, and in a Service Centre only the manager (or admin) may.
 */
export function checkAssign(current: Assignee, next: string | null, req: { expectedSeq: number; confirmed: boolean }, who: { canReassign: boolean }): AssignCheck {
  if (req.expectedSeq !== current.seq) return { ok: false, status: 409, error: current.name ? `${current.name} was just assigned to this lead.` : 'The name on this lead was just changed.' };
  if (!current.name && !next) return { ok: false, status: 400, error: 'Choose or type a name.' };
  if (current.name && next && nameKey(current.name) === nameKey(next)) return { ok: false, status: 400, error: `${current.name} is already assigned.` };
  if (current.name) {
    if (!who.canReassign) return { ok: false, status: 403, error: `Only the centre manager or an admin can change who is handling it (${current.name}).` };
    if (!req.confirmed) return { ok: false, status: 409, error: `${current.name} is handling this lead. Confirm to reassign.`, needsConfirm: true };
  }
  return { ok: true };
}

export interface ExecutiveRow {
  key: string;
  name: string;
  posCode: string;
  type: AssignType;
  assigned: number;
  converted: number;
  /** Still open: not Closed and not Not Interested. */
  pending: number;
  conversionPercent: number;
}

export interface ExecutiveReport {
  assigned: number;
  unassigned: number;
  rows: ExecutiveRow[];
}

/** Counts per named person. An unassigned lead is counted as unassigned and credited to nobody. */
export function executiveReport(leads: { posCode: string; conversion: string | null; assignee?: Assignee | null }[]): ExecutiveReport {
  const rows = new Map<string, ExecutiveRow>();
  let assigned = 0;
  for (const l of leads) {
    const a = l.assignee;
    if (!a?.name) continue;
    assigned++;
    // The same name at two stores is two different people.
    const key = `${l.posCode}|${nameKey(a.name)}`;
    const row = rows.get(key) ?? { key, name: a.name, posCode: l.posCode, type: a.type, assigned: 0, converted: 0, pending: 0, conversionPercent: 0 };
    if (a.type === 'REGISTERED') row.type = 'REGISTERED';
    row.assigned++;
    if (l.conversion === 'CLOSED') row.converted++;
    else if (l.conversion !== 'NOT_INTERESTED') row.pending++;
    rows.set(key, row);
  }
  const list = Array.from(rows.values()).map((r) => ({ ...r, conversionPercent: Math.round((r.converted / r.assigned) * 1000) / 10 }));
  list.sort((a, b) => b.converted - a.converted || b.assigned - a.assigned || a.name.localeCompare(b.name));
  return { assigned, unassigned: leads.length - assigned, rows: list };
}
