// Occupancy schedules as rules (src/model/schedrules.js): which rule takes each day, the year written as
// EnergyPlus's year, week and day schedules, and read back from them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { applies, winnerOf, profilesByDay, coverage, compile, readRules, writeRules, rulesOf, runsOf, RULES_TYPE } from '../src/model/schedrules.js';
import { hourlyValues, dayProfileOn } from '../src/model/schedules.js';
import { edit } from '../src/model/edit.js';
import { exportEpJSON } from '../src/model/export-epjson.js';

const hours = (v) => Object.fromEntries(Array.from({ length: 24 }, (_, h) => [`hour_${h + 1}`, typeof v === 'function' ? v(h) : v]));
// a model whose year starts on a Monday, with a weekday, a Friday and a closed profile
const base = () => ({
  RunPeriod: { Y: { day_of_week_for_start_day: 'Monday' } },
  'Schedule:Day:Hourly': { Work: hours((h) => (h >= 8 && h < 17 ? 1 : 0)), Short: hours((h) => (h >= 8 && h < 12 ? 1 : 0)), Off: hours(0) },
  'Schedule:Week:Daily': { W: Object.fromEntries(['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'holiday', 'summerdesignday', 'winterdesignday', 'customday1', 'customday2'].map((k) => [`${k}_schedule_day_name`, k === 'sunday' || k === 'saturday' || k === 'holiday' ? 'Off' : 'Work'])) },
  'Schedule:Year': { Occ: { schedule_type_limits_name: 'Fraction', schedule_weeks: [{ schedule_week_name: 'W', start_month: 1, start_day: 1, end_month: 12, end_day: 31 }] } },
});
const free = (ep) => (types, n) => { let k = n, i = 2; while (types.some((t) => ep[t]?.[k])) k = `${n} ${i++}`; return k; };
const WD = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

test('the rule highest in the list takes each day; the default takes the rest', () => {
  const rs = { def: 'Off', rules: [
    { id: 'a', profile: 'Off', repeats: false, dates: [[358, 360]] }, // 25-27 December
    { id: 'b', profile: 'Short', repeats: true, days: ['friday'], every: 1, from: 181, to: 242 }, // Fridays, July and August
    { id: 'c', profile: 'Work', repeats: true, days: WD, every: 1, from: 0, to: 364 },
  ] };
  // 1 January is a Monday (wd0 1): 5 January a Friday
  assert.equal(profilesByDay(rs, 1)[0], 'Work');
  assert.equal(profilesByDay(rs, 1)[5], 'Off', 'a Saturday falls to the default');
  assert.equal(profilesByDay(rs, 1)[4], 'Work', 'a Friday in January: the weekday rule');
  const fri = [...Array(365).keys()].find((d) => d >= 181 && (1 + d) % 7 === 5);
  assert.equal(profilesByDay(rs, 1)[fri], 'Short', 'a Friday in July: the Friday rule above the weekday one');
  assert.equal(winnerOf(rs, 359, 1), 0, 'the event above them all');
  const cov = coverage(rs, 1);
  assert.equal(cov[0].wins, 3);
  assert.ok(cov[2].applies > cov[2].wins, 'the weekday rule is covered on the Fridays and the event days');
});

test('every two weeks counts from the week of the first date; a range runs across the new year', () => {
  const r = { repeats: true, days: ['friday'], every: 2, from: 4, to: 364 }; // from Friday 5 January (wd0 1)
  assert.equal(applies(r, 4, 1), true);
  assert.equal(applies(r, 11, 1), false, 'the next Friday is an off week');
  assert.equal(applies(r, 18, 1), true);
  const w = { repeats: true, days: WD, every: 1, from: 350, to: 10 };
  assert.equal(applies(w, 354, 1), true, 'a Friday in late December');
  assert.equal(applies(w, 2, 1), true);
  assert.equal(applies(w, 100, 1), false);
  assert.deepEqual(runsOf([5, 3, 4, 9, 10, 12]), [[3, 5], [9, 10], [12, 12]]);
});

test('rules written as EnergyPlus schedules give the same hours, and undo', () => {
  const ep = base();
  const rs = { def: 'Off', rules: [
    { id: 'a', profile: 'Off', repeats: false, dates: [[358, 360]] },
    { id: 'b', profile: 'Short', repeats: true, days: ['friday'], every: 2, from: 181, to: 242 },
    { id: 'c', profile: 'Work', repeats: true, days: WD, every: 1, from: 0, to: 364 },
  ] };
  const e = edit(ep, (tx) => writeRules(tx, 'Occ', rs, free(ep)));
  const want = profilesByDay(rs, 1), got = hourlyValues(ep, 'Occ');
  for (let d = 0; d < 365; d++) for (let h = 0; h < 24; h++) assert.equal(got[d * 24 + h], ep['Schedule:Day:Hourly'][want[d]][`hour_${h + 1}`], `day ${d} hour ${h}`);
  assert.ok(!ep['Schedule:Week:Daily'].W, 'the week only it used is taken out');
  assert.equal(rulesOf(ep, 'Occ').rules.length, 3, 'the rules kept with the model');
  assert.ok(!exportEpJSON({ epjson: ep })[RULES_TYPE], 'and left out of what EnergyPlus reads');
  e.undo();
  for (const k of Object.keys(ep)) if (!Object.keys(ep[k]).length) delete ep[k]; // a type left with nothing in it
  assert.deepEqual(ep, base());
});

test('a holiday EnergyPlus knows is a period of its own, every slot naming its profile', () => {
  const rs = { def: 'Off', rules: [{ id: 'c', profile: 'Work', repeats: true, days: WD, every: 1, from: 0, to: 364 }] };
  const P = compile(rs, 1, new Set([2]));
  const own = P.find((q) => q.from === 2 && q.to === 2);
  assert.ok(own);
  assert.equal(own.map.holiday, 'Work', 'its holiday slot names what the rules give that day');
  // the periods cover the year
  assert.equal(P[0].from, 0); assert.equal(P[P.length - 1].to, 364);
  P.forEach((q, i) => { if (i) assert.equal(q.from, P[i - 1].to + 1); });
});

test('an existing schedule read as rules gives the same day each day, and writes back the same hours', () => {
  const ep = base();
  const rs = readRules(ep, 'Occ');
  assert.equal(rs.def, 'Work', 'the profile on most days');
  assert.equal(rs.rules.length, 1);
  assert.deepEqual(rs.rules[0].days, ['sunday', 'saturday']);
  assert.deepEqual(readRules(ep, 'Occ'), rs, 'read again: the same, ids too (a card chosen is found again)');
  const ex = JSON.parse(fs.readFileSync(new URL('../data/Emmenweid 2226.epJSON', import.meta.url)));
  for (const name of Object.keys(ex['Schedule:Year'] || {})) {
    const r = readRules(ex, name);
    if (!r) continue;
    const by = profilesByDay(r, 0);
    for (let d = 0; d < 365; d++) assert.equal(by[d], dayProfileOn(ex, name, d), `${name}, day ${d}`);
    const before = hourlyValues(ex, name);
    edit(ex, (tx) => writeRules(tx, name, r, free(ex)));
    assert.deepEqual(hourlyValues(ex, name), before, name);
  }
});

test('the calendar year: chosen to match the start day, and setting one moves the weekdays', async () => {
  const { calendarYear, setCalendarYear, jan1Weekday } = await import('../src/model/schedrules.js');
  const ep = base(); // starts on a Monday
  const y = calendarYear(ep, 2026);
  assert.equal(jan1Weekday(y), 1);
  assert.ok(y <= 2026 && y % 4 !== 0);
  const rs = { def: 'Off', rules: [{ id: 'c', profile: 'Work', repeats: true, days: WD, every: 1, from: 0, to: 364 }, { id: 'e', profile: 'Short', repeats: false, dates: [[10, 10]] }].reverse() };
  edit(ep, (tx) => writeRules(tx, 'Occ', rs, free(ep)));
  edit(ep, (tx) => setCalendarYear(tx, 2026, free(ep))); // 1 January 2026: a Thursday
  assert.equal(ep.RunPeriod.Y.day_of_week_for_start_day, 'Thursday');
  assert.equal(calendarYear(ep), 2026);
  const by = hourlyValues(ep, 'Occ');
  assert.equal(by[0 * 24 + 9], 1, 'Thursday 1 January: work');
  assert.equal(by[2 * 24 + 9], 0, 'Saturday 3 January: off');
  assert.equal(by[10 * 24 + 13], 0, 'the event stays on its date: 11 January, short day');
  assert.equal(by[10 * 24 + 9], 1);
});

test('profiles with random ids are named from the schedule using them, and renamed everywhere', async () => {
  const { profileLabels, renameProfile, unnamed } = await import('../src/model/schedrules.js');
  const ex = JSON.parse(fs.readFileSync(new URL('../data/Emmenweid 2226.epJSON', import.meta.url)));
  const labels = profileLabels(ex), occ = ex['Schedule:Year']['OfficeMedium BLDG_OCC_SCH'];
  const week = ex['Schedule:Week:Daily'][occ.schedule_weeks[0].schedule_week_name], sat = week.saturday_schedule_day_name;
  assert.ok(unnamed(sat));
  assert.equal(labels.get(sat), 'OfficeMedium BLDG_OCC_SCH · 6–19 h, peak 0.3', 'named by its schedule and its shape, not its days');
  const { loadProfiles, loadSchedules } = await import('../src/model/schedrules.js');
  assert.equal(loadSchedules(ex).size, 6, 'people, lights and equipment: 6 schedules');
  assert.equal(loadProfiles(ex).size, 11, 'using 11 profiles between them (of 705 in the model)');
  assert.equal(new Set(labels.values()).size, labels.size, 'no two alike');
  const before = hourlyValues(ex, 'OfficeMedium BLDG_OCC_SCH');
  edit(ex, (tx) => renameProfile(tx, sat, labels.get(sat)));
  assert.ok(!ex['Schedule:Day:Hourly'][sat] && ex['Schedule:Day:Hourly'][labels.get(sat)]);
  assert.deepEqual(hourlyValues(ex, 'OfficeMedium BLDG_OCC_SCH'), before, 'the same hours under the new name');
});

test('the tool\'s own profiles and schedules are known from templates, and stay its own when renamed', async () => {
  const { isOwn, markOwn, renameProfile } = await import('../src/model/schedrules.js');
  const ep = base();
  assert.equal(isOwn(ep, 'Schedule:Day:Hourly', 'Work'), false, 'from the model: a template');
  edit(ep, (tx) => markOwn(tx, 'Schedule:Day:Hourly', 'Work'));
  assert.equal(isOwn(ep, 'Schedule:Day:Hourly', 'Work'), true);
  edit(ep, (tx) => renameProfile(tx, 'Work', 'Office day'));
  assert.equal(isOwn(ep, 'Schedule:Day:Hourly', 'Office day'), true);
  assert.equal(isOwn(ep, 'Schedule:Day:Hourly', 'Work'), false);
  assert.ok(!exportEpJSON({ epjson: ep })['NVV:Own'], 'the record is the tool\'s, left out of what EnergyPlus reads');
});

test('a 90.1-2019 prototype schedule brought into a model gives its hours', async () => {
  const { findPrototype, addPrototype, prototypeName } = await import('../src/model/prototypes.js');
  const ep = base(); // starts on a Monday
  const s = findPrototype('ashrae2019', 'OfficeMedium', 'BLDG_OCC_SCH_wo_SB');
  assert.ok(s);
  const name = edit(ep, (tx) => addPrototype(tx, s, free(ep))) && prototypeName(s);
  const h = hourlyValues(ep, name);
  assert.equal(h[0 * 24 + 9], 0.95, 'Monday 09:00-10:00 (1 January)');
  assert.equal(h[5 * 24 + 9], 0.3, 'Saturday 09:00-10:00');
  assert.equal(h[6 * 24 + 9], 0.05, 'Sunday: 5% through the day');
  // a school's three periods: summer is not term
  const school = findPrototype('ashrae2019', 'SchoolPrimary', 'BLDG_OCC_SCH');
  const doe = findPrototype('doe2004', 'MediumOffice', 'BLDG_OCC_SCH');
  const dn = edit(ep, (tx) => addPrototype(tx, doe, free(ep))) && prototypeName(doe);
  assert.equal(dn, 'MediumOffice BLDG_OCC_SCH (DOE 2004)');
  assert.equal(hourlyValues(ep, dn)[5 * 24 + 9], 0.5, 'the 2004 reference office: half full on a Saturday morning');
  const sn = edit(ep, (tx) => addPrototype(tx, school, free(ep))) && prototypeName(school), sh = hourlyValues(ep, sn);
  const day = (m, d) => [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].slice(0, m - 1).reduce((a, b) => a + b, 0) + d - 1;
  const mon = (m, d) => { let x = day(m, d); while ((1 + x) % 7 !== 1) x++; return x; }; // the next Monday
  assert.ok(sh[mon(3, 10) * 24 + 10] > sh[mon(7, 10) * 24 + 10], 'a March Monday in term busier than a July Monday');
});

test('library profiles: offered by building, standby schedules kept out, brought in once as a template', async () => {
  const { prototypeSchedules, prototypeProfiles, findPrototypeProfile, addPrototypeProfile, findPrototype } = await import('../src/model/prototypes.js');
  assert.ok(findPrototype('ashrae2019', 'OfficeMedium', 'BLDG_OCC_SCH_w_SB'), 'the standby schedule is still in the data');
  assert.ok(!prototypeSchedules('occupancy').some((s) => /_w_SB/i.test(s.name)), 'but not offered');
  const groups = prototypeProfiles('occupancy');
  const office = groups.find((g) => g.group === 'ASHRAE 90.1-2019 prototype · OfficeMedium');
  assert.ok(office && office.items.length >= 3, 'weekday, Saturday and Sunday profiles');
  assert.ok(groups.some((g) => g.group.startsWith('DOE reference building, 2004 · ')));
  assert.ok(!prototypeProfiles('lighting').some((g) => g.items.some((x) => /OCC/.test(x.key))), 'only the kind asked for');
  const wd = office.items.find((x) => /\(Weekdays\)/.test(x.label));
  const { s, i } = findPrototypeProfile(wd.key);
  const ep = base();
  let n, again;
  edit(ep, (tx) => { n = addPrototypeProfile(tx, s, i, free(ep)); });
  assert.equal(n, 'OfficeMedium BLDG_OCC_SCH_wo_SB · 6–24 h, peak 0.98', 'named by its shape, not its days');
  assert.equal(Number(ep['Schedule:Day:Hourly'][n].hour_10), 0.95, '09:00-10:00');
  edit(ep, (tx) => { again = addPrototypeProfile(tx, s, i, free(ep)); });
  assert.equal(again, n, 'the same profile again: the one there');
  const { isOwn } = await import('../src/model/schedrules.js');
  assert.equal(isOwn(ep, 'Schedule:Day:Hourly', n), false, 'a template');
});
