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
