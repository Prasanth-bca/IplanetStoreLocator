/** Server-side helpers for Service Centre logins and leads. */

import { prisma } from '@/lib/prisma';
import { tallyAll, tallyCentre, tallyPerson, type CareLead, type Category } from './rules';

export const CARE_MISSING_MSG = 'The Service Centre tables have not been created yet. Ask the admin to run prisma/manual/care_accounts.sql.';

/**
 * Retail and Care leads share one table; the destination's category tells them apart. Retail pages filter with this
 * too, using only the stores table, so they keep working even before the Care tables exist.
 */
export async function categoryPosCodes(category: Category): Promise<{ in: string[] } | { notIn: string[] }> {
  const care = (await prisma.store.findMany({ where: { category: 'Care' }, select: { posCode: true } })).map((s) => s.posCode);
  return category === 'Care' ? { in: care } : { notIn: care };
}

export interface Centre {
  posCode: string;
  centreName: string;
  isManager: boolean;
}

/** The centre a Service user belongs to. Not cached: moving someone to another centre must take effect at once. */
export async function centreOfUser(userId: string): Promise<Centre | null> {
  return prisma.careAccount.findUnique({ where: { userId }, select: { posCode: true, centreName: true, isManager: true } });
}

/** An active Care centre by POS code, or null. */
export function findActiveCentre(posCode: string) {
  return prisma.store.findFirst({
    where: { posCode: { equals: posCode, mode: 'insensitive' }, category: 'Care', status: 'Active' },
    select: { posCode: true, storeName: true, city: true },
  });
}

/** Adds what the Care numbers need: where each lead was shared from, and who closed the ones that are Closed. */
export async function toCareLeads(rows: { id: string; posCode: string; sharedById: string | null; conversion: string | null }[]): Promise<CareLead[]> {
  const ids = rows.map((r) => r.id);
  const [sources, closes] = await Promise.all([
    prisma.careLeadSource.findMany({ where: { storeLeadId: { in: ids } }, select: { storeLeadId: true, fromPosCode: true } }),
    prisma.leadActivity.findMany({ where: { storeLeadId: { in: ids }, kind: 'CLOSED' }, orderBy: { at: 'asc' }, select: { storeLeadId: true, byUserId: true } }),
  ]);
  const from = new Map(sources.map((s) => [s.storeLeadId, s.fromPosCode]));
  const closedBy = new Map(closes.map((c) => [c.storeLeadId, c.byUserId]));
  return rows.map((r) => ({ posCode: r.posCode, sharedById: r.sharedById, conversion: r.conversion, fromPosCode: from.get(r.id) ?? null, closedById: r.conversion === 'CLOSED' ? closedBy.get(r.id) ?? null : null }));
}

/**
 * The admin's Service Centre figures for a period: totals, every centre side by side, and every centre user.
 * `leads` must be ALL Care leads of the period; the centre and user choices only narrow what is shown.
 */
export async function careReport(leads: CareLead[], posCode?: string | null, userId?: string | null) {
  const [centres, accounts] = await Promise.all([
    prisma.store.findMany({ where: { category: 'Care', status: 'Active' }, select: { posCode: true, storeName: true, city: true } }),
    prisma.careAccount.findMany({ select: { userId: true, posCode: true, isManager: true, user: { select: { name: true, username: true, active: true } } } }),
  ]);
  const centre = posCode ? centres.find((c) => c.posCode.toLowerCase() === posCode.toLowerCase())?.posCode ?? posCode : null;
  const person = userId ? accounts.find((a) => a.userId === userId) : undefined;
  const logins = new Map<string, number>();
  for (const a of accounts) logins.set(a.posCode, (logins.get(a.posCode) ?? 0) + 1);

  const rows = centres
    .map((c) => ({ posCode: c.posCode, label: `${c.posCode} · ${c.city}`, name: c.storeName, users: logins.get(c.posCode) ?? 0, ...tallyCentre(leads, c.posCode) }))
    .sort((a, b) => b.received - a.received || b.shared - a.shared || b.users - a.users || a.label.localeCompare(b.label));
  const people = accounts
    .map((a) => ({ userId: a.userId, name: a.user.name, username: a.user.username, posCode: a.posCode, active: a.user.active, isManager: a.isManager, ...tallyPerson(leads, a.userId, a.posCode) }))
    .sort((a, b) => b.converted - a.converted || b.shared - a.shared || a.posCode.localeCompare(b.posCode) || a.name.localeCompare(b.name));

  return {
    totals: userId ? tallyPerson(leads, userId, person?.posCode ?? '') : centre ? tallyCentre(leads, centre) : tallyAll(leads),
    centres: rows.filter((r) => (!centre || r.posCode === centre) && (!person || r.posCode === person.posCode)),
    users: people.filter((p) => (!centre || p.posCode === centre) && (!userId || p.userId === userId)),
    filters: {
      stores: rows.map((r) => ({ posCode: r.posCode, label: r.label, count: r.received })).sort((a, b) => a.label.localeCompare(b.label)),
      sales: people.map((p) => ({ id: p.userId, label: `${p.name} · ${p.posCode}`, count: p.shared })).sort((a, b) => a.label.localeCompare(b.label)),
    },
  };
}
