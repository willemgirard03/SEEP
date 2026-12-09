// Turns an imported model into its EnergyPlus airflow network variant (AirflowNetwork objects),
// so EnergyPlus computes flow between zones as well as with outdoors. This is the reference the
// tool's own network solver is checked against (PLAN.md, EnergyPlus foundation).
//
// The settings follow ClimateStudio's simple airflow where the two overlap:
// - each exterior window is a simple opening with discharge coefficient 0.6, open over
//   (opening area / glazing area) of its area, the operable fraction ClimateStudio used;
// - a zone's windows open when the zone is above 25 degC and warmer than outdoors, and only in
//   hours ClimateStudio's availability schedule allows (it already applies the outdoor limits);
// - wind pressure coefficients come from EnergyPlus's surface-averaged formula for the building's
//   footprint, as ClimateStudio's network mode does by default.
// Leakage replaces the constant infiltration: every exterior and interzone surface has a crack
// sized by its area, and every window a crack along its edges when closed.
// Interior doors added by the tool (interior-doors.js) are written as door pairs and are always open.

import { area, fromBuilding } from './geometry.js';
import { interiorDoors } from './interior-doors.js';
import { outdoorAirSpec } from './edit.js';
import { compactHours } from './loads.js';
export { compactHours };

export const NETWORK_DEFAULTS = {
  dischargeCoefficient: 0.6,
  ventSetpoint: 25, // degC
  // Leakage as volume flow at 50 Pa, the blower-door figure: m3/h per m2 of surface, per m of window edge.
  surfaceLeakage50: 1.0,
  windowLeakage50: 0.5,
  // A closed interior door leaks like a gap of about 1 cm under it: about 180 m3/h at 50 Pa for a
  // 0.9 x 2.1 m door, 30 m3/h per m of its edge.
  doorLeakage50: 30,
  flowExponent: 0.65,
  doors: true, // add interior doors between rooms and circulation
  // System-less buildings (PLAN.md, Designing with people, section 8): no ideal-loads units, fresh air
  // by windows (and doors of rooms without windows) opened by CO2 and by the area-rate tracer, and an
  // exhaust fan in toilets. false keeps the model's own systems.
  systemLess: true,
};

// Fresh-air control, all the tool's own choices (METHODS.md):
// - a window starts to open co2Band ppm below a room's CO2 limit and is fully open at it, so a room that
//   can reach its limit holds below it (ASHRAE's rates are minimums);
// - likewise from areaBand below the area-rate tracer's limit of 1 (1 = the room receives exactly
//   Ra x floor area of outdoor air, in steady state);
// - toilets (by name) get `exhaust` m3/s of continuous exhaust, an editable figure until ASHRAE 62.1
//   Table 6.5 is to hand; a toilet with no outside wall or roof cannot have one in the network (it would
//   need a duct) and is listed instead;
// - rooms without ASHRAE rates in the model take office space's (rp 2.5 L/s per person, ra 0.3 L/s per
//   m2, ASHRAE 62.1-2013 Table 6.2.2.1).
export const FRESH_AIR = { co2Band: 200, areaBand: 0.3, exhaust: 0.025, rp: 2.5, ra: 0.3 };
export const isToilet = (name) => /toilet|\bwc\b|washroom|restroom|lavator|bath|shower/i.test(name);

// Each zone's fresh-air targets: ASHRAE 62.1 rates from the model's DesignSpecification:OutdoorAir
// (its ideal loads unit's, else its Sizing:Zone's, as ClimateStudio writes them, and as a space use
// template sets them: edit.js outdoorAirSpec), else office space's; the design head count from
// its People; each person's CO2 (m3/s, EnergyPlus's 3.82e-8 m3/s per W of activity); and the CO2 rise
// at which the room receives exactly Rp x people + Ra x area in steady state: dC = people x G / that
// flow (a mass balance). schedule: when the room counts as occupied (its People schedule, else the
// building's: the schedule of the zone with the most people).
export function freshAirTargets(model) {
  const ep = model.epjson, specs = ep['DesignSpecification:OutdoorAir'] || {};
  const specOf = {};
  for (const z of Object.keys(model.zones)) { const n = outdoorAirSpec(ep, z); if (n) specOf[z] = specs[n]; }
  const out = {};
  let main = null;
  for (const z of Object.values(model.zones)) {
    const area = z.floorArea.value, sp = specOf[z.name];
    const rp = sp ? (sp.outdoor_air_flow_per_person ?? 0) * 1000 : FRESH_AIR.rp, ra = sp ? (sp.outdoor_air_flow_per_zone_floor_area ?? 0) * 1000 : FRESH_AIR.ra;
    const people = z.people ? z.people.density.value * area : 0;
    const g = z.people ? (z.people.activityLevel?.value ?? 120) * z.people.co2GenerationRate.value : 0;
    const flow = (rp * people + ra * area) / 1000;
    out[z.name] = { rp, ra, area, people, co2PerPerson: g, dC: people > 0 && flow > 0 ? (people * g / flow) * 1e6 : null, schedule: people > 0 ? z.people.schedule : null, fromModel: !!sp };
    if (people > 0 && (!main || people > out[main].people)) main = z.name;
  }
  for (const t of Object.values(out)) if (!t.schedule && main) t.schedule = out[main].schedule;
  return out;
}

// Toilets' exhaust: { [zone]: { flow (m3/s), surface: the outside wall or roof it leaves through, or
// null when the zone has none } }.
export function exhaustOf(model, flow = FRESH_AIR.exhaust) {
  const out = {};
  for (const z of Object.values(model.zones)) {
    if (!isToilet(z.name)) continue;
    const outside = z.surfaces.map((n) => model.surfaces[n]).filter((s) => s?.boundary === 'Outdoors');
    const pick = outside.find((s) => /roof/i.test(s.surfaceType)) || outside[0];
    out[z.name] = { flow, surface: pick ? pick.name : null };
  }
  return out;
}

const RHO = 1.2041; // kg/m3, air at 20 degC
// Mass flow coefficient at 1 Pa (kg/s/Pa^n) from a volume flow at 50 Pa (m3/h).
export const coefficient = (q50, n) => (RHO * q50) / 3600 / 50 ** n;

// Long axis of the footprint: the smallest rectangle around all surface corners in plan, tried at
// every degree. Returns its azimuth (degrees clockwise from north, 0-180) and short/long side ratio.
export function footprintAxis(model) {
  const pts = Object.values(model.surfaces).flatMap((s) => s.vertices);
  let best = null;
  for (let deg = 0; deg < 90; deg++) {
    const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    const u = pts.map(([x, y]) => x * c + y * s), v = pts.map(([x, y]) => -x * s + y * c);
    const w = Math.max(...u) - Math.min(...u), h = Math.max(...v) - Math.min(...v);
    if (!best || w * h < best.area - 1e-9) best = { area: w * h, deg, w, h };
  }
  // The u axis points along (cos a, sin a) in model x, y; its azimuth from north is 90 - a.
  const along = best.w >= best.h ? 90 - best.deg : -best.deg;
  const azimuth = (((along + model.site.northAxis) % 180) + 180) % 180;
  return { azimuth, ratio: Math.min(best.w, best.h) / Math.max(best.w, best.h) };
}


// The network's elements, shared by the EnergyPlus export and the tool's own solver so both use the
// same inputs. Each link joins the zone of its surface ("from") to the adjacent zone or, when "to"
// is null, to outdoors; flow from "from" to "to" is positive, as in EnergyPlus.
//   crack:   coefficient (kg/s at 1 Pa, reference conditions) and exponent
//   opening: a window or door; open over openFactor of its width, or a crack along its edges when closed.
//            control: 'zone' (follows the zone's venting control), 'open' (always) or 'closed' (never).
// options.states: { [opening name]: true (open) | false (closed) } overrides an opening's control.
// options.openFactors: { [window name]: fraction } overrides how far a window opens (its sash's limit).
// options.sashes: { [window name]: { type, angle } }: hoppers and awnings are written as EnergyPlus's
//   horizontally pivoted detailed openings, pivoting at their bottom or top, opened to `angle` degrees
//   (their opening factor is angle / 90); other windows stay simple openings.
export function networkElements(model, options = {}) {
  const o = { ...NETWORK_DEFAULTS, ...options };
  // A model that has its own airflow network (ClimateStudio's AirflowNetwork mode, or the tool's own
  // export) is solved with it: its cracks, openings and wind-pressure set-up, not the tool's defaults.
  const own = options.own !== false && modelNetwork(model, o);
  if (own) return own;
  const links = [];
  for (const s of Object.values(model.surfaces)) {
    const interzone = s.boundary === 'Surface';
    if (!(s.boundary === 'Outdoors' || (interzone && s.name < s.adjacentSurface))) continue; // one of each pair
    links.push({
      name: s.name, type: 'crack', from: s.zone, to: interzone ? s.adjacentZone : null, vertices: s.vertices,
      coefficient: coefficient(o.surfaceLeakage50 * area(s.vertices), o.flowExponent), exponent: o.flowExponent,
    });
  }
  const opening = (link) => ({
    type: 'opening', closedCoefficient: coefficient(o.windowLeakage50, o.flowExponent), exponent: o.flowExponent,
    dischargeCoefficient: o.dischargeCoefficient, ...link,
  });
  for (const w of Object.values(model.windows)) {
    const parent = model.surfaces[w.parent];
    if (!parent || parent.boundary !== 'Outdoors') continue;
    const fraction = w.operableFraction?.value;
    links.push(opening({ name: w.name, from: w.zone, to: null, vertices: w.vertices, openFactor: fraction ? Math.min(1, fraction) : 1, control: fraction ? 'zone' : 'closed' }));
  }
  const doors = interiorDoors(model, undefined, { add: o.doors }); // the model's own, and those added
  for (const d of doors) {
    // a door between rooms stands open; one to outdoors is shut (a crack) until opened
    links.push(opening({ name: d.name, from: d.zone, to: d.partnerZone, vertices: d.vertices, openFactor: 1, control: d.partnerZone ? 'open' : 'closed', door: d, closedCoefficient: coefficient(o.doorLeakage50, o.flowExponent) }));
  }
  if (o.states) for (const l of links) if (l.type === 'opening' && l.name in o.states) l.control = o.states[l.name] ? 'open' : 'closed';
  // (a window opened to nothing is closed: EnergyPlus takes an opening factor above 0 only, so it keeps
  // the one it had, its control shut)
  if (o.openFactors) for (const l of links) if (l.type === 'opening' && l.name in o.openFactors) { const k = o.openFactors[l.name]; if (k > 0) l.openFactor = k; else l.control = 'closed'; }
  addExhaust(model, links, o);
  return { zones: Object.keys(model.zones), links, doors, options: o };
}

// A system-less model's toilet exhaust: the crack of the outside wall or roof it leaves through becomes a
// fan (type 'fan': a fixed outflow, flow kg/s, while on; the crack when off).
function addExhaust(model, links, o) {
  if (!o.systemLess) return;
  for (const [zone, e] of Object.entries(o.exhaust || exhaustOf(model))) {
    const l = e.surface && links.find((k) => k.type === 'crack' && k.name === e.surface && k.from === zone);
    if (l) Object.assign(l, { type: 'fan', flow: e.flow * RHO, exhaustOf: zone });
  }
}

// The airflow network a model already has (AirflowNetwork:MultiZone:Surface and its components), as
// the tool's links: each crack with its coefficient, exponent and crack factor; each window or door
// opening with its discharge coefficient, its leakage when closed and its opening factor. The building's
// long axis and side ratio for the wind pressures come from its SimulationControl, as EnergyPlus takes
// them. Interior doors are the model's own (an opening on a surface between zones); none are added.
// Returns null for a model without a network.
export function modelNetwork(model, o = NETWORK_DEFAULTS) {
  const ep = model.epjson, list = ep['AirflowNetwork:MultiZone:Surface'];
  if (!list || !Object.keys(list).length) return null;
  const cracks = ep['AirflowNetwork:MultiZone:Surface:Crack'] || {}, simple = ep['AirflowNetwork:MultiZone:Component:SimpleOpening'] || {};
  const detailed = ep['AirflowNetwork:MultiZone:Component:DetailedOpening'] || {};
  const links = [];
  for (const a of Object.values(list)) {
    const name = a.surface_name, s = model.surfaces[name], w = model.windows[name] || model.doors?.[name], factor = a.window_door_opening_factor_or_crack_factor ?? 1;
    const c = cracks[a.leakage_component_name], so = simple[a.leakage_component_name], dO = detailed[a.leakage_component_name];
    if (s && c) {
      const to = s.boundary === 'Surface' ? s.adjacentZone : null;
      links.push({ name, type: 'crack', from: s.zone, to, vertices: s.vertices, coefficient: c.air_mass_flow_coefficient_at_reference_conditions * factor, exponent: c.air_mass_flow_exponent ?? 0.65 });
    } else if (w && (so || dO)) {
      const parent = model.surfaces[w.parent], to = parent?.boundary === 'Surface' ? parent.adjacentZone : null;
      const k = so || dO;
      links.push({
        name, type: 'opening', from: w.zone, to, vertices: w.vertices, openFactor: Math.min(1, factor),
        closedCoefficient: k.air_mass_flow_coefficient_when_opening_is_closed, exponent: k.air_mass_flow_exponent_when_opening_is_closed ?? 0.65,
        dischargeCoefficient: so ? so.discharge_coefficient : dO.discharge_coefficient_for_opening_factor_1 ?? o.dischargeCoefficient,
        control: a.ventilation_control_mode === 'Constant' ? 'open' : a.ventilation_control_mode === 'NoVent' ? 'closed' : 'zone',
        door: to ? { name, zone: w.zone, partnerZone: to } : undefined,
      });
    }
  }
  if (o.states) for (const l of links) if (l.type === 'opening' && l.name in o.states) l.control = o.states[l.name] ? 'open' : 'closed';
  // (a window opened to nothing is closed: EnergyPlus takes an opening factor above 0 only, so it keeps
  // the one it had, its control shut)
  if (o.openFactors) for (const l of links) if (l.type === 'opening' && l.name in o.openFactors) { const k = o.openFactors[l.name]; if (k > 0) l.openFactor = k; else l.control = 'closed'; }
  addExhaust(model, links, o);
  const sc = Object.values(ep['AirflowNetwork:SimulationControl'] || {})[0];
  const axis = sc && sc.wind_pressure_coefficient_type !== 'Input'
    ? { azimuth: sc.azimuth_angle_of_long_axis_of_building ?? 0, ratio: sc.ratio_of_building_width_along_short_axis_to_width_along_long_axis ?? 1 } : null;
  return { zones: Object.keys(model.zones), links, doors: [], options: o, axis, own: true };
}

// Extra outputs for checking the tool's solver: the inputs it needs and the network's results.
const CHECK_OUTPUTS = [
  'Site Outdoor Air Drybulb Temperature', 'Site Outdoor Air Humidity Ratio', 'Site Outdoor Air Barometric Pressure',
  'Site Wind Speed', 'Site Wind Direction', 'Zone Mean Air Temperature', 'Zone Air Humidity Ratio',
  'AFN Linkage Node 1 to Node 2 Pressure Difference', 'AFN Node Temperature', 'AFN Node Humidity Ratio',
];
const NETWORK_OUTPUTS = [
  'AFN Linkage Node 1 to Node 2 Mass Flow Rate', 'AFN Linkage Node 2 to Node 1 Mass Flow Rate',
  'AFN Surface Venting Window or Door Opening Factor', 'AFN Node Total Pressure',
  'AFN Zone Infiltration Air Change Rate', 'AFN Zone Ventilation Air Change Rate',
];

// The building's heat balance, as EnergyPlus reports it, each zone's (results.js sums them): what
// people, lights and equipment give, the sun through the windows, the windows' own heat (all they give
// less that sun), the outdoor air's (the zone air heat balance's term), and each surface to outdoors or
// the ground conducting at its outside face (ENVELOPE_OUTPUT, by surface).
export const BALANCE_OUTPUTS = [
  'Zone People Sensible Heating Rate', 'Zone Lights Total Heating Rate', 'Zone Electric Equipment Total Heating Rate',
  'Zone Windows Total Transmitted Solar Radiation Rate', 'Zone Windows Total Heat Gain Rate', 'Zone Windows Total Heat Loss Rate',
  'Zone Air Heat Balance Outdoor Air Transfer Rate',
];
export const ENVELOPE_OUTPUT = 'Surface Inside Face Conduction Heat Transfer Rate';

// options beyond NETWORK_DEFAULTS:
//   reporting: 'Hourly' (default) or 'Timestep' for the network outputs (and, at timesteps, the zones'
//              temperatures, humidity and CO2 too, for results finer than hourly)
//   timestepsPerHour: EnergyPlus's timesteps an hour, raised to this where the model has fewer
//   gradual: true opens each zone-controlled window in proportion to how far its zone is above the
//            venting setpoint: shut at the setpoint, fully open GRADUAL_BAND above it (when warmer
//            than outdoors and venting is allowed), through EnergyPlus's EMS actuator on the window's
//            venting opening factor (AirflowNetwork Solver.cpp: "AirFlow Network Window/Door
//            Opening", "Venting Opening Factor", which replaces the venting control's factor).
//            Otherwise EnergyPlus's own control: fully open above the setpoint, shut below.
//   runPeriod: [beginMonth, beginDay, endMonth, endDay] to shorten the run
//   checkOutputs: true adds the solver's inputs (weather, zone temperatures) at the same frequency
//   surfaceTemperatures: true adds every surface's inside temperature (for the grid solver) and its
//            outside one (Colour by Surface temperature), at the same frequency
//   skipSizing: true skips EnergyPlus's sizing runs when the ideal-loads equipment is switched off
//               (ClimateStudio's free-running models): a week then runs in 18 s instead of 29 s
export function toAirflowNetwork(model, options = {}) {
  const { links, doors, options: o } = networkElements(model, options);
  const ep = structuredClone(model.epjson);
  for (const k of Object.keys(ep)) if (k.startsWith('NVV:')) delete ep[k]; // the tool's own data (export-epjson.js stripToolData)
  // Simple airflow objects are replaced by the network.
  delete ep['ZoneVentilation:WindandStackOpenArea'];
  delete ep['ZoneInfiltration:DesignFlowRate'];

  const axis = footprintAxis(model);
  ep['AirflowNetwork:SimulationControl'] = {
    'AFN Control': {
      airflownetwork_control: 'MultizoneWithoutDistribution',
      wind_pressure_coefficient_type: 'SurfaceAverageCalculation',
      height_selection_for_local_wind_pressure_calculation: 'OpeningHeight',
      building_type: 'LowRise',
      azimuth_angle_of_long_axis_of_building: Math.round(axis.azimuth * 10) / 10,
      ratio_of_building_width_along_short_axis_to_width_along_long_axis: Math.round(axis.ratio * 1000) / 1000,
    },
  };
  ep.ScheduleTypeLimits = { ...ep.ScheduleTypeLimits, 'AFN Temperature': { lower_limit_value: -60, upper_limit_value: 200, numeric_type: 'Continuous', unit_type: 'Temperature' } };
  // Each zone opens its windows above its own temperature ("Windows open above": the simple airflow's
  // minimum indoor temperature), else the default; one constant schedule per temperature.
  const setpointOf = (z) => z.ventilation?.controls?.minIndoorTemperature?.value ?? o.ventSetpoint;
  const setpoints = {};
  for (const z of Object.values(model.zones)) if (z.ventilation) setpoints[`AFN Vent Setpoint ${setpointOf(z)}`] = { schedule_type_limits_name: 'AFN Temperature', hourly_value: setpointOf(z) };
  ep['Schedule:Constant'] = { ...ep['Schedule:Constant'], ...setpoints };
  ep['AirflowNetwork:MultiZone:ReferenceCrackConditions'] = {
    'AFN Reference Conditions': { reference_temperature: 20, reference_barometric_pressure: 101325, reference_humidity_ratio: 0 },
  };

  const zones = {};
  for (const z of Object.values(model.zones)) {
    const vent = z.ventilation;
    zones[`AFN Zone ${z.name}`] = vent
      ? {
        zone_name: z.name,
        ventilation_control_mode: 'Temperature',
        ventilation_control_zone_temperature_setpoint_schedule_name: `AFN Vent Setpoint ${setpointOf(z)}`,
        // 1: no modulation by the inside-outside difference (EnergyPlus Solver.cpp, venting_control,
        // narrows the opening whenever this factor is not 1), so the control is open or shut
        minimum_venting_open_factor: 1,
        ...(vent.schedule ? { venting_availability_schedule_name: vent.schedule } : {}),
      }
      : { zone_name: z.name, ventilation_control_mode: 'NoVent' };
  }
  ep['AirflowNetwork:MultiZone:Zone'] = zones;
  if (!o.systemLess && !o.gradual) ventLimitSchedules(ep, model, zones);

  const cracks = {}, openings = {}, detailed = {}, surfaces = {}, exhaustFans = {};
  if (o.systemLess) removeSystems(ep);
  for (const l of links) {
    if (l.type === 'fan') {
      exhaustFans[`AFN Exhaust ${l.exhaustOf}`] = { air_mass_flow_coefficient_when_the_zone_exhaust_fan_is_off_at_reference_conditions: l.coefficient, air_mass_flow_exponent_when_the_zone_exhaust_fan_is_off: l.exponent, reference_crack_conditions: 'AFN Reference Conditions' };
      surfaces[`AFN Surface ${l.name}`] = { surface_name: l.name, leakage_component_name: `AFN Exhaust ${l.exhaustOf}`, window_door_opening_factor_or_crack_factor: 1 };
      continue;
    }
    if (l.type === 'crack') {
      cracks[`AFN Crack ${l.name}`] = { air_mass_flow_coefficient_at_reference_conditions: l.coefficient, air_mass_flow_exponent: l.exponent, reference_crack_conditions: 'AFN Reference Conditions' };
      surfaces[`AFN Surface ${l.name}`] = { surface_name: l.name, leakage_component_name: `AFN Crack ${l.name}`, window_door_opening_factor_or_crack_factor: 1 };
      continue;
    }
    const component = l.door ? 'AFN Interior Door' : `AFN Window ${l.name}`;
    const sash = !l.door && o.sashes?.[l.name];
    let factor = l.openFactor;
    if (sash && (sash.type === 'hopper' || sash.type === 'awning') && sash.angle > 0) {
      // Pivoted at the hinge: the full width and height are used (EnergyPlus ignores the width and
      // height factors for this type), and the same discharge coefficient at every opening factor, so
      // only the angle narrows the opening.
      const zs = l.vertices.map((p) => p[2]), height = Math.max(...zs) - Math.min(...zs);
      const set = (k, f) => ({ [`opening_factor_${k}`]: f, [`discharge_coefficient_for_opening_factor_${k}`]: l.dischargeCoefficient, [`width_factor_for_opening_factor_${k}`]: 1, [`height_factor_for_opening_factor_${k}`]: 1, [`start_height_factor_for_opening_factor_${k}`]: 0 });
      detailed[component] = {
        air_mass_flow_coefficient_when_opening_is_closed: l.closedCoefficient,
        air_mass_flow_exponent_when_opening_is_closed: l.exponent,
        type_of_rectangular_large_vertical_opening_lvo_: 'HorizontallyPivoted',
        extra_crack_length_or_height_of_pivoting_axis: sash.type === 'hopper' ? 0 : height,
        number_of_sets_of_opening_factor_data: 2,
        ...set(1, 0), ...set(2, 1),
      };
      factor = Math.min(1, sash.angle / 90);
    } else {
      openings[component] = {
        air_mass_flow_coefficient_when_opening_is_closed: l.closedCoefficient,
        air_mass_flow_exponent_when_opening_is_closed: l.exponent,
        minimum_density_difference_for_two_way_flow: 0.0001,
        discharge_coefficient: l.dischargeCoefficient,
      };
    }
    surfaces[`AFN Surface ${l.name}`] = {
      surface_name: l.name, leakage_component_name: component, window_door_opening_factor_or_crack_factor: factor,
      ventilation_control_mode: { zone: 'ZoneLevel', open: 'Constant', closed: 'NoVent' }[l.control],
    };
  }
  if (doors.some((d) => !d.own)) writeDoors(ep, doors.filter((d) => !d.own));
  if (o.reveals !== false) windowReveals(ep, model, typeof o.reveals === 'number' ? o.reveals : 1);
  const kf = windowKeyframes(ep, links, surfaces, o.windowKeys);
  if (o.systemLess) {
    freshAirControl(ep, model, links, surfaces, setpointOf, o, kf);
    writeExhaust(ep, links);
    if (Object.keys(exhaustFans).length) ep['AirflowNetwork:MultiZone:Component:ZoneExhaustFan'] = exhaustFans;
  } else if (o.gradual) gradualVenting(ep, model, links, surfaces, setpointOf, kf);
  keyframeVenting(ep, model, links, surfaces, setpointOf, o, kf);
  doorKeyframes(ep, links, surfaces, o.windowKeys);
  ep['AirflowNetwork:MultiZone:Surface:Crack'] = cracks;
  ep['AirflowNetwork:MultiZone:Component:SimpleOpening'] = openings;
  if (Object.keys(detailed).length) ep['AirflowNetwork:MultiZone:Component:DetailedOpening'] = detailed;
  else delete ep['AirflowNetwork:MultiZone:Component:DetailedOpening'];
  ep['AirflowNetwork:MultiZone:Surface'] = surfaces;

  const frequency = o.reporting || 'Hourly';
  const outputs = { ...ep['Output:Variable'] };
  const zoneFine = frequency === 'Timestep' ? ['Zone Mean Air Temperature', 'Zone Air Humidity Ratio', 'Zone Air CO2 Concentration'] : [];
  for (const v of new Set([...NETWORK_OUTPUTS, ...(o.checkOutputs ? CHECK_OUTPUTS : []), ...(o.surfaceTemperatures ? ['Surface Inside Face Temperature', 'Surface Outside Face Temperature', 'Surface Inside Face Convection Heat Gain Rate', 'Zone Mean Radiant Temperature', 'Surface Window Transmitted Beam Solar Radiation Rate'] : []), ...(o.systemLess ? ['Zone Air CO2 Concentration', 'Zone Air Generic Air Contaminant Concentration'] : []), ...zoneFine])) {
    outputs[`AFN check ${v}`] = { key_value: '*', variable_name: v, reporting_frequency: frequency };
  }
  // the heat balance (hourly, whatever the network's reporting): the zones' terms, and the outside face
  // of each surface (and door) to outdoors or the ground
  if (o.heatBalance !== false) {
    for (const v of BALANCE_OUTPUTS) outputs[`AFN balance ${v}`] = { key_value: '*', variable_name: v, reporting_frequency: 'Hourly' };
    const outer = Object.entries(ep['BuildingSurface:Detailed'] || {}).filter(([, x]) => /^(Outdoors|Ground)/i.test(x.outside_boundary_condition || '')).map(([n]) => n);
    const doors = Object.entries(ep['FenestrationSurface:Detailed'] || {}).filter(([, x]) => x.surface_type === 'Door' && outer.includes(x.building_surface_name)).map(([n]) => n);
    for (const n of [...outer, ...doors]) outputs[`AFN envelope ${n}`] = { key_value: n, variable_name: ENVELOPE_OUTPUT, reporting_frequency: 'Hourly' };
  }
  ep['Output:Variable'] = outputs;
  if (o.skipSizing && !o.systemLess) skipSizing(ep);
  if (o.timestepsPerHour) {
    const [name, t] = Object.entries(ep.Timestep || { 'Timestep 1': { number_of_timesteps_per_hour: 6 } })[0];
    ep.Timestep = { [name]: { ...t, number_of_timesteps_per_hour: Math.max(t.number_of_timesteps_per_hour ?? 6, o.timestepsPerHour) } };
  }
  if (o.runPeriod) {
    // A shorter run starts on the weekday its first day has in the full year, so weekday schedules
    // (occupancy, lights) line up with the year's: the original run period names 1 January's weekday.
    const [bm, bd, em, ed] = o.runPeriod;
    const [name, rp] = Object.entries(ep.RunPeriod || { 'Run Period 1': {} })[0];
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const jan1 = days.indexOf(rp.day_of_week_for_start_day ?? 'Sunday');
    const before = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].slice(0, bm - 1).reduce((a, b) => a + b, 0) + bd - 1;
    const isYear = !(rp.begin_month > 1 || rp.begin_day_of_month > 1);
    const start = jan1 >= 0 && isYear ? days[(jan1 + before) % 7] : rp.day_of_week_for_start_day;
    ep.RunPeriod = { [name]: { ...rp, begin_month: bm, begin_day_of_month: bd, end_month: em, end_day_of_month: ed, ...(start ? { day_of_week_for_start_day: start } : {}) } };
  }
  return ep;
}

// ----- window keyframes (options.windowKeys: { window: 8760 openings, a share of fully open }) -----
// Each keyframed window opens to at least its keyframe's opening; its zone's venting (above its "Windows
// open above" temperature and warmer than outdoors, as EnergyPlus's Temperature control; in a run without
// systems, the fresh air by CO2 and area too) opens it further, to fully open, and as that lets go it
// returns to the keyframe's: factor x max(F, K), set every timestep by EMS. Its surface is Constant
// (the actuator governs it, whatever its zone's control). **own** (the floor; the venting rule is
// EnergyPlus's, as in the other EMS programs here)
// The keyframed windows' schedules and surfaces: { name: its schedule's EMS sensor } (empty: none)
function windowKeyframes(ep, links, surfaces, keys) {
  const out = {};
  Object.defineProperty(out, 'done', { value: new Set() }); // (the windows a program has set)
  if (!keys) return out;
  const scheds = {}, sensors = {};
  for (const l of links) {
    const v = keys[l.name], s = surfaces[`AFN Surface ${l.name}`];
    if (!v || !s || l.door || l.type === 'crack') continue;
    const name = `AFN Keyframes ${l.name}`, sensor = `AFN_K${Object.keys(out).length}`;
    scheds[name] = { schedule_type_limits_name: 'AFN Fraction', data: compactHours(v) };
    sensors[sensor] = { output_variable_or_output_meter_index_key_name: name, output_variable_or_output_meter_name: 'Schedule Value' };
    s.ventilation_control_mode = 'Constant';
    out[l.name] = sensor;
  }
  if (!Object.keys(out).length) return out;
  ep.ScheduleTypeLimits = { ...ep.ScheduleTypeLimits, 'AFN Fraction': { lower_limit_value: 0, upper_limit_value: 1, numeric_type: 'Continuous' } };
  ep['Schedule:Compact'] = { ...ep['Schedule:Compact'], ...scheds };
  ep['EnergyManagementSystem:Sensor'] = { ...ep['EnergyManagementSystem:Sensor'], ...sensors };
  return out;
}
// Keyframed doors (options.windowKeys names them too): each opens to its keyframes' opening, a share of
// fully open, every timestep: its surface Constant, its Venting Opening Factor actuator set to its
// opening factor x the schedule's value by EMS (EnergyPlus's actuator; the schedule is the keyframes').
// No venting control: a door holds what it was keyframed to. **own** (the schedule's use)
function doorKeyframes(ep, links, surfaces, keys) {
  if (!keys) return;
  const scheds = {}, sensors = {}, actuators = {}, lines = [];
  for (const l of links) {
    const v = keys[l.name], s = surfaces[`AFN Surface ${l.name}`];
    if (!v || !s || !l.door) continue;
    const i = Object.keys(actuators).length, name = `AFN Door Keyframes ${l.name}`;
    scheds[name] = { schedule_type_limits_name: 'AFN Fraction', data: compactHours(v) };
    sensors[`AFN_DK${i}`] = { output_variable_or_output_meter_index_key_name: name, output_variable_or_output_meter_name: 'Schedule Value' };
    actuators[`AFN_DA${i}`] = { actuated_component_unique_name: l.name, actuated_component_type: 'AirFlow Network Window/Door Opening', actuated_component_control_type: 'Venting Opening Factor' };
    s.ventilation_control_mode = 'Constant';
    lines.push(`SET AFN_DA${i} = ${s.window_door_opening_factor_or_crack_factor} * AFN_DK${i}`);
  }
  if (!lines.length) return;
  ep.ScheduleTypeLimits = { ...ep.ScheduleTypeLimits, 'AFN Fraction': { lower_limit_value: 0, upper_limit_value: 1, numeric_type: 'Continuous' } };
  ep['Schedule:Compact'] = { ...ep['Schedule:Compact'], ...scheds };
  ep['EnergyManagementSystem:Sensor'] = { ...ep['EnergyManagementSystem:Sensor'], ...sensors };
  ep['EnergyManagementSystem:Actuator'] = { ...ep['EnergyManagementSystem:Actuator'], ...actuators };
  ep['EnergyManagementSystem:Program'] = { ...ep['EnergyManagementSystem:Program'], AFN_DoorKeyframes: { lines: lines.map((program_line) => ({ program_line })) } };
  ep['EnergyManagementSystem:ProgramCallingManager'] = { ...ep['EnergyManagementSystem:ProgramCallingManager'], 'AFN Door Keyframes': { energyplus_model_calling_point: 'BeginTimestepBeforePredictor', programs: [{ program_name: 'AFN_DoorKeyframes' }] } };
}
// a window's opening factor line: f x F, or for a keyframed one f x max(F, its keyframe's)
function setLine(kf, l, name, f, F) {
  if (!kf?.[l.name]) return `SET ${name} = ${f} * ${F}`;
  kf.done.add(l.name);
  return `SET ${name} = ${f} * (@Max ${F} ${kf[l.name]})`;
}
// Keyframed windows no other program sets (no systems' fresh air, no gradual venting, or a zone without
// venting): their zone's venting open or shut (EnergyPlus's Temperature control's rule), or 0 where it
// has none.
function keyframeVenting(ep, model, links, surfaces, setpointOf, o, kf) {
  const left = links.filter((l) => kf[l.name] && !kf.done.has(l.name));
  if (!left.length) return;
  const sensors = {}, actuators = {}, lines = [];
  sensors.AFN_KTout = { output_variable_or_output_meter_index_key_name: 'Environment', output_variable_or_output_meter_name: 'Site Outdoor Air Drybulb Temperature' };
  Object.values(model.zones).forEach((z, i) => {
    const wins = left.filter((l) => l.from === z.name);
    if (!wins.length) return;
    lines.push('SET AFN_kF = 0');
    if (z.ventilation) {
      sensors[`AFN_KT${i}`] = { output_variable_or_output_meter_index_key_name: z.name, output_variable_or_output_meter_name: 'Zone Mean Air Temperature' };
      if (o.gradual) lines.push(`SET AFN_kF = (AFN_KT${i} - ${setpointOf(z)}) / ${GRADUAL_BAND}`, 'IF AFN_kF > 1', 'SET AFN_kF = 1', 'ENDIF', 'IF AFN_kF < 0', 'SET AFN_kF = 0', 'ENDIF');
      else lines.push(`IF AFN_KT${i} > ${setpointOf(z)}`, 'SET AFN_kF = 1', 'ENDIF');
      lines.push(`IF AFN_KT${i} <= AFN_KTout`, 'SET AFN_kF = 0', 'ENDIF', ...limitLines(z, 'AFN_kF', 'AFN_KTout'));
      if (z.ventilation.schedule) {
        sensors[`AFN_KA${i}`] = { output_variable_or_output_meter_index_key_name: z.ventilation.schedule, output_variable_or_output_meter_name: 'Schedule Value' };
        lines.push(`IF AFN_KA${i} <= 0`, 'SET AFN_kF = 0', 'ENDIF');
      }
    }
    for (const l of wins) {
      const name = `AFN_KW${Object.keys(actuators).length}`;
      actuators[name] = { actuated_component_unique_name: l.name, actuated_component_type: 'AirFlow Network Window/Door Opening', actuated_component_control_type: 'Venting Opening Factor' };
      lines.push(setLine(kf, l, name, surfaces[`AFN Surface ${l.name}`].window_door_opening_factor_or_crack_factor, 'AFN_kF'));
    }
  });
  ep['EnergyManagementSystem:Sensor'] = { ...ep['EnergyManagementSystem:Sensor'], ...sensors };
  ep['EnergyManagementSystem:Actuator'] = { ...ep['EnergyManagementSystem:Actuator'], ...actuators };
  ep['EnergyManagementSystem:Program'] = { ...ep['EnergyManagementSystem:Program'], AFN_Keyframes: { lines: lines.map((program_line) => ({ program_line })) } };
  ep['EnergyManagementSystem:ProgramCallingManager'] = { ...ep['EnergyManagementSystem:ProgramCallingManager'], 'AFN Window Keyframes': { energyplus_model_calling_point: 'BeginTimestepBeforePredictor', programs: [{ program_name: 'AFN_Keyframes' }] } };
}

// A zone's outdoor limits on its windows' temperature venting: open only with outdoors between its
// minimum and maximum outdoor temperature (the model's own, ZoneVentilation:WindandStackOpenArea's, as
// EnergyPlus's simple ventilation applies them; set in its Ventilation). { lo, hi }, null where none
// (EnergyPlus's defaults, -100 and 100 degC). The fresh air by CO2 and area keeps on outside them.
export function ventLimits(z) {
  const c = z.ventilation?.controls || {}, lo = c.minOutdoorTemperature?.value, hi = c.maxOutdoorTemperature?.value;
  return { lo: Number.isFinite(lo) && lo > -100 ? lo : null, hi: Number.isFinite(hi) && hi < 100 ? hi : null };
}
// the EMS lines shutting a venting factor f outside them
function limitLines(z, f, tout = 'AFN_Tout') {
  const { lo, hi } = ventLimits(z), L = [];
  if (lo != null) L.push(`IF ${tout} < ${lo}`, `SET ${f} = 0`, 'ENDIF');
  if (hi != null) L.push(`IF ${tout} > ${hi}`, `SET ${f} = 0`, 'ENDIF');
  return L;
}
// EnergyPlus's Temperature control (no EMS of the tool's): each limited zone's venting availability a
// schedule of its own, set every timestep to its own schedule's value inside the limits and 0 outside.
// **own** (the limits' use with the airflow network; their values the model's)
function ventLimitSchedules(ep, model, zones) {
  const sensors = {}, actuators = {}, consts = {}, lines = [];
  Object.values(model.zones).forEach((z, i) => {
    const az = zones[`AFN Zone ${z.name}`], { lo, hi } = ventLimits(z);
    if (!az || az.ventilation_control_mode !== 'Temperature' || (lo == null && hi == null)) return;
    const name = `AFN Vent Limits ${z.name}`;
    consts[name] = { hourly_value: 1 };
    actuators[`AFN_VL${i}`] = { actuated_component_unique_name: name, actuated_component_type: 'Schedule:Constant', actuated_component_control_type: 'Schedule Value' };
    lines.push(`SET AFN_VL${i} = 1`, ...limitLines(z, `AFN_VL${i}`, 'AFN_LTout'));
    if (az.venting_availability_schedule_name) {
      sensors[`AFN_VA${i}`] = { output_variable_or_output_meter_index_key_name: az.venting_availability_schedule_name, output_variable_or_output_meter_name: 'Schedule Value' };
      lines.push(`IF AFN_VA${i} <= 0`, `SET AFN_VL${i} = 0`, 'ENDIF');
    }
    az.venting_availability_schedule_name = name;
  });
  if (!lines.length) return;
  sensors.AFN_LTout = { output_variable_or_output_meter_index_key_name: 'Environment', output_variable_or_output_meter_name: 'Site Outdoor Air Drybulb Temperature' };
  ep['Schedule:Constant'] = { ...ep['Schedule:Constant'], ...consts };
  ep['EnergyManagementSystem:Sensor'] = { ...ep['EnergyManagementSystem:Sensor'], ...sensors };
  ep['EnergyManagementSystem:Actuator'] = { ...ep['EnergyManagementSystem:Actuator'], ...actuators };
  ep['EnergyManagementSystem:Program'] = { ...ep['EnergyManagementSystem:Program'], AFN_VentLimits: { lines: lines.map((program_line) => ({ program_line })) } };
  ep['EnergyManagementSystem:ProgramCallingManager'] = { ...ep['EnergyManagementSystem:ProgramCallingManager'], 'AFN Vent Limits': { energyplus_model_calling_point: 'BeginTimestepBeforePredictor', programs: [{ program_name: 'AFN_VentLimits' }] } };
}

// Gradual opening (options.gradual): an EMS program run at the start of every timestep sets each
// zone-controlled window's opening factor to its full factor x (T_zone - its zone's setpoint) / GRADUAL_BAND,
// kept within 0 and 1, and 0 when the zone is no warmer than outdoors or its venting schedule is 0.
// The zone temperature is the last timestep's, as EnergyPlus's own venting control reads it.
export const GRADUAL_BAND = 2; // K above the setpoint at which windows are fully open (the tool's own choice)
function gradualVenting(ep, model, links, surfaces, setpointOf, kf = null) {
  const sensors = {}, actuators = {}, lines = [];
  sensors.AFN_Tout = { output_variable_or_output_meter_index_key_name: 'Environment', output_variable_or_output_meter_name: 'Site Outdoor Air Drybulb Temperature' };
  Object.values(model.zones).forEach((z, i) => {
    const wins = links.filter((l) => !l.door && l.type !== 'crack' && l.control === 'zone' && l.from === z.name);
    if (!z.ventilation || !wins.length) return;
    sensors[`AFN_T${i}`] = { output_variable_or_output_meter_index_key_name: z.name, output_variable_or_output_meter_name: 'Zone Mean Air Temperature' };
    lines.push(`SET AFN_f = (AFN_T${i} - ${setpointOf(z)}) / ${GRADUAL_BAND}`, 'IF AFN_f > 1', 'SET AFN_f = 1', 'ENDIF', 'IF AFN_f < 0', 'SET AFN_f = 0', 'ENDIF',
      `IF AFN_T${i} <= AFN_Tout`, 'SET AFN_f = 0', 'ENDIF', ...limitLines(z, 'AFN_f'));
    if (z.ventilation.schedule) {
      sensors[`AFN_A${i}`] = { output_variable_or_output_meter_index_key_name: z.ventilation.schedule, output_variable_or_output_meter_name: 'Schedule Value' };
      lines.push(`IF AFN_A${i} <= 0`, 'SET AFN_f = 0', 'ENDIF');
    }
    for (const l of wins) {
      const s = surfaces[`AFN Surface ${l.name}`], name = `AFN_W${Object.keys(actuators).length}`;
      actuators[name] = { actuated_component_unique_name: l.name, actuated_component_type: 'AirFlow Network Window/Door Opening', actuated_component_control_type: 'Venting Opening Factor' };
      lines.push(setLine(kf, l, name, s.window_door_opening_factor_or_crack_factor, 'AFN_f'));
    }
  });
  if (!lines.length) return;
  ep['EnergyManagementSystem:Sensor'] = { ...ep['EnergyManagementSystem:Sensor'], ...sensors };
  ep['EnergyManagementSystem:Actuator'] = { ...ep['EnergyManagementSystem:Actuator'], ...actuators };
  ep['EnergyManagementSystem:Program'] = { ...ep['EnergyManagementSystem:Program'], AFN_Gradual: { lines: lines.map((program_line) => ({ program_line })) } };
  ep['EnergyManagementSystem:ProgramCallingManager'] = { ...ep['EnergyManagementSystem:ProgramCallingManager'], 'AFN Gradual Venting': { energyplus_model_calling_point: 'BeginTimestepBeforePredictor', programs: [{ program_name: 'AFN_Gradual' }] } };
}

// Sizing only sets the size of heating and cooling equipment. When every ideal-loads system has both
// switched off (an availability schedule that is constantly 0, or ClimateStudio's "Off"), its sizes
// are made unlimited and the sizing runs are skipped; the results are identical (checked to 0.0001 degC).
function skipSizing(ep) {
  const constant = (name) => {
    const c = Object.entries(ep['Schedule:Constant'] || {}).find(([k]) => k.toLowerCase() === String(name).toLowerCase());
    return c ? c[1].hourly_value : null;
  };
  const off = (name) => constant(name) === 0 || String(name).toLowerCase() === 'off';
  const systems = Object.values(ep['ZoneHVAC:IdealLoadsAirSystem'] || {});
  if (!systems.every((s) => off(s.heating_availability_schedule_name) && off(s.cooling_availability_schedule_name))) return;
  for (const s of systems) {
    for (const k of Object.keys(s)) if (String(s[k]).toLowerCase() === 'autosize') delete s[k];
    s.heating_limit = 'NoLimit';
    s.cooling_limit = 'NoLimit';
  }
  for (const c of Object.values(ep.SimulationControl || {})) {
    Object.assign(c, { do_zone_sizing_calculation: 'No', do_system_sizing_calculation: 'No', do_plant_sizing_calculation: 'No' });
  }
}

// Writes the tool's interior doors as door subsurfaces, one in each zone, pointing at each other.
// Corners follow the model's GlobalGeometryRules: EnergyPlus reads a rectangle's width and height
// from the corner order, so a door listed from the wrong corner would be read lying on its side.
// Window reveals: each window (and glass door) in an outside wall set back from the wall's plane by
// share x the wall's thickness (its assembly's): the part of the wall outside the glass (share 1: the
// glass at the wall's inside face; 0.5 its centre; 0 its outside face, no reveal), so EnergyPlus shades
// the glass by the reveal (the depth it works out from the geometry: Energy+.idd,
// WindowProperty:FrameAndDivider, Inside Reveal Depth's note). Only the run's copy moves; the model keeps
// its windows in the wall's plane. (EnergyPlus's own; the depth from the 3D view's Windows at)
export function windowReveals(ep, model, share = 1) {
  if (!(share > 0)) return;
  const cw = Object.values(ep.GlobalGeometryRules || {})[0]?.vertex_entry_direction === 'Clockwise';
  for (const [name, f] of Object.entries(ep['FenestrationSurface:Detailed'] || {})) {
    if (f.surface_type === 'Door') continue;
    const w = model.windows[name], wall = model.surfaces[w?.parent ?? f.building_surface_name];
    const t = (model.constructions[wall?.construction]?.thickness ?? 0) * share;
    if (!wall || wall.boundary !== 'Outdoors' || !(t > 0)) continue;
    const n = f.number_of_vertices || 4, P = [];
    for (let i = 1; i <= n; i++) P.push(['x', 'y', 'z'].map((c) => f[`vertex_${i}_${c}_coordinate`]));
    if (P.some((p) => p.some((x) => typeof x !== 'number'))) continue;
    // Newell's normal: outward with the vertices counterclockwise seen from outside
    const N = [0, 0, 0];
    P.forEach((p, i) => { const q = P[(i + 1) % n]; N[0] += (p[1] - q[1]) * (p[2] + q[2]); N[1] += (p[2] - q[2]) * (p[0] + q[0]); N[2] += (p[0] - q[0]) * (p[1] + q[1]); });
    const L = Math.hypot(...N) * (cw ? -1 : 1);
    if (!L) continue;
    const r = (x) => Math.round(x * 1e6) / 1e6;
    P.forEach((p, i) => ['x', 'y', 'z'].forEach((c, k) => { f[`vertex_${i + 1}_${c}_coordinate`] = r(p[k] - (N[k] / L) * t); }));
  }
}
function writeDoors(ep, doors) {
  const rules = Object.values(ep.GlobalGeometryRules || {})[0] || {};
  const relative = String(rules.coordinate_system || 'Relative').toLowerCase() === 'relative';
  const first = { upperleftcorner: 0, lowerleftcorner: 1, lowerrightcorner: 2, upperrightcorner: 3 }[String(rules.starting_vertex_position || 'UpperLeftCorner').toLowerCase()] ?? 0;
  const clockwise = String(rules.vertex_entry_direction || 'Counterclockwise').toLowerCase() === 'clockwise';
  // Door corners come upper left, lower left, lower right, upper right (counterclockwise from outside).
  const ordered = (pts) => {
    const r = [...pts.slice(first), ...pts.slice(0, first)];
    return clockwise ? [r[0], ...r.slice(1).reverse()] : r;
  };
  const local = (pts, zone) => ordered(relative ? fromBuilding(pts, ep.Zone[zone]) : pts);
  ep.Material = { ...ep.Material, 'AFN Door Wood': { roughness: 'MediumSmooth', thickness: 0.04, conductivity: 0.15, density: 600, specific_heat: 1600 } };
  ep.Construction = { ...ep.Construction, 'AFN Interior Door': { outside_layer: 'AFN Door Wood' } };
  const fen = { ...ep['FenestrationSurface:Detailed'] };
  const write = (name, parent, other, pts, zone) => {
    const f = { surface_type: 'Door', construction_name: 'AFN Interior Door', building_surface_name: parent, outside_boundary_condition_object: other, multiplier: 1, number_of_vertices: 4 };
    local(pts, zone).forEach(([x, y, z], i) => Object.assign(f, { [`vertex_${i + 1}_x_coordinate`]: x, [`vertex_${i + 1}_y_coordinate`]: y, [`vertex_${i + 1}_z_coordinate`]: z }));
    fen[name] = f;
  };
  for (const d of doors) {
    write(d.name, d.surface, d.partnerName, d.vertices, d.zone);
    write(d.partnerName, d.partnerSurface, d.name, d.partnerVertices, d.partnerZone);
  }
  ep['FenestrationSurface:Detailed'] = fen;
}

// System-less: the model's heating, cooling and ventilation equipment taken out - ClimateStudio's
// ideal-loads units (which supply mechanical outdoor air even with heating and cooling off), their
// equipment lists, connections and node lists, thermostats and humidistats, and zone sizing, which only
// sizes that equipment.
function removeSystems(ep) {
  for (const k of ['ZoneHVAC:IdealLoadsAirSystem', 'ZoneHVAC:EquipmentList', 'ZoneHVAC:EquipmentConnections', 'ZoneControl:Thermostat', 'ZoneControl:Humidistat',
    'ThermostatSetpoint:DualSetpoint', 'ThermostatSetpoint:SingleHeating', 'ThermostatSetpoint:SingleCooling', 'ThermostatSetpoint:SingleHeatingOrCooling',
    'Sizing:Zone', 'Sizing:Parameters', 'DesignSpecification:OutdoorAir', 'DesignSpecification:ZoneAirDistribution', 'NodeList', 'OutdoorAir:NodeList', 'OutdoorAir:Node']) delete ep[k];
  for (const k of Object.keys(ep)) if (k.startsWith('SizingPeriod:')) delete ep[k];
  for (const c of Object.values(ep.SimulationControl || {})) {
    Object.assign(c, { do_zone_sizing_calculation: 'No', do_system_sizing_calculation: 'No', do_plant_sizing_calculation: 'No', run_simulation_for_sizing_periods: 'No' });
  }
  // the model's own EMS sensors may read the units' outputs; they go with them
  const sensors = ep['EnergyManagementSystem:Sensor'] || {};
  for (const [k, v] of Object.entries(sensors)) if (/ideal loads/i.test(String(v.output_variable_or_output_meter_name))) delete sensors[k];
}

// Toilets' exhaust fans: a Fan:ZoneExhaust on a zone exhaust node of the zone's own equipment list, run
// continuously (the tool's choice; ASHRAE 62.1 6.5 asks for exhaust while occupied).
function writeExhaust(ep, links) {
  const fans = links.filter((l) => l.type === 'fan');
  if (!fans.length) return;
  ep['Schedule:Constant'] = { ...ep['Schedule:Constant'], 'AFN Always On': { hourly_value: 1 } };
  const fanObj = {}, lists = {}, conns = {};
  for (const l of fans) {
    const z = l.exhaustOf, name = `AFN Exhaust ${z}`;
    fanObj[name] = { availability_schedule_name: 'AFN Always On', fan_total_efficiency: 0.5, pressure_rise: 100, maximum_flow_rate: l.flow / RHO, air_inlet_node_name: `${z} AFN Exhaust Node`, air_outlet_node_name: `${z} AFN Exhaust Outlet`, end_use_subcategory: 'Toilet exhaust' };
    lists[`${z} AFN Equipment`] = { load_distribution_scheme: 'SequentialLoad', equipment: [{ zone_equipment_object_type: 'Fan:ZoneExhaust', zone_equipment_name: name, zone_equipment_cooling_sequence: 1, zone_equipment_heating_or_no_load_sequence: 1 }] };
    conns[`${z} AFN Connections`] = { zone_name: z, zone_conditioning_equipment_list_name: `${z} AFN Equipment`, zone_air_exhaust_node_or_nodelist_name: `${z} AFN Exhaust Node`, zone_air_node_name: `${z} AFN Air Node` };
  }
  ep['Fan:ZoneExhaust'] = { ...ep['Fan:ZoneExhaust'], ...fanObj };
  ep['ZoneHVAC:EquipmentList'] = { ...ep['ZoneHVAC:EquipmentList'], ...lists };
  ep['ZoneHVAC:EquipmentConnections'] = { ...ep['ZoneHVAC:EquipmentConnections'], ...conns };
}

// Fresh air by CO2 and by the area-rate tracer, with the temperature venting, in one EMS program run at
// the start of every timestep (as gradualVenting). For each zone, while it is occupied:
//   fC = (CO2 - (outdoor CO2 + dC - co2Band)) / co2Band, fA = (tracer - (1 - areaBand)) / areaBand,
// each kept within 0 and 1; fT is the temperature venting (gradual or open/shut, warmer than outdoors and
// allowed by its schedule, as before). Its windows open to their full factor x max(fT, fC, fA). A zone
// without windows (not a toilet, which has its exhaust) opens its doors that would otherwise stay shut by
// max(fC, fA). The tracer is EnergyPlus's generic contaminant: each zone gives off Ra x area x 1e-6 m3/s,
// so it settles at 1 ppm when the zone receives exactly Ra x area of outdoor air; outdoors it is 0.
function freshAirControl(ep, model, links, surfaces, setpointOf, o, kf = null) {
  const targets = freshAirTargets(model);
  const co2Band = o.co2Band ?? FRESH_AIR.co2Band, areaBand = o.areaBand ?? FRESH_AIR.areaBand;
  const cb = Object.values(ep.ZoneAirContaminantBalance || {})[0] || {};
  const co2Out = cb.outdoor_carbon_dioxide_schedule_name || 'AFN CO2 Outdoor';
  ep['Schedule:Constant'] = { ...ep['Schedule:Constant'], 'AFN Always On': { hourly_value: 1 }, 'AFN Generic Outdoor': { hourly_value: 0 }, ...(cb.outdoor_carbon_dioxide_schedule_name ? {} : { 'AFN CO2 Outdoor': { hourly_value: 400 } }) };
  ep.ZoneAirContaminantBalance = { 'ZoneAirContaminantBalance 1': { carbon_dioxide_concentration: 'Yes', outdoor_carbon_dioxide_schedule_name: co2Out, generic_contaminant_concentration: 'Yes', outdoor_generic_contaminant_schedule_name: 'AFN Generic Outdoor' } };
  const sensors = {}, actuators = {}, lines = [];
  const clamp = (v) => [`IF ${v} > 1`, `SET ${v} = 1`, 'ENDIF', `IF ${v} < 0`, `SET ${v} = 0`, 'ENDIF'];
  sensors.AFN_Tout = { output_variable_or_output_meter_index_key_name: 'Environment', output_variable_or_output_meter_name: 'Site Outdoor Air Drybulb Temperature' };
  sensors.AFN_Cout = { output_variable_or_output_meter_index_key_name: co2Out, output_variable_or_output_meter_name: 'Schedule Value' };
  // Occupied: each occupancy schedule read (AFN_Ok), and a 0/1 schedule set from it every timestep
  // ('AFN Occupied k'), which also switches the area-rate tracer on: ASHRAE asks for Ra x area while a
  // room is occupied, so the tracer is given off only then (otherwise it builds up overnight and opens
  // every window wide at the first occupied hour).
  const occSensor = {}, occFlag = {}, constants = {};
  for (const t of Object.values(targets)) {
    if (!t.schedule || occSensor[t.schedule]) continue;
    const k = Object.keys(occSensor).length;
    occSensor[t.schedule] = `AFN_O${k}`;
    occFlag[t.schedule] = `AFN Occupied ${k}`;
    sensors[`AFN_O${k}`] = { output_variable_or_output_meter_index_key_name: t.schedule, output_variable_or_output_meter_name: 'Schedule Value' };
    constants[`AFN Occupied ${k}`] = { hourly_value: 1 };
    actuators[`AFN_S${k}`] = { actuated_component_unique_name: `AFN Occupied ${k}`, actuated_component_type: 'Schedule:Constant', actuated_component_control_type: 'Schedule Value' };
    lines.push(`SET AFN_S${k} = 0`, `IF AFN_O${k} > 0`, `SET AFN_S${k} = 1`, 'ENDIF');
  }
  ep['Schedule:Constant'] = { ...ep['Schedule:Constant'], ...constants };
  const sources = {};
  for (const [z, t] of Object.entries(targets)) {
    if (t.ra > 0) sources[`AFN Area Tracer ${z}`] = { zone_name: z, design_generation_rate: (t.ra / 1000) * t.area * 1e-6, generation_schedule_name: t.schedule ? occFlag[t.schedule] : 'AFN Always On', design_removal_coefficient: 0, removal_schedule_name: 'AFN Always On' };
  }
  ep['ZoneContaminantSourceAndSink:Generic:Constant'] = { ...ep['ZoneContaminantSourceAndSink:Generic:Constant'], ...sources };
  const zoneF = {}, windowed = new Set();
  Object.values(model.zones).forEach((z, i) => {
    const t = targets[z.name];
    const wins = links.filter((l) => !l.door && l.type === 'opening' && l.control === 'zone' && l.from === z.name);
    if (wins.length) windowed.add(z.name);
    if (!wins.length && isToilet(z.name)) return;
    sensors[`AFN_C${i}`] = { output_variable_or_output_meter_index_key_name: z.name, output_variable_or_output_meter_name: 'Zone Air CO2 Concentration' };
    sensors[`AFN_G${i}`] = { output_variable_or_output_meter_index_key_name: z.name, output_variable_or_output_meter_name: 'Zone Air Generic Air Contaminant Concentration' };
    const occ = t.schedule ? occSensor[t.schedule] : null;
    lines.push('SET AFN_fC = 0', 'SET AFN_fA = 0', 'SET AFN_fT = 0');
    if (occ) lines.push(`IF ${occ} > 0`);
    if (t.dC !== null) lines.push(`SET AFN_fC = (AFN_C${i} - (AFN_Cout + ${t.dC.toFixed(1)} - ${co2Band})) / ${co2Band}`, ...clamp('AFN_fC'));
    if (t.ra > 0) lines.push(`SET AFN_fA = (AFN_G${i} - (1 - ${areaBand})) / ${areaBand}`, ...clamp('AFN_fA'));
    if (occ) lines.push('ENDIF');
    if (wins.length && z.ventilation) {
      sensors[`AFN_T${i}`] = { output_variable_or_output_meter_index_key_name: z.name, output_variable_or_output_meter_name: 'Zone Mean Air Temperature' };
      if (o.gradual) lines.push(`SET AFN_fT = (AFN_T${i} - ${setpointOf(z)}) / ${GRADUAL_BAND}`, ...clamp('AFN_fT'));
      else lines.push(`IF AFN_T${i} > ${setpointOf(z)}`, 'SET AFN_fT = 1', 'ENDIF');
      lines.push(`IF AFN_T${i} <= AFN_Tout`, 'SET AFN_fT = 0', 'ENDIF', ...limitLines(z, 'AFN_fT'));
      if (z.ventilation.schedule) {
        sensors[`AFN_A${i}`] = { output_variable_or_output_meter_index_key_name: z.ventilation.schedule, output_variable_or_output_meter_name: 'Schedule Value' };
        lines.push(`IF AFN_A${i} <= 0`, 'SET AFN_fT = 0', 'ENDIF');
      }
    }
    lines.push(`SET AFN_F${i} = @Max (@Max AFN_fT AFN_fC) AFN_fA`);
    zoneF[z.name] = `AFN_F${i}`;
    for (const l of wins) {
      const s = surfaces[`AFN Surface ${l.name}`], name = `AFN_W${Object.keys(actuators).length}`;
      actuators[name] = { actuated_component_unique_name: l.name, actuated_component_type: 'AirFlow Network Window/Door Opening', actuated_component_control_type: 'Venting Opening Factor' };
      lines.push(setLine(kf, l, name, s.window_door_opening_factor_or_crack_factor, `AFN_F${i}`));
    }
  });
  // doors of rooms without windows, where they would otherwise stay shut
  for (const l of links) {
    if (!l.door || l.type !== 'opening' || l.control !== 'closed' || !l.to) continue;
    const fs = [l.from, l.to].filter((z) => zoneF[z] && !windowed.has(z)).map((z) => zoneF[z]);
    if (!fs.length) continue;
    surfaces[`AFN Surface ${l.name}`].ventilation_control_mode = 'Constant';
    const name = `AFN_W${Object.keys(actuators).length}`;
    actuators[name] = { actuated_component_unique_name: l.name, actuated_component_type: 'AirFlow Network Window/Door Opening', actuated_component_control_type: 'Venting Opening Factor' };
    lines.push(`SET ${name} = ${l.openFactor} * ${fs.length > 1 ? `(@Max ${fs[0]} ${fs[1]})` : fs[0]}`);
  }
  if (!lines.length) return;
  ep['EnergyManagementSystem:Sensor'] = { ...ep['EnergyManagementSystem:Sensor'], ...sensors };
  ep['EnergyManagementSystem:Actuator'] = { ...ep['EnergyManagementSystem:Actuator'], ...actuators };
  ep['EnergyManagementSystem:Program'] = { ...ep['EnergyManagementSystem:Program'], AFN_FreshAir: { lines: lines.map((program_line) => ({ program_line })) } };
  ep['EnergyManagementSystem:ProgramCallingManager'] = { ...ep['EnergyManagementSystem:ProgramCallingManager'], 'AFN Fresh Air': { energyplus_model_calling_point: 'BeginTimestepBeforePredictor', programs: [{ program_name: 'AFN_FreshAir' }] } };
}
