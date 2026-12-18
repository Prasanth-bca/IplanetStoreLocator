/** Rules for Service Centre (Care) leads. Pure, so the API routes, the pages and the tests share one definition. */

export type Category = 'Retail' | 'Care';

export const parseCategory = (v: unknown): Category => (v === 'Care' ? 'Care' : 'Retail');

/** Which kind of destination a person shares leads to. Admin and CEC users may choose; a Service user only Care. */
export const shareCategory = (role: string, requested?: unknown): Category => (role === 'SERVICE' ? 'Care' : parseCategory(requested));

export const usernameForCentre = (posCode: string): string => `care.${posCode.toLowerCase().replace(/[^a-z0-9]/g, '')}`;

/** One Care lead, reduced to what the numbers need. */
export interface CareLead {
  /** The centre that received it. */
  posCode: string;
  /** The centre it was shared from; null when an admin shared it. */
  fromPosCode: string | null;
  sharedById: string | null;
  conversion: string | null;
  /** Who marked it Closed; null unless it is currently Closed. */
  closedById: string | null;
}

export interface Tally {
  shared: number;
  received: number;
  converted: number;
  /** Received and still open: no response yet, in follow-up, or "Not Closed". */
  pending: number;
  notInterested: number;
  /** Converted as a share of received, 0 to 100, one decimal. */
  conversionPercent: number;
}

const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);

function tally(shared: number, received: CareLead[], converted: (l: CareLead) => boolean): Tally {
  const won = received.filter((l) => l.conversion === 'CLOSED' && converted(l)).length;
  return {
    shared,
    received: received.length,
    converted: won,
    pending: received.filter((l) => l.conversion !== 'CLOSED' && l.conversion !== 'NOT_INTERESTED').length,
    notInterested: received.filter((l) => l.conversion === 'NOT_INTERESTED').length,
    conversionPercent: percent(won, received.length),
  };
}

/** Every Care lead together: each one was shared once and received once. */
export const tallyAll = (leads: CareLead[]): Tally => tally(leads.length, leads, () => true);

/** One centre: what it sent out, and what it received and did with it. */
export const tallyCentre = (leads: CareLead[], posCode: string): Tally =>
  tally(leads.filter((l) => l.fromPosCode === posCode).length, leads.filter((l) => l.posCode === posCode), () => true);

export interface PersonTally extends Tally {
  /** Of the leads this person shared, how many ended in a sale. */
  sharedConverted: number;
}

/**
 * One person. "Received" and "pending" are their centre's (anyone there may work a lead); "converted" is only the
 * leads they closed themselves, so the personal percentage is their closes out of everything the centre received.
 */
export function tallyPerson(leads: CareLead[], userId: string, posCode: string): PersonTally {
  const mine = leads.filter((l) => l.sharedById === userId);
  return {
    ...tally(mine.length, leads.filter((l) => l.posCode === posCode), (l) => l.closedById === userId),
    sharedConverted: mine.filter((l) => l.conversion === 'CLOSED').length,
  };
}
