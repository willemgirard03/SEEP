// The schedules of DOE's model buildings - the ASHRAE 90.1-2019 prototypes and the 2004 commercial
// reference buildings (prototype-schedules.js: read from EnergyPlus's example files) - offered in the
// schedule pickers by set and building, and brought into a model as a template: a
// Schedule:Year written from calendars (schedrules.js) whose default is the profile on most days and
// whose other calendars give the rest their days, period by period, with a day profile for each. Its
// holidays' profile is not carried (the model's holidays are its own). Their day profiles are offered on
// their own too, in a calendar's Profile list, and brought in the same way (addPrototypeProfile).
//
// The occupied-standby versions of the 90.1-2019 occupancy schedules (_w_SB: some working hours empty,
// for a room whose ventilation drops when sensors find it empty) are kept in the data but not offered:
// with no system to set back, they would only empty the room.

import PROTOTYPES from './prototype-schedules.js';
import { writeRules, YEAR_DAYS, profileShape } from './schedrules.js';
import { dayOfYear } from './schedules.js';

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
// the sets, in the order offered: a label for the lists, and a short one for names in a model
export const SETS = { ashrae2019: ['ASHRAE 90.1-2019 prototype', '90.1-2019'], doe2004: ['DOE reference building, 2004', 'DOE 2004'] };
export const shown = (s) => !/_w_SB/i.test(s.name);
export const prototypeSchedules = (kind) => PROTOTYPES.filter((s) => s.kind === kind && shown(s));
export const findPrototype = (set, building, name) => PROTOTYPES.find((s) => s.set === set && s.building === building && s.name === name) || null;
// its name in a model (as ClimateStudio names them: the building, then the schedule), with its set
export const prototypeName = (s) => `${s.building} ${s.name} (${SETS[s.set][1]})`;
// a word for what it is, where its name alone does not say
export const prototypeNote = (s) => (/_w_SB/i.test(s.name) ? 'with standby: some working hours empty, for a room with occupant sensors' : /_wo_SB/i.test(s.name) ? 'without standby: the usual one' : '');

const hours = (v) => Object.fromEntries(v.map((x, h) => [`hour_${h + 1}`, x]));
const shapeOf = (v) => profileShape(hours(v));
const dayWord = (ks) => {
  const s = new Set(ks);
  if (s.size === 7) return 'Every day';
  if (s.size === 5 && !s.has('saturday') && !s.has('sunday')) return 'Weekdays';
  if (s.size === 2 && s.has('saturday') && s.has('sunday')) return 'Weekends';
  if (s.size === 1) { const k = [...s][0]; return `${k[0].toUpperCase()}${k.slice(1)}s`; }
  return WEEKDAYS.filter((k) => s.has(k)).map((k) => k[0].toUpperCase() + k.slice(1, 3)).join(', ');
};

// The schedule brought into the model (once: a schedule of its name already there is used), its name
// returned. tx: an edit transaction; freeName(types, name) -> a name not yet used.
export function addPrototype(tx, s, freeName) {
  const ep = tx.epjson, name = s.modelName || prototypeName(s); // modelName: a library schedule's own
  if (ep['Schedule:Year']?.[name]) return name;
  if (!ep.ScheduleTypeLimits?.[s.limits]) Object.assign(tx.get('ScheduleTypeLimits', s.limits, true), { lower_limit_value: 0, upper_limit_value: 1, numeric_type: 'Continuous' });
  // each period's days, and the days each profile has over the year
  let from = 0;
  const periods = s.periods.map((p) => { const to = Math.min(YEAR_DAYS - 1, dayOfYear(p.to[0], p.to[1])), q = { from, to, days: p.days }; from = to + 1; return q; });
  const count = new Map();
  for (const p of periods) for (const k of WEEKDAYS) count.set(p.days[k], (count.get(p.days[k]) || 0) + (p.to - p.from + 1) / 7);
  const def = [...count].sort((a, b) => b[1] - a[1])[0][0];
  // the profiles, named by their shape (the days using them are the calendars' business)
  const names = new Map();
  const profile = (i) => { if (!names.has(i)) names.set(i, dayProfile(tx, s, i, freeName)); return names.get(i); };
  const defDays = WEEKDAYS.filter((k) => periods.some((p) => p.days[k] === def));
  profile(def);
  const rules = [];
  periods.forEach((p, pi) => {
    const by = new Map();
    for (const k of WEEKDAYS) if (p.days[k] !== def) (by.get(p.days[k]) || by.set(p.days[k], []).get(p.days[k])).push(k);
    for (const [i, ks] of by) {
      const prev = rules.find((r) => r.idx === i && r.to + 1 === p.from && r.days.join() === ks.join());
      if (prev) prev.to = p.to;
      else rules.push({ id: `p${pi}.${i}`, idx: i, profile: profile(i), repeats: true, days: ks, every: 1, from: p.from, to: p.to });
    }
  });
  Object.assign(tx.get('Schedule:Year', name, true), { schedule_type_limits_name: s.limits, schedule_weeks: [] });
  writeRules(tx, name, { def: names.get(def), defName: dayWord(defDays), rules: rules.map(({ idx, ...r }) => ({ ...r, name: dayWord(r.days) })) }, freeName);
  return name;
}

// A day profile of a library schedule in the model (a template), its name returned: "<building>
// <schedule> | <shape>"; one of that name with the same hours already there is used.
const same = (o, v) => v.every((x, h) => Number(o?.[`hour_${h + 1}`]) === x);
function dayProfile(tx, s, i, freeName) {
  const ep = tx.epjson, v = s.profiles[i], base = `${s.modelName || `${s.building} ${s.name}`} | ${shapeOf(v)}`;
  for (let k = 1; k < 50; k++) {
    const n = k === 1 ? base : `${base} ${k}`, o = ep['Schedule:Day:Hourly']?.[n];
    if (!o) break;
    if (same(o, v)) return n;
  }
  if (!ep.ScheduleTypeLimits?.[s.limits]) Object.assign(tx.get('ScheduleTypeLimits', s.limits, true), { lower_limit_value: 0, upper_limit_value: 1, numeric_type: 'Continuous' });
  const n = freeName(['Schedule:Day:Hourly'], base);
  Object.assign(tx.get('Schedule:Day:Hourly', n, true), { schedule_type_limits_name: s.limits, interpolate_to_timestep: 'No', ...hours(v) });
  return n;
}
export const addPrototypeProfile = (tx, s, i, freeName) => dayProfile(tx, s, i, freeName);

// The library's day profiles of a kind, for a calendar's Profile list, grouped by set and building:
// [{ group, items: [{ key ("set|building|schedule|index"), label ("<schedule> | <shape>, <days>") }] }].
// A profile two schedules of a building share is offered once; one used only on holidays is left out.
export function prototypeProfiles(kind) {
  const groups = new Map();
  for (const s of prototypeSchedules(kind)) {
    const g = `${SETS[s.set][0]} | ${s.building}`;
    if (!groups.has(g)) groups.set(g, { group: g, items: [], seen: new Set() });
    const G = groups.get(g);
    s.profiles.forEach((v, i) => {
      const ks = WEEKDAYS.filter((k) => s.periods.some((p) => p.days[k] === i));
      if (!ks.length || G.seen.has(v.join())) return;
      G.seen.add(v.join());
      G.items.push({ key: `${s.set}|${s.building}|${s.name}|${i}`, label: `${s.name} | ${shapeOf(v)} (${dayWord(ks)})` });
    });
  }
  return [...groups.values()].filter((G) => G.items.length).map(({ group, items }) => ({ group, items }));
}
// The schedule and profile index a key names, or null
export function findPrototypeProfile(key) {
  const [set, building, name, i] = String(key).split('|'), s = findPrototype(set, building, name);
  return s && s.profiles[Number(i)] ? { s, i: Number(i) } : null;
}
