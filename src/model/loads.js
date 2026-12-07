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
  for (const [zone, { watts, map }] of Object.entries(zones || {})) {
    const list = Object.values(epjson.Lights || {}).filter((o) => zoneOf(o) === zone);
    if (!list.length || !(watts >= 0)) continue;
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

// ----- activity (PLAN.md, Populate into EnergyPlus) -----
// A zone's activity at a schedule value v (the occupancy's 0-2 scale): 0 its Min, 1 its Typical, 2 its
// Max, in a straight line between (W per person; watts: [min, typical, max]). **own**
export function activityAt([mn, ty, mx], v) {
  const f = Math.max(0, Math.min(SCHED_TOP, Number(v) || 0));
  return f <= 1 ? mn + (ty - mn) * f : ty + (mx - ty) * (f - 1);
}
export const ACTIVITY_LIMITS = 'NVV Activity Level';
// Each zone's People given its activity (zones: { zone: { watts: [min, typical, max] (W/person),
// schedule (a 0-2 Schedule:Year or Schedule:Constant), or none: Typical all day } }): a W/person schedule
// of the zone's own (a copy of its schedule through activityAt, "... activity (zone)", or a constant)
// on every People object in the zone, under ScheduleTypeLimits of its own (ActivityLevel). Returns the
// zones set.
export function applyActivity(epjson, zones) {
  const done = [];
  for (const [zone, { watts, schedule }] of Object.entries(zones || {})) {
    const list = Object.values(epjson.People || {}).filter((o) => zoneOf(o) === zone);
    if (!list.length || !watts?.every((w) => w > 0)) continue;
    epjson.ScheduleTypeLimits ||= {};
    epjson.ScheduleTypeLimits[ACTIVITY_LIMITS] ||= { lower_limit_value: 0, upper_limit_value: 2000, numeric_type: 'Continuous', unit_type: 'ActivityLevel' };
    let name;
    if (schedule && epjson['Schedule:Year']?.[schedule]) name = zoneCopy(epjson, schedule, zone, (v) => activityAt(watts, v), { suffix: ' activity', limits: ACTIVITY_LIMITS });
    else {
      const c = epjson['Schedule:Constant']?.[schedule], v = c ? Number(c.hourly_value) || 0 : 1;
      name = `Activity (${zone})`;
      epjson['Schedule:Constant'] ||= {};
      epjson['Schedule:Constant'][name] = { schedule_type_limits_name: ACTIVITY_LIMITS, hourly_value: Math.round(activityAt(watts, v) * 1e3) / 1e3 };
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
// over Max: Max. **own**
export const SCHED_TOP = 2;
export function peopleAt(typical, max, v) {
  const M = max ?? typical, T = Math.min(typical, M), f = Math.max(0, Math.min(SCHED_TOP, v));
  return f <= 1 ? T * f : T + (M - T) * (f - 1);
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
// Each zone's people written for EnergyPlus from its Typical and Max (zones: { zone: { typical, max } },
// in people): a zone whose occupancy schedule stays within 0-1 and whose Typical is under its Max is
// left as it is (its People object is the Typical). Otherwise its People is set by count to its peak
// (the people at the schedule's highest value, or Max where Typical is over it) and given its own copy
// of the schedule, each hour the people then over that peak: EnergyPlus gets the same people each hour,
// by an ordinary 0-1 schedule. Several People objects: the first takes the zone's people, the others
// none. Returns the zones changed.
export function applyOccupancy(epjson, zones) {
  const done = [];
  for (const [zone, { typical, max }] of Object.entries(zones || {})) {
    const list = Object.values(epjson.People || {}).filter((o) => zoneOf(o) === zone);
    if (!list.length || !(typical >= 0)) continue;
    const sched = list[0].number_of_people_schedule_name, top = scheduleTop(epjson, sched) ?? 0, capped = max != null && typical > max;
    if (top <= 1 && !capped) continue;
    // the peak: at the schedule's highest value (above 1), else Max (Typical over it, the schedule a share of it)
    const P = top > 1 ? peopleAt(typical, max, top) : Math.min(typical, max);
    list.forEach((o, i) => {
      o.number_of_people_calculation_method = 'People';
      o.number_of_people = i === 0 ? Math.round(P * 1e4) / 1e4 : 0;
      delete o.people_per_floor_area; delete o.floor_area_per_person;
    });
    if (top > 1) list[0].number_of_people_schedule_name = zoneCopy(epjson, sched, zone, (v) => (P > 0 ? peopleAt(typical, max, v) / P : 0));
    done.push(zone);
  }
  return done;
}
