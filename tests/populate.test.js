// Populate into EnergyPlus (PLAN.md): lights on in on order, dimmed or switched (occupancy.js
// lightFittings, lightsAt), the lights as drawn and the zone's activity written for EnergyPlus
// (loads.js applyLights, applyActivity, activityAt).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lightsAt, wattsOf, ACTIVITIES } from '../src/model/occupancy.js';
import { applyLights, applyActivity, activityAt, applyOccupancy, ACTIVITY_LIMITS } from '../src/model/loads.js';

// fittings of 10 W: array 1 (order 1) four, array 2 (order 2) two, all in zone A
const fits = [
  ...[0, 1, 2, 3].map((i) => ({ key: `l1.${i}`, id: 1, zone: 'A', watts: 10, prio: 1, i, n: 4 })),
  ...[0, 1].map((i) => ({ key: `l2.${i}`, id: 2, zone: 'A', watts: 10, prio: 2, i, n: 2 })),
];
const lv = (r, k) => r.level.get(k);

test('lights dimmed: order 1 dims evenly, order 2 only once it is full', () => {
  let r = lightsAt(fits, () => ({ watts: 20, dim: true }));
  for (let i = 0; i < 4; i++) assert.equal(lv(r, `l1.${i}`), 0.5);
  assert.equal(lv(r, 'l2.0'), 0); assert.equal(r.zones.A.on, 20); assert.equal(r.zones.A.drawn, 60);
  r = lightsAt(fits, () => ({ watts: 50, dim: true }));
  assert.equal(lv(r, 'l1.0'), 1); assert.equal(lv(r, 'l2.1'), 0.5); assert.equal(r.zones.A.on, 50);
});

test('lights switched: whole fittings on, nearest the watts asked, spread along the array', () => {
  const r = lightsAt(fits, () => ({ watts: 20, dim: false }));
  const on = [...r.level].filter(([, v]) => v === 1).map(([k]) => k);
  assert.equal(on.length, 2); assert.equal(r.zones.A.on, 20);
  assert.ok(on.every((k) => k.startsWith('l1.'))); // order 1 first
  assert.ok([...r.level.values()].every((v) => v === 0 || v === 1));
});

test('lights over the watts asked stay off; none asked (null): all on', () => {
  const r = lightsAt(fits, () => ({ watts: 30, dim: true })); // Typical 30 W of 60 drawn
  assert.equal(r.zones.A.on, 30); assert.equal(lv(r, 'l2.0'), 0); assert.equal(lv(r, 'l2.1'), 0);
  const all = lightsAt(fits);
  assert.ok([...all.level.values()].every((v) => v === 1)); assert.equal(all.zones.A.on, 60);
});

const day = (vals) => Object.fromEntries(vals.map((v, h) => [`hour_${h + 1}`, v]));
const week = (d) => Object.fromEntries(['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'holiday', 'summerdesignday', 'winterdesignday', 'customday1', 'customday2'].map((k) => [`${k}_schedule_day_name`, d]));
const year = (w) => ({ schedule_type_limits_name: 'Fraction', schedule_weeks: [{ start_month: 1, start_day: 1, end_month: 12, end_day: 31, schedule_week_name: w }] });

test("lights as drawn: the first Lights object by level, switched ones a zone's copy of the schedule", () => {
  const half = Array.from({ length: 24 }, (_, h) => (h >= 8 && h < 18 ? 0.5 : 0));
  const ep = {
    Lights: { L1: { zone_or_zonelist_or_space_or_spacelist_name: 'A', design_level_calculation_method: 'Watts/Area', watts_per_zone_floor_area: 8, schedule_name: 'Lit' }, L2: { zone_or_zonelist_or_space_or_spacelist_name: 'A', design_level_calculation_method: 'Watts/Area', watts_per_zone_floor_area: 2, schedule_name: 'Lit' } },
    'Schedule:Year': { Lit: year('W') }, 'Schedule:Week:Daily': { W: week('D') }, 'Schedule:Day:Hourly': { D: day(half) },
  };
  // 3 fittings of 10 W, switched: at 0.5 one or two whole fittings (nearest 15 W), never a share
  const three = fits.slice(0, 3).map((f) => ({ ...f, n: 3 }));
  const map = (v) => (lightsAt(three, () => ({ watts: 30 * v, dim: false })).zones.A.on) / 30;
  assert.deepEqual(applyLights(ep, { A: { watts: 30, map } }), ['A']);
  assert.equal(ep.Lights.L1.lighting_level, 30); assert.equal(ep.Lights.L2.lighting_level, 0);
  assert.equal(ep.Lights.L1.design_level_calculation_method, 'LightingLevel'); assert.equal(ep.Lights.L1.watts_per_zone_floor_area, undefined);
  assert.equal(ep.Lights.L1.schedule_name, 'Lit (A)');
  const d = ep['Schedule:Day:Hourly']['D (A)'].hour_10;
  assert.ok(Math.abs(d * 3 - Math.round(d * 3)) < 1e-5 && d > 0); // whole fittings
  assert.equal(ep['Schedule:Day:Hourly'].D.hour_10, 0.5); // the model's own kept
});

test("activity: 0 Min, 1 Typical, 2 Max in straight lines; the met table's watts", () => {
  assert.equal(activityAt([80, 120, 200], 0), 80); assert.equal(activityAt([80, 120, 200], 0.5), 100);
  assert.equal(activityAt([80, 120, 200], 1), 120); assert.equal(activityAt([80, 120, 200], 1.5), 160); assert.equal(activityAt([80, 120, 200], 3), 200);
  assert.ok(Math.abs(wattsOf('seated') - 104.76) < 1e-9); // 1 met x 58.2 W/m2 x 1.8 m2
  for (const a of Object.values(ACTIVITIES)) { assert.ok(a.group && a.label && a.met > 0); if (a.range) assert.ok(a.range[0] <= a.met && a.met <= a.range[1]); }
});

test("activity for EnergyPlus: a constant, or hourly as its keyframes change it; the occupancy's schedule apart", () => {
  const busy = Array.from({ length: 24 }, (_, h) => (h >= 8 && h < 18 ? 1 : 0));
  const ep = {
    People: { P1: { zone_or_zonelist_or_space_or_spacelist_name: 'A', number_of_people_calculation_method: 'People/Area', people_per_floor_area: 0.1, number_of_people_schedule_name: 'Occ', activity_level_schedule_name: 'Act' }, P2: { zone_or_zonelist_or_space_or_spacelist_name: 'B', number_of_people_calculation_method: 'People/Area', people_per_floor_area: 0.1, number_of_people_schedule_name: 'Occ', activity_level_schedule_name: 'Act' } },
    'Schedule:Year': { Occ: year('W') }, 'Schedule:Week:Daily': { W: week('D') }, 'Schedule:Day:Hourly': { D: day(busy) },
  };
  // A: keyframed, seated (105 W) until noon each day, standing (126 W) after; B: one activity
  const hours = Array.from({ length: 8760 }, (_, h) => (h % 24 < 12 ? 105 : 126));
  assert.deepEqual(applyActivity(ep, { A: { hours }, B: { watts: 120 }, C: { watts: 120 } }), ['A', 'B']);
  assert.equal(ep.People.P1.activity_level_schedule_name, 'Activity (A)');
  assert.equal(ep.People.P1.number_of_people_schedule_name, 'Occ'); // how many: the occupancy's, untouched
  assert.deepEqual(ep['Schedule:Compact']['Activity (A)'].data.map((x) => x.field), ['Through: 12/31', 'For: AllDays', 'Until: 12:00', 105, 'Until: 24:00', 126]);
  assert.equal(ep['Schedule:Compact']['Activity (A)'].schedule_type_limits_name, ACTIVITY_LIMITS);
  assert.equal(ep.ScheduleTypeLimits[ACTIVITY_LIMITS].unit_type, 'ActivityLevel');
  assert.equal(ep.People.P2.activity_level_schedule_name, 'Activity (B)');
  assert.equal(ep['Schedule:Constant']['Activity (B)'].hourly_value, 120);
  // hours all alike: a constant
  applyActivity(ep, { A: { hours: new Float32Array(8760).fill(110) } });
  assert.equal(ep['Schedule:Constant']['Activity (A)'].hourly_value, 110);
});

test("the tool's own CO2: people and activity as populated, else the model's own", async () => {
  const { co2Generation } = await import('../src/solver/co2.js');
  const model = { epjson: {}, zones: {
    A: { floorArea: { value: 100 }, people: { density: { value: 0.1 }, schedule: null, activityLevel: null, co2GenerationRate: { value: 3.82e-8 } } },
    B: { floorArea: { value: 100 }, people: { density: { value: 0.1 }, schedule: null, activityLevel: null, co2GenerationRate: { value: 3.82e-8 } } },
  } };
  const own = co2Generation(model, ['A', 'B'], 0);
  assert.ok(Math.abs(own[0] - 10 * 120 * 3.82e-8) < 1e-15); // 10 people at 120 W
  const g = co2Generation(model, ['A', 'B'], 0, (z) => (z === 'A' ? { people: 15, watts: 180 } : { people: null, watts: null }));
  assert.ok(Math.abs(g[0] - 15 * 180 * 3.82e-8) < 1e-15); assert.equal(g[1], own[1]);
});
