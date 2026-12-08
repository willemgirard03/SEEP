// The loads drawn, written for EnergyPlus (src/model/loads.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyMeasured, applyLights, applyOccupancy, peopleAt, scheduleTop, SCHED_LIMITS } from '../src/model/loads.js';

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
  assert.equal(peopleAt(20, null, 0.5, 10), 10); // the schedule's people, no more than the places drawn
  assert.equal(peopleAt(20, null, 0.3, 10), 6);
  assert.equal(peopleAt(20, null, 0.3, 0), 6); // no places drawn: uncapped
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
  // the 0-2 schedule kept (no People on it now) under limits that allow it, so EnergyPlus runs; the rest as they were
  assert.equal(ep['Schedule:Year'].Occ.schedule_type_limits_name, SCHED_LIMITS);
  assert.equal(ep.ScheduleTypeLimits[SCHED_LIMITS].upper_limit_value, 2);
  assert.equal(ep['Schedule:Year']['Occ (A)'].schedule_type_limits_name, 'Fraction');
  assert.equal(ep['Schedule:Year'].Plain.schedule_type_limits_name, 'Fraction');
});

test("a zone's people for EnergyPlus: no more than the places drawn, each hour", () => {
  const day = (vals) => Object.fromEntries(vals.map((v, h) => [`hour_${h + 1}`, v]));
  const week = (d) => Object.fromEntries(['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'holiday', 'summerdesignday', 'winterdesignday', 'customday1', 'customday2'].map((k) => [`${k}_schedule_day_name`, d]));
  const vals = Array.from({ length: 24 }, (_, h) => (h === 12 ? 1 : h >= 8 && h < 18 ? 0.3 : 0));
  const mk = () => ({
    People: { P1: { zone_or_zonelist_or_space_or_spacelist_name: 'A', number_of_people_calculation_method: 'People', number_of_people: 20, number_of_people_schedule_name: 'Occ' } },
    'Schedule:Year': { Occ: { schedule_type_limits_name: 'Fraction', schedule_weeks: [{ start_month: 1, start_day: 1, end_month: 12, end_day: 31, schedule_week_name: 'W' }] } },
    'Schedule:Week:Daily': { W: week('D') },
    'Schedule:Day:Hourly': { D: day(vals) },
  });
  let ep = mk();
  assert.deepEqual(applyOccupancy(ep, { A: { typical: 20, max: null, places: 10 } }), ['A']);
  assert.equal(ep.People.P1.number_of_people, 10); // the places, at noon
  const d = ep['Schedule:Day:Hourly']['D (A)'];
  assert.equal(d.hour_13, 1); assert.ok(Math.abs(d.hour_10 - 0.6) < 1e-6); // 6 people of 10 in the morning
  ep = mk();
  assert.deepEqual(applyOccupancy(ep, { A: { typical: 20, max: null, places: 25 } }), []); // places enough: left as it is
  assert.equal(ep.People.P1.number_of_people, 20);
});

test("a zone's people and lights for EnergyPlus through the year, by its keyframes", () => {
  const day = (vals) => Object.fromEntries(vals.map((v, h) => [`hour_${h + 1}`, v]));
  const week = (d) => Object.fromEntries(['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'holiday', 'summerdesignday', 'winterdesignday', 'customday1', 'customday2'].map((k) => [`${k}_schedule_day_name`, d]));
  const ep = {
    People: { P1: { zone_or_zonelist_or_space_or_spacelist_name: 'A', number_of_people_calculation_method: 'People', number_of_people: 20, number_of_people_schedule_name: 'Occ' } },
    Lights: { L1: { zone_or_zonelist_or_space_or_spacelist_name: 'A', design_level_calculation_method: 'Watts/Area', watts_per_zone_floor_area: 10, schedule_name: 'Occ' } },
    'Schedule:Year': { Occ: { schedule_type_limits_name: 'Fraction', schedule_weeks: [{ start_month: 1, start_day: 1, end_month: 12, end_day: 31, schedule_week_name: 'W' }] } },
    'Schedule:Week:Daily': { W: week('D') },
    'Schedule:Day:Hourly': { D: day(Array(24).fill(1)) },
  };
  // 10 places from day 11 hour 9 (a keyframe), 4 from day 41 hour 13, back to 10 (the year round)
  const a = 24 * 10 + 9, b = 24 * 40 + 13;
  const spans = [{ from: a, to: b, places: 10, watts: 500, map: null }, { from: b, to: a, places: 4, watts: 200, map: null }];
  applyOccupancy(ep, { A: { typical: 20, max: null, places: 10, spans } });
  applyLights(ep, { A: { watts: 500, map: null, spans } });
  const P = Object.entries(ep.People);
  assert.equal(P.length, 2);
  assert.deepEqual(P.map(([, o]) => o.number_of_people), [10, 4]);
  const at = (sched, d, h) => { // the copy's value on day d (0-based) at hour h (1-24)
    const y = ep['Schedule:Year'][sched], dd = (m, x) => [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].slice(0, m - 1).reduce((s, n) => s + n, 0) + x - 1;
    const w = y.schedule_weeks.find((x) => d >= dd(x.start_month, x.start_day) && d <= dd(x.end_month, x.end_day));
    return ep['Schedule:Day:Hourly'][ep['Schedule:Week:Daily'][w.schedule_week_name].monday_schedule_day_name][`hour_${h}`];
  };
  const [s1, s2] = P.map(([, o]) => o.number_of_people_schedule_name);
  assert.equal(at(s1, 10, 9), 0); assert.equal(at(s1, 10, 10), 1); // on from hour 9 (hour ending 10) of day 11
  assert.equal(at(s2, 10, 9), 1); assert.equal(at(s2, 10, 10), 0);
  assert.equal(at(s1, 100, 5), 0); assert.equal(at(s2, 100, 5), 1); assert.equal(at(s2, 3, 5), 1); // the year round
  for (const n of [s1, s2]) assert.ok(ep['Schedule:Year'][n].schedule_weeks.length <= 53);
  const L = Object.values(ep.Lights);
  assert.deepEqual(L.map((o) => o.lighting_level), [500, 200]);
  assert.equal(at(L[1].schedule_name, 200, 12), 1);
});
