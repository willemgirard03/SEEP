// An occupancy schedule as the tool's own rules (PLAN.md, Occupancy schedule editor, stage 2), turned
// into EnergyPlus's Schedule:Year -> Schedule:Week:Daily -> Schedule:Day:Hourly, and read back from them.
//
// A ruleset is { rules: [rule, ...] (the first wins where they overlap), def (a Schedule:Day:Hourly
// name: the profile on any date no rule takes) }. A rule names a day profile (a Schedule:Day:Hourly) and
// either repeats - { repeats: true, days: [weekday keys], every (weeks, counted from the week its first
// date falls in: that week is always on), from, to (days of the year, 0-based; to < from runs across
// the new year) } - or is an event on dates of its own - { repeats: false, dates: [[a, b], ...] (runs of
// days, inclusive) }. Each has an id.
//
// The year has 365 days and starts on weekday wd0 (0 = Sunday), as EnergyPlus counts them from the
// RunPeriod's start day. Dates EnergyPlus treats as special (RunPeriodControl:SpecialDays: holidays and
// custom days) take a period of their own whose every day slot names that date's profile, so the run
// matches the rules whatever the week's holiday slot would have said.
//
// The ruleset is kept in the model as the tool's own object (NVV:ScheduleRules, named as the schedule),
// taken out of what EnergyPlus reads (export-epjson.js stripToolData), so that it undoes with the model.

import { WEEK_KEYS, dayOfYear, dateOfDay, dateDay, startWeekday } from './schedules.js';

export const YEAR_DAYS = 365;
export const RULES_TYPE = 'NVV:ScheduleRules';
const WEEKDAYS = WEEK_KEYS.slice(0, 7);
const OTHER_SLOTS = ['holiday', 'summerdesignday', 'winterdesignday', 'customday1', 'customday2'];

export const weekdayKey = (d, wd0) => WEEKDAYS[(wd0 + d) % 7];
const inRange = (d, from, to) => (from <= to ? d >= from && d <= to : d >= from || d <= to);

// Whether a rule takes a day of the year (ignoring the rules above it).
export function applies(rule, d, wd0) {
  if (!rule.repeats) return (rule.dates || []).some(([a, b]) => d >= a && d <= b);
  if (!inRange(d, rule.from, rule.to) || !(rule.days || []).includes(weekdayKey(d, wd0))) return false;
  const every = Math.max(1, Math.round(rule.every || 1));
  if (every === 1) return true;
  // weeks run Sunday to Saturday; the week of its first date is an "on" week
  const dd = d < rule.from ? d + YEAR_DAYS : d;
  return (Math.floor((dd + wd0) / 7) - Math.floor((rule.from + wd0) / 7)) % every === 0;
}
// The index of the rule that takes a day (-1: the default profile).
export const winnerOf = (rs, d, wd0) => rs.rules.findIndex((r) => applies(r, d, wd0));
// Each day's profile, the year through.
export function profilesByDay(rs, wd0) {
  return Array.from({ length: YEAR_DAYS }, (_, d) => { const i = winnerOf(rs, d, wd0); return i < 0 ? rs.def : rs.rules[i].profile; });
}
// For each rule: the days it would take on its own, and those it does take (not covered by a rule above).
export function coverage(rs, wd0) {
  const out = rs.rules.map(() => ({ applies: 0, wins: 0 }));
  for (let d = 0; d < YEAR_DAYS; d++) {
    let won = false;
    rs.rules.forEach((r, i) => { if (applies(r, d, wd0)) { out[i].applies++; if (!won) { out[i].wins++; won = true; } } });
  }
  return out;
}

// The year cut into periods, each naming a profile for every day slot: consecutive days are one period
// while each weekday keeps one profile; a special day is a period of its own. Slots a period never
// meets take a neighbour's (so fewer distinct weeks), else the default. Periods alike side by side are
// one. Returns [{ from, to, map: { slot: profile } }].
export function compile(rs, wd0, special = new Set()) {
  const p = profilesByDay(rs, wd0), periods = [];
  let cur = null;
  for (let d = 0; d < YEAR_DAYS; d++) {
    const wd = weekdayKey(d, wd0);
    if (special.has(d)) {
      if (cur) periods.push(cur);
      periods.push({ from: d, to: d, map: Object.fromEntries([...WEEK_KEYS, ...OTHER_SLOTS.slice(1)].map((k) => [k, p[d]])), special: true });
      cur = null;
      continue;
    }
    if (cur && cur.map[wd] !== undefined && cur.map[wd] !== p[d]) { periods.push(cur); cur = null; }
    if (!cur) cur = { from: d, to: d, map: {} };
    cur.map[wd] = p[d]; cur.to = d;
  }
  if (cur) periods.push(cur);
  periods.forEach((q, i) => {
    if (q.special) return;
    for (const k of WEEKDAYS) {
      if (q.map[k] !== undefined) continue;
      const near = [periods[i - 1], periods[i + 1]].find((x) => x && !x.special && x.map[k] !== undefined);
      q.map[k] = near ? near.map[k] : rs.def;
    }
    for (const k of OTHER_SLOTS) q.map[k] = rs.def;
  });
  const same = (a, b) => [...WEEK_KEYS, ...OTHER_SLOTS.slice(1)].every((k) => a.map[k] === b.map[k]);
  const out = [];
  for (const q of periods) { const last = out[out.length - 1]; if (last && !last.special && !q.special && same(last, q)) last.to = q.to; else out.push({ ...q }); }
  return out.map(({ from, to, map }) => ({ from, to, map }));
}

// The days EnergyPlus treats as special (RunPeriodControl:SpecialDays), with the slot each uses.
export function specialDays(epjson) {
  const out = new Map(), first = startWeekday(epjson);
  for (const o of Object.values(epjson['RunPeriodControl:SpecialDays'] || {})) {
    const d0 = dateDay(o.start_date, first);
    if (d0 === null) continue;
    const slot = { Holiday: 'holiday', CustomDay1: 'customday1', CustomDay2: 'customday2', SummerDesignDay: 'summerdesignday', WinterDesignDay: 'winterdesignday' }[o.special_day_type] || 'holiday';
    for (let i = 0; i < Math.max(1, o.duration || 1); i++) if (d0 + i < YEAR_DAYS) out.set(d0 + i, slot);
  }
  return out;
}

let seq = 0;
const nextId = () => `r${Date.now().toString(36)}${(seq++).toString(36)}`;

// A Schedule:Year read as rules (null where it is not one of hourly day profiles): one repeating rule
// per profile in each of its periods (the weekdays naming it), runs of the same rule joined; the
// profile on most days the default (its rules dropped: they fall through to it); special days whose
// slot names another profile than their weekday's, events above.
export function readRules(epjson, name) {
  const y = epjson['Schedule:Year']?.[name], days = epjson['Schedule:Day:Hourly'] || {}, weeks = epjson['Schedule:Week:Daily'] || {};
  if (!y?.schedule_weeks?.length) return null;
  const wd0 = startWeekday(epjson), rep = [], periodOf = [];
  for (const w of y.schedule_weeks) {
    const week = weeks[w.schedule_week_name];
    if (!week) return null;
    const from = dayOfYear(w.start_month, w.start_day), to = dayOfYear(w.end_month, w.end_day), by = new Map();
    for (const k of WEEKDAYS) {
      const prof = week[`${k}_schedule_day_name`];
      if (!days[prof]) return null;
      (by.get(prof) || by.set(prof, []).get(prof)).push(k);
    }
    // ids from where each came, so the same objects read again give the same ids
    for (const [profile, ks] of by) rep.push({ id: `p${rep.length}`, profile, repeats: true, days: ks, every: 1, from, to });
    for (let d = from; d <= to; d++) periodOf[d] = week;
  }
  // the profile on most days
  const count = new Map();
  for (let d = 0; d < YEAR_DAYS; d++) { const week = periodOf[d]; if (!week) continue; const prof = week[`${weekdayKey(d, wd0)}_schedule_day_name`]; count.set(prof, (count.get(prof) || 0) + 1); }
  const def = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!def) return null;
  // the same profile on the same weekdays in periods side by side: one rule
  const kept = [];
  for (const r of rep.filter((x) => x.profile !== def).sort((a, b) => a.from - b.from)) {
    const prev = kept.find((x) => x.profile === r.profile && x.to + 1 === r.from && x.days.join() === r.days.join());
    if (prev) prev.to = r.to; else kept.push(r);
  }
  // special days: an event where their slot's profile differs from their weekday's
  const events = new Map();
  for (const [d, slot] of specialDays(epjson)) {
    const week = periodOf[d];
    if (!week) continue;
    const prof = week[`${slot}_schedule_day_name`];
    if (!days[prof] || prof === week[`${weekdayKey(d, wd0)}_schedule_day_name`]) continue;
    (events.get(prof) || events.set(prof, []).get(prof)).push(d);
  }
  const ev = [...events].map(([profile, ds], k) => ({ id: `e${k}`, profile, repeats: false, dates: runsOf(ds) }));
  return { rules: [...ev, ...kept], def };
}
// days as runs [[a, b], ...]
export function runsOf(ds) {
  const out = [];
  for (const d of [...new Set(ds)].sort((a, b) => a - b)) { const last = out[out.length - 1]; if (last && d === last[1] + 1) last[1] = d; else out.push([d, d]); }
  return out;
}
// A new rule's id
export const ruleId = nextId;

// A ruleset written to the model as the schedule's EnergyPlus objects and kept as the tool's own object:
// its periods and their weeks (one per distinct set of slots), the week schedules only it used taken
// out first. tx: an edit transaction (edit.js); freeName(types, name) -> a name not yet used.
export function writeRules(tx, name, rs, freeName) {
  const ep = tx.epjson, y = tx.get('Schedule:Year', name), wd0 = startWeekday(ep);
  const periods = compile(rs, wd0, new Set(specialDays(ep).keys()));
  const others = Object.entries(ep['Schedule:Year'] || {}).filter(([n]) => n !== name);
  for (const w of new Set((y.schedule_weeks || []).map((x) => x.schedule_week_name))) {
    if (!others.some(([, o]) => (o.schedule_weeks || []).some((x) => x.schedule_week_name === w)) && ep['Schedule:Week:Daily']?.[w]) tx.remove('Schedule:Week:Daily', w);
  }
  const weeks = new Map();
  const weekFor = (map) => {
    const key = JSON.stringify(map);
    if (!weeks.has(key)) {
      const n = freeName(['Schedule:Week:Daily'], `${name} week ${weeks.size + 1}`);
      Object.assign(tx.get('Schedule:Week:Daily', n, true), Object.fromEntries(Object.entries(map).map(([k, v]) => [`${k}_schedule_day_name`, v])));
      weeks.set(key, n);
    }
    return weeks.get(key);
  };
  y.schedule_weeks = periods.map((q) => {
    const [sm, sd] = dateOfDay(q.from), [em, ed] = dateOfDay(q.to);
    return { schedule_week_name: weekFor(q.map), start_month: sm, start_day: sd, end_month: em, end_day: ed };
  });
  const keep = tx.get(RULES_TYPE, name, true);
  for (const k of Object.keys(keep)) delete keep[k];
  Object.assign(keep, structuredClone(rs));
}
// The schedule's rules: as kept, else read from its EnergyPlus objects (null where it cannot be read).
export function rulesOf(epjson, name) {
  const kept = epjson[RULES_TYPE]?.[name];
  return kept?.rules && kept.def ? structuredClone(kept) : readRules(epjson, name);
}

// The calendar year the schedules are set out on (the tool's own object NVV:Calendar): the weekdays
// are that year's, written into every RunPeriod's start day so EnergyPlus counts them alike. A typical
// weather year (months from different years) has none of its own; without one chosen, the latest year
// up to now whose 1 January falls on the RunPeriod's start day (not a leap year). EnergyPlus's year has
// 365 days: in a leap year, 29 February is left out.
export const CAL_TYPE = 'NVV:Calendar';
export const jan1Weekday = (year) => new Date(Date.UTC(year, 0, 1)).getUTCDay();
export const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export function calendarYear(epjson, now = new Date().getFullYear()) {
  const kept = epjson[CAL_TYPE]?.Calendar?.year;
  if (Number.isInteger(kept)) return kept;
  const wd0 = startWeekday(epjson);
  for (let y = now; y > now - 40; y--) if (jan1Weekday(y) === wd0 && !isLeap(y)) return y;
  return now;
}
// The year changed: kept, every RunPeriod starting on its 1 January's weekday, and every schedule kept
// as rules written again (its events stay on their dates; its weekdays move with the year).
export function setCalendarYear(tx, year, freeName) {
  tx.get(CAL_TYPE, 'Calendar', true).year = year;
  const wd = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][jan1Weekday(year)];
  for (const n of Object.keys(tx.epjson.RunPeriod || {})) tx.get('RunPeriod', n).day_of_week_for_start_day = wd;
  for (const [n, rs] of Object.entries(tx.epjson[RULES_TYPE] || {})) if (tx.epjson['Schedule:Year']?.[n] && rs?.rules) writeRules(tx, n, structuredClone(rs), freeName);
}

// The schedules people, lights and equipment follow (and those the tool keeps as calendars): the ones
// the schedule editor offers. ClimateStudio's own system schedules (outdoor CO2 day by day, each zone's
// heating, cooling and ventilation availability) are not among them.
export function loadSchedules(epjson) {
  return new Set([
    ...Object.values(epjson.People || {}).map((o) => o.number_of_people_schedule_name),
    ...Object.values(epjson.Lights || {}).map((o) => o.schedule_name),
    ...Object.values(epjson.ElectricEquipment || {}).map((o) => o.schedule_name),
    ...Object.keys(epjson[RULES_TYPE] || {}),
  ].filter((n) => n && epjson['Schedule:Year']?.[n]));
}
// The day profiles those schedules use: the ones a calendar is offered.
export function loadProfiles(epjson) {
  const out = new Set();
  for (const n of loadSchedules(epjson)) {
    for (const w of epjson['Schedule:Year'][n].schedule_weeks || []) {
      for (const [k, v] of Object.entries(epjson['Schedule:Week:Daily']?.[w.schedule_week_name] || {})) if (k.endsWith('_schedule_day_name') && epjson['Schedule:Day:Hourly']?.[v]) out.add(v);
    }
  }
  return out;
}

// Day profiles (Schedule:Day:Hourly) given readable names where they have none: ClimateStudio names its
// yearly schedules ("OfficeMedium BLDG_OCC_SCH") but each day profile by a random id. Such a profile is
// called by the first yearly schedule using it (those of people, lights and equipment first) and its
// shape - the hours it is on and its peak ("... · 6–24 h, peak 0.95"; "... · off") - not by the days
// using it, which are its calendars' business. Returns Map name -> label (a profile with a name of its
// own: its name).
const RANDOM_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const unnamed = (name) => RANDOM_ID.test(String(name));
export function profileShape(o) {
  const v = Array.from({ length: 24 }, (_, h) => Number(o?.[`hour_${h + 1}`]) || 0), on = v.map((x, h) => (x > 0 ? h : -1)).filter((h) => h >= 0);
  if (!on.length) return 'off';
  const peak = Math.max(...v), r = (x) => String(+x.toFixed(2));
  return `${on[0]}–${on[on.length - 1] + 1} h, peak ${r(peak)}`;
}
export function profileLabels(epjson) {
  const out = new Map(), owner = new Map(), load = loadSchedules(epjson);
  const years = Object.entries(epjson['Schedule:Year'] || {}).sort(([a], [b]) => (load.has(b) ? 1 : 0) - (load.has(a) ? 1 : 0));
  for (const [yn, y] of years) {
    for (const w of y.schedule_weeks || []) {
      for (const [k, p] of Object.entries(epjson['Schedule:Week:Daily']?.[w.schedule_week_name] || {})) if (k.endsWith('_schedule_day_name') && !owner.has(p)) owner.set(p, yn);
    }
  }
  const used = new Set();
  for (const [n, o] of Object.entries(epjson['Schedule:Day:Hourly'] || {})) {
    if (!unnamed(n)) { out.set(n, n); continue; }
    const base = `${owner.get(n) || 'Profile'} · ${profileShape(o)}`;
    let label = base, i = 2;
    while (used.has(label) || (epjson['Schedule:Day:Hourly'][label] && label !== n)) label = `${base} (${i++})`;
    used.add(label); out.set(n, label);
  }
  return out;
}
// Schedules and profiles made in the tool (New, Duplicate, Copy, and the copies an edit makes) are its own
// (NVV:Own, named "type|name"); any other - from the model, ClimateStudio or a library - is a template,
// kept as it is: an edit to one is made to a copy of it, with a suffix.
export const OWN_TYPE = 'NVV:Own';
export const isOwn = (epjson, type, name) => !!epjson[OWN_TYPE]?.[`${type}|${name}`];
export function markOwn(tx, type, name) { tx.get(OWN_TYPE, `${type}|${name}`, true).own = true; }

// A day profile renamed everywhere it is named: the week schedules, and the calendars kept as the tool's own.
export function renameProfile(tx, from, to) {
  const ep = tx.epjson;
  to = String(to).trim();
  if (!to || to === from) return from;
  if (ep['Schedule:Day:Hourly']?.[to]) throw new Error(`There is already a day profile ${to}.`);
  Object.assign(tx.get('Schedule:Day:Hourly', to, true), structuredClone(ep['Schedule:Day:Hourly'][from]));
  tx.remove('Schedule:Day:Hourly', from);
  if (isOwn(ep, 'Schedule:Day:Hourly', from)) { tx.remove(OWN_TYPE, `Schedule:Day:Hourly|${from}`); markOwn(tx, 'Schedule:Day:Hourly', to); }
  for (const [n, w] of Object.entries(ep['Schedule:Week:Daily'] || {})) for (const [k, v] of Object.entries(w)) if (k.endsWith('_schedule_day_name') && v === from) tx.get('Schedule:Week:Daily', n)[k] = to;
  for (const [n, rs] of Object.entries(ep[RULES_TYPE] || {})) {
    if (rs.def !== from && !(rs.rules || []).some((r) => r.profile === from)) continue;
    const o = tx.get(RULES_TYPE, n);
    if (o.def === from) o.def = to;
    for (const r of o.rules || []) if (r.profile === from) r.profile = to;
  }
  return to;
}
