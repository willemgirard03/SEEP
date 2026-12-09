// The loads drawn, written into a copy of the model for EnergyPlus (PLAN.md, Target and measured):
// a zone with people drawn has its People set to that many people (by count; its schedule, activity
// and the rest kept); with lights drawn, its Lights set to that power (by level). A zone with nothing of
// a kind drawn keeps its target (its settings). Where a zone has several People (or Lights) objects,
// the first takes the whole measured load and the others are set to none, so the zone's total is the
// drawing's. Objects naming a zone list, not the zone, are not changed: the zone keeps its target.
//
// applyMeasured(epjson, measured) -> { people: [zones set], lights: [zones set], kept: [zones whose
//   objects name a list] }; measured: { zone: { people, lights (W) } } (occupancy.js measuredOf).

const zoneOf = (o) => o.zone_or_zonelist_or_space_or_spacelist_name || o.zone_or_space_name || o.zone_name;

export function applyMeasured(epjson, measured) {
  const done = { people: [], lights: [], kept: [] };
  for (const [zone, m] of Object.entries(measured || {})) {
    if (m.people > 0) {
      const list = Object.values(epjson.People || {}).filter((o) => zoneOf(o) === zone);
      if (!list.length) done.kept.push(zone);
      list.forEach((o, i) => {
        o.number_of_people_calculation_method = 'People';
        o.number_of_people = i === 0 ? m.people : 0;
        delete o.people_per_floor_area; delete o.floor_area_per_person;
      });
      if (list.length) done.people.push(zone);
    }
    if (m.lights > 0) {
      const list = Object.values(epjson.Lights || {}).filter((o) => zoneOf(o) === zone);
      if (!list.length) done.kept.push(zone);
      list.forEach((o, i) => {
        o.design_level_calculation_method = 'LightingLevel';
        o.lighting_level = i === 0 ? m.lights : 0;
        delete o.watts_per_zone_floor_area; delete o.watts_per_person;
      });
      if (list.length) done.lights.push(zone);
    }
  }
  done.kept = [...new Set(done.kept)];
  return done;
}

// A zone's lights as drawn (PLAN.md, Populate into EnergyPlus): zones { zone: { watts (the schedule's
// 1.0), map (v -> the fraction lit at schedule value v; switched fittings: rounded to whole ones), or
// null } }. The first Lights object takes the watts by level, the others none; with a map, and a
// Schedule:Year (the tool's own kind), the zone gets its own copy of the schedule through it. Returns
// the zones set.
export function applyLights(epjson, zones) {
  const done = [];
  for (const [zone, { watts, map, spans }] of Object.entries(zones || {})) {
    const list = Object.values(epjson.Lights || {}).filter((o) => zoneOf(o) === zone);
    if (!list.length) continue;
    // through the year by the zone's keyframes: a Lights object for each span, its own watts, on only then
    if (spans?.length > 1 && epjson['Schedule:Year']?.[list[0].schedule_name]) {
      bySpans(epjson, 'Lights', list, zone, spans, (o, s, sched) => {
        o.design_level_calculation_method = 'LightingLevel';
        o.lighting_level = Math.round((s.watts || 0) * 1e3) / 1e3;
        delete o.watts_per_zone_floor_area; delete o.watts_per_person;
        o.schedule_name = spanCopy(epjson, sched, zone, s, (v) => (s.map ? s.map(v) : v));
      });
      done.push(zone);
      continue;
    }
    if (!(watts >= 0)) continue;
    list.forEach((o, i) => {
      o.design_level_calculation_method = 'LightingLevel';
      o.lighting_level = i === 0 ? Math.round(watts * 1e3) / 1e3 : 0;
      delete o.watts_per_zone_floor_area; delete o.watts_per_person;
    });
    const sched = list[0].schedule_name;
    if (map && epjson['Schedule:Year']?.[sched]) list[0].schedule_name = zoneCopy(epjson, sched, zone, map);
    done.push(zone);
  }
  return done;
}

// ----- activity (PLAN.md, Populate into EnergyPlus; Activity by configuration) -----
// A zone's activity at a schedule value v (the occupancy's 0-2 scale): 0 its Min, 1 its Typical, 2 its
// Max, in a straight line between (W per person; watts: [min, typical, max]). **own** (no longer given
// to EnergyPlus: activity is each configuration's, 9 Dec)
export function activityAt([mn, ty, mx], v) {
  const f = Math.max(0, Math.min(SCHED_TOP, Number(v) || 0));
  return f <= 1 ? mn + (ty - mn) * f : ty + (mx - ty) * (f - 1);
}
export const ACTIVITY_LIMITS = 'NVV Activity Level';
// A Schedule:Compact's fields from hourly values (a run of days with the same hours one block)
export function compactHours(v) {
  const r = (x) => Math.round(x * 1000) / 1000, data = [], MD = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const md = (d) => { let m = 0; while (m < 11 && d >= MD[m]) d -= MD[m++]; return `${m + 1}/${d + 1}`; };
  const dayKey = (d) => Array.from({ length: 24 }, (_, h) => r(v[d * 24 + h])).join(',');
  for (let d = 0; d < 365;) {
    const key = dayKey(d);
    let e = d;
    while (e + 1 < 365 && dayKey(e + 1) === key) e++;
    data.push({ field: `Through: ${md(e)}` }, { field: 'For: AllDays' });
    const hs = key.split(',').map(Number);
    for (let h = 0; h < 24; h++) if (h === 23 || hs[h + 1] !== hs[h]) data.push({ field: `Until: ${String(h + 1).padStart(2, '0')}:00` }, { field: hs[h] });
    d = e + 1;
  }
  return data;
}
// Each zone's activity for EnergyPlus: { zone: { watts } } (W per person all year) or { zone: { hours } }
// (8760 W per person, changing at its keyframes: their configurations' activities). Every People object
// of the zone given the one activity schedule; how many people is the occupancy's, apart. Returns the
// zones set.
export function applyActivity(epjson, zones) {
  const done = [];
  for (const [zone, { watts, hours }] of Object.entries(zones || {})) {
    const list = Object.values(epjson.People || {}).filter((o) => zoneOf(o) === zone);
    const vs = hours ? Array.from(hours) : null, one = vs && vs.every((w) => w === vs[0]) ? vs[0] : watts;
    if (!list.length || !(vs ? vs.every((w) => w > 0) : watts > 0)) continue;
    epjson.ScheduleTypeLimits ||= {};
    epjson.ScheduleTypeLimits[ACTIVITY_LIMITS] ||= { lower_limit_value: 0, upper_limit_value: 2000, numeric_type: 'Continuous', unit_type: 'ActivityLevel' };
    const name = `Activity (${zone})`;
    if (one != null) {
      epjson['Schedule:Constant'] ||= {};
      epjson['Schedule:Constant'][name] = { schedule_type_limits_name: ACTIVITY_LIMITS, hourly_value: Math.round(one * 1e3) / 1e3 };
    } else {
      epjson['Schedule:Compact'] ||= {};
      epjson['Schedule:Compact'][name] = { schedule_type_limits_name: ACTIVITY_LIMITS, data: compactHours(vs) };
    }
    for (const o of list) o.activity_level_schedule_name = name;
    done.push(zone);
  }
  return done;
}

// ----- Typical and Max (PLAN.md, Typical and Max) -----
// A zone's people at an occupancy schedule value v (the tool's own scale): 0 to 1 a share of its
// Typical (as EnergyPlus reads a fraction), 1 to 2 the way from Typical to its Max (1.5 halfway), so one
// profile above 1 fills each zone towards its own Max. Max not set: Typical (nothing above it). Typical
// over Max: Max. places (the seats and crowds' places drawn in the zone; 0: none drawn) cap it: the
// schedule says how many come, the places drawn how many the zone holds. **own**
export const SCHED_TOP = 2;
export function peopleAt(typical, max, v, places = 0) {
  const M = max ?? typical, T = Math.min(typical, M), f = Math.max(0, Math.min(SCHED_TOP, v));
  const n = f <= 1 ? T * f : T + (M - T) * (f - 1);
  return places > 0 ? Math.min(n, places) : n;
}
// The highest value a Schedule:Year gives (through its weeks' Schedule:Day:Hourly), or null when it is
// another kind (only the tool's own schedules, always years, can go above 1).
export function scheduleTop(epjson, name) {
  const y = epjson['Schedule:Year']?.[name];
  if (!y) return null;
  let top = 0;
  for (const w of y.schedule_weeks || []) for (const [k, d] of Object.entries(epjson['Schedule:Week:Daily']?.[w.schedule_week_name] || {})) {
    if (!k.endsWith('_schedule_day_name')) continue;
    const o = epjson['Schedule:Day:Hourly']?.[d];
    if (o) for (let h = 1; h <= 24; h++) top = Math.max(top, Number(o[`hour_${h}`]) || 0);
  }
  return top;
}
// A Schedule:Year copied for one zone (its weeks and days too, named "...<suffix> (zone)"), each hour's
// value put through map (limits: another ScheduleTypeLimits for the copy); returns the copy's name.
function zoneCopy(epjson, name, zone, map, { suffix = '', limits = null } = {}) {
  const tag = (n) => `${n}${suffix} (${zone})`, days = new Map();
  epjson['Schedule:Week:Daily'] ||= {};
  epjson['Schedule:Day:Hourly'] ||= {};
  const day = (d) => {
    if (!days.has(d)) {
      const o = structuredClone(epjson['Schedule:Day:Hourly'][d]);
      for (let h = 1; h <= 24; h++) o[`hour_${h}`] = Math.round(map(Number(o[`hour_${h}`]) || 0) * 1e6) / 1e6;
      epjson['Schedule:Day:Hourly'][tag(d)] = o;
      days.set(d, tag(d));
    }
    return days.get(d);
  };
  const y = structuredClone(epjson['Schedule:Year'][name]), weeks = new Map();
  for (const w of y.schedule_weeks || []) {
    const wn = w.schedule_week_name;
    if (!weeks.has(wn)) {
      const o = structuredClone(epjson['Schedule:Week:Daily'][wn]);
      for (const k of Object.keys(o)) if (k.endsWith('_schedule_day_name') && epjson['Schedule:Day:Hourly'][o[k]]) o[k] = day(o[k]);
      epjson['Schedule:Week:Daily'][tag(wn)] = o;
      weeks.set(wn, tag(wn));
    }
    w.schedule_week_name = weeks.get(wn);
  }
  if (limits) { y.schedule_type_limits_name = limits; for (const t of new Set(days.values())) epjson['Schedule:Day:Hourly'][t].schedule_type_limits_name = limits; }
  epjson['Schedule:Year'][tag(name)] = y;
  return tag(name);
}
// ----- through the year by a zone's keyframes (PLAN.md, Zone configurations and keyframes) -----
// spans: [{ from, to }] hours of the year (0-8760; to < from: through the year's end and on from its
// start), each with what the zone holds then. A Schedule:Year can name at most 53 weeks, so the year is
// not one copy: each span has its own object (People, Lights) on its own copy of the schedule, mapped
// within the span and 0 outside it. The zone's first object takes the first span; the others are
// copies of it ("<name> 2"...); any other objects in the zone are set to none. **own**
const MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const doy0 = (m, d) => MDAYS.slice(0, m - 1).reduce((s, n) => s + n, 0) + d - 1;
const mdOf = (d) => { let m = 0; while (m < 11 && d >= MDAYS[m]) d -= MDAYS[m++]; return [m + 1, d + 1]; };
const inSpan = (s, h) => (s.from <= s.to ? h >= s.from && h < s.to : h >= s.from || h < s.to);
function bySpans(epjson, type, list, zone, spans, set) {
  const base = list[0], baseName = Object.keys(epjson[type]).find((n) => epjson[type][n] === base), sched = type === 'People' ? base.number_of_people_schedule_name : base.schedule_name;
  list.slice(1).forEach((o) => { if (type === 'People') { o.number_of_people_calculation_method = 'People'; o.number_of_people = 0; delete o.people_per_floor_area; delete o.floor_area_per_person; } else { o.design_level_calculation_method = 'LightingLevel'; o.lighting_level = 0; delete o.watts_per_zone_floor_area; delete o.watts_per_person; } });
  const proto = structuredClone(base);
  spans.forEach((s, i) => {
    let o = base;
    if (i) { o = structuredClone(proto); let n = `${baseName} ${i + 1}`; while (epjson[type][n]) n += '+'; epjson[type][n] = o; }
    set(o, { ...s, i }, sched);
  });
}
// A Schedule:Year copied for one zone and span s ("<name> <i+1> (zone)"): each hour inside it put
// through map, outside it 0.
function spanCopy(epjson, name, zone, s, map) {
  const D = epjson['Schedule:Day:Hourly'], W = epjson['Schedule:Week:Daily'], y0 = epjson['Schedule:Year'][name];
  const tag = (n, k) => `${n} ${s.i + 1}${k ? ` ${k}` : ''} (${zone})`, made = new Set();
  const day = (dn, k, at) => { const nm = tag(dn, k); if (!made.has(nm)) { const o = structuredClone(D[dn]); for (let h = 1; h <= 24; h++) o[`hour_${h}`] = Math.round(at(h, Number(o[`hour_${h}`]) || 0) * 1e6) / 1e6; D[nm] = o; made.add(nm); } return nm; };
  const week = (wn, k, at) => { const nm = tag(wn, k); if (!made.has(nm)) { const o = structuredClone(W[wn]); for (const f of Object.keys(o)) if (f.endsWith('_schedule_day_name') && D[o[f]]) o[f] = day(o[f], k, at); W[nm] = o; made.add(nm); } return nm; };
  const segs = [];
  for (let d = 0; d < 365; d++) {
    const wn = (y0.schedule_weeks || []).find((w) => d >= doy0(w.start_month, w.start_day) && d <= doy0(w.end_month, w.end_day))?.schedule_week_name;
    if (!wn || !W[wn]) continue;
    const a = inSpan(s, d * 24), all = Array.from({ length: 24 }, (_, h) => inSpan(s, d * 24 + h)).every((x) => x === a);
    const nm = all ? week(wn, a ? 'on' : 'off', (h, v) => (a ? map(v) : 0)) : week(wn, `day ${d + 1}`, (h, v) => (inSpan(s, d * 24 + h - 1) ? map(v) : 0));
    const last = segs[segs.length - 1];
    if (last && last.nm === nm && last.to === d - 1) last.to = d; else segs.push({ nm, from: d, to: d });
  }
  const y = structuredClone(y0);
  y.schedule_weeks = segs.map((g) => { const [sm, sd] = mdOf(g.from), [em, ed] = mdOf(g.to); return { schedule_week_name: g.nm, start_month: sm, start_day: sd, end_month: em, end_day: ed }; });
  epjson['Schedule:Year'][tag(name)] = y;
  return tag(name);
}
// Each zone's people written for EnergyPlus from its Typical, Max and places drawn (zones: { zone:
// { typical, max, places } }, in people; peopleAt): a zone whose occupancy schedule stays within 0-1,
// whose Typical is under its Max and whose places (if any) are never short is left as it is (its People
// object is the Typical). Otherwise its People is set by count to its peak (the people at the
// schedule's highest value, or Max where Typical is over it) and, where the schedule goes above 1 or
// the places cap it, given its own copy of the schedule, each hour the people then over that peak:
// EnergyPlus gets the same people each hour, by an ordinary 0-1 schedule. A schedule that is not a
// Schedule:Year (not the tool's own) can't be copied: its People is held to the places drawn and the
// schedule scales that (right when it is at 1, fewer people below). Several People objects: the first
// takes the zone's people, the others none. Returns the zones changed.
export function applyOccupancy(epjson, zones) {
  const done = [];
  for (const [zone, { typical, max, places = 0, spans }] of Object.entries(zones || {})) {
    const list = Object.values(epjson.People || {}).filter((o) => zoneOf(o) === zone);
    if (!list.length || !(typical >= 0)) continue;
    const sched = list[0].number_of_people_schedule_name, top = scheduleTop(epjson, sched);
    // through the year by the zone's keyframes (their places differ): a People object for each span,
    // set to its peak and on only then
    if (spans?.length > 1 && top != null && new Set(spans.map((s) => s.places)).size > 1) {
      bySpans(epjson, 'People', list, zone, spans, (o, s) => {
        const P = peopleAt(typical, max, top, s.places);
        o.number_of_people_calculation_method = 'People';
        o.number_of_people = Math.round(P * 1e4) / 1e4;
        delete o.people_per_floor_area; delete o.floor_area_per_person;
        o.number_of_people_schedule_name = spanCopy(epjson, sched, zone, s, (v) => (P > 0 ? peopleAt(typical, max, v, s.places) / P : 0));
      });
      done.push(zone);
      continue;
    }
    // copied: above 1, or the places short of the people the schedule brings at its peak
    const copy = top != null && (top > 1 || (places > 0 && peopleAt(typical, max, top) > places + 1e-9));
    // the peak: at the schedule's highest value, else Max (Typical over it, the schedule a share of it;
    // not a Schedule:Year, no more than the places)
    const P = copy ? peopleAt(typical, max, top, places) : Math.min(typical, max ?? typical, top == null && places > 0 ? places : Infinity);
    if (!copy && !(P < typical - 1e-9)) continue;
    list.forEach((o, i) => {
      o.number_of_people_calculation_method = 'People';
      o.number_of_people = i === 0 ? Math.round(P * 1e4) / 1e4 : 0;
      delete o.people_per_floor_area; delete o.floor_area_per_person;
    });
    if (copy) list[0].number_of_people_schedule_name = zoneCopy(epjson, sched, zone, (v) => (P > 0 ? peopleAt(typical, max, v, places) / P : 0));
    done.push(zone);
  }
  widenLimits(epjson);
  return done;
}
// The tool's 0-2 schedules (a profile above 1: towards Max) kept in the model as they are, though no
// People uses them any more (each zone has its 0-1 copy): EnergyPlus checks every schedule against its
// ScheduleTypeLimits, so one above 1 under Fraction stops the run. Such a Schedule:Year and its days
// are put under limits of their own, 0 to SCHED_TOP. **own**
export const SCHED_LIMITS = 'NVV Schedule 0-2';
export function widenLimits(epjson) {
  const days = epjson['Schedule:Day:Hourly'] || {}, weeks = epjson['Schedule:Week:Daily'] || {};
  for (const [name, y] of Object.entries(epjson['Schedule:Year'] || {})) {
    if (!((scheduleTop(epjson, name) ?? 0) > 1)) continue;
    const lim = epjson.ScheduleTypeLimits?.[y.schedule_type_limits_name];
    if (lim && !(Number(lim.upper_limit_value) < SCHED_TOP)) continue; // limits that already allow it
    epjson.ScheduleTypeLimits ||= {};
    epjson.ScheduleTypeLimits[SCHED_LIMITS] ||= { lower_limit_value: 0, upper_limit_value: SCHED_TOP, numeric_type: 'Continuous' };
    if (y.schedule_type_limits_name) y.schedule_type_limits_name = SCHED_LIMITS;
    for (const w of y.schedule_weeks || []) for (const [k, d] of Object.entries(weeks[w.schedule_week_name] || {})) {
      if (k.endsWith('_schedule_day_name') && days[d]?.schedule_type_limits_name) days[d].schedule_type_limits_name = SCHED_LIMITS;
    }
  }
}
