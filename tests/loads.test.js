// The loads drawn, written for EnergyPlus (src/model/loads.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyMeasured, applyOccupancy, peopleAt, scheduleTop } from '../src/model/loads.js';

test('a zone with people or lights drawn gets those; one without keeps its target', () => {
  const ep = {
    People: { P1: { zone_or_zonelist_or_space_or_spacelist_name: 'A', number_of_people_calculation_method: 'People/Area', people_per_floor_area: 0.05, number_of_people_schedule_name: 'Occ' }, P2: { zone_or_zonelist_or_space_or_spacelist_name: 'B', number_of_people_calculation_method: 'People/Area', people_per_floor_area: 0.05 } },
    Lights: { L1: { zone_or_zonelist_or_space_or_spacelist_name: 'A', design_level_calculation_method: 'Watts/Area', watts_per_zone_floor_area: 8 } },
  };
  const r = applyMeasured(ep, { A: { people: 22, lights: 600 }, B: { people: 0, lights: 0 }, C: { people: 4 } });
  assert.deepEqual(ep.People.P1, { zone_or_zonelist_or_space_or_spacelist_name: 'A', number_of_people_calculation_method: 'People', number_of_people: 22, number_of_people_schedule_name: 'Occ' });
  assert.equal(ep.People.P2.people_per_floor_area, 0.05); // nothing drawn: the target
  assert.equal(ep.Lights.L1.design_level_calculation_method, 'LightingLevel'); assert.equal(ep.Lights.L1.lighting_level, 600);
  assert.deepEqual(r, { people: ['A'], lights: ['A'], kept: ['C'] }); // C's People names no zone of its own
});

test('people at a schedule value: a share of Typical up to 1, then the way to Max', () => {
  assert.equal(peopleAt(20, 40, 0.5), 10);
  assert.equal(peopleAt(20, 40, 1.5), 30); // halfway to Max
  assert.equal(peopleAt(20, 30, 1.5), 25);
  assert.equal(peopleAt(20, null, 1.8), 20); // no Max: Typical is the most
  assert.equal(peopleAt(20, 12, 1), 12); // Typical over Max: Max
  assert.equal(peopleAt(20, 40, 3), 40); // capped at 2
});

test("a zone's people for EnergyPlus: its schedule copied and rescaled where it goes above 1", () => {
  const day = (vals) => Object.fromEntries(vals.map((v, h) => [`hour_${h + 1}`, v]));
  const week = (d) => Object.fromEntries(['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'holiday', 'summerdesignday', 'winterdesignday', 'customday1', 'customday2'].map((k) => [`${k}_schedule_day_name`, d]));
  const busy = Array.from({ length: 24 }, (_, h) => (h === 14 ? 1.5 : h >= 8 && h < 18 ? 1 : 0));
  const ep = {
    People: { P1: { zone_or_zonelist_or_space_or_spacelist_name: 'A', number_of_people_calculation_method: 'People/Area', people_per_floor_area: 0.1, number_of_people_schedule_name: 'Occ' }, P2: { zone_or_zonelist_or_space_or_spacelist_name: 'B', number_of_people_calculation_method: 'People/Area', people_per_floor_area: 0.1, number_of_people_schedule_name: 'Plain' } },
    'Schedule:Year': { Occ: { schedule_type_limits_name: 'Fraction', schedule_weeks: [{ start_month: 1, start_day: 1, end_month: 12, end_day: 31, schedule_week_name: 'W' }] }, Plain: { schedule_type_limits_name: 'Fraction', schedule_weeks: [{ start_month: 1, start_day: 1, end_month: 12, end_day: 31, schedule_week_name: 'W2' }] } },
    'Schedule:Week:Daily': { W: week('D'), W2: week('D2') },
    'Schedule:Day:Hourly': { D: day(busy), D2: day(busy.map((v) => Math.min(v, 1))) },
  };
  assert.equal(scheduleTop(ep, 'Occ'), 1.5);
  const done = applyOccupancy(ep, { A: { typical: 20, max: 40 }, B: { typical: 20, max: 40 } });
  assert.deepEqual(done, ['A']); // B never goes above 1: left as it is
  const P = ep.People.P1;
  assert.equal(P.number_of_people, 30); assert.equal(P.number_of_people_calculation_method, 'People');
  assert.equal(P.number_of_people_schedule_name, 'Occ (A)');
  const d = ep['Schedule:Day:Hourly']['D (A)'];
  assert.equal(d.hour_15, 1); assert.ok(Math.abs(d.hour_10 - 20 / 30) < 1e-6); // 30 then, 20 the rest of the day
  assert.equal(ep['Schedule:Day:Hourly'].D.hour_15, 1.5); // the model's own kept
  assert.equal(ep.People.P2.people_per_floor_area, 0.1);
});
