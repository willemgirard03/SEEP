// Occupancy figures from ASHRAE 62.1 and VBBL 2025 (src/model/occupancies.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ASHRAE_62_1, VBBL_2025, ashraePeople, vbblPeople } from '../src/model/occupancies.js';

test('a zone\'s people from ASHRAE 62.1\'s default density and VBBL\'s occupant load', () => {
  const office = ASHRAE_62_1.find((r) => r[1] === 'Office space'), offices = VBBL_2025.find((r) => r[1] === 'offices');
  assert.equal(office[2], 5, '5 people per 100 m2');
  assert.ok(Math.abs(ashraePeople(office, 246) - 12.3) < 1e-9);
  assert.equal(offices[2], 9.3, '9.30 m2 per person');
  assert.equal(vbblPeople(offices, 246), 27, '246 / 9.30 = 26.5, rounded up');
  assert.equal(vbblPeople(VBBL_2025.find((r) => r[1] === 'classrooms'), 25), 14, 'a 25 m2 classroom at 1.85: 13.5, so 14');
  for (const r of VBBL_2025) assert.ok(r[2] > 0 && r[0] && r[1], r[1]);
  for (const r of ASHRAE_62_1) assert.ok((r[2] === null || r[2] > 0) && r[3] >= 0 && r[4] >= 0, r[1]);
  assert.deepEqual(office.slice(3), [2.5, 0.3], 'office space: 2.5 L/s per person, 0.3 L/s per m2');
  assert.equal(ASHRAE_62_1.find((r) => r[1] === 'Corridors')[2], null, 'corridors: air rates only');
  assert.equal(new Set(ASHRAE_62_1.map((r) => r[1])).size, ASHRAE_62_1.length, 'no category twice');
});
