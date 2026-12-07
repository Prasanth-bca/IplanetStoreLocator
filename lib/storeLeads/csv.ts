/**
 * The leads CSV, used by Admin, stores / centres and the person who shared. Each audience gets its own columns:
 * a store or centre never gets who shared a lead, and a sharer never gets the billing details. The rows themselves
 * come from the server, which has already limited them to what that person may see.
 */

import { CONVERSION_LABEL, INTEREST_LABEL, VISIT_LABEL, type Conversion, type Interest, type Visit } from './rules';
import { TYPE_LABEL, type Assignee } from './assign';

export type CsvAudience = 'admin' | 'store' | 'sales';

export interface CsvLead {
  id: string;
  customerName: string;
  customerMobile: string;
  requirement: string;
  remarks: string | null;
  assignedAt: string;
  interest: string | null;
  visitIntention: string | null;
  conversion: string | null;
  statusLabel?: string;
  lastRemark: string | null;
  firstResponseAt?: string | null;
  closedAt?: string | null;
  lastActivityAt?: string;
  posCode?: string;
  storeName?: string;
  sharedByName?: string;
  billedName?: string | null;
  billedMobile?: string | null;
  assignee?: Assignee;
}

/** Quotes a value, and stops Excel from treating typed text such as "=cmd" as a formula. */
export function csvCell(value: unknown): string {
  let text = String(value ?? '').replace(/\s*[\r\n]+\s*/g, ' / ');
  if (/^[=+\-@\t]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

const istTime = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).replace(',', '') : '');

type Column = [string, (l: CsvLead) => unknown, CsvAudience[]];
const ALL: CsvAudience[] = ['admin', 'store', 'sales'];

const COLUMNS: Column[] = [
  ['Lead ID', (l) => l.id, ALL],
  ['Received (IST)', (l) => istTime(l.assignedAt), ALL],
  ['Store / Service Centre', (l) => l.storeName, ['admin', 'sales']],
  ['POS code', (l) => l.posCode, ['admin', 'sales']],
  ['Shared by', (l) => l.sharedByName, ['admin', 'sales']],
  ['Customer', (l) => l.customerName, ALL],
  ['Mobile', (l) => l.customerMobile, ALL],
  ['Requirement', (l) => l.requirement, ALL],
  ['Assigned executive', (l) => l.assignee?.name, ALL],
  ['Executive type', (l) => (l.assignee ? TYPE_LABEL[l.assignee.name ? l.assignee.type : 'NONE'] : ''), ALL],
  ['Executive assigned at (IST)', (l) => (l.assignee?.name ? istTime(l.assignee.at) : ''), ALL],
  ['Temperature', (l) => (l.interest ? INTEREST_LABEL[l.interest as Interest] ?? l.interest : ''), ALL],
  ['Visit plan', (l) => (l.visitIntention ? VISIT_LABEL[l.visitIntention as Visit] ?? l.visitIntention : ''), ALL],
  ['Initial remarks', (l) => l.remarks, ALL],
  ['Latest follow-up remark', (l) => l.lastRemark, ALL],
  ['Status', (l) => l.statusLabel ?? (l.conversion ? CONVERSION_LABEL[l.conversion as Conversion] : ''), ALL],
  ['First response (IST)', (l) => istTime(l.firstResponseAt), ALL],
  ['Billed customer name', (l) => l.billedName, ['admin', 'store']],
  ['Billed mobile', (l) => l.billedMobile, ['admin', 'store']],
  ['Closed (IST)', (l) => istTime(l.closedAt), ALL],
  ['Last updated (IST)', (l) => istTime(l.lastActivityAt), ALL],
];

export function leadsCsv(leads: CsvLead[], audience: CsvAudience): string {
  const columns = COLUMNS.filter((c) => c[2].includes(audience));
  return [columns.map((c) => csvCell(c[0])).join(','), ...leads.map((l) => columns.map((c) => csvCell(c[1](l))).join(','))].join('\r\n');
}

/** Browser only: saves the CSV, with the marker Excel needs to read Indian-language text correctly. */
export function downloadLeadsCsv(leads: CsvLead[], audience: CsvAudience, filename: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + leadsCsv(leads, audience)], { type: 'text/csv;charset=utf-8' }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
