/** "Assign To", the leads CSV and session length. Run: npm run test:assign */
import assert from 'node:assert/strict';
import { canAccess } from '../lib/access';
import { sessionTtlMs } from '../lib/adminAuth';
import { checkAssign, cleanName, executiveReport, NOBODY, type Assignee } from '../lib/storeLeads/assign';
import { csvCell, leadsCsv, type CsvLead } from '../lib/storeLeads/csv';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ok  ${name}`);
}
const named = (name: string, seq = 1, type: Assignee['type'] = 'REGISTERED'): Assignee => ({ name, type, seq, at: '2026-12-07T09:45:00.000Z' });

test('store and centre logins last 30 days, others 12 hours', () => {
  assert.equal(sessionTtlMs('STORE'), 30 * 86400000);
  assert.equal(sessionTtlMs('SERVICE'), 30 * 86400000);
  assert.equal(sessionTtlMs('ADMIN'), 12 * 3600000);
  assert.equal(sessionTtlMs('SALES'), 12 * 3600000);
});

test('only receiving logins reach the assign routes', () => {
  for (const r of ['STORE', 'SERVICE'] as const) assert.ok(canAccess(r, '/api/store/leads/x/assign', 'POST') && canAccess(r, '/api/store/executives', 'DELETE'));
  assert.ok(!canAccess('SALES', '/api/store/leads/x/assign', 'POST') && !canAccess('SALES', '/api/store/executives'));
});

test('naming an unassigned lead is open; changing needs confirmation and permission', () => {
  const who = { canReassign: true };
  assert.ok(checkAssign(NOBODY, 'Karthik', { expectedSeq: 0, confirmed: false }, { canReassign: false }).ok);
  const first = checkAssign(named('Karthik'), 'Priya', { expectedSeq: 1, confirmed: false }, who);
  assert.ok(!first.ok && first.needsConfirm);
  assert.ok(checkAssign(named('Karthik'), 'Priya', { expectedSeq: 1, confirmed: true }, who).ok);
  assert.ok(checkAssign(named('Karthik'), null, { expectedSeq: 1, confirmed: true }, who).ok);
  const staff = checkAssign(named('Karthik'), 'Priya', { expectedSeq: 1, confirmed: true }, { canReassign: false });
  assert.ok(!staff.ok && staff.status === 403);
});

test('a stale screen cannot overwrite a newer name', () => {
  const r = checkAssign(named('Priya', 2), 'Ravi', { expectedSeq: 0, confirmed: true }, { canReassign: true });
  assert.ok(!r.ok && r.status === 409 && r.error.includes('Priya'));
});

test('names are tidied and junk refused', () => {
  assert.equal(cleanName('  Karthik   R '), 'Karthik R');
  assert.equal(cleanName('கார்த்திக்'), 'கார்த்திக்');
  for (const bad of ['', 'a', '12345', 'x'.repeat(61), null]) assert.equal(cleanName(bad), null);
});

test('executive numbers: unassigned is credited to nobody, same name at two stores stays separate', () => {
  const r = executiveReport([
    { posCode: 'A', conversion: 'CLOSED', assignee: named('Karthik') },
    { posCode: 'A', conversion: null, assignee: named('karthik', 1, 'MANUAL') },
    { posCode: 'A', conversion: 'NOT_INTERESTED', assignee: named('Karthik') },
    { posCode: 'B', conversion: 'CLOSED', assignee: named('Karthik') },
    { posCode: 'A', conversion: 'CLOSED', assignee: NOBODY },
    { posCode: 'A', conversion: null },
  ]);
  assert.equal(r.assigned, 4);
  assert.equal(r.unassigned, 2);
  assert.equal(r.rows.length, 2);
  const a = r.rows.find((x) => x.posCode === 'A')!;
  assert.deepEqual([a.assigned, a.converted, a.pending, a.conversionPercent, a.type], [3, 1, 1, 33.3, 'REGISTERED']);
});

const lead: CsvLead = { id: 'L1', customerName: '=HYPERLINK("x")', customerMobile: '9876543210', requirement: '+91 phone', remarks: 'line one\nline two', assignedAt: '2026-12-07T09:45:00.000Z', interest: 'HOT', visitIntention: null, conversion: 'CLOSED', lastRemark: '@home, "soon"', posCode: 'PBZ1', storeName: 'Pondy', sharedByName: 'SHARER-NAME', billedName: 'BILLED-NAME', billedMobile: '9000000000', assignee: named('Karthik') };

test('CSV: typed text cannot run as an Excel formula', () => {
  for (const bad of ['=1+1', '+1', '-1', '@SUM(A1)']) assert.ok(csvCell(bad).startsWith(`"'`), bad);
  assert.equal(csvCell('a "b"\nc'), '"a ""b"" / c"');
  assert.ok(leadsCsv([lead], 'admin').includes(`"'=HYPERLINK(""x"")"`));
});

test('CSV: a store never gets the sharer, a sharer never gets billing', () => {
  const store = leadsCsv([lead], 'store'), sales = leadsCsv([lead], 'sales'), admin = leadsCsv([lead], 'admin');
  assert.ok(!store.includes('SHARER-NAME') && !store.includes('Shared by') && store.includes('BILLED-NAME'));
  assert.ok(!sales.includes('BILLED-NAME') && !sales.includes('9000000000') && sales.includes('SHARER-NAME'));
  assert.ok(admin.includes('SHARER-NAME') && admin.includes('BILLED-NAME'));
  for (const csv of [store, sales, admin]) assert.ok(csv.includes('"Karthik"') && csv.includes('"Registered"') && csv.includes('07/12/2026 15:15'));
});

test('CSV: unassigned leads show a blank name and "Unassigned"', () => {
  assert.ok(leadsCsv([{ ...lead, assignee: NOBODY }], 'store').includes('"","Unassigned",""'));
});

console.log(`\n${passed} passed`);
