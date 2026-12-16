/** Service Centre rules: access, reporting numbers and landmark suggestions. Run: npm run test:care */
import assert from 'node:assert/strict';
import { canAccess } from '../lib/access';
import { shareCategory, tallyAll, tallyCentre, tallyPerson, usernameForCentre, type CareLead } from '../lib/care/rules';
import { landmarkFromAddress, suggestLandmark, type Place } from '../lib/care/landmarks';
import { USERNAME_PATTERN } from '../lib/userRules';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ok  ${name}`);
}

test('a service user has received leads only', () => {
  for (const [p, m] of [['/', 'GET'], ['/account', 'GET'], ['/store-leads', 'GET'], ['/api/store/leads', 'GET'], ['/api/store/leads/abc', 'PATCH'], ['/api/store/leads/abc/assign', 'POST'], ['/api/store/executives', 'POST'], ['/api/lead-alerts', 'GET'], ['/api/logout', 'POST']] as const) assert.ok(canAccess('SERVICE', p, m), p);
  for (const p of ['/locator', '/stock', '/products', '/billing-notes', '/market', '/share-lead', '/care-dashboard', '/my-leads', '/api/stores/search', '/api/products', '/api/billing-notes', '/api/store-leads', '/api/store-leads/stores', '/api/care/dashboard', '/api/market/search', '/api/chat', '/api/leads', '/api/my/leads', '/admin', '/api/admin/users']) assert.ok(!canAccess('SERVICE', p, 'POST') && !canAccess('SERVICE', p, 'GET'), p);
});

test('CEC and store logins gained nothing', () => {
  for (const p of ['/care-dashboard', '/api/care/dashboard']) assert.ok(!canAccess('SALES', p) && !canAccess('STORE', p), p);
  assert.ok(!canAccess('SALES', '/api/store/leads') && !canAccess('SALES', '/store-leads'));
  assert.ok(canAccess('STORE', '/store-leads') && canAccess('STORE', '/api/store/leads/x', 'PATCH') && !canAccess('STORE', '/api/store-leads', 'POST') && !canAccess('STORE', '/share-lead'));
});

test('admin and CEC users choose the destination category; service users stay on Care', () => {
  assert.equal(shareCategory('SERVICE', 'Retail'), 'Care');
  assert.equal(shareCategory('SALES', 'Care'), 'Care');
  assert.equal(shareCategory('SALES'), 'Retail');
  assert.equal(shareCategory('ADMIN', 'Care'), 'Care');
  assert.equal(shareCategory('ADMIN'), 'Retail');
});

test('centre usernames are valid', () => {
  assert.equal(usernameForCentre('NSN2'), 'care.nsn2');
  assert.match(usernameForCentre('VAD 2�'), USERNAME_PATTERN);
});

const lead = (posCode: string, fromPosCode: string | null, sharedById: string, conversion: string | null, closedById: string | null = null): CareLead => ({ posCode, fromPosCode, sharedById, conversion, closedById });
// A→B closed by bina, A→B open, A→B not interested, B→A closed by arun, admin→B "not closed"
const LEADS = [lead('B', 'A', 'asha', 'CLOSED', 'bina'), lead('B', 'A', 'asha', null), lead('B', 'A', 'arun', 'NOT_INTERESTED'), lead('A', 'B', 'bina', 'CLOSED', 'arun'), lead('B', null, 'admin', 'NOT_CLOSED')];

test('centre numbers: shared, received, converted, pending add up', () => {
  assert.deepEqual(tallyCentre(LEADS, 'B'), { shared: 1, received: 4, converted: 1, pending: 2, notInterested: 1, conversionPercent: 25 });
  assert.deepEqual(tallyCentre(LEADS, 'A'), { shared: 3, received: 1, converted: 1, pending: 0, notInterested: 0, conversionPercent: 100 });
  assert.equal(tallyAll(LEADS).received, 5);
  assert.equal(tallyAll(LEADS).conversionPercent, 40);
  assert.equal(tallyCentre(LEADS, 'Z').conversionPercent, 0);
});

test('person numbers: their shares, their closes, their centre’s queue', () => {
  assert.deepEqual(tallyPerson(LEADS, 'bina', 'B'), { shared: 1, received: 4, converted: 1, pending: 2, notInterested: 1, conversionPercent: 25, sharedConverted: 1 });
  assert.deepEqual(tallyPerson(LEADS, 'asha', 'A'), { shared: 2, received: 1, converted: 0, pending: 0, notInterested: 0, conversionPercent: 0, sharedConverted: 1 });
});

test('a landmark written in the centre’s own address is used and tidied', () => {
  assert.equal(landmarkFromAddress('No. 1, 1st street, Avadi, Opp. Hotel Kalyana Virundhu, Chennai'), 'Opposite Hotel Kalyana Virundhu');
  assert.equal(landmarkFromAddress('Amar Empire Khanpur Road, near Goaves Circle, Belagavi'), 'Near Goaves Circle');
  assert.equal(landmarkFromAddress('Main Rd, below Honda BigWing, Whitefield'), 'Below Honda BigWing');
  assert.equal(landmarkFromAddress('Opp to Auxillium Primary School, Thanjavur'), 'Opposite Auxillium Primary School');
  assert.equal(landmarkFromAddress('Shop 4, Opp.Tanishq Jewellery, Eluru'), 'Opposite Tanishq Jewellery');
  assert.equal(landmarkFromAddress('Nearby, Sathy Road, Coimbatore'), null);
  assert.equal(landmarkFromAddress('12, Opposition Street, Nearwood Colony, Pune'), null);
});

const place = (over: Partial<Place>): Place => ({ posCode: 'X', storeName: 'S', address: 'Road, City', pincode: '600001', landmark: null, latitude: 13, longitude: 80, ...over });

test('a retail landmark is borrowed only from the same spot or the same mall', () => {
  const sameSpot = place({ posCode: 'R1', landmark: 'Prozone Mall.', latitude: 13.0002 });
  assert.equal(suggestLandmark(place({}), [sameSpot])?.landmark, 'Prozone Mall');
  const km = place({ posCode: 'R2', landmark: 'Elsewhere', latitude: 13.01 });
  assert.equal(suggestLandmark(place({}), [km]), null);
  const mall = place({ posCode: 'R3', landmark: 'Near Barbeque Nation', latitude: 13.004, address: 'Shop G1, Orion Mall, Panvel' });
  assert.equal(suggestLandmark(place({ address: 'No. G16, Orion Mall, Panvel' }), [mall])?.source, 'retail');
  assert.equal(suggestLandmark(place({ address: 'No. G16, Other Mall, Panvel' }), [mall]), null);
  assert.equal(suggestLandmark(place({ address: 'No. G16, Orion Mall, Panvel', pincode: '999999' }), [mall]), null);
  assert.equal(suggestLandmark(place({ latitude: null, longitude: null }), [sameSpot]), null);
  assert.equal(suggestLandmark(place({ address: 'Beside A1 Chips, Coimbatore' }), [sameSpot])?.source, 'address');
});

console.log(`\n${passed} passed`);
