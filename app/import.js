import * as THREE from 'three';
import { importEpJSON, MODEL_VERSION } from '../src/model/import-epjson.js';
import { exportEpJSON, serializeEpJSON } from '../src/model/export-epjson.js';
import { frameOf, askNumber } from './sections.js';
import { View3D, fade, TYPE_COLORS, PROBLEM, OPEN_WINDOW, NO_PRESSURE, co2Color, CO2_SCALE, CATEGORICAL, FIELD_OF, REVEAL_SHARE } from './view3d.js';
import { footprintAxis, toAirflowNetwork, freshAirTargets, isToilet } from '../src/model/airflow-network.js';
import { outdoorAirByZone, requiredOutdoorAir } from '../src/solver/freshair.js';
import { newOccupancy, POPULATE_TYPE, SPACING, spacingOf, scatter, floorsAt, fittings, lightFittings, lightsAt, LIGHT_TYPES, ACTIVITIES, wattsOf, actOf, heatByZone, outline, centreOf, moveShape, turnShape, insidePoly, polyArea, layoutAxis, anchorOf, justSign, countOf, loopsOf, insideShape, shapeArea, kept, linesOf, insetLoops, boxIn, layerOf, overlapCount, ownOverlap, memberRects, convexOverlap, placesOf, presentOf, measuredOf, weldPolys, rng, presetOf, applyPreset, setPreset, duplicatePreset, seatsOf, setFloorsOf, footprintOf, zoneItems, saveConfig, openConfig, overwriteConfig, deleteConfig, configStatus, keyAt, keysOf, setKey, deleteKey, keyItems, shiftKeys, openItems, itemsKey, keyOverEvent, followTies, setWinKey, winKeyAt, winKeyHours } from '../src/model/occupancy.js';
import { ObjLibrary } from './objlib.js';
import { mountScheduleEditor, refreshScheduleEditor } from './schededit.js';
import { landFluid } from './landfluid.js';
import { loadSchedules, rulesOf } from '../src/model/schedrules.js';
import { SETS, prototypeSchedules, findPrototype, prototypeName, prototypeNote, addPrototype } from '../src/model/prototypes.js';
import { ASHRAE_62_1, VBBL_2025, ashraePeople, vbblPeople, USE_TYPE, AIR_TYPE, MAX_TYPE, LIGHTS_TYPE, ACTIVITY_TYPE } from '../src/model/occupancies.js';
import * as ZT from '../src/model/zonetemplates.js';
import * as GZ from '../src/model/glazing.js';
import { importHelp } from './importhelp.js';
import { applyLights, applyOccupancy, applyActivity, activityAt, peopleAt, SCHED_TOP } from '../src/model/loads.js';
import { OccupancyView } from './occupancy3d.js';
import { thermoLevel, thermoSvg } from './thermo.js';
import { label as svgLabel, gripMark, floorGumball, segDist, line as svgLine, handlesOn, setHandlesOn } from './handles.js';
import { interiorDoors, DOOR } from '../src/model/interior-doors.js';
import { buildNetwork, solveNetwork } from '../src/solver/network.js';
import { flowStreams } from '../src/solver/paths.js';
import { voxelize, prepareRoomFlow, roomFlow } from '../src/solver/roomflow.js';
import { GridFlow } from '../src/solver/grid.js';
import { co2Generation, outdoorAirSupply, outdoorCO2, stepCO2 } from '../src/solver/co2.js';
import { cellAt, cellCentre } from '../src/solver/roomflow.js';
import { gridFrame, inGridFrame, toGrid, fromGrid } from '../src/solver/frame.js';
import { FieldSlices, rampTemperature, AIR_DEFAULT } from './slices.js';
import { standardPressure } from '../src/solver/air.js';
import { AirflowParticles, temperatureColor, speedColor, SPEED_RANGE } from './particles.js';
import { SkyDome, VENT_BANDS, ventBandLabels } from './skydome.js';
import { windRoseData, windRoseGroup, windArrow, windSpeedAt, BAND_COLORS, SPEED_BANDS } from './windrose.js';
import { dateOf, hourIndex, outdoorAt, parseEPW } from '../src/model/weather.js';
import { addWindow, openingProblem, wallExtent } from '../src/model/edit.js';
import { addDoor, deleteDoor, addOpening, deleteOpening, massingOpening, setOpening, faceAxes as doorFaceAxes, massingGeometry as doorGeometry } from '../src/model/massing.js';
import { removeUnit, removedOf, putBackUnits, explodeArray } from '../src/model/massing.js';
import { addRoof, deleteRoof, roofOf, roofConflicts, roofsOf, roofCuts, insertStorey, moveRoofPoint, moveRoofEdge } from '../src/model/massing.js';
import { detectRoofs, retrimRoof, zoneShapes } from '../src/model/roofimp.js';
import { roofFaces } from '../src/model/roof.js';
import pc from 'polygon-clipping';
import { pushSurface, addZoneTo, splitZone, moveCorner, moveLevels, zonesCrossed, zonesCrossedAlong, splitZoneAlong, mergeZonesIn, mergeSurfacesIn } from '../src/model/editgeo.js';
import { ImportedHandles3D } from './impedit.js';
import { ASSEMBLY_SETS, CLASS_KEY, TYPICAL_ASSEMBLIES, TYPICAL_GLAZING, addTypicalAssembly } from '../src/model/assemblies.js';
import { CS_SETS, CS_MATERIALS, CS_ASSEMBLIES, CS_GLAZING, addCsAssembly, addCsGlazing, addCsMaterial } from '../src/model/libtemplates.js';
import { pathOf, pathCurve, pathOpenings, setPathSmooth, deletePath, applyPath, releasePathOpening, isPathOpening } from '../src/model/airpath.js';
import { readZoneResultsStream, mergeResults, zoneAtTime, windowAtTime, ventShare, surfaceAtTime, surfaceOutAtTime, surfaceHeatAtTime, resultsTiming, beamAt, balanceAt } from '../src/model/results.js';
import { layersOf as floorLayersOf, pulseResponse, floorPatches, patchField, R_BACK } from '../src/model/sunpatch.js';
import { solarPosition, sunVec } from './sky.js';
import { SASH_TYPES, sashAngle, freeFraction } from '../src/model/sash.js';
import { snapTo } from './snap.js';
import { daylightSavingDays, hourlyValues, weekdayOn } from '../src/model/schedules.js';
import { unitNormal } from '../src/model/geometry.js';
import { constructionProperties } from '../src/model/constructions.js';
import {
  edit, windowRect, rectProblem, clampRect, setWindowRect, setSurfaceConstruction, copyConstruction, setLayer, addLayer, removeLayer,
  moveLayer, moveLayerTo, assemblyTypeOf, setAssemblyType, ASM_TYPES, CLASS_TYPE, layersOf, baseConstruction, materialType, setZoneSetting, zoneSettings, schedulesOfType, MATERIAL_FIELDS, MATERIAL_KINDS, freeName as freeEpName,
  setMaterialField, newMaterial, newConstruction, rename, removeMaterial, removeConstruction, materialUses, constructionUses, copyMaterial,
} from '../src/model/edit.js';
import { HoverPick } from './hover.js';
import { WindowEditor } from './winedit.js';
import { WallEnds3D } from './wallends.js';
import { RoofGrips3D } from './roofgrips.js';
import { RAMPS, rampAt, rampCss, UNITS, niceRange, DEFAULT_RAMP, DEFAULT_RANGE, CAP_DEFAULT, bandOf, colourOf, bandWeight } from './ramps.js';
import { ENSEMBLES, CHAIRS, metOf, cloDynamic, cloOf, pmvPpd, operative, prevailingMean, adaptive, HEIGHTS, radiantMeans, verticalGradient } from '../src/model/comfort.js';
import { openColorPicker } from './colorpick.js';
import { commandLine } from './cmdline.js';
import {
  massing0, massingBlank, massingEpJSON, applyMassing, massingWindow, setOpeningAsm, breakOutWindow, massingGeometry, unitLayout, unitOf, isArray, brokenOf,
  faceLength, faceAxes, faceBearing, compassWord, zoneHeight, turnPlan, levelName, JUSTS, setJustify, deleteZone, floatingZones, zoneName,
  setArray, setBy, addWindows, setWindowSize, setWindowFigure, breakWindow, revertWindow, applyToArray, spreadSide, dragPitch, wallLine, freeWalls,
  WALL_LINES, setFaceLine, flipWall, deleteWall, wallsOn, sharingFaces, mergeZones,
} from '../src/model/massing.js';
import { PRESETS, SIZES } from '../src/model/windows.js';
import { massingPanel } from './massing-panel.js';
import { workspace } from './workspace.js';
import { PlanEdit } from './planedit.js';
import { LevelEdits, LevelMarks3D } from './levels.js';
import { viewsBar } from './viewsbar.js';
import { MassingEditor } from './massedit.js';
import { ModelTools } from './modeltools.js';
import { installDevHooks } from './devhooks.js';
import { VIEW_ONLY, PHONE } from './viewonly.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (x, digits = 1) => (x === null || x === undefined || Number.isNaN(x) ? '–' : Number(x).toFixed(digits));

// A table cell for a value with a source; inherited values show where they came from.
function cell(v, digits) {
  if (!v) return '<td class="muted">–</td>';
  if (v.source === 'inherited') {
    const f = v.from;
    const title = `${f.type} "${f.name}", field ${f.field}${f.derived ? ` (${f.derived})` : ''}`;
    return `<td title="${esc(title)}">${fmt(v.value, digits)}</td>`;
  }
  return `<td>${fmt(v.value, digits)}</td>`;
}

let model = null;
$('version').textContent = MODEL_VERSION;
const view = new View3D($('viewer'), { onSelect: showInfo });
// People and lights drawn into rooms (a draft: src/model/occupancy.js; the tools at the end of this
// file). Kept beside the model, not yet written to it, to EnergyPlus or to the room air.
let occ = newOccupancy();
let occShown = false;
const occView = new OccupancyView(view);
const occCache = new Map();
function peopleOf(c) {
  const key = JSON.stringify([c.shape, c.count, c.posture, c.seed, c.z, c.buffer, c.zone, c.spacing]);
  const hit = occCache.get(c.id);
  if (hit && hit.key === key) return hit.r;
  const r = scatter(c, floorsAt(model, c.z));
  occCache.set(c.id, { key, r });
  return r;
}
// Who is shown: each zone's target people (Full), or the share of it its occupancy schedule gives at the
// hour shown, in the places drawn (occupancy.js presentOf). occPresent: the keys of the
// places taken.
// The schedule whose editor shows in a zone's pop-up and the Zones window: 'occ', 'lights' or 'equip'.
let schedOpen = 'occ';
let occZonePick = null; // an array's parent zone being chosen in a view: { name: 'furn:3' } (occZonePickStart)
let occHour = 0, occPresent = null, occPresentKey = '', occLit = null; // occLit: how lit each fitting is now (key -> 0..1)
const occFraction = (zone) => { const z = model?.zones[zone]; return z?.people ? scheduleValues(z.people.schedule)?.[occHour] ?? 1 : 1; };
const occPlacesNow = () => placesOf(occ, peopleOf, (z) => floorsAt(model, z));
// A zone's targets (its settings): people (density x floor area; null without a People object) and
// lighting watts (null without Lights).
const occTargetPeople = (zone) => { const z = model?.zones[zone]; return z?.people?.density?.value != null ? z.people.density.value * z.floorArea.value : null; };
const occTargetLights = (zone) => { const z = model?.zones[zone]; return z?.lights?.powerDensity?.value != null ? z.lights.powerDensity.value * z.floorArea.value : null; };
// A copy of the model given each zone's people from its Typical and Max and schedule (loads.js
// applyOccupancy: drawing places people, it does not change how many), and its lights as drawn where
// its lighting setting says so (applyLights).
function occApplyLoads(ep) {
  applyLights(ep, occZoneLights());
  applyOccupancy(ep, occZonePeople());
  applyActivity(ep, occZoneActivity());
}
// ----- sun patches (src/model/sunpatch.js; PLAN.md, Sun patch) -----
// Where each window's direct sun lands on its zone's floor this hour, and the floor's rise above its
// mean there and where the patch was in the hours before (SUN_TRAIL), from EnergyPlus's beam through
// each window. The opening: the window's outline with the glass where Windows at puts it in the wall
// (REVEAL_SHARE: that share of the thickness outside the glass, the rest inside).
const SUN_TRAIL = 24;
let sunCache = null;
function sunFloors() {
  const key = `${$('window-depth').value}`;
  if (sunCache?.model === model && sunCache.key === key && sunCache.results === results) return sunCache;
  const resp = new Map(), floors = [], share = REVEAL_SHARE[$('window-depth').value] ?? 1;
  for (const [zone, z] of Object.entries(model.zones)) {
    const wins = [];
    for (const [name, w] of Object.entries(model.windows)) {
      const wall = model.surfaces[w.parent];
      if (wall?.zone !== zone || wall.boundary !== 'Outdoors' || !w.vertices?.length) continue;
      const n = unitNormal(w.vertices), t = model.constructions[wall.construction]?.thickness || 0;
      wins.push({ name, n, t, glass: (1 - share) * t, outline: w.vertices.map((p) => p.map((x, k) => x - n[k] * (1 - share) * t)) });
    }
    if (!wins.length) continue;
    for (const fn of z.surfaces) {
      const f = model.surfaces[fn];
      if (!f || f.surfaceType !== 'Floor' || !f.vertices?.length) continue;
      const L = floorLayersOf(model.epjson, f.construction);
      if (!L?.layers.length) continue;
      const rb = R_BACK[f.boundary] ?? R_BACK.Surface, rk = `${f.construction}|${rb}`;
      if (!resp.has(rk)) resp.set(rk, pulseResponse(L.layers, { rBack: rb, hours: SUN_TRAIL }));
      const poly = f.vertices.map((p) => [p[0], p[1]]);
      floors.push({ name: fn, zone, z: f.vertices.reduce((s, p) => s + p[2], 0) / f.vertices.length, poly, A: Math.abs(poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2), alpha: L.alpha, g: resp.get(rk), wins });
    }
  }
  sunCache = { model, key, results, floors, hours: new Map(), fields: new Map() };
  return sunCache;
}
// the sun at hour index i (its middle, standard time), in the model's axes; null below the horizon
function sunAtHour(i) {
  const h = ((i % 8760) + 8760) % 8760, p = solarPosition(Math.floor(h / 24) + 1, (h % 24) + 0.5, 'std');
  if (!(p.alt > 0)) return null;
  const [X, Y, Z] = sunVec(p.alt, p.az), a = ((model.site?.northAxis || 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [X * c - Y * s, X * s + Y * c, Z];
}
// each floor's patches in hour index i: { floor: { patches, won } }
function sunHour(i) {
  const S = sunFloors();
  if (S.hours.has(i)) return S.hours.get(i);
  const s = sunAtHour(i), out = {};
  if (s) for (const F of S.floors) out[F.name] = floorPatches(F.poly, F.z, F.wins.map((w) => ({ ...w, beam: beamAt(results, w.name, i) || 0 })), s);
  S.hours.set(i, out);
  return out;
}
// each floor's rise above its mean at hour index i (sunpatch.js patchField): { floor: field }, those with a patch now or in the trail
function sunFields(i) {
  const S = sunFloors();
  if (S.fields.has(i)) return S.fields.get(i);
  const hist = Array.from({ length: SUN_TRAIL }, (_, k) => sunHour(i - k)), out = {};
  for (const F of S.floors) {
    const h = hist.map((x) => x[F.name] || null);
    if (h.some((x) => x?.patches.length)) out[F.name] = { ...patchField(F.poly, h, F.g, F.alpha, F.A), z: F.z, poly: F.poly };
  }
  if (S.fields.size > 48) S.fields.clear();
  S.fields.set(i, out);
  return out;
}

// ----- activity (PLAN.md, Activity by people and furniture) -----
// What people are doing is each place's own (occupancy.js actOf): a crowd's activity, or that of the
// furniture's library item those at it sit at. A zone's W per person at an hour is the mean of those
// present then (presentOf: who fills which places as its schedule rises), of the places it holds then
// (a keyframed zone: its keyframe's). A zone with nothing drawn: the model's own (its People's schedule).
// (ACTIVITY_TYPE, a zone's own activity, 6-9 Dec: no longer used.)
const occActRec = (zone) => { const r = model?.epjson?.[ACTIVITY_TYPE]?.[zone]; return r && ACTIVITIES[r.typ] ? r : null; };
// the model's own W per person in a zone at hour h (its People's activity schedule), or null
const occModelWatts = (zone, h) => { const p = model?.zones[zone]?.people; return p?.activityLevel ? scheduleValues(p.activityLevel.from?.name)?.[h] ?? p.activityLevel.value : null; };
// (zone, hour) -> W per person of those present then, or null (nothing drawn in it then); the places
// (and keyframes' spans) worked out once, each span's people at a number worked out once
function occActivityBy() {
  const kp = {}, now = {}, memo = new Map();
  for (const z of kfZones()) kp[z] = kfSpans(z).map((sp) => ({ from: sp.from, to: sp.to, list: occMeasure(z, sp.items).list }));
  for (const p of occPlacesNow()) if (p.zone) (now[p.zone] ||= []).push(p);
  return (zone, h = occHour) => {
    const sp = kp[zone], si = sp ? sp.findIndex((x) => kfInSpan(x, h, sp.length)) : -1, list = sp ? sp[si]?.list || [] : now[zone] || [];
    if (!list.length) return null;
    const pz = model?.zones[zone]?.people, n = occPeopleAt(zone, pz ? scheduleValues(pz.schedule)?.[h] ?? 1 : 1, list.length), key = `${zone}|${si}|${n == null ? '' : Math.round(n)}`;
    if (!memo.has(key)) memo.set(key, presentOf(list, () => n).zones[zone]?.watts ?? null);
    return memo.get(key);
  };
}
// W per person in a zone at the hour shown (pres: who is present now, occPresentNow)
const occActNow = (zone, pres = occPresentNow()) => pres.zones[zone]?.watts ?? occModelWatts(zone, occHour);
// The people and activity the tool's own CO2 balance takes, as EnergyPlus is given them (occApplyLoads):
// each zone's people from its Typical, Max (no more than the places drawn) and occupancy schedule, at its
// activity (not set: the model's own). (zone, hour) -> { people, watts }
function occCO2Loads() {
  const by = occPlacesBy(), kp = kfPlaces(), at = (name, h) => (name ? scheduleValues(name)?.[h] ?? 1 : 1), actBy = occActivityBy();
  // the places at an hour: a keyframed zone's then (its keyframes), else as drawn now
  const placesAt = (zone, h) => { const sp = kp[zone]; return sp ? sp.find((s) => kfInSpan(s, h, sp.length))?.places ?? 0 : by[zone] || 0; };
  return (zone, hour) => {
    const p = model?.zones[zone]?.people;
    if (!p) return null;
    const t = occTargetPeople(zone);
    return {
      people: t == null ? null : peopleAt(t, occMaxPeople(zone), at(p.schedule, hour), placesAt(zone, hour)),
      watts: actBy(zone, hour),
    };
  };
}
// The heat the room air takes from each zone's people and lights at an hour, as populated (as EnergyPlus
// is given them): people (W) from its people and activity (occCO2Loads; activity not set: the model's at
// that hour), lights (W) its Typical or as drawn on its schedule (switched: the whole fittings lit).
// { zone: { people, lights } }
function occGainsAt(hour) {
  const loads = occCO2Loads(), fits = occFitsNow(), drawn = occDrawnBy(fits), lit = occ.lights.length ? occLightsNow(fits, hour).zones : {}, out = {};
  for (const [name, z] of Object.entries(model?.zones || {})) {
    const o = {}, l = z.people ? loads(name, hour) : null;
    if (l?.people != null) o.people = l.people * (l.watts ?? (z.people.activityLevel ? scheduleValues(z.people.activityLevel.from?.name)?.[hour] ?? z.people.activityLevel.value : 120));
    const L = occLightsFull(name, drawn[name] || 0);
    if (L != null) o.lights = occLightsRec(name).asDrawn && !occLightsRec(name).dim && lit[name] ? lit[name].on : L * occLightsFraction(name, hour);
    if (Object.keys(o).length) out[name] = o;
  }
  return out;
}
// Where the room air puts each zone's people and lights (grid.js gains): the people present at the hour
// shown in their places (x, y, floor, height: seated 1.2 m, standing 1.7 m, and their activity's W: their
// share of the zone's heat), and each fitting lit at the
// hour (x, y, z: its lamp, watts lit). { zone: { people, lights } }; a zone with nothing drawn is left out.
function occRoomPlaces(hour) {
  const out = {}, at = (z) => (out[z] ||= { people: [], lights: [] });
  if (occ.crowds.length || occ.furniture.length) for (const p of occFigures()) if (p.zone) at(p.zone).people.push([p.x, p.y, p.z, p.seated ? 1.2 : 1.7, wattsOf(p.act)]);
  if (occ.lights.length) {
    const fits = occFitsNow(), lv = occLightsNow(fits, hour).level, zoneOf = new Map(fits.map((f) => [f.key, f.zone]));
    for (const L of occ.lights) {
      const t = LIGHT_TYPES[L.type] || LIGHT_TYPES.ceiling, z = L.type === 'floor' ? L.z + (L.height ?? t.height) : (L.ceiling ?? L.z + 2.7) - (L.type === 'suspended' ? L.drop ?? t.drop : 0.03);
      fittings(L).forEach(([x, y], k) => { const key = `l${L.id}.${k}`, v = lv.get(key) ?? 1, zone = zoneOf.get(key); if (zone && v > 0) at(zone).lights.push([x, y, z, L.watts * v]); });
    }
  }
  return out;
}
// "Typical all day": a schedule at 1.0 every hour, a template to start a zone's activity profile from
// (its first edit gives the zone a copy)
const ACT_ALLDAY = 'Activity typical all day';
function addActAllDay(tx) {
  if (tx.epjson['Schedule:Year']?.[ACT_ALLDAY]) return;
  Object.assign(tx.get('Schedule:Day:Hourly', `${ACT_ALLDAY} day`, true), { schedule_type_limits_name: 'Fraction', ...Object.fromEntries(Array.from({ length: 24 }, (_, h) => [`hour_${h + 1}`, 1])) });
  const d = `${ACT_ALLDAY} day`;
  Object.assign(tx.get('Schedule:Week:Daily', `${ACT_ALLDAY} week`, true), Object.fromEntries(['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'holiday', 'summerdesignday', 'winterdesignday', 'customday1', 'customday2'].map((k) => [`${k}_schedule_day_name`, d])));
  Object.assign(tx.get('Schedule:Year', ACT_ALLDAY, true), { schedule_type_limits_name: 'Fraction', schedule_weeks: [{ schedule_week_name: `${ACT_ALLDAY} week`, start_month: 1, start_day: 1, end_month: 12, end_day: 31 }] });
}
// For EnergyPlus (loads.js applyActivity): each zone with people drawn in it (now, or at any of its
// keyframes), hour by hour, the W per person of those present (occActivityBy; hours with nothing drawn:
// the model's own, else 120 W); a zone with nothing drawn keeps the model's own
function occZoneActivity() {
  const by = occActivityBy(), keyed = new Set(kfZones()), placed = occPlacesBy(), out = {};
  for (const [z, zo] of Object.entries(model?.zones || {})) {
    if (!zo.people || (!keyed.has(z) && !placed[z])) continue;
    const hours = new Float32Array(8760);
    let any = false;
    for (let h = 0; h < 8760; h++) { const w = by(z, h); any ||= w != null; hours[h] = w ?? occModelWatts(z, h) ?? DEFAULT_WATTS; }
    if (any) out[z] = { hours };
  }
  return out;
}
// ----- lights (PLAN.md, Populate into EnergyPlus) -----
// A zone's lighting setting (its own record, LIGHTS_TYPE): As drawn (off at first: the template's
// W/m2) and Dimming (on at first: an on order's arrays dim together; off: whole fittings switch on)
const occLightsRec = (zone) => ({ asDrawn: false, dim: true, ...(model?.epjson?.[LIGHTS_TYPE]?.[zone] || {}) });
const occFitsNow = () => lightFittings(occ, (z) => floorsAt(model, z));
const occDrawnBy = (fits) => { const w = {}; for (const f of fits) w[f.zone] = (w[f.zone] || 0) + f.watts; return w; };
// The watts a zone's lights give at 1.0 on its schedule: Typical (the space use's W/m2 x floor area);
// As drawn, the fittings' watts, no more than Typical (those over it stay off). null: no lights.
const occLightsFull = (zone, drawn) => { const t = occTargetLights(zone); return occLightsRec(zone).asDrawn && drawn > 0 ? (t == null ? drawn : Math.min(t, drawn)) : t; };
const occLightsFraction = (zone, hour = occHour) => { const z = model?.zones[zone]; return z?.lights ? scheduleValues(z.lights.schedule)?.[hour] ?? 1 : 1; };
// How lit each fitting is at the hour shown (or another): its zone's watts then, on in on order (occupancy.js lightsAt)
function occLightsNow(fits = occFitsNow(), hour = occHour) {
  const drawn = occDrawnBy(fits);
  return lightsAt(fits, (z) => { const L = occLightsFull(z, drawn[z]); return L == null ? null : { watts: L * occLightsFraction(z, hour), dim: occLightsRec(z).dim }; });
}
// For EnergyPlus: the zones whose lights are as drawn, their watts at 1.0 and, switched, the fraction
// lit at each schedule value (whole fittings: a copy of the schedule for the zone)
function occZoneLights() {
  const fits = occFitsNow(), drawn = occDrawnBy(fits), out = {};
  // a keyframed zone's through the year: each span's own (loads.js applyLights, spans)
  for (const z of kfZones()) {
    if (!occLightsRec(z).asDrawn) continue;
    const spans = kfSpans(z).map((s) => ({ from: s.from, to: s.to, ...occLightsOf(z, occMeasure(z, s.items).fits) }));
    out[z] = { ...spans[0], spans };
  }
  for (const z of Object.keys(drawn)) {
    if (out[z]) continue;
    const r = occLightsRec(z), L = occLightsFull(z, drawn[z]);
    if (!r.asDrawn || !(L > 0)) continue;
    const mine = fits.filter((f) => f.zone === z), memo = new Map();
    const map = (v) => { if (!memo.has(v)) memo.set(v, (lightsAt(mine, () => ({ watts: L * v, dim: false })).zones[z]?.on || 0) / L); return memo.get(v); };
    out[z] = { watts: L, map: r.dim ? null : map };
  }
  return out;
}
// A zone's Max (its own record, MAX_TYPE), or null: not set (its Typical, the target above, is then the most)
const occMaxPeople = (zone) => { const r = model?.epjson?.[MAX_TYPE]?.[zone]; return r && Number.isFinite(r.people) && r.people >= 0 ? r.people : null; };
// The places drawn in each zone (seats and crowds' places): { zone: n }
const occPlacesBy = (all = occPlacesNow()) => { const n = {}; for (const p of all) if (p.zone) n[p.zone] = (n[p.zone] || 0) + 1; return n; };
// The people in a zone at an occupancy schedule value (0-1 of Typical, 1-2 on to Max: loads.js
// peopleAt), no more than the places drawn where there are any (PLAN.md, Typical and Max); null for a
// zone with no people set. Wanted: the people the schedule brings, places or not.
const occPeopleAt = (zone, v, places = occPlacesBy()[zone] || 0) => { const t = occTargetPeople(zone); return t == null ? null : peopleAt(t, occMaxPeople(zone), v, places); };
const occPeopleWanted = (zone, v) => { const t = occTargetPeople(zone); return t == null ? null : peopleAt(t, occMaxPeople(zone), v); };
// Each zone's Typical, Max and places drawn, for EnergyPlus (loads.js applyOccupancy)
// (a keyframed zone: its places through the year, each span's: loads.js applyOccupancy, spans)
const occZonePeople = () => { const by = occPlacesBy(), kp = kfPlaces(); return Object.fromEntries(Object.keys(model?.zones || {}).map((z) => [z, { typical: occTargetPeople(z), max: occMaxPeople(z), places: kp[z] ? kp[z][0].places : by[z] || 0, ...(kp[z]?.length > 1 && { spans: kp[z] }) }]).filter(([, v]) => v.typical != null)); };
// Who is present: the people Typical, Max and the schedule give now (Full: Typical), in the places drawn
// (occupancy.js presentOf: by the arrays' fill priority, a priority's arrays equally full).
// each zone's people now and those not placed, worked out once for a redraw's labels: { zone: { n, unplaced } }
let zoneNowCache = null;
function zoneNowPeople() {
  if (zoneNowCache) return zoneNowCache;
  const by = occPlacesBy(), pr = occPresentNow().zones, out = {};
  for (const z of Object.keys(model?.zones || {})) { const v = occFraction(z), n = occPeopleAt(z, v, by[z] || 0), want = occPeopleWanted(z, v); if (n != null) out[z] = { n, want, drawn: pr[z] ? pr[z].present - pr[z].unplaced : 0, unplaced: pr[z]?.unplaced || 0, short: by[z] ? Math.max(0, want - n) : 0 }; }
  zoneNowCache = out;
  queueMicrotask(() => { zoneNowCache = null; });
  return out;
}
const occPresentNow = (all = occPlacesNow()) => { const by = occPlacesBy(all); return presentOf(all, (z) => occPeopleAt(z, occFraction(z), by[z] || 0)); };
function occFigures(st = occ) {
  if (st !== occ) return [];
  const all = occPlacesNow(), r = occPresentNow(all);
  occPresent = r.keys;
  return all.filter((p) => occPresent.has(p.key));
}
const occLitKey = (lit) => (lit ? [...lit.values()].map((v) => Math.round(v * 20)).join() : '');
// A crowd set to Fill: as many people as its zone's Max (not set: Typical) less the zone's other places
// (seats, crowds not filling; crowds filling the same zone in turn), so the places drawn hold the most
// expected. Worked out as the drawing changes, kept as its count. **own**
function occFillCount(c, all = null) {
  const zone = c.zone || peopleOf({ ...c, count: Math.max(1, c.count) }).people.find((p) => p.zone)?.zone, want = zone && (occMaxPeople(zone) ?? occTargetPeople(zone));
  if (want == null) return { n: c.count, zone, want: null, others: 0 };
  all ??= placesOf({ ...occ, crowds: occ.crowds.filter((x) => !x.fill) }, peopleOf, (z) => floorsAt(model, z));
  const earlier = occ.crowds.filter((x) => x.fill && x.id < c.id && x.zone === zone).reduce((t, x) => t + (x.count || 0), 0);
  const others = all.filter((p) => p.zone === zone).length + earlier;
  return { n: Math.max(0, Math.ceil(want - 1e-9) - others), zone, want, others };
}
function occFillUpdate() {
  if (!model || !occ.crowds.some((c) => c.fill)) return;
  const all = placesOf({ ...occ, crowds: occ.crowds.filter((x) => !x.fill) }, peopleOf, (z) => floorsAt(model, z));
  for (const c of occ.crowds.filter((x) => x.fill).sort((a, b) => a.id - b.id)) c.count = occFillCount(c, all).n;
}
function occDraw() { occFillUpdate(); occLit = occ.lights.length && model ? occLightsNow().level : null; occView.update(occ, occFigures, selected, null, occLit); occPresentKey = `${occPresent ? [...occPresent].join() : ''}|${occLitKey(occLit)}`; ws.selection(); try { if (comfortWanted()) comfortSoon(); } catch { /* before comfort's settings */ } }
// the hour shown changed (solveAir): redrawn only when who is present, or how lit the lights are, has changed
let zoneNoteKey = '';
function occHourNow(hourAt) {
  occHour = hourAt;
  // the plans' zone notes (the people there now) drawn again when they change
  if (model) { const k = Object.entries(zoneNowPeople()).map(([z, p]) => `${z}:${p.drawn}:${p.want.toFixed(1)}`).join(); if (k !== zoneNoteKey) { zoneNoteKey = k; try { ws.relabel(); } catch { /* before the views */ } } }
  if (!(occ.crowds.length || occ.furniture.length || occ.lights.length)) return;
  const key = `${[...occPresentNow().keys].join()}|${occ.lights.length ? occLitKey(occLightsNow().level) : ''}`;
  if (key !== occPresentKey) occDraw();
}
// the 3D view resolves the names of people and lights for the selection
{
  const baseFind = view.find.bind(view);
  view.find = (name) => {
    const m = /^(crowd|light|furn):(\d+)$/.exec(String(name || ''));
    if (!m) return baseFind(name);
    const it = occListOf(m[1]).find((x) => x.id === Number(m[2]));
    return it ? { kind: m[1], item: { ...it, name }, polys: [] } : null;
  };
}
view.showFrameRate();
const air = new AirflowParticles(view);
const slices = new FieldSlices(view);
// the cuts' particles as dense and as fast as the 3D particles (Display settings ▸ Airflow particles)
slices.density = () => air.densityScale ?? 1;
// a plane shown in a plan or section view linked to it (its air worked out for it there, whether or not it cuts the 3D view)
slices.inViews = (p) => { try { return namedViews().some((v) => v.plane === p.id); } catch { return false; } };
slices.speed = () => air.speed ?? 1;
// the plan and section views linked to the planes draw the planes' own cuts and particles (viewair.js)
slices.onDrawn = () => { try { ws.airDrawn(); } catch { /* before the views are made */ } };
slices.onFrame = () => { try { ws.airFrame(); } catch { /* before the views are made */ } };
// the windows opened or shut: the plans and sections cut again (their glass where it stands now)
view.onWindowsSet = () => { try { ws.redraw(); } catch { /* before the views are made */ } };
// the wind changed (the time, or set by hand): the plans' wind drawn again
const planLayers = () => { try { ws.layersChanged(); } catch { /* before the views are made */ } };
for (const id of ['wind', 'wind-dir']) $(id).addEventListener('input', planLayers);
// The layer settings as the page opens them.
air.setVisible($('show-air').checked);
view.setProjection($('projection').querySelector('[aria-pressed="true"]').dataset.proj);
// The zone the pointer looks into: the room-air cell just in front of the surface hit (a floor and the
// ceiling below it share a place, so the surface alone does not say which room is seen).
function zoneUnder(e, h = view.hitAt(e)) {
  if (!h || !rooms) return null;
  const g = rooms.g, o = view.origin;
  for (const back of [0.3, 0.6, 0.9]) {
    const p = h.point.clone().addScaledVector(h.dir, -back);
    const c = cellAt(g, toGrid(g.frame, [p.x + o[0], p.y + o[1], p.z + o[2]]));
    if (c >= 0 && g.zone[c] >= 0) return g.zones[g.zone[c]];
  }
  return null;
}
// What a click would select, offered under the pointer, in this order: the whole zone; the window
// under it; the surface it is on, the side facing the view; the zone's floor; on a shared wall, its
// other side and the zone beyond. Shading, which belongs to no zone, comes first. Tab steps through
// them, outlined as offered.
function candidatesAt(e) {
  const h = view.hitAt(e), o = !occZonePick && occPickAt(e, h);
  if (!model) return [];
  const out = [];
  const add = (kind, name, label) => { if (name && !out.some((c) => c.kind === kind && c.name === name)) out.push({ kind, name, label }); };
  // people, furniture or a light in front of the building: offered first
  // (a person under the pointer: themselves first, then the array they are in; Tab steps between them)
  if (o) {
    const it = occFind(o), k = occKind(it);
    if (occHitKey != null) out.push({ kind: k, name: o, key: occHitKey, label: `Person | ${it.zone || 'no zone'}${occFeelLabel(occHitKey)}` });
    out.push({ kind: k, name: o, key: null, label: `${k === 'crowd' ? 'People' : k === 'light' ? 'Lights' : presetOf(occ, it.preset)?.name || 'Furniture'} | ${it.zone || 'no zone'}` });
  }
  if (!h) return out;
  const front = zoneUnder(e, h);
  const zone = (z) => { if (z && model.zones[z]) add('zone', z, `Zone | ${z}`); };
  if (h.kind === 'shading') add('shading', h.item.name, `Shading | ${h.item.name}`);
  const s = h.kind === 'surface' ? h.item : h.kind === 'window' ? model.surfaces[h.item.parent] : null;
  let near = null, far = null;
  if (s) {
    // The side facing the view: the one of the zone looked into, else the one whose outside faces the camera.
    const partner = s.adjacentSurface && model.surfaces[s.adjacentSurface];
    const faces = (x) => x.zone === front || (!front && unitNormal(x.vertices).reduce((a, n, i) => a + n * [h.dir.x, h.dir.y, h.dir.z][i], 0) < 0);
    [near, far] = partner && faces(partner) && !faces(s) ? [partner, s] : [s, partner];
  }
  const own = near?.zone || front || h.item?.zone;
  zone(own);
  if (h.kind === 'window') add('window', h.item.name, `Window | ${h.item.zone}`);
  if (h.kind === 'door') add('door', h.item.name, `Door | ${h.item.zone} – ${h.item.partnerZone ?? 'outdoors'}`);
  if (near) add('surface', near.name, `${near.csType} | ${near.zone}`);
  // a roof's surface: the roof itself next (Tab), to edit as a whole
  const rid = near && roofOfSurface(near.name);
  if (rid) add('roof', `roof:${rid}`, `Roof ${rid}`);
  // the zone's floor: its largest piece
  const floor = model.zones[own]?.surfaces.map((n) => model.surfaces[n]).filter((x) => /floor/i.test(x.surfaceType)).sort((a, b) => b.area - a.area)[0];
  if (floor) add('surface', floor.name, `${floor.csType} | ${floor.zone} floor`);
  if (far) { add('surface', far.name, `${far.csType} | ${far.zone}`); zone(far.zone); }
  for (const z of [front, h.item?.zone, h.item?.partnerZone]) zone(z);
  return out;
}
// A candidate's outline: a zone's edges once each; a surface, window or door's own edges.
function edgesOf(c) {
  if (/^(crowd|light|furn)$/.test(c.kind)) return c.key != null ? occView.edgesOf(c.name, c.key, true) : occView.edgesOf(c.name);
  const o = view.origin, pos = [], seen = new Set();
  const polys = c.kind === 'shading' ? model.shading.filter((x) => x.name === c.name) : c.kind === 'roof' ? roofPolys(Number(c.name.slice(5))) : view.find(c.name)?.polys || [];
  // with thickness: the outer bounds of the solids the walls are drawn as (a window or door: its own outline)
  const thick = !['shading', 'window', 'door', 'roof'].includes(c.kind) && view.outerOutlineOf(`${c.kind}:${c.name}`, polys);
  if (thick?.length) return thick;
  for (const { vertices: v } of polys) {
    for (let i = 0; i < v.length; i++) {
      const a = v[i], b = v[(i + 1) % v.length], k = [a, b].map((p) => p.map((x) => x.toFixed(3)).join()).sort().join('|');
      if (seen.has(k)) continue;
      seen.add(k);
      pos.push(a[0] - o[0], a[1] - o[1], a[2] - o[2], b[0] - o[0], b[1] - o[1], b[2] - o[2]);
    }
  }
  return pos;
}
// People, furniture or a light under the pointer in 3D, in front of the building (h: view.hitAt's), by
// name; selected there, its pop-up opens (its boundary is edited in a plan).
function occPickAt(e, h = view.hitAt(e)) {
  const o = occView.hitAt(e), ok = o && (!h || o.distance < h.distance) && occFind(o.name);
  occHitKey = ok ? o.key : null;
  return ok ? o.name : null;
}
// the person last pointed at (their place key), and their comfort for the label offered: the air about
// them and their value in the comfort model shown (Display settings ▸ People ▸ Comfort)
let occHitKey = null;
function occFeelLabel(key) {
  const e = key && comfortVals.get(key);
  if (!e) return '';
  const m = COMFORT.model, g = COMFORT.g[m], x = e[m];
  const val = x == null ? '' : `, ${COMFORT_WORD[m]} ${x > 0 && m !== 'vgrad' ? '+' : ''}${fmt(x, g.digits)} ${g.unit}`.trimEnd();
  return ` | ${fmt(e.t, 1)} °C, ${fmt(e.v, 2)} m/s${val}`;
}
view.pickFirst = (e) => (occZonePick ? null : occPickAt(e)); // (not while a zone is being picked for one)
// ----- a box dragged in 3D: what it holds (drawn to the right) or touches (to the left), as in plans -----
// Zones (their faces), windows and people, furniture and lights, by where they fall on screen; Shift
// adds. A press that a grip, gumball or handle takes (they stop it first) does not begin one. Not on
// a touch device (viewonly.js): there a one-finger drag orbits.
if (!VIEW_ONLY) {
  const el = view.renderer.domElement;
  let bx = null;
  const rect = document.createElement('div');
  rect.className = 'box3d';
  rect.hidden = true;
  view.container.appendChild(rect);
  const at = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  el.addEventListener('pointerdown', (e) => {
    bx = null;
    if (e.button !== 0 || !model || tools.tool || placing || view.sections.placing || occZonePick || e.defaultPrevented) return;
    bx = { a: at(e), b: at(e), on: false, id: e.pointerId };
  });
  el.addEventListener('pointermove', (e) => {
    if (!bx || !(e.buttons & 1)) { bx = null; return; }
    bx.b = at(e);
    if (!bx.on && Math.hypot(bx.b[0] - bx.a[0], bx.b[1] - bx.a[1]) < 6) return;
    bx.on = true;
    hover.clear();
    const [x0, x1] = [Math.min(bx.a[0], bx.b[0]), Math.max(bx.a[0], bx.b[0])], [y0, y1] = [Math.min(bx.a[1], bx.b[1]), Math.max(bx.a[1], bx.b[1])];
    Object.assign(rect.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
    rect.classList.toggle('crossing', bx.b[0] < bx.a[0]);
    rect.hidden = false;
  });
  addEventListener('pointerup', (e) => {
    const b = bx;
    bx = null;
    if (!b?.on) return;
    rect.hidden = true;
    selectNames(box3dPick(b.a, b.b), e.shiftKey);
    view.clicked = true;
  });
}
// What a box from a to b (canvas pixels) picks: held whole (drawn to the right) or touched (to the left).
function box3dPick(a, b) {
  const lo = [Math.min(a[0], b[0]), Math.min(a[1], b[1])], hi = [Math.max(a[0], b[0]), Math.max(a[1], b[1])], crossing = b[0] < a[0];
  const o = view.origin || [0, 0, 0], v = new THREE.Vector3();
  const scr = (p) => { const q = view.sections.screen(v.set(p[0] - o[0], p[1] - o[1], p[2] - o[2])); return [q.x, q.y]; };
  const inR = (p) => p[0] >= lo[0] && p[0] <= hi[0] && p[1] >= lo[1] && p[1] <= hi[1];
  const R = [[lo[0], lo[1]], [hi[0], lo[1]], [hi[0], hi[1]], [lo[0], hi[1]]];
  const cross = (p, q, r2, s2) => { const f = (A, B, C) => (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); return f(p, q, r2) * f(p, q, s2) < 0 && f(r2, s2, p) * f(r2, s2, q) < 0; };
  const touches = (L) => L.some(inR) || L.some((p, i) => R.some((q, j) => cross(p, L[(i + 1) % L.length], q, R[(j + 1) % 4]))) || (L.length > 2 && insidePoly(L, R[0]));
  const test = (loops) => (crossing ? loops.some(touches) : loops.every((L) => L.every(inR)));
  const out = [];
  for (const [z, zo] of Object.entries(model.zones)) {
    const loops = zo.surfaces.map((n) => model.surfaces[n]?.vertices).filter(Boolean).map((P) => P.map(scr));
    if (loops.length && test(loops)) out.push(z);
  }
  for (const [n, w] of Object.entries(model.windows)) if (w.vertices?.length && test([w.vertices.map(scr)])) out.push(n);
  const boxes = new Map();
  for (const ob of occView.objects) if (ob.name && ob.g.visible && ob.box && !ob.box.isEmpty()) (boxes.get(ob.name) || boxes.set(ob.name, new THREE.Box3()).get(ob.name)).union(ob.box);
  for (const [n, B] of boxes) {
    const c = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const q = view.sections.screen(v.set(k & 1 ? B.max.x : B.min.x, k & 2 ? B.max.y : B.min.y, k & 4 ? B.max.z : B.min.z)); return [q.x, q.y]; });
    if (crossing ? c.some(inR) || touches(c) : c.every(inR)) out.push(n);
  }
  return out;
}
const hover = new HoverPick(view, { candidatesAt, edgesOf });
// Pointing at a cut: its room-air cell outlined and the air's values, read from the room air as it is now.
// On a touch device (viewonly.js), which has no pointing without pressing, a tap on the cut does it.
{
  const el = view.renderer.domElement;
  let pending = false, last = null, tap = false;
  const probe = () => {
    pending = false;
    const still = tap || !last.buttons;
    const h = slices.visible && still ? view.hitAt(last) : null;
    const behind = h ? h.distance : Infinity; // along the same ray as the probe's (the parallel view's starts at its near plane)
    // a person pointed at (their comfort offered instead): no reading of the air
    const who = h || slices.visible ? occView.hitAt(last) : null, person = who && who.distance < behind;
    slices.showProbe(slices.visible && still && !person ? slices.probeAt(last, behind) : null, last);
  };
  el.addEventListener('pointermove', (e) => {
    last = e; tap = false;
    if (pending) return;
    pending = true;
    requestAnimationFrame(probe);
  });
  el.addEventListener('pointerleave', () => { if (!VIEW_ONLY) slices.showProbe(null); });
  if (VIEW_ONLY) {
    let down = null;
    el.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; slices.showProbe(null); });
    el.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return;
      last = e; tap = true; pending = true;
      requestAnimationFrame(probe);
    });
  }
}
view.offered = (e) => hover.pickFor(e);
// While a plane's or a window's handle is under the pointer, nothing else is offered.
view.busy = (e) => !!(placing || tools.active || view.sections.handleAt(e) || winEdit.handleAt(e) || massEdit.handleAt(e) || sky.handleAt(e));
hover.setEnabled(true); // (the selection preview: always on)
// A window's sill, head and jambs pushed and pulled in the view, and the window dragged across its wall.
const winEdit = new WindowEditor(view, {
  rectOf: (name) => (model ? windowRect(model, name) : null),
  problem: (name, r) => rectProblem(model, name, r),
  clamp: (name, r) => clampRect(model, name, r),
  floorOf: (name) => model.zones[model.windows[name].zone].bottom,
  depthOf: (name) => view.windowOffset(model.windows[name]),
  // a window of a massing's array is broken out of it, with the size and place it was given
  // a massing's window: its Size, bay and the top of its wall, and its figures typed as its Size keeps them
  sizeOf: (name) => {
    const at = massing && massingWindow(massing, name);
    if (!at) return null;
    const z = massing.zones[at.zone], g = z.faces[at.face], len = faceLength(massing, at.zone, at.face);
    const lay = unitLayout(g, len), cc = lay.first + at.index * lay.pitch, mid = faceMiddle(name), u = unitOf(g, at.index);
    return { free: !!g.broken?.[at.index], size: u.size || (g.fillW || g.fillH ? 'offset' : 'fixed'), bay: [mid + Math.max(cc - lay.pitch / 2, -len / 2), mid + Math.min(cc + lay.pitch / 2, len / 2)], top: at.z0 + zoneHeight(massing, at.zone) - (z.slab || 0), slab: (z.slab || 0) > 0 };
  },
  onFigure: (name, key, v) => {
    const at = massingWindow(massing, name);
    sideEdit({ zone: at.zone, face: at.face }, (x) => setWindowFigure(x, at.zone, at.face, at.index, key, v), `window ${at.index + 1}'s ${key} set`);
  },
  onCommit: (name, r) => (massing && massingWindow(massing, name)
    ? massingWindowEdit(name, r)
    : massing && massingOpening(massing, name) ? openingEdit(name, r)
    : applyEdit((tx, m) => setWindowRect(tx, m, name, r), `window ${name} moved or resized`, { geometry: true })),
});
view.onRender = () => followPop();
view.onDoors = () => { try { ws.selection?.(); } catch { /* before the workspace is made */ } }; // the plans' door swings follow the leaves
// A massing's zone pushed, pulled, moved and turned in the view (app/massedit.js).
const massEdit = new MassingEditor(view, {
  massing: () => massing, onChange: massingChange,
  isolated: () => false,
  windowAt: (e) => {
    if (!massing || !model) return null;
    const h = view.hitAt(e), at = h?.kind === 'window' && massingWindow(massing, h.item.name);
    return at ? { zone: at.zone, face: at.face, index: at.index, name: h.item.name } : null;
  },
  onPick: (name) => { if (selected !== name) view.select(name); },
  brokenWindows: () => (massing && model ? brokenNames().filter((n) => n !== selected).map((n) => model.windows[n]?.vertices).filter(Boolean) : []),
});
// A touch device only looks (viewonly.js): a window or a massing's zone selected is not taken up to
// be dragged, nor a window of an array slid along its wall.
if (VIEW_ONLY) { winEdit.start = () => false; massEdit.start = () => {}; massEdit.windowAt = () => null; }
// The massing's windows broken out of their arrays, worked out again only when the massing changes.
let brokenKey = '', brokenList = [];
function brokenNames() {
  const key = JSON.stringify(massing);
  if (key !== brokenKey) {
    brokenKey = key;
    brokenList = massingGeometry(massing).flatMap((z) => z.windows.filter((w) => massing.zones[z.zone].faces[w.face]?.broken?.[w.index]).map((w) => w.name));
  }
  return brokenList;
}
// The sky over the building (app/skydome.js): the sun at the hour picked, dragged to pick another,
// and true north on the horizon, dragged to set the model's north axis.
const sky = new SkyDome(view, {
  onTime: (doy, hour, at) => { $('day').value = doy; $('hour').value = Math.round((at ?? hour - 0.5) * 60); applyHour(); },
  onNorth: (deg) => {
    const name = Object.keys(model.epjson.Building || {})[0];
    if (!name) { popMessage('The model has no Building object to hold a north axis.'); updateSky(); return; }
    if (!applyEdit((tx) => { tx.get('Building', name).north_axis = deg; }, `north axis set to ${deg}°`, { geometry: true })) updateSky();
  },
});
let levelMarks = null, wallEnds = null, impEdit = null, roofGrips = null; // the levels' markers, a free wall's ends and an imported model's grips in 3D, made with the views below
view.beforeRender = () => { fadeLayers(); winEdit.beforeRender(); massEdit.beforeRender(); sky.beforeRender(); tools.beforeRender(); levelMarks?.draw(); wallEnds?.draw(); impEdit?.draw(); roofGrips?.draw(); };
// The modelling tools (app/modeltools.js): Add zone and Split zone, in the view's bar for a massing.
// Populate and Window or door: one button each, drawing (or placing) again what was drawn last
const POP_TOOLS = ['crowd', 'furniture', 'light'];
let popLast = 'crowd', openLast = 'window';
try { popLast = POP_TOOLS.includes(localStorage.getItem('nvv.poplast')) ? localStorage.getItem('nvv.poplast') : 'crowd'; openLast = localStorage.getItem('nvv.openlast') === 'door' ? 'door' : 'window'; } catch { /* not kept */ }
const tools = new ModelTools(view, {
  // an imported model's own corners and walls on a level, for Draw zone to snap to
  roomSnaps: (L) => {
    const z = levelsNow()?.[L]?.z, pts = new Map(), segs = [];
    if (!model || !Number.isFinite(z)) return { pts: [], segs };
    for (const s of Object.values(model.surfaces)) {
      if (!s.zone) continue;
      s.vertices.forEach((p, i) => {
        const q = s.vertices[(i + 1) % s.vertices.length];
        if (Math.abs(p[2] - z) < 0.05) pts.set(`${p[0].toFixed(3)},${p[1].toFixed(3)}`, [p[0], p[1]]);
        if (s.surfaceType === 'Wall' && Math.abs(p[2] - z) < 0.05 && Math.abs(q[2] - z) < 0.05) segs.push([[p[0], p[1]], [q[0], q[1]]]);
      });
    }
    return { pts: [...pts.values()], segs };
  },
  // a zone drawn on an imported model: from its level up to the first at least 2 m above (else 3 m up),
  // its settings the zone nearest it on that level's
  onDrawZone: (plate, L) => {
    const lv = levelsNow(), z0 = lv[L].z, z1 = lv.find((x) => x.z >= z0 + 2)?.z ?? z0 + 3;
    const c = [plate.reduce((t, p) => t + p[0], 0) / plate.length, plate.reduce((t, p) => t + p[1], 0) / plate.length];
    let template = null, best = Infinity;
    for (const z of Object.values(model.zones)) {
      for (const n of z.surfaces) {
        const s = model.surfaces[n];
        if (s.surfaceType !== 'Floor' || Math.abs(Math.min(...s.vertices.map((p) => p[2])) - z0) > 0.05) continue;
        const m = [s.vertices.reduce((t, p) => t + p[0], 0) / s.vertices.length, s.vertices.reduce((t, p) => t + p[1], 0) / s.vertices.length], d = Math.hypot(m[0] - c[0], m[1] - c[1]);
        if (d < best) { best = d; template = z.name; }
      }
    }
    let made = null;
    applyEdit((tx, m) => { made = addZoneTo(tx, m, plate, z0, z1, { template: template || Object.keys(m.zones)[0] }); }, `zone drawn, ${(z1 - z0).toFixed(2)} m high`, { geometry: true });
    if (made) popMessage(`${made}: from ${lv[L].name} up ${(z1 - z0).toFixed(2)} m, its settings ${template ? `${template}'s` : "the first zone's"}`);
  },
  // an imported model (no massing): Draw wall and Split zone cut its rooms with a line, Push/pull moves
  // its walls (the zones sharing them with them)
  imported: {
    isOn: () => !massing && !!model,
    wallAt: (e, ctx) => {
      let name = null;
      if (ctx) { const h = ctx.pickAt?.(e); name = h?.kind === 'surface' ? h.name : null; }
      else { const h = view.hitAt(e); name = h?.kind === 'surface' ? h.item.name : null; }
      return name && importedWall(name);
    },
    push: (name, d) => pushImportedWall(name, d),
    // Merge zones: the zone under the pointer (in a plan the room it is in, or a wall of it; in 3D a
    // surface of it), and its surfaces to outline ({ type, poly })
    zoneAt: (e, ctx) => {
      const h = ctx ? ctx.pickAt?.(e) : view.hitAt(e);
      let name = !h ? null : h.kind === 'zone' ? h.name : h.kind === 'surface' ? model.surfaces[ctx ? h.name : h.item.name]?.zone : null;
      // in a plan, over people, furniture or a light: the room they stand in
      if (!name && ctx && Number.isInteger(ctx.level?.())) { const q = ctx.pointAt?.(e); name = q ? floorsAt(model, occLevelZ(ctx.level())).find((f) => insidePoly(f.poly, q))?.zone : null; }
      return name && model.zones[name] ? name : null;
    },
    zoneSurfaces: (name) => (model.zones[name]?.surfaces || []).map((n) => model.surfaces[n]).filter(Boolean).map((s) => ({ type: s.surfaceType, poly: s.vertices })),
    // Merge surfaces, Remove seam: the zone surface under the pointer ({ name, zone, poly, type })
    surfaceAt: (e, ctx) => {
      const h = ctx ? ctx.pickAt?.(e) : view.hitAt(e), name = h?.kind === 'surface' ? (ctx ? h.name : h.item.name) : null, s = name && model.surfaces[name];
      return s?.zone ? { name, zone: s.zone, poly: s.vertices, type: s.surfaceType } : null;
    },
    seamsOf: (name) => importedSeams(name),
    mergeZones: (keep, others) => applyEdit((tx, m) => mergeZonesIn(tx, m, keep, others), `${others.join(', ')} merged into ${keep}`, { geometry: true }),
    mergeSurfaces: (names) => applyEdit((tx, m) => mergeSurfacesIn(tx, m, names), `${names.length} surfaces merged`, { geometry: true }),
    cutPreview: (a, b, L) => cutCrossed(a, b, L).flatMap((x) => x.part),
    // Airflow path: a door where the curve crosses a wall between rooms, a window where it crosses an
    // outside wall, on the plan's level, each placed as the Window or door tool places it (its type the
    // last picked), all one undo step. The path itself is not kept (a massing's is: its openings follow it).
    path: (curve, L) => importedPathOpenings(curve, L),
    // a wall drawn as a polyline: the rooms it runs right across ([{ zone, part }]); a point well inside
    // a room on the level (more than 60 mm in from its sides: a click there is a corner, not the end)
    cutAlongPreview: (pts, L) => cutCrossedAlong(pts, L),
    insideRoom: (p, L) => {
      const lv = levelsNow() || [];
      if (!lv[L]) return false;
      return floorsAt(model, lv[L].z).some((f) => insidePoly(f.poly, p) && f.poly.every((a, i) => { const b = f.poly[(i + 1) % f.poly.length], d = [b[0] - a[0], b[1] - a[1]], l2 = d[0] ** 2 + d[1] ** 2 || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / l2)); return Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t) > 0.06; }));
    },
    cutAlong: (pts, L) => {
      const crossed = cutCrossedAlong(pts, L);
      if (!crossed.length) { popMessage('The wall runs right across no room between its base and top: draw it from one side of a room to the other.'); return; }
      const made = [];
      applyEdit((tx, m) => { for (const x of crossed) made.push(splitZoneAlong(tx, m, x.zone, pts, { asm: $('wall-asm').value || null })); }, `${crossed.map((x) => x.zone).join(', ')} split by a wall`, { geometry: true });
      if (made.length) popMessage(`${crossed.map((x, i) => `${x.zone} → ${x.zone} and ${made[i]}`).join('; ')}`);
    },
    cut: (a, b, L) => {
      const crossed = cutCrossed(a, b, L);
      if (!crossed.length) { popMessage('The wall runs right across no room between its base and top: draw it from one side of a room to the other.'); return; }
      const made = [];
      applyEdit((tx, m) => { for (const x of crossed) made.push(splitZone(tx, m, x.zone, a, b, { asm: $('wall-asm').value || null })); }, `${crossed.map((x) => x.zone).join(', ')} split by a wall`, { geometry: true });
      if (made.length) popMessage(`${crossed.map((x, i) => `${x.zone} → ${x.zone} and ${made[i]}`).join('; ')}`);
    },
  },
  // Roof: the corners and walls of a massing's zones standing on the plan's storey or above it, to
  // snap the eave boundary to
  roofSnaps: (L) => roofFeet(L).reduce((o, R) => { R.forEach((a, k) => { o.pts.push(a); o.segs.push([a, R[(k + 1) % R.length]]); }); return o; }, { pts: [], segs: [] }),
  roofLoopAt: (L, s) => roofLoopAt(L, s),
  roofMode: () => ({ draw: $('roof-draw').querySelector('[aria-pressed="true"]')?.dataset.draw || 'line', chain: $('roof-chain').checked }),
  onRoofState: ({ part, eaveClosed }) => { $('roof-part').value = part; $('roof-part-l').hidden = !eaveClosed; queueMicrotask(placeToolset); },
  onRoofLevel: (L) => roofTab(true, L),
  onRoof: ({ eave, ridge, replace = null }) => {
    if (replace !== null) { roofOutlines(replace, eave, ridge); return; }
    if (!massing) {
      // an imported model: the zones the roof covers trimmed in its own surfaces
      const lv = levelsNow(), z0 = lv[Number($('roof-eave').value)]?.z, z1 = lv[Number($('roof-top').value)]?.z;
      if (!(z1 > z0)) { popMessage('The ridge must be above the eave.'); return; }
      let cut = [];
      if (applyEdit((tx) => { cut = retrimRoof(tx, null, { eave, ridge, z0, z1 }); }, 'roof drawn', { geometry: true })) popMessage(cut.length ? `The roof cuts ${cut.join(', ')}` : 'The roof cuts no zone: none stands within its eave boundary and rises past its eave.');
      return;
    }
    // the ridge on a new level a storey above the top one: the level made with the roof, one step
    const base = Number($('roof-eave').value), fresh = $('roof-top').value === 'new', top = fresh ? massing.levels.length : Number($('roof-top').value);
    if (!(top > base)) { popMessage('The ridge must be above the eave.'); return; }
    let id = null;
    if (!massingChange((m) => { if (fresh) insertStorey(m, m.levels.length - 2, 'above'); id = addRoof(m, { eave, ridge, base, top }); }, fresh ? 'roof drawn, with a level for its ridge' : 'roof drawn')) return;
    fillRoofTop(top);
    const cut = roofCuts(massing, id);
    popMessage(cut.length ? `Roof ${id} cuts ${cut.join(', ')}` : `Roof ${id} cuts no zone: none stands within its eave boundary and rises past its eave (${massing.levels[base].name}). Set its eave lower in its pop-up, or raise the zones.`);
  },
  massing: () => massing,
  // the massing's zone and face under the pointer (a window counts as its face), and the point hit in
  // the plan's own coordinates
  targetAt: (e) => {
    if (!massing || !model) return null;
    const h = view.hitAt(e);
    if (!h) return null;
    let t = null;
    if (h.kind === 'window') { const w = massingWindow(massing, h.item.name); t = w && { zone: w.zone, face: w.face }; }
    else if (h.kind === 'surface') { const s = massingTarget({ kind: 'surface', item: h.item }); t = s && { zone: s.zone, face: s.face ?? 'floor' }; }
    if (!t) return null;
    const o = view.origin, p = turnPlan([h.point.x + o[0], h.point.y + o[1]], -(massing.rot || 0));
    return { ...t, point: p };
  },
  onChange: (mutate, what) => massingChange(mutate, what),
  onAdded: (j) => { const z = massingGeometry(massing)[j]; if (z && model.zones[z.name]) view.select(z.name); },
  keepSeams: () => $('keep-seams').checked,
  alignMultiple: () => $('align-multi').checked,
  mergeMultiple: () => $('merge-multi').checked,
  needPlan: (e) => askPlan(e),
  onCtx: (c) => placeToolset(c ? c.el : null),
  pathSmooth: () => Number($('path-smooth').value) / 100,
  wallThickness: (asm) => asmThickness(asm),
  onWallLevels: (b, t) => { if (Number($('wall-base').value) === b && Number($('wall-top').value) === t) return; $('wall-base').value = String(b); fillTop(); $('wall-top').value = String(t); },
  wallProps: () => ({ asm: $('wall-asm').value, base: Number($('wall-base').value), top: Number($('wall-top').value), line: $('wall-line').value, chain: $('wall-chain').checked }),
  onTool: (tool) => {
    keepToolset();
    if (document.body.classList.contains('bedit')) queueMicrotask(occDraw); // the one edited drawn in full again
    document.body.classList.remove('bedit'); // a boundary edited sets it again once its tool is on
    // a boundary's shape pressed again after an edit let them all go (Edit boundary lets go of it after this)
    // (People cannot place one alone: back to Rectangle)
    const way = $('crowd-draw').querySelector('[aria-pressed="true"]')?.dataset.draw;
    if ((tool === 'crowd' || tool === 'light' || tool === 'furniture' || tool === 'room') && (!way || (way === 'one' && (tool === 'crowd' || tool === 'room')) || (tool === 'room' && (way === 'ellipse' || way === 'zone')))) $('crowd-draw').querySelector('[data-draw="rect"]')?.click();
    const asked = tool && (tools.asked || tool);
    for (const b of document.querySelectorAll('.mtools [data-tool]')) b.setAttribute('aria-pressed', String(!!asked && b.dataset.tool === asked));
    if (POP_TOOLS.includes(tool)) { popLast = tool; try { localStorage.setItem('nvv.poplast', tool); } catch { /* not kept */ } }
    $('populate-btn').setAttribute('aria-pressed', String(POP_TOOLS.includes(tool)));
    // a tool with things in the library opens it (folded) at them
    const libTab = { crowd: 'populate', furniture: 'populate', light: 'populate', wall: 'assemblies' }[asked];
    if (libTab) occLibReveal(libTab);
    $('keep-seams-l').hidden = tool !== 'merge' || !massing; // an imported model's zones have no seams to keep
    $('align-multi-l').hidden = tool !== 'align';
    $('merge-multi-l').hidden = tool !== 'merge' && tool !== 'mergefaces';
    $('draw-zone').setAttribute('aria-pressed', String(tool === 'room'));
    $('path-smooth-l').hidden = tool !== 'path';
    occBoundaryBar(tool);
    lightGroup.hidden = tool !== 'light';
    furnGroup.hidden = tool !== 'furniture';
    occLibShow();
    if (!tool) queueMicrotask(() => ws.selection()); // a tool done: the plans drawn again (a crowd's or light's grips come back)
    wallTab(tool === 'wall' && !!massing ? 'massing' : tool === 'cut' && tools.asked === 'wall' ? 'imported' : null);
    roofTab(tool === 'roof');
    queueMicrotask(placeToolset);
    if (tool) { winEdit.stop(); view.select(null); hover.clear(); cmdLine?.remember(TOOL_COMMAND[asked] || TOOL_COMMAND[tool]); }
  },
});
// On a touch device (viewonly.js) the modelling tools would make a change wanting a rerun: only
// Populate's (people, furniture, lights) start.
if (VIEW_ONLY) { const start = tools.start.bind(tools); tools.start = (t, ...a) => (['crowd', 'furniture', 'light'].includes(t) ? start(t, ...a) : rerunRefused()); }
for (const b of document.querySelectorAll('#model-tools [data-tool], #create-tools [data-tool], #opening-tools [data-tool], #populate-tools [data-tool]')) {
  // Add zone is dragged in, or clicked and then placed; Split zone stays on until Esc or a second click
  b.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !massing || b.dataset.tool !== 'add') return;
    const x0 = e.clientX, y0 = e.clientY;
    const move = (m) => {
      if (Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
      window.removeEventListener('pointermove', move);
      tools.start('add', true);
      b.dataset.dragged = '1';
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', () => window.removeEventListener('pointermove', move), { once: true });
  });
  b.addEventListener('click', () => {
    if (b.dataset.dragged) { delete b.dataset.dragged; return; }
    if (!massing && !model) return;
    if (boundOp(b.dataset.tool)) return;
    if (tools.tool === b.dataset.tool) tools.stop(); else { setPlacing(null); tools.start(b.dataset.tool); }
  });
}
// The model's outdoor limits for opening windows (its natural ventilation's), for the sky's weather
// dots: the first zone's that has them; EnergyPlus's own defaults where none are set.
function ventLimits() {
  for (const z of Object.values(model.zones)) {
    const v = z.ventilation && [...z.ventilation.stack, ...z.ventilation.wind, ...z.ventilation.other][0];
    if (v) return [v.controls.minOutdoorTemperature.value ?? -100, v.controls.maxOutdoorTemperature.value ?? 100];
  }
  return [-100, 100];
}
// The sky sized to the building, for the place, day and hour picked.
function updateSky() {
  if (!model) return;
  const loc = Object.entries(model.epjson['Site:Location'] || {})[0];
  sky.setPlace(weather?.location || (loc && { latitude: loc[1].latitude, longitude: loc[1].longitude, timeZone: loc[1].time_zone, name: loc[0] }));
  const { radius, height } = view.extent(), R = 1.45 * Math.max(2 * radius, height, 1);
  view.skyRadius = sky.shown ? R : 0;
  sky.update({ R, north: model.site.northAxis, doy: Number($('day').value), hour: hourEnding(), weather, interp: interpolating(), limits: ventLimits() });
  if (!play) sky.setTime(Number($('day').value), heldH() - (Number($('day').value) - 1) * 24); // the sun at the minute picked (the hour's middle, not interpolating)
}
$('show-sky').addEventListener('change', (e) => { sky.set({ shown: e.target.checked }); updateSky(); legend(); });
$('show-sun').addEventListener('change', (e) => sky.set({ sunShown: e.target.checked }));
$('sun-shadows').addEventListener('change', (e) => sky.set({ shadows: e.target.checked }));
$('sun-angle').addEventListener('change', (e) => sky.set({ sunAngle: e.target.checked }));
$('sun-weather').addEventListener('change', (e) => { sky.set({ weatherShown: e.target.checked }); fadeLayers(); view.render(); });
// Each group's figures and names, switched on their own.
for (const el of document.querySelectorAll('[data-labels]')) el.addEventListener('change', () => {
  const on = el.checked, k = el.dataset.labels;
  if (k === 'sky') sky.set({ labels: on });
  else if (k === 'sun') sky.set({ sunLabels: on });
  else if (k === 'preview') hover.setLabels(on);
  else if (k === 'rose') { roseLabels = on; drawRose(); }
});
// Each layer's opacity (Layers: a figure to scrub or type, as the shading tool's); a layer's multiplies
// its group's. The sky's go to the sky; the rest fade their objects as each frame is drawn.
const opacity = (k) => Math.max(0, Math.min(100, Number($(`op-${k}`)?.value ?? 100))) / 100;
function layerOpacity() {
  sky.set({ opacity: opacity('sky'), sunOpacity: opacity('sun'), labelOpacity: opacity('labels-sky'), sunLabelOpacity: opacity('labels-sun'), layerOpacity: Object.fromEntries(['paths', 'hours', 'grid', 'compass', 'dots'].map((k) => [k, opacity(`sky-${k}`)])) });
  view.render();
}
function fadeLayers() {
  fade(air.heads?.obj, opacity('air')); fade(air.trails?.obj, opacity('air'));
  fade(view.shading, opacity('shading'));
  const sunK = opacity('sun') * opacity('shadows') * sky.sunVisible(); // (Weather on: the shadows as faint as the sun is hidden)
  fade(view.skin, sunK); fade(view.ground, sunK);
  fade(view.overlay, opacity('rose'));
  for (const o of view.overlay?.children || []) if (o.isSprite) fade(o, opacity('rose') * opacity('labels-rose')); // the rose's labels
  fade(hover.outline, opacity('labels'));
  hover.layer.style.opacity = String(opacity('labels'));
  hover.tag.style.opacity = String(opacity('labels-preview')); // the name beside what a click would select
  if (levelMarks?.svg) levelMarks.svg.style.opacity = String(opacity('levels'));
  // the building: shown or not, wireframe, and its opacity
  view.buildingOp = opacity('building');
  view.applyBuilding?.();
  for (const o of view.buildingParts?.() || []) fade(o, view.buildingOp);
}
for (const el of document.querySelectorAll('[id^="op-"]')) el.addEventListener('input', layerOpacity);
// Display settings ▸ Building shown or not; ▸ Objects: each kind shown or not and at its opacity, plan
// cuts hiding them (with their contour), and drawn over the cuts' fills
$('show-building').addEventListener('change', (e) => { view.buildingOn = e.target.checked; view.render(); });
const occLayers = () => ({
  on: $('show-objects').checked, op: opacity('objects'), cutPlans: $('obj-cutplans').checked, contour: $('obj-contour').checked, onTop: $('obj-ontop').checked,
  ...Object.fromEntries(['people', 'furn', 'lights'].map((k) => [k, { on: $(`show-${k}`).checked, op: opacity(k) }])),
});
for (const id of ['show-objects', 'show-people', 'show-furn', 'show-lights', 'obj-cutplans', 'obj-contour', 'obj-ontop']) $(id).addEventListener('change', () => occView.setLayers(occLayers()));
occView.setLayers(occLayers());
for (const k of ['objects', 'people', 'furn', 'lights']) $(`op-${k}`).addEventListener('input', () => { occView.layers = { ...occView.layers, ...occLayers() }; occView.fadeMats(); });
// Display settings (the 3D view's and each plan's) dragged out by the grip at its top: it floats where
// it is dropped, staying open while the view is worked in (Esc leaves it), until its × or its own
// button puts it back under the button.
const FLOATABLE = '#layers-dd, details.vlayers';
const DDGRIP = '<div class="ddgrip" title="Drag out to float these settings where they do not cover the view"><span class="ddgrip-t">⠿⠿</span><button type="button" class="ddgrip-x" title="Put back under its button">×</button></div>';
function dockMenu(d) {
  d.classList.remove('floated');
  const m = d.querySelector(':scope > .ddmenu');
  if (m) for (const k of ['left', 'top', 'maxHeight', 'overflowY']) m.style[k] = '';
  const t = m?.querySelector('.ddgrip-t');
  if (t) t.textContent = '⠿⠿';
}
function floatMenuAt(m, x, y) {
  const w = m.getBoundingClientRect().width, L = Math.max(4, Math.min(innerWidth - w - 4, x)), T = Math.max(4, Math.min(innerHeight - 80, y));
  m.style.left = `${L}px`; m.style.top = `${T}px`;
  m.style.maxHeight = `${innerHeight - T - 8}px`; m.style.overflowY = 'auto';
}
document.addEventListener('pointerdown', (e) => {
  const grip = e.target.closest?.('.ddgrip');
  if (!grip || e.button !== 0) return;
  const m = grip.parentElement, d = m.parentElement;
  if (e.target.closest('.ddgrip-x')) { dockMenu(d); d.open = false; return; }
  e.preventDefault();
  const r = m.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, x0 = e.clientX, y0 = e.clientY;
  const move = (p) => {
    if (!d.classList.contains('floated')) {
      if (Math.hypot(p.clientX - x0, p.clientY - y0) < 5) return;
      m.style.left = `${r.left}px`; m.style.top = `${r.top}px`; m.style.width = '';
      d.classList.add('floated');
      grip.querySelector('.ddgrip-t').textContent = d.querySelector(':scope > summary')?.textContent.trim() || '';
    }
    floatMenuAt(m, p.clientX - dx, p.clientY - dy);
  };
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
});
// A dropdown menu opened: held within the window, moved in from its right edge and scrolling when it is
// taller (Layers in a short view).
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (!d.matches?.('details.dd')) return;
  if (!d.open) { if (d.classList.contains('floated')) dockMenu(d); return; }
  const m = d.querySelector(':scope > .ddmenu');
  if (!m) return;
  if (d.matches(FLOATABLE) && !m.querySelector(':scope > .ddgrip')) m.insertAdjacentHTML('afterbegin', DDGRIP);
  m.style.maxHeight = ''; m.style.overflowY = ''; m.style.left = '';
  const over = m.getBoundingClientRect().right - (innerWidth - 8);
  if (over > 0) m.style.left = `${-over}px`; // kept within the window's right edge
  const room = innerHeight - m.getBoundingClientRect().top - 12;
  if (m.scrollHeight > room) { m.style.maxHeight = `${Math.max(160, room)}px`; m.style.overflowY = 'auto'; }
}, true);
// A layer's opacity figure: dragged left or right (1% a pixel), or clicked to type it.
for (const fig of document.querySelectorAll('.lop[data-op]')) {
  const input = fig.querySelector('input'), show = () => { fig.firstChild.textContent = `${input.value}%`; };
  const set = (v) => { input.value = String(Math.max(0, Math.min(100, Math.round(v)))); show(); input.dispatchEvent(new Event('input', { bubbles: true })); };
  fig.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('input')) return;
    e.preventDefault();
    const x0 = e.clientX, v0 = Number(input.value);
    let moved = false;
    const move = (m) => { if (Math.abs(m.clientX - x0) > 2) moved = true; if (moved) set(v0 + (m.clientX - x0)); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', () => {
      window.removeEventListener('pointermove', move);
      if (moved) return;
      // a click: type it
      const box = document.createElement('input');
      box.className = 'valbox';
      box.value = input.value;
      fig.firstChild.textContent = '';
      fig.prepend(box);
      box.focus(); box.select();
      const done = (keep) => { const v = Number(box.value.replace('%', '').replace(',', '.').trim()); box.remove(); if (keep && Number.isFinite(v)) set(v); else show(); };
      box.addEventListener('keydown', (k) => { if (k.key === 'Enter') done(true); else if (k.key === 'Escape') done(false); k.stopPropagation(); });
      box.addEventListener('blur', () => done(true), { once: true });
    }, { once: true });
  });
}
for (const el of document.querySelectorAll('[data-sky]')) el.addEventListener('change', () => { sky.set({ layers: { ...sky.layers, [el.dataset.sky]: el.checked } }); legend(); });
let sliceRanges = {}, sliceTimer = 0, sliceLast = 0;
// Redraws the slices from the room air: the grid solver's fields, or ideal flow's speed and each
// room's own temperature. Throttled, since the simulation posts several steps a second.
function drawSlices(now = false) {
  // While a baked day plays, its blended fields; otherwise the live room air.
  const simulated = $('room-air').value === 'grid';
  const grid = liveGrid(), field = liveField();
  const any = view.sections.planes.some((p) => p.air.field || p.air.particles || p.air.arrows);
  if (!any || !model || !rooms || !airflow || (simulated ? !gridLive : !field)) { slices.hide(); sliceRanges = {}; legend(); return; }
  const wait = 300 - (performance.now() - sliceLast);
  if (!now && wait > 0) { clearTimeout(sliceTimer); sliceTimer = setTimeout(() => drawSlices(true), wait); return; }
  sliceLast = performance.now();
  sliceRanges = slices.update(roomAirSample(), null, rooms.g);
  legend();
  // a pop-up drawn before its plane's cut had values (a plane just placed): its range and Sync now,
  // unless something in it is being typed in
  // (only typing holds it back: a box ticked or a button pressed in the pop-up leaves the focus there,
  // and its Sync, drawn disabled until the cut has values, would otherwise stay so)
  const ae = document.activeElement, typing = !!ae?.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]), textarea, select');
  const due = view.sections.planes.filter((q) => q.awaitShown && (q.shown?.fill?.data || q.shown?.part?.data));
  const refill = due.length && !(typing && ae.closest('[data-plan-air]'));
  if (refill) try { ws.dataShown(); } catch { /* before the views */ } // (the views' data planes too)
  const tp = airTarget();
  const tpDone = !!tp?.awaitShown && !!(tp.shown?.fill?.data || tp.shown?.part?.data) && !(typing && $('info').contains(ae));
  if (tpDone) { tp.awaitShown = false; showInfo(current()); }
  if (refill) for (const q of due) if (q !== tp || tpDone) q.awaitShown = false;
}
// The room air as the cuts and the people read it, at points in model coordinates (null: no room air
// yet): inside, value(kind), velocity, temperature, co2, the cell's own values, the zone and its averages.
function roomAirSample() {
  const simulated = $('room-air').value === 'grid';
  const grid = liveGrid(), field = liveField();
  if (!model || !rooms || !airflow || (simulated ? !gridLive : !field)) return null;
  // points on the cuts are the model's; the grid's own axes may be turned to the building's (frame.js)
  const g = rooms.g, F = g.frame, L = (x, y, z) => toGrid(F, [x, y, z]);
  const fluid = (x, y, z) => { const c = cellAt(g, L(x, y, z)); return c >= 0 && g.zone[c] >= 0; };
  const velocity = simulated ? (x, y, z) => fromGrid(F, grid.velocityAt(L(x, y, z)))
    : (x, y, z) => { const c = cellAt(g, L(x, y, z)); return fromGrid(F, [field.velocity[3 * c], field.velocity[3 * c + 1], field.velocity[3 * c + 2]]); };
  const temperature = simulated ? (x, y, z) => grid.temperatureAt(...L(x, y, z)) : (x, y, z) => airflow.conditions.zones[g.zones[g.zone[cellAt(g, L(x, y, z))]]]?.t ?? 20;
  const co2 = (x, y, z) => co2Near(L(x, y, z));
  const zoneName = (x, y, z) => { const c = cellAt(g, L(x, y, z)); return c >= 0 && g.zone[c] >= 0 ? g.zones[g.zone[c]] : null; };
  // comfort (comfortValue): the air's temperature and speed here, in its zone
  const comfort = (kind, x, y, z) => comfortValue(kind, temperature(x, y, z), Math.hypot(...velocity(x, y, z)), zoneName(x, y, z));
  const value = (kind, x, y, z) => (kind === 'speed' ? Math.hypot(...velocity(x, y, z)) : kind === 'co2' ? co2(x, y, z) : kind === 'adaptive' || kind === 'pmv' ? comfort(kind, x, y, z) : temperature(x, y, z));
  // The cell's own values, as the solver holds them (no interpolation between cells): temperature and
  // CO2 at its centre, its velocity the mean of its opposite faces' (the solver's own cell-centred
  // velocity, as in its carrying step). For Cells fills, arrows and the probe on them.
  const cellOf = (x, y, z) => { const c = cellAt(g, L(x, y, z)); return c >= 0 && g.zone[c] >= 0 ? c : -1; };
  const cellVelocity = (x, y, z) => {
    const c = cellOf(x, y, z);
    if (c < 0) return [0, 0, 0];
    if (!simulated) return fromGrid(F, [field.velocity[3 * c], field.velocity[3 * c + 1], field.velocity[3 * c + 2]]);
    return fromGrid(F, [0, 1, 2].map((a) => 0.5 * (grid.FV[c * 6 + 2 * a] + grid.FV[c * 6 + 2 * a + 1])));
  };
  const cellValue = (kind, x, y, z) => {
    const c = cellOf(x, y, z);
    if (c < 0) return null;
    if (kind === 'speed') return Math.hypot(...cellVelocity(x, y, z));
    if (kind === 'co2') return simulated && grid.co2 ? grid.C[c] : co2(x, y, z);
    if (kind === 'adaptive' || kind === 'pmv') return comfortValue(kind, simulated ? grid.T[c] : temperature(x, y, z), Math.hypot(...cellVelocity(x, y, z)), g.zones[g.zone[c]]);
    return simulated ? grid.T[c] : temperature(x, y, z);
  };
  // the cell's centre, in model coordinates
  const cellCentreAt = (x, y, z) => { const c = cellOf(x, y, z); return c < 0 ? null : fromGrid(F, cellCentre(g, c)); };
  // The zone a point is in, and each zone's air on average (all of it, not just the cut), worked out
  // once per drawing when first asked; and what is known of the zone: its temperature as the results
  // (or the Indoor setting) give it, its CO2 by the results where they report it, and by the tool's own
  // balance.
  const zoneAt = (x, y, z) => { const c = cellAt(g, L(x, y, z)); return c >= 0 && g.zone[c] >= 0 ? g.zone[c] : -1; };
  let means = null;
  const zoneMean = (zi) => {
    if (!means) {
      const n = new Float64Array(g.zones.length), T = new Float64Array(g.zones.length), S = new Float64Array(g.zones.length), C = new Float64Array(g.zones.length);
      for (let c = 0; c < g.zone.length; c++) {
        const zi2 = g.zone[c];
        if (zi2 < 0) continue;
        n[zi2]++;
        if (simulated) {
          let v2 = 0;
          for (let a = 0; a < 3; a++) { const u = 0.5 * (grid.FV[c * 6 + 2 * a] + grid.FV[c * 6 + 2 * a + 1]); v2 += u * u; }
          S[zi2] += Math.sqrt(v2); T[zi2] += grid.T[c]; if (grid.co2) C[zi2] += grid.C[c];
        } else S[zi2] += Math.hypot(field.velocity[3 * c], field.velocity[3 * c + 1], field.velocity[3 * c + 2]);
      }
      means = g.zones.map((name, i) => ({
        name, speed: S[i] / (n[i] || 1),
        temperature: simulated ? T[i] / (n[i] || 1) : airflow.conditions.zones[name]?.t,
        co2: simulated && grid.co2 ? C[i] / (n[i] || 1) : airflow.co2?.[name] ?? null,
      }));
    }
    return means[zi];
  };
  const zoneKnown = (name) => {
    const H = airflow.hourAt, r = results && zoneAtTime(results, name, airflow.H ?? H + 0.5);
    return { t: airflow.conditions.zones[name]?.t ?? null, fromResults: !!r, co2Results: r?.co2 ?? null, co2Tool: airflow.co2?.[name] ?? null };
  };
  const comfortNote = (kind, x, y, z, cells) => comfortText(kind, cells ? cellValue('temperature', x, y, z) : temperature(x, y, z), Math.hypot(...(cells ? cellVelocity(x, y, z) : velocity(x, y, z))), zoneName(x, y, z));
  return { inside: fluid, value, velocity, temperature, co2, cellValue, cellVelocity, cellCentreAt, zoneAt, zoneName, zoneMean, zoneKnown, comfortNote };
}
let net = null, airflow = null; // the network for the loaded model, and its latest solution
const liveGrid = () => grid, liveField = () => field;
let co2Timer = 0, co2Last = 0, fieldLast = 0;
let rooms = null, field = null, fieldTimer = 0; // cells and faces for the room flow, and its latest field
// The grid solver runs in a worker; `grid` is the page's copy, reading the worker's latest step.
let worker = null, grid = null, gridLive = false;
function startGrid(m) {
  slices.hide(); // their particles read the room air being replaced; they start again with the next one
  worker?.terminate();
  worker = null; grid = null; gridLive = false;
  $('room-air-status').textContent = '';
  if ($('room-air').value !== 'grid') return;
  grid = new GridFlow(rooms, rooms.model);
  worker = new Worker(new URL('./grid-worker.js', import.meta.url), { type: 'module' });
  // the worker not loaded or failing (a browser without module workers, or out of memory, as a phone
  // may be): the room air as ideal flow, so the cuts still have air to show, and said
  const own = worker;
  worker.onerror = (e) => {
    if (worker !== own) return;
    console.warn('Room air worker failed:', e.message || e);
    $('room-air').value = 'ideal';
    restartAir();
    popMessage('The simulated room air could not run in this browser: the room air is ideal flow.', true);
  };
  worker.onmessage = ({ data }) => {
    if (data.type !== 'state' || !grid) return;
    gridAirTime = data.time;
    // how much air it could run a second at the largest air step (for Auto), and how it is keeping up
    const paceNow = quality().cap / Math.max(1e-3, data.ms / 1000); // air it could run a second at the longest step
    gridPace = gridPace ? gridPace * 0.85 + paceNow * 0.15 : paceNow;
    if (data.settled && !gridState?.settled && play) play.settledAir = data.settling; // the air this step took
    gridState = { behind: data.behind, settled: data.settled, settling: data.settling, still: data.still, at: performance.now() };
    airCorner();
    grid.FV.set(data.FV);
    grid.T.set(data.T);
    if (data.C) grid.C.set(data.C);
    drawSlices();
    if (comfortWanted()) comfortSoon();
    if (!gridLive && airflow) { gridLive = true; air.clear(); air.setField(grid, airflow.conditions); }
    const pace = data.dt / (data.ms / 1000);
    $('room-air-status').textContent = `${fmt(grid.fluid.length / 1000, 0)}k cells | computes ${pace.toFixed(1).padStart(4, ' ')}× real time`;
    const walls = Object.keys(airflow?.conditions.surfaceT || {}).length;
    $('room-air-status').title = `How fast this computer works the room air out: seconds of air a second, at the step it is taking now (not a playback speed: held at an hour, the settled air runs in real time; as the day plays, see Speed). Simulated air time ${fmt(data.time, 0)} s; this step ${fmt(data.ms, 0)} ms for ${fmt(data.dt, 2)} s of air, ${data.iterations} pressure iterations. `
      + (walls ? `Walls, floors and windows warm or cool the air at the inside temperatures of the results (${walls} surfaces).` : 'Surfaces neither warm nor cool the air: the results have no surface temperatures; a rerun adds them.');
  };
  worker.postMessage({ type: 'model', epjson: m.epjson, cell: roomCell(), turbulence: turbulenceOn(), systemLess: systemLessOn() });
  worker.postMessage({ type: 'live', mode: 'free', rate: heldRate() });
  gridPace = null; gridState = null;
  if (play) { play.regime = null; play.warming = true; } // the new worker told how to keep up, its air settled first
}
// How far the simulated room air has settled under its conditions, in the view's corner under the
// frame rate (and why: a change of conditions, or still air).
const airBox = document.createElement('div');
airBox.className = 'fpsbox airbox';
$('viewer').appendChild(airBox);
// The room air in the view's corner, under the frame rate: how it is being worked out (Transient: in
// step with the day, or with the hour held; Steady state: settled at each weather step), the speed the
// day plays at, and whether it has settled under the conditions shown. Every view of the air (the
// cuts' fills and particles, the 3D particles) reads this one simulation.
function airCorner() {
  const sim = $('room-air').value === 'grid' && worker && gridState, P = play;
  // shown only while the air is drawn: in 3D a cut's data or the particles; in a plan or section, its plane's data
  const shown3d = !!model && ($('show-air').checked || (slices.visible && view.sections.planes.some((q) => q.shown && !q.dataOff)));
  airBox.hidden = !shown3d;
  if (!model) { try { ws.airStatus('', '', () => false); } catch { /* before the views are made */ } return; }
  if (sim) playControls(); // the most the day can play at without waiting, as the pace is known
  let how, tip;
  if (!sim) { how = 'Ideal flow | steady'; tip = 'Ideal flow: the smoothest path between the openings, worked out at once for each set of conditions; it has no time of its own.'; }
  else if (P?.warming) { how = 'Settling'; tip = 'The room air settling under the first weather step before the day starts.'; }
  else if (P && playRegime() === 'settle') { how = 'Steady state at each step'; tip = 'At each weather step the room air is run (by the same transient solver, in 2 s steps, as fast as the computer can) until it stops changing: a steady state for that step\'s conditions; between steps it runs on under them.'; }
  else if (P) { how = 'Transient'; tip = 'The room air runs in step with the day: each second of the day, a second of air physics.'; }
  else { how = 'Time held'; tip = 'The room air under the time picked, at its own steps: it settles as fast as the computer can to the flow those conditions give (steady on average), then runs on in real time, wandering about it as real air does, so the cuts change a little from moment to moment.'; }
  const speed = P ? ` | ${P.played !== null && P.played !== undefined && P.played < 0.9 * playSpeed() ? `${times(P.played)} of ${times(playSpeed())}` : times(playSpeed())}` : '';
  const settle = !sim || P?.warming ? '' : gridState.settled ? (P ? ' | settled' : ' | settled | real time') : ` | settling ${Math.round(gridState.settling ?? 0)} s${P ? '' : ` | ${heldLabel()}`}`;
  const text = how + speed + settle;
  if (airBox.textContent !== text) airBox.textContent = text;
  airBox.title = `${tip}${sim ? ' Settling: the air still changing towards the flow its conditions give (the figure is the air time since they changed); settled once its change has stopped falling, what is left being the flow\'s own wandering.' : ''} Every view of the air reads this one simulation.${sim ? (turbulenceOn() ? ' Turbulence: zero-equation (Chen).' : ' Turbulence: off.') : ''}${gridAirTime && sim ? ` Air time in all ${Math.round(gridAirTime)} s.` : ''}`;
  try { ws.airStatus(text, airBox.title, (q) => !!q && !q.dataOff && slices.visible); } catch { /* before the views are made */ }
}

// Windows opened or closed one by one (by window name) or room by room (by zone), over the Windows setting.
const windowSet = new Map(), roomSet = new Map();
// Window and door types (the library's Openings): the size one is placed at (a window's sill too), a
// window's sash, and the maximum opening factor: the share of the opening open when it is fully open
// (EnergyPlus's Window/Door Opening Factor). A window type's at first: what its sash frees at its
// hinge's limit, to 0.05 below. typeSet: each window or door given a type (placed as one, or picked in
// its pop-up), by name; one without a type keeps the model's (an added door: 1).
const OPEN_TYPES = [
  { id: 'win-casement', cat: 'window', name: 'Casement', sash: 'casement', w: 1.2, h: 1.5, sill: 0.9 },
  { id: 'win-awning', cat: 'window', name: 'Awning', sash: 'awning', w: 1.2, h: 0.9, sill: 1.2 },
  { id: 'win-hopper', cat: 'window', name: 'Hopper', sash: 'hopper', w: 1.2, h: 0.6, sill: 2.0 },
  { id: 'door-single', cat: 'door', name: 'Door', w: DOOR.width, h: DOOR.height, maxFactor: 1 },
  { id: 'door-double', cat: 'door', name: 'Double door', w: 1.8, h: DOOR.height, maxFactor: 1 },
];
for (const t of OPEN_TYPES) if (t.cat === 'window') t.maxFactor = Math.floor(sashAngle(t.sash, t.w, t.h, 1).maxFraction * 20 + 1e-9) / 20;
const openActive = { window: 'win-casement', door: 'door-single' }; // the type placed next
let openNext = 1;
const typeSet = new Map();
const openType = (name) => OPEN_TYPES.find((t) => t.id === typeSet.get(name)) || null;
// Sashes set window by window ({ type, hinge }), over the window's type and the Sashes setting.
const sashSet = new Map();
// (a window with no type of its own: a casement, unless its pop-up sets another)
const sashOf = (name) => ({ type: openType(name)?.sash || 'casement', hinge: 'left', ...sashSet.get(name) });
// How a window's sash opens to give `fraction` of its rough opening: { angle, fraction, reachable, maxFraction }.
const sashFor = (l, fraction) => sashAngle(sashOf(l.name).type, l.width, l.height, fraction);
// Each window's and door's opening amount: 0 to 1 of its maximum opening factor (1, fully open, unless
// set; the Opening slider). The factor EnergyPlus gets is amount x maximum, as its venting modulation
// scales the Window/Door Opening Factor.
const amountSet = new Map();
// A window's maximum: its type's, else the model's opening factor (its operable fraction), no more than
// its sash frees at its hinge's limit. A door's: its type's, else the model's (an added door's 1).
const wantedMax = (l) => openType(l.name)?.maxFactor ?? l.openFactor;
const maxFactorOf = (l) => (l.door ? wantedMax(l) : Math.min(wantedMax(l), sashFor(l, 1).maxFraction));
const amountOf = (l) => (amountSet.has(l.name) ? amountSet.get(l.name) : 1);
// The opening factor at a window's amount (its sash stands at the angle freeing that share, sashFor).
const openFraction = (l) => amountOf(l) * maxFactorOf(l);
// A door swings on its hinge to 90° when fully open, its leaf drawn at amount x 90°; its opening factor
// amount x its maximum.
const DOOR_MAX_ANGLE = 90;
const doorAmountOf = (name) => (amountSet.has(name) ? amountSet.get(name) : 1);
const doorFraction = (l) => doorAmountOf(l.name) * maxFactorOf(l);
let weather = null, weatherHour = null, roseLabels = true; // the weather file and the hour picked from it
let results = null; // zone conditions hour by hour from a results file, for the loaded model
let esoSource = null; // where the results file in use comes from: { name, blob() }, for Export .eso

// The network's conditions at an hour index: the outdoor air given, rooms from the results (or the
// Inside setting) and windows and doors as set, following the results' own openings where asked.
// H: the moment (hours since 1 January, standard time); hourAt: the hour it falls in, for schedules.
// The results are read at the moment (src/model/results.js: each hour's or step's mean stands at its
// middle, values between are interpolated; window openings and ventilation are the step's own).
// span (hours): while playing, the weather step's length: windows open as far as they were on average
// over it, so a step longer than the results' steps keeps the air they let through.
function conditionsAt(hourAt, outdoor, site, H = hourAt + 0.5, span = 0) {
  const tIn = Number($('t-in').value), mode = $('windows').value;
  const inside = (z) => (results && zoneAtTime(results, z, H, outdoor.pressure)) || { t: tIn, w: 0.008, vent: null };
  const conditions = {
    site, outdoor,
    zones: Object.fromEntries(net.zones.map((z) => [z, inside(z)])),
    open: Object.fromEntries(net.links.filter((l) => l.control === 'zone' || l.door).map((l) => {
      // doors between rooms as the Doors setting (As in results: each door's opening where the run reports
      // it, else open); a door to outdoors shut until opened
      if (l.door) {
        if (windowSet.has(l.name)) return [l.name, windowSet.get(l.name) ? doorFraction(l) : 0];
        const dm = $('doors').value, rep = dm === 'results' && results ? windowAtTime(results, l.name, H, span) : null;
        if (rep !== null) return [l.name, rep > 0 ? doorFraction(l) * Math.min(1, rep / (wantedMax(l) || 1)) : 0];
        return [l.name, l.to !== null && dm !== 'closed' ? doorFraction(l) : 0];
      }
      // As in results: an airflow network run gives each window's opening; otherwise the zone's ventilation.
      // Each window opens as far as its sash allows towards the fraction asked of it.
      const reported = mode === 'results' && results ? windowAtTime(results, l.name, H, span) : null;
      if (reported !== null && !windowSet.has(l.name) && !roomSet.has(l.from)) return [l.name, reported > 0 ? sashFor(l, reported).fraction : 0];
      // simple airflow results: open for the share of the step the zone's ventilation ran
      if (windowSet.has(l.name)) return [l.name, windowSet.get(l.name) ? openFraction(l) : 0];
      if (roomSet.has(l.from)) return [l.name, roomSet.get(l.from) ? openFraction(l) : 0];
      if (mode === 'open') return [l.name, openFraction(l)];
      // simple airflow results: open for the share of the step (or hour) the zone's ventilation ran
      return [l.name, mode === 'results' && results ? openFraction(l) * (ventShare(results, l.from, H, span) ?? 0) : 0];
    })),
  };
  // keyframed windows (not set by hand): at least their keyframe's opening (wkKey)
  if (wkOn()) for (const l of wkLinks()) {
    if (!(l.name in conditions.open) || windowSet.has(l.name) || roomSet.has(l.from)) continue;
    const k = winKeyAt(occ, l.from, l.name, hourAt);
    if (k) conditions.open[l.name] = Math.max(conditions.open[l.name], k.amount * maxFactorOf(l));
  }
  // keyframed doors (not set by hand): their keyframe's opening
  if (wkOn()) for (const l of dkLinks()) {
    if (!(l.name in conditions.open) || windowSet.has(l.name)) continue;
    const k = winKeyAt(occ, l.from, l.name, hourAt);
    if (k) conditions.open[l.name] = k.amount * maxFactorOf(l);
  }
  // Open windows' sashes: a hopper or awning shapes its flow in the network, and every sash spreads
  // its air along it in the room air.
  conditions.sashes = Object.fromEntries(net.links.filter((l) => l.control === 'zone' && conditions.open[l.name] > 0)
    .map((l) => [l.name, { ...sashOf(l.name), angle: sashFor(l, conditions.open[l.name]).angle }]));
  return conditions;
}

// CO2 in each zone (ppm), the mean over the hour picked, as EnergyPlus reports it. It builds up over
// hours, so the balance steps through the two days before from outdoor levels: each hour with its own
// weather (this hour's held without a weather file), the results' room temperatures, the windows and
// doors as set now, people from the model's schedules and the outdoor air its ventilation equipment
// supplies.
const CO2_HOURS = 48;
// CO2 in each zone as the results give it, where they report it for every zone (as temperatures, the
// rooms' levels are EnergyPlus's; the tool's own balance only stands in where they do not); between the
// results' hours while the day plays. null where they do not.
function co2FromResults(H) {
  if (!results || !net.zones.every((z) => results.zones[z]?.co2)) return null;
  return Object.fromEntries(net.zones.map((z) => [z, zoneAtTime(results, z, H).co2]));
}
function co2History(hourAt, solutionNow, site, outdoorNow) {
  const volumes = net.zones.map((z) => model.zones[z].volume.value), loads = occCO2Loads();
  let C = null;
  for (let k = CO2_HOURS - 1; k >= 0; k--) {
    const i = (hourAt - k + 8760) % 8760;
    const outdoor = k && weather ? outdoorAt(weather, Math.floor(i / 24) + 1, (i % 24) + 1) : outdoorNow;
    const solution = k ? solveNetwork(net, conditionsAt(i, outdoor, site)) : solutionNow;
    const co = outdoorCO2(model, i);
    const generation = co2Generation(model, net.zones, i, loads), supply = systemLessOn() ? net.zones.map(() => 0) : outdoorAirSupply(model, net.zones, i, site.elevation);
    C ??= net.zones.map(() => co);
    if (k) { C = stepCO2(net, solution, C, 3600, volumes, generation, co, supply); continue; }
    // The hour picked, in 10-minute steps, averaged.
    const mean = C.map(() => 0);
    for (let s = 0; s < 6; s++) {
      C = stepCO2(net, solution, C, 600, volumes, generation, co, supply);
      C.forEach((c, z) => { mean[z] += c / 6; });
    }
    return Object.fromEntries(net.zones.map((z, i) => [z, mean[i]]));
  }
}

// Colour by Surface temperature's range when synced: the lowest to highest face temperature, out to
// whole degrees and at least SURF_SPAN wide (centred), so a day's swing still reads; null with none.
const SURF_SPAN = 4;
function surfaceRange(values) {
  if (!values.length) return null;
  let a = Math.floor(Math.min(...values)), b = Math.ceil(Math.max(...values));
  if (b - a < SURF_SPAN) { const m = (a + b) / 2; a = Math.floor(m - SURF_SPAN / 2); b = a + SURF_SPAN; }
  return [a, b];
}

// Solves the network for the conditions in the Airflow controls and hands the flows to the particles.
function solveAir() {
  if (!model || !net) return;
  // The site comes from the weather file when there is one, else from the model, else sea level.
  const loc = weather?.location || Object.values(model.epjson['Site:Location'] || {})[0] || {};
  const site = { elevation: loc.elevation ?? 0, latitude: loc.latitude ?? 45 };
  const hourAt = hourIndex(Number($('day').value), hourEnding()), H = momentH();
  if (followKeys(hourAt) === 'committed') return; // (the zones put to their keyframes: solved then)
  const outdoor = {
    t: Number($('t-out').value), w: weatherHour?.w ?? 0.008, pressure: weatherHour?.pressure ?? standardPressure(site.elevation),
    windSpeed: Number($('wind').value), windDirection: Number($('wind-dir').value),
  };
  const conditions = conditionsAt(hourAt, outdoor, site, H, playAt ? (play?.stepMin ?? 10) / 60 : 0);
  view.setPeople(peopleNow(hourAt));
  occHourNow(hourAt);
  const mode = $('windows').value;
  // Surfaces' inside temperatures this hour, where the results have them (the tool's reruns do).
  conditions.surfaceT = {};
  if (results?.surfaces) {
    for (const name of [...Object.keys(model.surfaces), ...Object.keys(model.windows)]) {
      const t = surfaceAtTime(results, name, H);
      if (t !== null) conditions.surfaceT[name] = t;
    }
  }
  // and their outside faces' (runs since 7 Dec 2026), for Colour by Surface temperature: both faces of
  // every surface and window on a scale over this hour's values
  const surfaceOut = {};
  if (results?.surfacesOut) {
    for (const name of [...Object.keys(model.surfaces), ...Object.keys(model.windows)]) {
      const t = surfaceOutAtTime(results, name, H);
      if (t !== null) surfaceOut[name] = t;
    }
  }
  // the floors' sun patches this hour and their trail (results with each window's beam)
  const sunNow = results?.beam && Object.keys(results.beam).length ? sunFields(hourAt) : null;
  if (sunNow) { const F = gridFrame(model); conditions.sunPatch = Object.fromEntries(Object.entries(sunNow).map(([k, f]) => [k, { x0: f.x0, y0: f.y0, d: f.d, nx: f.nx, ny: f.ny, dT: f.dT, cos: F?.cos ?? 1, sin: F?.sin ?? 0 }])); } // (cos, sin: the room air's grid turned from the model's axes)
  view.setSunPatches(sunNow);
  view.setSurfaceTemps({ in: conditions.surfaceT, out: surfaceOut });
  // and the heat each gives the air beside it, as EnergyPlus works it out (where the results have it),
  // where the results have it; the room air uses its inside temperature at a fixed coefficient otherwise
  conditions.surfaceHeat = {};
  if (results?.surfaceHeat) {
    for (const name of [...Object.keys(model.surfaces), ...Object.keys(model.windows)]) {
      const q = surfaceHeatAtTime(results, name, H);
      if (q !== null) conditions.surfaceHeat[name] = q;
    }
  }
  const solution = solveNetwork(net, conditions);
  const flows = flowStreams(net, solution, conditions);
  // CO2 keeps the last figures until its history (up to a few seconds in large models) is redone once the controls settle.
  airflow = { solution, flows, conditions, co2: airflow?.co2 ?? null, site, outdoor, hourAt, H };
  if (comfortWanted()) comfortSoon();
  clearTimeout(co2Timer);
  co2Timer = setTimeout(() => {
    co2Last = performance.now();
    const now = airflow;
    if (now?.solution !== solution) return;
    now.co2 = co2FromResults(H) || co2History(hourAt, solution, site, outdoor);
    view.setCO2(now.co2);
    // The grid solver carries CO2 within rooms, each zone's mean held at these levels.
    if (grid && worker) {
      const co2 = co2Message(hourAt, now.co2, site);
      grid.setCO2(co2);
      worker.postMessage({ type: 'co2', co2 });
    }
    if (view.sections.planes.some((q) => q.air.field === 'co2')) drawSlices(true);
    if ($('color-by').value === 'co2') legend();
    const line = document.getElementById('co2-line');
    if (line) line.outerHTML = co2Line(line.dataset.zone);
  }, play ? Math.max(0, 1000 - (performance.now() - co2Last)) : 250);
  const openNow = Object.entries(conditions.open).filter(([n, f]) => f > 0 && !isDoor(n)).map(([n]) => n);
  const doorsOpen = Object.entries(conditions.open).filter(([n, f]) => f > 0 && isDoor(n)).map(([n]) => n);
  view.setOpenDoors(new Set(doorsOpen), new Map(doorsOpen.map((n) => [n, doorAmountOf(n) * DOOR_MAX_ANGLE])));
  view.showWindows(new Set(openNow), new Map(openNow.map((n) => {
    const l = net.links.find((x) => x.name === n);
    return [n, { ...sashOf(n), angle: sashFor(l, conditions.open[n]).angle }];
  })));
  $('windows-reset').hidden = !windowSet.size && !roomSet.size;
  showKeyframes();
  // With a results file, temperatures belong to the results' own window states.
  const differs = results && (modelEdited || mode !== 'results' || [...windowSet.keys()].some((n) => !isDoor(n)) || roomSet.size);
  $('stale').hidden = !differs;
  if (differs && !rerunning) {
    const [a, b] = rerunWeek();
    const why = `${modelEdited ? 'The model has been edited since' : 'The windows and doors differ from'} ${results.name}. Room temperatures are still the ones it recorded with its own model and windows, so the stack effect and two-way flows use temperatures that these changes would change over the following hours.`;
    $('stale').innerHTML = `<span class="tipped" title="${esc(why)}">${modelEdited ? 'Changes require a rerun' : 'Windows and doors differ from the results: rerun required'}</span> `
      + (runner ? `<button class="quiet" id="rerun" title="Run EnergyPlus again for this week, with the model, windows and doors as they are now">Rerun ${esc(dateOf(a).label)}–${esc(dateOf(b).label)} in EnergyPlus</button> <span class="muted">(${lastRerun ? `last rerun: ${lastRerun} s` : 'about 20 s'})</span>`
        : '<span class="muted">(running EnergyPlus again needs the tool on this computer)</span>');
  }
  // Pressure difference across every surface with a crack, seen from its own zone (its partner's is opposite).
  const dps = {};
  solution.links.forEach((r, i) => {
    if (net.links[i].type !== 'crack') return;
    dps[r.name] = r.dp;
    const partner = model.surfaces[r.name]?.adjacentSurface;
    if (partner && model.surfaces[partner]) dps[partner] = -r.dp;
  });
  view.setPressures(dps);
  if ($('room-air').value === 'grid') {
    // Simulated: the background solver takes the new conditions; the page's copy of the grid follows.
    if (grid && worker) {
      const hour = hourIndex(Number($('day').value), hourEnding());
      grid.setConditions(flows, conditions, { hour, copy: true });
      worker.postMessage({ type: 'conditions', conditions: { ...conditions, gains: occGainsAt(hour), places: occRoomPlaces(hour) }, hour });
      if (gridLive) air.setField(grid, conditions);
    }
  } else {
    // Ideal flow takes a few hundred milliseconds, so it follows once the controls settle.
    clearTimeout(fieldTimer);
    fieldTimer = setTimeout(() => {
      fieldLast = performance.now();
      if (!rooms || airflow?.flows !== flows) return;
      field = roomFlow(rooms, flows, { previous: field, open: conditions.open, sashes: conditions.sashes });
      air.setField(field, conditions);
      drawSlices(true);
    }, play ? Math.max(0, 200 - (performance.now() - fieldLast)) : 120);
  }
  airTotals(flows, conditions);
}
// The outdoor air entering, as a line under the settings.
function airTotals(flows, conditions) {
  const volume = Object.values(model.zones).reduce((s, z) => s + z.volume.value, 0);
  const m3h = (flows.outdoorIn / 1.2) * 3600;
  // inside: the zones' air temperature, by volume; gains: the people's and lights' heat this hour (as
  // drawn and scheduled) and the sun through the windows (the results' transmitted beam, where they have it)
  let tv = 0, vt = 0;
  for (const [n, z] of Object.entries(model.zones)) { const t = conditions.zones[n]?.t; if (Number.isFinite(t)) { tv += t * z.volume.value; vt += z.volume.value; } }
  const hour = hourIndex(Number($('day').value), hourEnding()), occ = occGainsAt(hour);
  const internal = Object.values(occ).reduce((t, o) => t + (o.people || 0) + (o.lights || 0), 0);
  const sun = results?.beam ? Object.keys(results.beam).reduce((t, w) => t + (beamAt(results, w, hour) || 0), 0) : null;
  // gains: the last run's (EnergyPlus's: people, lights, equipment and all the sun through the windows)
  // where it reported its heat balance, as the net is; else the tool's own, from the people and lights
  // drawn and the windows' beam
  const hb = balanceAt(results, hour);
  const gains = hb ? hb.gains : internal + (sun || 0), floor = Object.values(model.zones).reduce((t, z) => t + (z.floorArea?.value || 0), 0);
  const kw = (w) => (w >= 1000 ? `${fmt(w / 1000, 1)} kW` : `${fmt(w, 0)} W`);
  $('air-total').textContent = `Outdoor air ${fmt(m3h, 0)} m³/h | ${fmt(m3h / volume, m3h / volume < 1 ? 2 : 1)} air changes/h`;
  const tOut = Number($('t-out').value);
  // the net: the last EnergyPlus run's heat balance at this hour (results.js balanceAt), kept until the
  // next run; none without a run that reported it
  const sgn = (w) => `${w > 0 ? '+' : w < 0 ? '−' : ''}${kw(Math.abs(w))}`;
  $('heat-total').textContent = `${Number.isFinite(tOut) ? `outdoor ${fmt(tOut, 1)} °C | ` : ''}${vt ? `indoor ${fmt(tv / vt, 1)} °C | ` : ''}gains ${kw(gains)}${floor ? `, ${fmt(gains / floor, 1)} W/m²` : ''}`
    + (hb ? ` | net ${hb.net >= 0 ? 'gain' : 'loss'} ${kw(Math.abs(hb.net))}${floor ? `, ${fmt(Math.abs(hb.net) / floor, 1)} W/m²` : ''}` : '');
  $('air-total').title = 'Outdoor air entering the building through windows, doors and leaks, from the airflow network. Air changes per hour: that flow divided by the volume of all zones.';
  $('heat-total').title = `Outdoor: this hour's air temperature. Indoor: the zones' air temperature${results ? ' (from the results)' : ''}, averaged by volume. Gains: ${hb ? `heat given to the rooms this hour by people, lights and equipment (${kw(hb.internal)}) and the sun through the windows (${kw(hb.sun)}), from the last EnergyPlus run (until the next)` : `heat given to the building this hour by people (${kw(Object.values(occ).reduce((t, o) => t + (o.people || 0), 0))}) and lights (${kw(Object.values(occ).reduce((t, o) => t + (o.lights || 0), 0))})${sun !== null ? ` and the sun through the windows (${kw(sun)}, from the results)` : ' (the sun through the windows needs results with each window&#39;s beam)'}`}; per m², over all the zones' floor area. ${hb ? ` Net, from the last EnergyPlus run (until the next): the heat the rooms keep this hour, all the zones' together: people, lights and equipment ${sgn(hb.internal)}, sun through the windows ${sgn(hb.sun)}, the windows' glass ${sgn(hb.windows)}, outdoor air ${sgn(hb.air)}, walls, roofs, floors and doors to outdoors or the ground ${sgn(hb.envelope)} (at their inside faces). A gain warms the rooms' air and what is inside them (floors between storeys, partitions); a loss cools them.` : results ? ' Net: these results do not report it (runs made in the tool since 10 Dec do): run EnergyPlus (Run).' : ' Net: shown once EnergyPlus has run on the model (Run).'}`.replace(/&#39;/g, "'");
}
for (const id of ['t-out', 't-in', 'wind', 'wind-dir', 'windows']) $(id).addEventListener('input', () => { solveAir(); drawRose(); if (model) showInfo(current()); });
$('air-density').addEventListener('input', (e) => {
  const k = 2 ** Number(e.target.value);
  $('air-density-value').textContent = `×${k < 1 ? k.toFixed(2).replace(/0$/, '') : k}`;
  air.densityScale = k;
  air.clear();
  drawSlices(true); // the cuts' particles too
  solveAir(); // refills the view at the new density
});

// The wind rose for the month of the day picked, and this hour's wind as an arrow.
function drawRose() {
  if (!model) return;
  updateSky();
  // the rose (Layers: Wind rose, off to start) needs a weather file; this hour's wind (its gust and
  // pinwheel, the wind's handle) shows with or without it
  const roseOn = !!weather && $('show-rose').checked, gustOn = $('show-gust').checked;
  if (!roseOn && !gustOn) { view.setGroundOverlay(null); legend(); return; }
  const month = dateOf(Number($('day').value)).month;
  const radius = view.footprintRadius() * 1.05, northAxis = model.site.northAxis;
  const wind = { direction: Number($('wind-dir').value), speed: Number($('wind').value) };
  // The rose is built once for a month; a change of wind redraws only its gust.
  const key = `${roseOn ? `${weather.fileName}|${weather.location?.name}|${month}` : 'gust'}|${radius}|${northAxis}`, rose = view.overlay;
  if (rose?.userData.key === key) {
    for (const o of rose.children.filter((c) => c.userData.windArrow)) { o.traverse((x) => { x.geometry?.dispose(); x.material?.dispose(); }); rose.remove(o); }
    const arrow = gustOn && windArrow(wind, { radius, northAxis });
    if (arrow) rose.add(arrow);
    view.render();
  } else {
    let group;
    if (roseOn) {
      const data = windRoseData(weather.hours.filter((h) => h.month === month));
      const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#1D2124';
      group = windRoseGroup(data, { radius, northAxis, ink, wind: gustOn ? wind : null });
    } else { group = new THREE.Group(); const arrow = windArrow(wind, { radius, northAxis }); if (arrow) group.add(arrow); }
    group.userData.key = key;
    view.setGroundOverlay(group);
  }
  if (view.overlay) {
    for (const o of view.overlay.children) if (o.isSprite) o.visible = roseLabels;
    view.render();
  }
  legend();
}
$('show-rose').addEventListener('change', drawRose);
$('show-gust').addEventListener('change', drawRose);
// Pointing at the wind rose or this hour's arrow: what it shows, in a tip by the pointer (the legend
// keeps only colour scales).
{
  const tip = document.createElement('div'), ray = new THREE.Raycaster(), POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  tip.className = 'windtip'; tip.hidden = true; document.body.appendChild(tip);
  const band = (b) => (SPEED_BANDS[b] === Infinity ? `over ${SPEED_BANDS[b - 1]} m/s` : `${b ? SPEED_BANDS[b - 1] : 0}–${SPEED_BANDS[b]} m/s`);
  const el = view.renderer.domElement;
  el.addEventListener('pointermove', (e) => {
    const rose = view.overlay;
    if (e.buttons || !rose || !rose.visible || tools.tool) { tip.hidden = true; return; }
    const r = el.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), view.camera);
    let text = '';
    for (const h of ray.intersectObjects(rose.children, true)) {
      let o = h.object;
      while (o && !o.userData.petal && !o.userData.windArrow) o = o.parent;
      if (o?.userData.windArrow) { const w = o.userData.wind; text = `This hour: ${fmt(w.speed, 1)} m/s from ${Math.round(w.direction)}° (${POINTS[Math.round(w.direction / 22.5) % 16]})`; break; }
      if (o?.userData.petal) { const p = o.userData.petal; text = `From ${POINTS[p.sector]}: ${band(p.band)}, ${fmt(100 * p.share, 1)}% of ${MONTHS[dateOf(Number($('day').value)).month - 1]}'s hours`; break; }
    }
    tip.hidden = !text;
    if (text) { tip.textContent = text; tip.style.left = `${e.clientX + 14}px`; tip.style.top = `${e.clientY + 14}px`; }
  });
  el.addEventListener('pointerleave', () => { tip.hidden = true; });
}

// The wind arrow's handle, dragged in the view as the sun is in the Solar Shading Explorer: round the
// building it sets the direction the wind comes from, in or out the speed (the tail's distance from
// the centre). Snaps to whole degrees and tenths of a metre per second.
{
  const canvas = view.renderer.domElement;
  const knobAt = (e) => {
    const knob = view.overlay?.children.find((c) => c.userData.windArrow)?.userData.knob;
    if (!knob || !view.overlay.visible) return null;
    const r = canvas.getBoundingClientRect(), p = knob.getWorldPosition(new THREE.Vector3()).project(view.camera);
    const d = Math.hypot((p.x + 1) / 2 * r.width - (e.clientX - r.left), (1 - p.y) / 2 * r.height - (e.clientY - r.top));
    return d < 22 ? knob : null;
  };
  let drag = null, hovering = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || view.sections.placing) return;
    const knob = knobAt(e);
    if (!knob) return;
    e.stopImmediatePropagation();
    canvas.setPointerCapture(e.pointerId);
    drag = { z: knob.getWorldPosition(new THREE.Vector3()).z };
  }, true);
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) {
      const near = !!knobAt(e);
      if (near) canvas.style.cursor = 'grab'; else if (hovering) canvas.style.cursor = '';
      hovering = near;
      return;
    }
    const r = canvas.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), view.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -drag.z), new THREE.Vector3());
    if (!hit) return;
    const radius = view.footprintRadius() * 1.05;
    const dir = ((THREE.MathUtils.radToDeg(Math.atan2(hit.x, hit.y)) + model.site.northAxis) % 360 + 360) % 360;
    $('wind-dir').value = Math.round(dir) % 360;
    $('wind').value = Math.round(windSpeedAt(Math.hypot(hit.x, hit.y), radius) * 10) / 10;
    $('wind').dispatchEvent(new Event('input', { bubbles: true }));
  });
  const end = (e) => { if (drag) { drag = null; canvas.releasePointerCapture?.(e.pointerId); } };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
}
$('show-air').addEventListener('change', (e) => {
  air.setVisible(e.target.checked);
  if (e.target.checked) { solveAir(); air.play(); } else { air.stop(); air.clear(); }
  legend();
});
// Rerunning EnergyPlus for the week ending on the day picked, with the windows and doors as set now:
// the tool's airflow network model, run by the dev server, its results laid over the loaded ones.
let rerunning = false;
function rerunWeek() {
  const end = Number($('day').value);
  return [Math.max(1, end - 6), end];
}
function linkStates() {
  const mode = $('windows').value, states = {}, wk = wkHours();
  for (const l of net.links) {
    if (wk?.[l.name]) continue; // (keyframed: its keyframes and its zone's venting, wkKey)
    if (l.door) {
      if (windowSet.has(l.name)) states[l.name] = windowSet.get(l.name);
      else if ($('doors').value === 'closed' || l.to === null) states[l.name] = false;
    } else if (l.control === 'zone') {
      if (windowSet.has(l.name)) states[l.name] = windowSet.get(l.name);
      else if (roomSet.has(l.from)) states[l.name] = roomSet.get(l.from);
      else if (mode !== 'results') states[l.name] = mode === 'open';
      // else: left to the zone's control, opening above 25 degC as in ClimateStudio
    }
  }
  return states;
}
// year: the whole year, replacing the results; otherwise the week ending on the date picked, laid over them.
async function rerun(year = false) {
  if (rerunning || !weather || !runner || (!year && !results)) return;
  const file = $('weather-file').value, opt = $('weather-file').selectedOptions[0];
  const [a, b] = year ? [1, 365] : rerunWeek(), da = dateOf(a), db = dateOf(b);
  const forModel = model, label = year ? 'whole year' : `${da.label}–${db.label}`;
  // Windows open as far as their sashes allow; EnergyPlus's control then opens them up to that.
  // A keyframed window opens to its keyframes' and its venting opens it fully (wkKey).
  const wk = wkHours(), full = (l) => (wk?.[l.name] ? maxFactorOf(l) : openFraction(l));
  const openFactors = Object.fromEntries(net.links.filter((l) => l.control === 'zone').map((l) => [l.name, full(l)]));
  // Hoppers and awnings run as EnergyPlus's pivoted openings, at the angle their opening amount gives.
  const pivoted = Object.fromEntries(net.links.filter((l) => l.control === 'zone' && ['hopper', 'awning'].includes(sashOf(l.name).type))
    .map((l) => [l.name, { type: sashOf(l.name).type, angle: sashFor(l, full(l)).angle }]));
  // a week kept at the step asked (EnergyPlus reporting at its 10-minute timesteps, averaged); a year hourly
  const step = year ? 60 : runStep();
  const epjson = toAirflowNetwork(model, {
    states: linkStates(), openFactors, sashes: pivoted, windowKeys: wk, reveals: REVEAL_SHARE[$('window-depth').value] ?? 1, runPeriod: [da.month, da.day, db.month, db.day], skipSizing: true, surfaceTemperatures: true,
    gradual: $('run-gradual').checked, systemLess: systemLessOn(), ...(step < 60 ? { reporting: 'Timestep', timestepsPerHour: 6 } : {}),
  });
  // the people and lights drawn: each zone's measured loads (where none are drawn, its target)
  occApplyLoads(epjson);
  rerunning = true;
  updateRun();
  $('stale').hidden = false;
  const t0 = Date.now();
  // the time running, and Cancel where the runner can stop a run (runner 4)
  const canCancel = (runnerStatus?.runner ?? 0) >= 4;
  $('stale').innerHTML = `<span id="run-time">Running EnergyPlus for ${esc(label)}…</span>${canCancel ? ' <button class="quiet" id="run-stop" title="Stop this EnergyPlus run; the results stay as they were">Cancel</button>' : ''}`;
  $('run-cancel').hidden = !canCancel; $('run-cancel').disabled = false;
  const tick = setInterval(() => { const el = $('run-time'); if (el) el.textContent = `Running EnergyPlus for ${label}… ${Math.round((Date.now() - t0) / 1000)} s`; }, 500);
  try {
    // A weather file loaded from this computer, or one the web copy bundles, goes with the model; the
    // server's own go by name (the launcher's runner has none).
    const weatherBody = opt?.file ? { weatherText: await opt.file.text() } : opt?.url ? { weatherText: await fetch(opt.url).then((r) => r.text()) } : { weather: file };
    const res = await fetch(`${runnerBase}/run`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ epjson, ...weatherBody }) });
    const out = await res.json();
    if (out.cancelled) { $('stale').textContent = 'EnergyPlus run cancelled: the results are as they were'; return; }
    if (!res.ok) throw new Error(out.error);
    const esoUrl = runnerBase + out.eso, eso = await fetch(esoUrl);
    const week = await readZoneResultsStream(eso.body, forModel, null, { hours: (b - a + 1) * 24, step });
    if (model !== forModel) return;
    // A pivoted window reports its opening factor as angle / 90: read it as the share of the window
    // its sash frees at that angle, as the tool's other windows are.
    for (const [name, s] of Object.entries(pivoted)) {
      const series = week.windows[name.toUpperCase()], l = net.links.find((x) => x.name === name);
      if (series && l) week.windows[name.toUpperCase()] = series.map((f) => (f > 0 ? freeFraction(s.type, l.width, l.height, f * 90) : 0));
      const fine = week.fine?.windows[name.toUpperCase()];
      if (fine && l) week.fine.windows[name.toUpperCase()] = fine.map((f) => (f > 0 ? freeFraction(s.type, l.width, l.height, f * 90) : 0));
    }
    const merged = year ? week : mergeResults(results, week, hourIndex(a, 1));
    esoSource = { name: `${(forModel.source.fileName || 'model').replace(/\.(epjson|json)$/i, '')}_${year ? 'year' : 'week'}.eso`, blob: () => fetch(esoUrl).then((x) => x.blob()) };
    windowSet.clear(); roomSet.clear(); // the run now holds these choices
    modelEdited = false; runBase = modelPrint(); // and the model as it is
    if (!year) lastRerun = Math.round(out.seconds); // (the next week's rerun takes about as long)
    lastRun[year ? 'year' : 'week'] = out.seconds;
    $('windows').value = 'results';
    clearInterval(tick);
    rerunning = false;
    $('stale').hidden = true;
    setResults(merged, year ? `EnergyPlus run, whole year (${Math.round(out.seconds)} s)` : `${results.name.replace(/; rerun .*$/, '')}; rerun ${label} (${Math.round(out.seconds)} s)`);
    // what the runner left out of the model: objects that run code on the computer (Python plugins,
    // external programs), named after the run
    // what the run was converted for, and what the runner left out of the model
    const notes = [out.converted && `run in EnergyPlus ${out.energyplus}, the model converted from 23.1`, out.removed?.length && `left out: ${out.removed.join(', ')} (they run code on this computer)`].filter(Boolean);
    if (notes.length) runStatus(`${runNote ? `${runNote} | ` : ''}${notes.join(' | ')}`);
  } catch (err) {
    $('stale').textContent = `The rerun did not finish: ${err.message}`;
  } finally {
    clearInterval(tick);
    rerunning = false;
    $('run-cancel').hidden = true;
    updateRun();
  }
}
// Cancel: the runner stops EnergyPlus (or the model's conversion) and the run answers "cancelled".
async function cancelRun() {
  if (!rerunning) return;
  for (const id of ['run-cancel', 'run-stop']) if ($(id)) $(id).disabled = true;
  const el = $('run-time');
  if (el) el.textContent = 'Cancelling…';
  await fetch(`${runnerBase}/cancel`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
}
$('run-cancel').addEventListener('click', cancelRun);
$('stale').addEventListener('click', (e) => { if (e.target.id === 'rerun') rerun(); else if (e.target.id === 'run-stop') cancelRun(); });
$('run-period').addEventListener('change', (e) => { yearPicked = e.target.value === 'year'; runStatus(); });
// Beside the run: how long the last run of the period picked took (a week's or the year's), else an
// estimate from the other's (a year about 52 weeks); and any zones the results have no temperatures for.
const lastRun = { week: 0, year: 0 };
let runNote = '';
function runStatus(note = runNote) {
  runNote = note;
  const per = $('run-period').value === 'year' ? 'year' : 'week', s = lastRun[per], other = lastRun[per === 'year' ? 'week' : 'year'];
  const est = s || (other ? (per === 'year' ? other * 52 : other / 52) : 0), t = (x) => (x >= 90 ? `${Math.round(x / 60)} min` : `${Math.max(1, Math.round(x))} s`);
  $('results-status').textContent = (est ? `Last run: ${s ? t(s) : `about ${t(est)} (from the ${per === 'year' ? "week's" : "year's"})`}` : '') + (est && note ? ' | ' : '') + note;
}
// Run: with no runner found, the click opens the Seep launcher (connect) and runs once it answers.
$('run-eplus').addEventListener('click', async () => {
  if (runnerBase && runner) await findRunner(); // (still there? a launcher may have been quit)
  if (!runner && !(await connect())) return;
  if (runnerStatus?.energyplus) rerun($('run-period').value === 'year');
});
// The week's results step: 10, 15, 20, 30 or 60 min.
const RUN_STEPS = [10, 20, 30, 60]; // all from EnergyPlus's 10-minute timesteps
const runStep = () => RUN_STEPS[Number($('run-step').value)] ?? 60;
$('run-step').addEventListener('input', () => { $('run-step-value').textContent = `${runStep()} min`; });
// Interpolate: off, the slider moves in whole hours (to the hour's start); on, in minutes.
function timeSteps() {
  const el = $('hour'), on = interpolating(), v = Math.floor(Number(el.value) / 60) * 60; // the hour started (before the step rounds it)
  el.step = on ? '1' : '60';
  if (!on) el.value = String(v);
}
$('time-interp').addEventListener('change', () => { timeSteps(); applyHour(); });


// What is selected now: a section plane, or a surface, window, door or zone.
// the air settings of a plan or section view open in the pop-up (its id), or null
let airView = null;
const airRecord = () => (airView === null ? null : namedViews().find((v) => v.id === airView) || null);
const current = () => (airRecord() ? { kind: 'viewair', item: airRecord() } : view.sections.selected ? { kind: 'plane', item: view.sections.selected } : view.find(selected));
// what the air settings in the pop-up change: a view's, or the clipping plane's
// (airPanel: the plane a view's Display settings ▸ Data plane changes, while an event there is handled)
let airPanel = null;
const airTarget = () => airPanel || airRecord() || view.sections.selected;

// Section planes: added from the bar (dragged in, or a click on the button and then on the view), and
// picked, moved and turned in the view (sections.js). The air on them follows every change.
// Planes drawn while there is no EnergyPlus run, or the model has been edited since it (a rerun due):
// no fill and no particles, until one is chosen. On a touch device (viewonly.js) always the air: there a
// cut is likely placed while the results are still coming (a year of them is tens of MB), and its
// pop-up, to choose them, may be out of reach.
view.sections.airDefault = () => (!VIEW_ONLY && (!results || modelEdited) ? { ...AIR_DEFAULT, field: '', particles: false, color: 'none' } : null);
view.sections.onChange = () => { drawSlices(true); planesMoved(); queueMicrotask(() => { try { ws.selection?.(); } catch { /* before the workspace */ } }); }; // the plans' section lines too
view.sections.onSelect = (p) => {
  if (p) { const c = view.sections.screen(view.sections.centre(p)); view.lastPick = [c.x, c.y]; view.select(null); showInfo({ kind: 'plane', item: p }); }
  else if ($('info').dataset.kind === 'plane') showInfo(current());
};
for (const b of document.querySelectorAll('[data-add]')) {
  b.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !model) return;
    const x0 = e.clientX, y0 = e.clientY;
    const move = (m) => {
      if (Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
      window.removeEventListener('pointermove', move);
      view.sections.startPlacing(b.dataset.add, true);
      b.dataset.dragged = '1';
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', () => window.removeEventListener('pointermove', move), { once: true });
  });
  b.addEventListener('click', () => {
    if (b.dataset.dragged) { delete b.dataset.dragged; return; }
    if (model) view.sections.startPlacing(b.dataset.add, false);
  });
}

// Opening and closing windows one by one or room by room, from the details of what is selected.
$('info').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b || !airflow || !['window', 'room', 'wall'].includes(b.dataset.act)) return;
  if (VIEW_ONLY && results && !(b.dataset.act === 'window' && isDoor(b.dataset.name))) { rerunRefused(); return; } // (doors only: viewonly.js)
  if (b.dataset.act === 'wall') for (const n of model.surfaces[b.dataset.surface].windows) windowSet.set(n, b.dataset.open === '1');
  if (b.dataset.act === 'window') windowSet.set(b.dataset.name, b.dataset.open === '1');
  if (b.dataset.act === 'room') {
    roomSet.set(b.dataset.zone, b.dataset.open === '1');
    for (const l of net.links) if (l.from === b.dataset.zone) windowSet.delete(l.name);
  }
  solveAir();
  showInfo(current());
  legend();
});
// A window's opening amount, typed: a click on the figure beside its slider.
$('info').addEventListener('click', (e) => {
  const out = e.target.closest('output[data-for]');
  if (!out || out.classList.contains('typeable')) return;
  const slider = $('info').querySelector(`input[data-act=amount][data-name="${CSS.escape(out.dataset.for)}"]`);
  if (!slider) return;
  typeable(out, slider, parseTimes);
  out.click();
});
// Sashes: one window's type or hinge from its details, or all of them from the Sashes setting.
// A window's or door's type picked in its pop-up (a window's: every window it stands for); its sash
// and amount back to the type's.
$('info').addEventListener('change', (e) => {
  if (e.target.dataset?.act !== 'otype') return;
  openSetType(e.target.dataset.name, e.target.value || null);
});
// A window or door given a type (null: the model's own), from its pop-up's Type or a tile of the
// library's Openings: its sash and amount back to the type's, and its size made the type's (a window
// of a massing: its side's array; a door the tool adds keeps its size). A window's type goes to every
// window it stands for (scopeOf).
function openSetType(name, id) {
  const T = id ? openTypeOf(id) : null, names = [];
  for (const nm of Array.isArray(name) ? name : [name]) {
    const l = net.links.find((x) => x.name === nm);
    for (const n of l?.door ? [nm] : scopeOf(nm)) if (!names.includes(n)) names.push(n);
  }
  for (const n of names) {
    if (id) typeSet.set(n, id); else typeSet.delete(n);
    const s = sashSet.get(n);
    if (s) delete s.type;
    amountSet.delete(n);
  }
  if (typeAsm(T)) openGiveAsm(names, T.asm); // first: a massing's windows are named again when resized
  if (T) openResize(names, T);
  solveAir();
  showInfo(current());
  occLibShow();
}
// Windows or doors made a type's size: kept centred where they are, a window on the type's sill, a
// door on its floor. Where one would not fit, none are changed, and a message says why.
function openResize(names, T) {
  if (massing) {
    const sides = new Map();
    for (const n of names) { const at = massingWindow(massing, n); if (at) sides.set(`${at.zone}:${at.face}`, at); }
    if (!sides.size) return;
    const before = new Set(Object.keys(model.windows));
    massingChange((x) => { for (const at of sides.values()) { setWindowFigure(x, at.zone, at.face, at.index, 'winW', T.w); setWindowFigure(x, at.zone, at.face, at.index, 'sill', T.sill); setWindowFigure(x, at.zone, at.face, at.index, 'head', T.sill + T.h); spreadSide(x, at.zone, at.face); } }, `windows made ${T.name}`);
    // the windows of those sides, as the arrays make them now, take the type
    for (const n of Object.keys(model.windows)) { const at = massingWindow(massing, n); if (at && sides.has(`${at.zone}:${at.face}`)) typeSet.set(n, T.id); }
    void before;
    return;
  }
  const rects = [];
  for (const n of names) {
    const w = model.windows[n], r = w && windowRect(model, n), ext = w && wallExtent(model, w.parent);
    if (!r || !ext) continue;
    const c = (r.s0 + r.s1) / 2, z0 = T.cat === 'door' ? r.z0 : ext.z0 + T.sill;
    const nr = { s0: c - T.w / 2, s1: c + T.w / 2, z0, z1: z0 + T.h }, problem = rectProblem(model, n, nr);
    if (problem) { popMessage(`Not resized: ${problem}`); return; }
    if (['s0', 's1', 'z0', 'z1'].every((k) => Math.abs(nr[k] - r[k]) < 5e-4)) continue; // already its size
    rects.push([n, nr]);
  }
  if (rects.length) applyEdit((tx, m) => { for (const [n, r] of rects) setWindowRect(tx, m, n, r); }, `${rects.length === 1 ? rects[0][0] : `${rects.length} windows`} made ${T.name}`, { geometry: true });
}
$('info').addEventListener('change', (e) => {
  if (e.target.dataset?.act !== 'sash') return;
  for (const n of scopeOf(e.target.dataset.name)) {
    sashSet.set(n, { ...sashSet.get(n), type: e.target.value });
    amountSet.delete(n); // a new mechanism: back to the amount that frees the model's fraction
  }
  // the library's New window from it (one with no type) takes the sash too; one with a type shows its
  // type there with the change not saved (openDiff)
  const d = openDraft.window;
  if (d && !typeSet.get(e.target.dataset.name) && d.from === e.target.dataset.name) d.sash = e.target.value;
  solveAir();
  showInfo(current());
  occLibShow();
});
$('info').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act=hinge]');
  if (!b) return;
  const s = sashOf(b.dataset.name);
  sashSet.set(b.dataset.name, { ...sashSet.get(b.dataset.name), hinge: s.hinge === 'left' ? 'right' : 'left' });
  solveAir();
  showInfo(current());
});
// A zone's Windows slider: every window of it opens to it as the slider moves; its ◆ Keyframe windows.
$('info').addEventListener('input', (e) => {
  if (e.target.dataset?.act !== 'zamount') return;
  const z = zoneOverride || e.target.dataset.zone, a = Number(e.target.value) / 100;
  for (const l of wkLinks().filter((x) => x.from === z)) { amountSet.set(l.name, a); windowSet.set(l.name, a > 0); }
  e.target.classList.remove('varies');
  view.swingDirect = true;
  solveAir();
  view.swingDirect = false;
  const out = $('info').querySelector(`output[data-zamount="${CSS.escape(e.target.dataset.zone)}"]`);
  if (out) out.textContent = `${Math.round(a * 100)}%`;
});
$('info').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act=zkf], button[data-act=wkf], button[data-act=zcfgsave]');
  if (!b) return;
  if (b.dataset.act === 'zcfgsave') { const id = configStatus(occ, b.dataset.zone, cfgZoneOf).id; if (id != null) occLib.api.onConfigSave(id); else cfgNew(b.dataset.zone); showInfo(current()); return; }
  if (b.dataset.act === 'wkf') { const w = kfSelWindows(); wkKey(w.length ? w : [b.dataset.name], '', 'both'); return; }
  const zs = multiNames && multiKind === 'zone' ? multiNames : [b.dataset.zone];
  wkKey(wkLinks().filter((l) => zs.includes(l.from)).map((l) => l.name), `${zs.length === 1 ? zs[0] : `${zs.length} zones`}' windows`);
});
// The opening amount slider in a window's details: the window opens to it as the slider moves.
$('info').addEventListener('input', (e) => {
  if (e.target.dataset?.act !== 'amount') return;
  const name = e.target.dataset.name, a = Number(e.target.value) / 100, l = net.links.find((x) => x.name === name);
  for (const n of l?.door ? [name] : scopeOf(name)) { amountSet.set(n, a); windowSet.set(n, a > 0); }
  view.swingDirect = true; // the sash follows the slider itself
  solveAir();
  view.swingDirect = false;
  const out = $('info').querySelector(`output[data-for="${CSS.escape(name)}"]`);
  if (out) out.textContent = amountText(l);
});
$('windows-reset').addEventListener('click', () => { windowSet.clear(); roomSet.clear(); solveAir(); if (model) showInfo(current()); legend(); });
for (const id of ['windows', 'doors']) $(id).addEventListener('change', () => { windowSet.clear(); roomSet.clear(); solveAir(); if (model) showInfo(current()); legend(); });


// The 3D particles' colours, as the cuts': a field, a gradient (flipped or not) and its range.
function airGradient(reset = false) {
  const field = $('air-color').value;
  if (reset) { air.gradient = { ramp: DEFAULT_RAMP[field], flip: false, range: [...DEFAULT_RANGE[field]] }; }
  const g = air.gradient, d = field === 'co2' ? 0 : field === 'speed' ? 3 : 1;
  $('air-ramp').value = g.ramp;
  $('air-ramp-flip').style.background = rampCss(g.ramp, g.flip);
  $('air-ramp-flip').title = `Flip the gradient: ${g.flip ? 'low to high again' : 'high to low'}`;
  for (const [id, k] of [['air-lo', 0], ['air-hi', 1]]) { $(id).value = String(+g.range[k].toFixed(d)); $(id).dataset.per = field === 'co2' ? 2 : field === 'speed' ? 0.002 : 0.05; $(id).dataset.digits = d; }
  $('air-unit').textContent = UNITS[field];
  $('air-caps').innerHTML = capRow(g.cap, 'air', 'data-aircap').replace(/^<span class="popkv">|<\/span>$/g, '');
  if (model) legend();
}
document.addEventListener('change', (e) => { if (e.target.dataset?.aircap) { air.gradient.cap = { ...CAP_DEFAULT, ...air.gradient.cap, on: e.target.checked }; legend(); } });
$('air-color').addEventListener('change', (e) => { air.colorBy = e.target.value; airGradient(true); });
$('air-ramp').addEventListener('change', (e) => { air.gradient.ramp = e.target.value; airGradient(); });
$('air-ramp-flip').addEventListener('click', () => { air.gradient.flip = !air.gradient.flip; airGradient(); });
for (const [id, k] of [['air-lo', 0], ['air-hi', 1]]) $(id).addEventListener('input', (e) => {
  const v = Number(String(e.target.value).replace(',', '.'));
  if (!Number.isFinite(v)) return;
  air.gradient.range[k] = v;
  if (e.type === 'input' && !e.target.dataset.scrubbing) return;
  legend();
});
for (const id of ['air-lo', 'air-hi']) $(id).addEventListener('change', () => { const r = air.gradient.range; if (r[0] > r[1]) r.reverse(); airGradient(); });
// Sync: the range once to the lowest and highest the particles carry now, rounded
$('air-sync').addEventListener('click', () => { const d = air.valueRange?.(); if (d) { air.gradient.range = niceRange($('air-color').value, d[0], d[1]); airGradient(); } });
// the range's ends dragged left or right, as the cuts' are
for (const id of ['air-lo', 'air-hi']) $(id).addEventListener('pointerdown', (e) => {
  const t = e.target, x0 = e.clientX, v0 = Number(t.value), per = Number(t.dataset.per || 0.05), digits = Number(t.dataset.digits || 1);
  let moved = false;
  const move = (m) => { if (!moved && Math.abs(m.clientX - x0) < 3) return; if (!moved) { moved = true; t.blur(); t.dataset.scrubbing = '1'; } m.preventDefault(); t.value = String(+(v0 + (m.clientX - x0) * per).toFixed(digits)); t.dispatchEvent(new Event('input', { bubbles: true })); };
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); delete t.dataset.scrubbing; if (moved) t.dispatchEvent(new Event('change', { bubbles: true })); };
  addEventListener('pointermove', move); addEventListener('pointerup', up);
});
air.gradient = null;
airGradient(true);
// What the grid solver needs for CO2 in an hour: each zone's level from the balance, the outdoor
// level, and the CO2 people breathe out and the outdoor air supplied, by zone.
function co2Message(hourAt, targets, site) {
  return {
    targets, outdoor: outdoorCO2(model, hourAt),
    generation: (() => { const g = co2Generation(model, net.zones, hourAt, occCO2Loads()); return Object.fromEntries(net.zones.map((z, i) => [z, g[i]])); })(),
    // a system-less building has no mechanical outdoor air (its ideal-loads units are taken out)
    supply: systemLessOn() ? {} : Object.fromEntries(outdoorAirSupply(model, net.zones, hourAt, site.elevation).map((m, i) => [net.zones[i], m])),
  };
}
// The rooms divided into the room air's cells, laid along the building's walls (src/solver/frame.js):
// the model and network turned into the grid's axes go to the solver; the grid keeps its frame.
function roomsOf(m) {
  const F = gridFrame(m), t = inGridFrame(m, net, F);
  const r = prepareRoomFlow(voxelize(t.model, { cell: roomCell() }), t.net, t.model);
  r.model = t.model;
  r.g.frame = F;
  return r;
}
// The building's north, in degrees anticlockwise from the model's +y: of its walls' four axes
// (src/solver/frame.js; the model's own where they are square to them), the one nearest true north.
function buildingNorth(m) {
  const F = gridFrame(m), t = m.site.northAxis;
  // (no frame: walls square to the model's axes, or none; the model's axes, not true north, so the cube
  // stays square to the walls as the north axis turns)
  const a = F ? (F.angle * 180) / Math.PI : 0, wrap = (x) => ((((x + 180) % 360) + 360) % 360) - 180;
  const k = Math.round(wrap(t - a) / 90);
  return a + 90 * k;
}
// CO2 at a point (the grid's axes): the grid solver's field, or with ideal flow its room's level.
function co2Near(p, zoneIndex = null) {
  const G = grid, sim = $('room-air').value === 'grid';
  if (sim && G?.co2) return G.co2At(p);
  const g = rooms?.g;
  if (!g) return 400;
  const zi = zoneIndex ?? g.zone[cellAt(g, p)];
  return airflow?.co2?.[g.zones[zi]] ?? 400;
}
air.co2At = (p, zi) => co2Near(p, zi);
$('air-speed').addEventListener('input', (e) => { air.speed = Number(e.target.value); $('air-speed-value').textContent = `×${e.target.value}`; });
let selected = null;

// Weather: picking a day and hour fills in the outdoor conditions, which can still be edited.
function setWeather(w) {
  weather = w;
  weatherHour = null;
  applyHour();
}
// Running EnergyPlus needs a runner on this computer (tools/serve.mjs): the server this page came
// from, or one at RUNNER: the Seep launcher's (tools/launcher), which seep://start opens, or a
// developer's npm run serve. runnerBase: where the runner is; runnerStatus: its answer.
const RUNNER = 'http://localhost:8000';
// The runner version this page is written for (RUNNER_VERSION in tools/serve.mjs): an older one, from
// an old launcher, still runs, and the page offers the new launcher.
const RUNNER_WANT = 4; // (3: models converted for a newer EnergyPlus; 4: a run cancelled)
const outdated = () => runner && !!runnerBase && (runnerStatus?.runner ?? 0) < RUNNER_WANT;
const LAUNCHER = 'https://github.com/willemgirard03/SEEP/releases/latest/download/SeepSetup.exe';
let runner = false, runnerBase = '', runnerStatus = null, yearPicked = false;
// connecting: the launcher asked for and not yet answered; noLauncher: it did not answer in time.
let connecting = null, noLauncher = false;
// Opens the launcher through its seep:// link (browsers allow this only on a click; the first time
// they ask whether to) and waits for its runner: true once found. A hidden frame opens the link, so
// that a browser without the launcher shows its error there, not in place of the page. With no
// answer after a few seconds, the launcher's download is offered; the page waits half a minute in all
// (the first time, the browser's question is answered in that time).
function connect() {
  if (connecting) return connecting;
  const f = Object.assign(document.createElement('iframe'), { hidden: true, src: 'seep://start' });
  document.body.append(f);
  const t0 = Date.now();
  connecting = (async () => {
    updateRun();
    while (!runner && Date.now() - t0 < 30000) {
      await new Promise((r) => setTimeout(r, 600));
      await findRunner();
      if (!runner && !noLauncher && Date.now() - t0 > 6000) { noLauncher = true; updateRun(); }
    }
    f.remove();
    connecting = null;
    noLauncher = !runner;
    updateRun();
    return runner;
  })();
  return connecting;
}
function updateRun() {
  const b = $('run-eplus'), week = $('run-period').querySelector('option[value=week]');
  // Without results only the whole year can run; the week comes back once there are some, unless a year was picked.
  week.disabled = !results;
  $('run-period').value = results && !yearPicked ? 'week' : 'year';
  $('run-step').disabled = $('run-period').value === 'year'; // a year is kept hourly
  b.disabled = (runner && !runnerStatus?.energyplus) || !model || !weather || rerunning || !!connecting;
  eplusStatus();
  b.title = connecting ? 'Opening the Seep launcher, which runs EnergyPlus on this computer'
    : !runner ? `Opens the Seep launcher on this computer (the first time, the browser asks to), then runs EnergyPlus${noLauncher ? '. No launcher answered: install it (File ▸ Downloads)' : ''}`
    : !runnerStatus?.energyplus ? `This computer has no EnergyPlus 23.1 or newer${runnerStatus?.others?.length ? ` (it has ${runnerStatus.others.join(', ')}: the tool's models are written for 23.1, and cannot be converted to an older version)` : ''}: install 23.1 (File ▸ Downloads).`
    : !model ? 'Load a model first' : !weather ? 'Pick a weather file first'
    : 'Run EnergyPlus on this model with the windows, doors and sashes as set now, and read its results in';
}
for (const id of ['launcher-dl', 'launcher-offer']) $(id).href = LAUNCHER;
$('eplus-connect').addEventListener('click', () => connect());
// File ▸ EnergyPlus: whether runs can be made on this computer, and with what
function eplusStatus() {
  const o = $('eplus-status');
  if (!o) return;
  const s = runnerStatus, ok = runner && !!s?.energyplus;
  o.textContent = connecting ? (noLauncher ? 'no answer yet…' : 'connecting…') : !runner ? (noLauncher ? 'no launcher' : 'not reached') : ok ? `${s.energyplus} found${s.converts ? ', converting' : ''}` : s?.others?.length ? `${s.others.join(', ')} found: needs 23.1` : 'not found: needs 23.1';
  o.dataset.ok = ok ? '1' : '0';
  $('eplus-connect').hidden = runner;
  $('eplus-connect').disabled = !!connecting;
  const old = outdated(), offer = $('launcher-offer');
  offer.hidden = !old && (runner || !noLauncher);
  offer.textContent = old ? 'Update the launcher' : 'Get the launcher';
  offer.title = old ? 'The Seep launcher on this computer is older than this page: download the new one and double-click it to install over the old (runs are kept)'
    : 'No Seep launcher answered: it links this page to EnergyPlus on this computer. Download and double-click it to install, then Run again';
  o.title = !runner ? `Runs need the Seep launcher on this computer, with EnergyPlus 23.1 (File ▸ Downloads): Run or Connect opens it; this page finds it at ${RUNNER.replace('http://', '')}`
    : ok && s.converts ? `EnergyPlus ${s.energyplus}, newer than the 23.1 the tool's models are written for: each model is converted for it with EnergyPlus's own transition programs (23.1 to the next version, and on to ${s.energyplus}) before it runs. Results come close to 23.1's, not the same: in a test year, zone air within 0.14 °C. With 23.1 installed beside it, 23.1 runs instead${old ? '. The Seep launcher is older than this page: update it (beside Run, or File ▸ Downloads)' : ''}`
    : ok ? `EnergyPlus ${s.energyplus}, the version the tool's models are written for: runs are made on this computer${old ? '. The Seep launcher is older than this page: update it (beside Run, or File ▸ Downloads)' : ''}`
    : `EnergyPlus 23.1 is not installed where its installer puts it${s?.others?.length ? `; ${s.others.join(', ')} is, but the tool's models are written for 23.1 (a model of one version is not read by another without converting it)` : ''}: install 23.1 (File ▸ Downloads), beside any other`;
}
function applyHour() {
  updateRun();
  if (kcalReady) { kcal.day = null; kcalRender(); } // (the calendar at the day shown)
  if (kcalReady) followWinKeys(nowH());
  for (const id of ['day', 'hour', 'play']) $(id).disabled = !weather && !results;
  if (!weather && !results && $('play').classList.contains('on')) setPlaying(false);
  const day = Number($('day').value), c = clockMin();
  const hm = (m) => `${pad2(Math.floor(m / 60) % 24)}:${pad2(m % 60)}`;
  // Weather files and results keep standard time; on daylight-saving days the model's schedules
  // (people, lights) run an hour ahead, so the clock reads an hour later.
  const dst = model && daylightSavingDays(model.epjson);
  const clock = dst && day - 1 >= dst[0] && day - 1 <= dst[1] ? ` (${interpolating() ? hm(c + 60) : `${hm(c + 60)}–${hm(c + 120)}`} daylight time)` : '';
  const when = interpolating() ? `${hm(c)}${clock}` : `${hm(c)}–${hm(c + 60)}${clock}`;
  interpolationMark(c);
  // the date with its weekday, as the model's run period counts them (the schedules' calendar year)
  const wd = model ? weekdayOn(model.epjson, day - 1) : null;
  $('day-value').textContent = weather || results ? `${dateOf(day).label}${wd ? ` (${wd[0].toUpperCase()}${wd.slice(1, 3)})` : ''}` : '';
  if (!weather) {
    $('when').textContent = results ? when : '';
    $('when').title = '';
    solveAir();
    if (model) showInfo(current());
    return;
  }
  // the weather at the minute: a whole hour's row as the file has it, between hours in a straight line
  weatherHour = !interpolating() ? outdoorAt(weather, day, hourEnding())
    : c % 60 ? weatherAtTime(heldH()) : outdoorAt(weather, day, c / 60 || 24);
  if (interpolating() && c === 0) weatherHour = weatherAtTime(heldH()); // midnight: the day before's last row
  $('t-out').value = +weatherHour.t.toFixed(2);
  $('wind').value = +weatherHour.windSpeed.toFixed(2);
  $('wind-dir').value = Math.round(weatherHour.windDirection);
  $('when').textContent = when;
  $('when').title = `${weather.location.name}, ${weather.fileName || 'weather file'}: ${weatherHour.t} °C, wind ${weatherHour.windSpeed} m/s from ${weatherHour.windDirection}°, ${(weatherHour.w * 1000).toFixed(1)} g/kg humidity`;
  solveAir();
  planLayers();
  drawRose();
  if (model) showInfo(current());
}
// The time picked, in minutes after midnight (standard time); the hour it falls in, as the weather file
// counts hours (1 to 24, the hour ending); the moment it stands for, in hours since 1 January; and the
// moment shown (the day's clock while it plays).
function clockMin() { return Number($('hour').value); }
function hourEnding() { return Math.min(24, Math.floor(clockMin() / 60) + 1); }
// Interpolate off: whole hours, each as recorded (the slider holds the hour's start; the moment is its
// middle, where the results' hourly mean stands; the weather is the file's row for the hour).
const interpolating = () => $('time-interp').checked;
function heldH() { return (Number($('day').value) - 1) * 24 + clockMin() / 60 + (interpolating() ? 0 : 0.5); }
function momentH() { return playAt?.H ?? heldH(); }
// "interpolated" beside the time when it falls between the data's own times: the weather file's whole
// hours, and the results' hour (or step) middles; its tooltip says which and between what.
const INTERP_TIP = $('time-interp').parentElement.title;
function interpolationMark(c) {
  const notes = [], box = $('time-interp').parentElement;
  if (!interpolating()) { box.title = INTERP_TIP; return; }
  if (weather && c % 60) notes.push(`Weather: between the file's ${pad2(Math.floor(c / 60))}:00 and ${pad2((Math.floor(c / 60) + 1) % 24)}:00, in a straight line (the wind as a vector).`);
  if (results) {
    const r = resultsTiming(results, heldH());
    if (!r.exact) notes.push(`Room temperatures, CO₂ and surfaces: between two of EnergyPlus's ${r.fine ? `${r.minutes}-minute steps` : 'hours'}, each the mean of its ${r.fine ? 'step' : 'hour'} and so standing at its middle; windows and ventilation as in the ${r.fine ? 'step' : 'hour'} the time falls in.`);
  }
  box.title = `${INTERP_TIP}${notes.length ? ` Now interpolated: ${notes.join(' ')}` : ' Now: as recorded.'}`;
}
async function loadWeather(name, read) {
  try { setWeather(parseEPW(await read(), { fileName: name })); } catch (err) {
    setWeather(null);
    $('when').innerHTML = `<span class="error-text">Could not read ${esc(name)}: ${esc(err.message)}</span>`;
  }
}
// Results: each zone's temperature, humidity and ventilation for the hour picked.
function setResults(r, name = '') {
  results = r ? { ...r, name } : null;
  if (r && !modelEdited) runBase = modelPrint(); // (the model they were run with: as it is now, unless edited since it was opened)
  if (!r) esoSource = null;
  queueMicrotask(() => { $('export-eso').disabled = !esoSource?.blob; });
  for (const id of ['windows', 'doors']) {
    const option = $(id).querySelector('option[value=results]');
    option.disabled = !r;
    if (r) $(id).value = 'results';
    else if ($(id).value === 'results') $(id).value = 'open';
  }
  $('t-in').disabled = !!r;
  // a touch device only looks (viewonly.js): the windows stay as in the results (set otherwise, the
  // results would want a rerun); without results they are only the tool's own, and may be changed
  runStatus(r?.missing.length ? `no temperatures for ${r.missing.length} zones: ${r.missing.slice(0, 3).join(', ')}${r.missing.length > 3 ? '…' : ''}` : '');
  applyHour();
}
async function loadResults(name, stream, size, blobOf = null) {
  if (!model) { $('results-status').textContent = 'Load a model first.'; return; }
  const forModel = model;
  $('results-status').textContent = `Reading ${name}…`;
  try {
    const r = await readZoneResultsStream(stream, forModel, (bytes) => {
      $('results-status').textContent = `Reading ${name}… ${size ? Math.round((100 * bytes) / size) + '%' : (bytes / 1e6).toFixed(0) + ' MB'}`;
    });
    if (model !== forModel) return; // another model was loaded meanwhile
    if (!Object.keys(r.zones).length) throw new Error('it has no zone temperatures for this model');
    setResults(r, name);
    esoSource = { name, blob: blobOf };
  } catch (err) {
    setResults(null);
    $('results-status').innerHTML = `<span class="error-text">Could not use ${esc(name)}: ${esc(err.message)}</span>`;
  }
}
let resultFiles = [];
// the bundled example, its results and weather file (data/index.json), for the web copy
const bundled = fetch('../data/index.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
Promise.all([fetch('/results/').then((r) => (r.ok ? r.json() : [])).catch(() => []), bundled]).then(([own, data]) => {
  const list = [...own];
  for (const e of data?.examples || []) if (e.results && !list.some((x) => x.label === e.label)) list.push({ id: e.id, label: e.label, file: e.results.file, url: e.results.url });
  resultFiles = list;
  for (const f of list) $('results-file').add(new Option(`${f.label}: ${f.file}`, f.url));
});
// After an example loads, its own ClimateStudio results are read too.
function offerResults(id) {
  const f = resultFiles.find((x) => x.id === id);
  if (!f) return;
  $('results-file').value = f.url;
  $('results-file').dispatchEvent(new Event('change'));
}
$('results-file').addEventListener('change', async (e) => {
  const opt = e.target.selectedOptions[0];
  if (!e.target.value) return setResults(null);
  if (opt.file) return loadResults(opt.file.name, opt.file.stream(), opt.file.size, async () => opt.file);
  const url = e.target.value, res = await fetch(url).catch(() => null);
  // a file that is not there (a 404 page read as results would say "no zone temperatures")
  if (!res?.ok) {
    setResults(null);
    $('results-status').innerHTML = `<span class="error-text">Could not use ${esc(opt.textContent)}: ${res ? `the file is not there (${res.status})` : 'it could not be fetched'}</span>`;
    return;
  }
  loadResults(opt.textContent, res.body, Number(res.headers.get('content-length')) || 0, () => fetch(url).then((x) => x.blob()));
});
$('results-load').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const option = new Option(file.name, `local:${file.name}`, true, true);
  option.file = file;
  $('results-file').add(option);
  loadResults(file.name, file.stream(), file.size, async () => file);
});
$('day').addEventListener('input', applyHour);
$('hour').addEventListener('input', () => { if (play && !stepping) skipTo((Number($('day').value) - 1) * 24 + clockMin() / 60); else applyHour(); });
// The wheel over the Time slider steps it: 10 minutes a notch (an hour with Shift, or when not
// interpolating); as the day plays, it skips the day's clock, as far as its span.
$('hour').addEventListener('wheel', (e) => {
  if ($('hour').disabled) return;
  e.preventDefault();
  const by = (e.shiftKey || !interpolating() ? 60 : 10) * (e.deltaY < 0 || e.deltaX > 0 ? 1 : -1);
  if (play) { skipTo(play.H + by / 60); return; }
  $('hour').value = String(Math.min(1439, Math.max(0, clockMin() + by)));
  applyHour();
}, { passive: false });
$('weather-file').addEventListener('change', (e) => {
  const name = e.target.value;
  if (!name) return setWeather(null);
  const opt = e.target.selectedOptions[0], local = opt.file;
  loadWeather(name, local ? () => local.text() : opt.url ? () => fetch(opt.url).then((r) => r.text()) : () => fetch(`${runnerBase}/weather/${encodeURIComponent(name)}`).then((r) => r.text()));
});
$('weather-load').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const option = new Option(file.name, file.name, true, true);
  option.file = file;
  $('weather-file').add(option);
  loadWeather(file.name, () => file.text());
});
const EXAMPLE_WEATHER = 'weatherfile-fsstat-typical-year-gw1.0-1108395.epw', TDY_WEATHER = 'CAN_BC_Vancouver.Intl.AP.718920_TDY-CWEC2020v2.epw';
// The dev server offers the course weather files; the examples' (EXAMPLE_WEATHER) is picked first.
// The runner: the page's own server first, then one on this computer for a page served elsewhere.
const askStatus = (base) => fetch(`${base}/status`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
async function findRunner() {
  let base = '', s = await askStatus('');
  if (!s?.runner && location.origin !== RUNNER) { base = RUNNER; s = await askStatus(RUNNER); }
  const found = !!s?.runner, first = !runner && found;
  runner = found; runnerBase = found ? base : ''; runnerStatus = found ? s : null;
  updateRun();
  // The runner's weather files, offered by name; the examples' picked first.
  if (!first) return;
  const files = s.weather || [], have = new Set([...$('weather-file').options].map((o) => o.value));
  for (const f of files) if (!have.has(f)) $('weather-file').add(new Option(f, f));
  const pick = files.find((f) => f === EXAMPLE_WEATHER) || files.find((f) => f.includes('TDY-CWEC2020v2'));
  if (pick && !weather) { $('weather-file').value = pick; $('weather-file').dispatchEvent(new Event('change')); }
}
findRunner().then(async () => {
  // the bundled weather files (data/index.json) that no runner offers by name: on the web copy, with or
  // without the launcher's runner (which has none of its own), the first picked if none is yet
  const data = await bundled;
  for (const w of data?.weather || []) {
    // (one an example has of its own, Emmenweid's TDY, only when that example is opened: exampleWeather)
    if (w.example || [...$('weather-file').options].some((o) => o.value === w.name)) continue;
    const o = new Option(w.name, w.name);
    o.url = w.url;
    $('weather-file').add(o);
  }
  const first = data?.weather?.find((w) => !w.example);
  if (!weather && !$('weather-file').value && first) { $('weather-file').value = first.name; $('weather-file').dispatchEvent(new Event('change')); }
});
// A runner started after the page opened is found when the page is next looked at.
addEventListener('focus', () => { if (!runner || runnerBase) findRunner(); });

const load = (file) => loadText(file.name, () => (/\.3dm$/i.test(file.name) ? file.arrayBuffer() : file.text()));
// Rhino's .3dm reader (rhino3dm, from its CDN), loaded the first time a .3dm is opened
let rhinoReady = null;
const rhinoModule = () => (rhinoReady ||= import('rhino3dm').then((m) => m.default()));
$('rhino-example').addEventListener('click', () => loadText('pancake-slab.3dm', () => fetch('../data/rhino/pancake-slab.3dm').then((r) => { if (!r.ok) throw new Error(`not found (${r.status})`); return r.arrayBuffer(); })));

async function loadText(name, read) {
  $('status').textContent = `Reading ${name}…`;
  massing = null; $('massing').hidden = true; $('mass-open').hidden = false; massEdit.stop(); tools.stop(); toolMode(true);
  let readNote = null;
  try {
    const text = await read();
    let epjson;
    // a Rhino model: its closed solids rooms, its loose surfaces windows, doors or interior walls
    // (src/model/read3dm.js, fromrooms.js)
    if (/\.3dm$/i.test(name)) {
      $('status').textContent = `Reading ${name} (loading Rhino's reader)…`;
      const [rhino, { read3dm }, { buildFromRooms }] = await Promise.all([rhinoModule(), import('../src/model/read3dm.js'), import('../src/model/fromrooms.js')]);
      const r = read3dm(rhino, new Uint8Array(text)), b = buildFromRooms(r);
      epjson = b.epjson;
      const n = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`, rep = b.report;
      readNote = `From Rhino (${r.unit.toLowerCase()}): ${n(r.rooms.length, 'room')} as ${n(rep.zones.length, 'zone')}, ${n(rep.windows, 'window')}, ${n(rep.doors, 'door')}`
        + (rep.partitions.length ? `, ${n(rep.partitions.length, 'room')} divided by a surface` : '')
        + (rep.ignored.length + r.skipped.length ? `; left out: ${[...rep.ignored, ...r.skipped].join(', ')}` : '');
    } else if (/\.idf$/i.test(name) || !/^\s*\{/.test(text)) {
      const [{ parseIDF }, idd] = await Promise.all([import('../src/model/idf.js'), import('../src/model/idd-fields.js').then((x) => x.default)]);
      const r = parseIDF(text, idd);
      if (!r.count) throw new Error('no EnergyPlus objects found in it');
      epjson = r.epjson;
      if (r.unknown.length) console.warn(`Not EnergyPlus ${idd.version} objects, left out: ${r.unknown.join(', ')}`);
    } else epjson = JSON.parse(text);
    model = importEpJSON(epjson, { fileName: name });
    startMonday();
  } catch (err) {
    model = null;
    $('status').innerHTML = `<span class="error-text">Could not read ${esc(name)}: ${esc(err.message)}</span>`;
    $('results').hidden = true;
    $('export').disabled = true; $('export-idf').disabled = true;
    return;
  }
  $('status').textContent = '';
  document.title = `${name} | Seep`;
  $('export').disabled = false;
  $('export-idf').disabled = false;
  render(model);
  ribbon('env', true); // (a model read: Time and Weather open, to pick the hour)
  if (readNote) popMessage(readNote);
}

// The date a model opens on: the Monday nearest 15 July in the model's own calendar (its run period's
// weekdays), so that a summer day opens with its weekday occupancy. Only while the date is still the
// one the page chose: a date the user picked stays.
let autoDay = 196;
function startMonday() {
  if (Number($('day').value) !== autoDay) return;
  for (const k of [0, 1, -1, 2, -2, 3, -3]) {
    if (weekdayOn(model.epjson, 196 + k - 1) !== 'monday') continue;
    autoDay = 196 + k;
    $('day').value = autoDay;
    return;
  }
}

// The examples: the bundled ones (data/index.json: a model, its results and a weather file, so the
// web copy has something to open), and the dev server's when they are on this computer (see
// tools/serve.mjs), each once.
Promise.all([fetch('/examples/').then((r) => (r.ok ? r.json() : [])).catch(() => []), bundled]).then(([own, data]) => {
  const list = [...own];
  for (const e of data?.examples || []) { const x = list.find((y) => y.label === e.label); if (!x) list.push({ id: e.id, label: e.label, file: e.file, url: e.url, weather: e.weather }); else x.weather ??= e.weather; }
  if (!list.length) return;
  $('examples').hidden = false;
  $('examples').style.display = 'contents'; // (its buttons in the File tab's drop-down, as its own items)
  $('examples').innerHTML = list.map((e, i) => `<button type="button" class="ddbtn" data-i="${i}" title="${esc(e.file)}">${esc(e.label)}</button>`).join('');
  $('land-examples').insertAdjacentHTML('afterbegin', list.map((e, i) => `<button type="button" class="ddbtn" data-land="${i}" title="${esc(e.file)}">${esc(e.label)}</button>`).join(''));
  $('examples').addEventListener('click', (ev) => {
    const e = list[ev.target.dataset?.i];
    if (e) loadText(e.file, () => fetch(e.url).then((r) => r.text())).then(() => { offerResults(e.id); exampleWeather(e); });
  });
}).catch(() => {});

// An example's weather file picked, where it is offered: its own (data/index.json), else Emmenweid's
// the CWEC TDY its ClimateStudio runs used, and every other example the typical year at 1.0 °C of
// warming (EXAMPLE_WEATHER). A bundled file kept for one example (its "example") joins the list then.
async function exampleWeather(e) {
  const want = e.weather || (/emmenweid/i.test(`${e.label} ${e.file}`) ? TDY_WEATHER : EXAMPLE_WEATHER), sel = $('weather-file');
  if (![...sel.options].some((o) => o.value === want)) {
    const w = (await bundled)?.weather?.find((x) => x.name === want);
    if (w) { const o = new Option(w.name, w.name); o.url = w.url; sel.add(o); }
  }
  if (sel.value === want || ![...sel.options].some((o) => o.value === want)) return;
  sel.value = want; sel.dispatchEvent(new Event('change'));
}
// The selected surface, window, zone, door or section plane, in a pop-up beside where it was picked
// (as the Solar Shading Explorer's): its settings to change, the air through it, and any checks that
// name it. The pop-up keeps beside its selection on screen, clear of it, as the view turns, until it
// is dragged somewhere; then it stays there while the same thing is selected.
let popKey = null, popMin = false, layersOpen = false, popPinned = false, popShut = null; // popShut: the selection whose pop-up was closed
// The pop-ups of geometry (what can be edited in the view): each opens with Show edit handles.
function geometryPop(kind) { return ['surface', 'window', 'roof', 'zone', 'wall', 'door', 'path', 'crowd', 'light', 'furn'].includes(kind); }
// Show edit handles is each thing's own: as last set for it, else on for an array of lights or
// furniture, or people, and off for the rest (a selection is then only looked at).
const handlesFor = new Map();
const handlesDefault = (kind) => kind === 'light' || kind === 'furn' || kind === 'crowd';
// every view's grips drawn again, or taken away: the 3D overlays now, the plans' with the selection
function redrawHandles() {
  winEdit.draw(false); massEdit.draw(false); wallEnds?.draw(); impEdit?.draw(); roofGrips?.draw();
  view.render(); ws.selection(); occDraw();
}
// the handles as the thing selected has them
function syncHandles(kind) {
  const on = handlesFor.get(selected) ?? handlesDefault(kind);
  if (on !== handlesOn()) { setHandlesOn(on); queueMicrotask(redrawHandles); }
}
$('info').addEventListener('change', (e) => {
  if (!e.target.matches?.('[data-pop-handles]')) return;
  if (VIEW_ONLY && e.target.checked) { e.target.checked = false; rerunRefused(); return; } // (people's grips are on anyway)
  handlesFor.set(selected, e.target.checked);
  setHandlesOn(e.target.checked);
  redrawHandles();
});
// The pop-up for what is selected, and the library following it (libFollow).
function showInfo(found) {
  if (multiApplying) return null; // a figure being given to several zones: drawn once, after
  const r = showInfoNow(found);
  libFollow();
  return r;
}
function showInfoNow(found) {
  const box = $('info');
  // A room picked while a deleted wall asks which room's settings to keep: that one.
  if (mergeAsk && found?.kind === 'zone') { const i = massingGeometry(massing).findIndex((z) => z.name === found.item.name); if (mergeAsk.zones.includes(i)) { mergeKeep(i); return; } }
  // choosing an array's zone: the zone picked becomes it
  if (occZonePick && found?.item?.name !== occZonePick.name && occZonePicked(found)) return;
  // The selection: many things at once (a box, Shift, a zone with its walls, Tab's chain). A plain
  // pick of one thing selects it alone; with Shift it is added (or, already selected, let go).
  if (found?.kind !== 'viewair') airView = null;
  const nm = found && found.kind !== 'plane' && found.kind !== 'viewair' ? found.item?.name : null;
  if (!keepSelection) {
    const add = view.addMode && !!selected && !!nm;
    if (add) { const s = new Set(selection.size ? selection : [selected]); if (s.has(nm) && s.size > 1) s.delete(nm); else s.add(nm); selection = s; }
    else if (!nm || view.clicked || !selection.has(nm)) selection = new Set(nm ? [nm] : []);
    view.addMode = false;
  }
  // a window of a massing: the Zones window turns to its zone and face
  const at = massing && found?.kind === 'window' && massingWindow(massing, found.item.name);
  if (at && !$('massing').hidden) massingUI.show(at.zone, at.face);
  else if (found?.kind === 'zone' && !$('massing').hidden) { const first = principalOf(selection)[0]; massingUI.showName(selection.size > 1 && model?.zones[first] ? first : found.item.name); }
  if (found && levelEdits.selected !== null) levelEdits.select(null);
  // a massing's zone or surface: its handles
  const mt = massing && massingTarget(found);
  if (mt) massEdit.start(mt); else massEdit.stop();
  if (found?.kind !== 'plane' && found?.kind !== 'viewair') selected = found?.item?.name ?? null;
  queueMicrotask(() => { occLibShow(); if (kcalReady) kcalRender(); }); // the library beside a light or piece of furniture selected; the calendar at the zones selected
  // a zone newly selected: the library at Populate, its configuration opened below (one it was on)
  if (found?.kind === 'zone' && found.item?.name !== zoneLibShown && model) {
    zoneLibShown = found.item.name;
    occLib.focus = null;
    // (Templates kept: a zone is selected there to give it one)
    queueMicrotask(() => { if (occLibOpen && occLib.tab !== 'populate' && occLib.tab !== 'templates') occLib.setTab('populate'); occLibShow(); occLib.el.querySelector('.oltop .oltile.olsel')?.scrollIntoView({ block: 'nearest' }); });
  } else if (found?.kind !== 'zone') zoneLibShown = null;
  // people and lights: the one selected shown in the selection's colour in 3D
  queueMicrotask(() => { const on = /^(crowd|light|furn):/.test(String(selected || '')); if (on || occShown) { occShown = on; occView.update(occ, occFigures, selected, null, occLit); } });
  queueMicrotask(() => { ws.selection(); impEdit?.draw(); });
  // a window selected: its sill, head and jambs get handles in 3D at once (Delete takes it out)
  if (winEdit.active && !(found?.kind === 'window' && found.item.name === winEdit.name)) winEdit.stop();
  if (found?.kind === 'window' && winEdit.name !== found.item.name && model.windows[found.item.name]) winEdit.start(found.item.name);
  if (!found) { box.hidden = true; box.dataset.kind = ''; popKey = null; popShut = null; view.clicked = false; return; }
  const { kind, item } = found, key = `${kind}:${item.name}`;
  // picked in a plan a moment ago: the pop-up opens over that plan, beside the pick (kept in the page
  // itself, fixed, so it never goes with a plan's drawing when that is drawn again); redrawn for the
  // same selection (a button in it pressed), it stays where it is
  const fresh = !!(drawnPick && performance.now() - drawnPick.time < 600 && drawnPick.el.isConnected);
  if (fresh || key !== popKey) popInPlan = fresh;
  const host = popInPlan && drawnPick?.el.isConnected ? document.body : $('viewer');
  if (box.parentElement !== host) { host.appendChild(box); popKey = null; }
  box.style.position = host === document.body ? 'fixed' : '';
  // its pop-up closed: the selection stays, the pop-up stays shut until another is selected
  const clicked = view.clicked;
  view.clicked = false;
  if (key === popShut && !clicked) { box.hidden = true; return; }
  popShut = null;
  // Not redrawn under a figure being typed, unless the selection changed.
  if (key === popKey && box.contains(document.activeElement) && document.activeElement.matches('input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button]), select, textarea')) return;
  // several things: their number, what kinds, and Delete (a zone's own walls go with it, not counted);
  // the one selected first outlined strong in 3D, the rest lighter (in plans: planedit.js)
  const principal = principalOf(selection);
  multiZones = null; multiTwins = null; multiNames = null; multiKind = null;
  view.markOthers?.(principal.length > 1 ? principal.slice(1) : []);
  if (principal.length > 1 && view.selectedName !== principal[0] && view.find(principal[0])) view.select(principal[0], { quiet: true });
  // zones alone: the settings of the first, for all of them (multiZonePop)
  if (principal.length > 1 && model && principal.every((n) => model.zones[n])) { multiZonePop(box, principal, key); return; }
  // windows alone: likewise, the first one's settings for all of them
  if (principal.length > 1 && model && principal.every((n) => view.find(n)?.kind === 'window')) { multiZonePop(box, principal, key, 'window'); return; }
  if (principal.length > 1) {
    box.dataset.kind = 'many';
    const kinds = {};
    for (const n of principal) { const k = kindOf(n); kinds[k] = (kinds[k] || 0) + 1; }
    box.innerHTML = `<div class="pophd" title="Drag to move"><span class="popttl">${principal.length} selected</span><span class="popbtns"><button type="button" data-pop="close" title="Close this pop-up; the selection stays (Esc lets it go)">×</button></span></div>`
      + `<div class="popbody"><div class="muted">${Object.entries(kinds).map(([k, v]) => `${v} ${k}${v === 1 ? '' : 's'}`).join(' | ')}</div>`
      + `<div class="poprow">${principal.slice(0, 12).map((n) => `<button type="button" class="pbtn" data-pick-one="${esc(n)}" title="Select this one alone">${esc(n.replace(/^wall:/, 'Wall '))}</button>`).join(' ')}${principal.length > 12 ? ` … ${principal.length - 12} more` : ''}</div>`
      + `<div class="poprow"><button type="button" class="pbtn danger" data-act="multi-del" title="Delete them (Delete): zones, drawn walls and windows; a zone's walls go with it">Delete</button></div></div>`;
    box.hidden = false;
    if (key !== popKey) { popKey = key; popPinned = false; placePop(); }
    return;
  }
  const { title, rows } = popContent(kind, item);
  if (geometryPop(kind)) syncHandles(kind);
  // another kind of thing: the pop-up back to its own size (a size dragged out is kept while it shows the same kind)
  if (box.dataset.kind !== kind) { box.style.width = box.style.height = ''; box.classList.remove('sized'); }
  box.dataset.kind = kind;
  box.innerHTML = `<div class="pophd" title="Drag to move"><span class="popttl">${title}</span><span class="popbtns">`
    + `<button type="button" data-pop="min" title="${popMin ? 'Show the details' : 'Fold the details away'}">${popMin ? '▸' : '–'}</button>`
    + '<button type="button" data-pop="close" title="Close this pop-up; the selection stays (Esc deselects)">×</button></span></div>'
    + (geometryPop(kind) && !occIn3d(kind) ? `<label class="chk pophandles" title="The grips, gumballs and figures to drag or type on what is selected, in 3D and in plans; off, it is only looked at"><input type="checkbox" data-pop-handles${handlesOn() ? ' checked' : ''}> Show edit handles</label>` : '')
    + `<div class="popbody"${popMin ? ' hidden' : ''}>${rows.map((r) => (r.startsWith('<div') ? r : `<div>${r}</div>`)).join('')}</div>`;
  box.hidden = false;
  occScheduleMount(box);
  if (key !== popKey) { popKey = key; popPinned = false; placePop(); }
}

// ----- several zones selected: one pop-up for all of them -----
// It shows the settings of the zone selected first; a field where the zones differ reads "varies".
// Clicked, a field starts from the first zone's figure; Enter gives it to every zone selected, as one
// undo step (each zone as if it were edited alone: a density typed is each zone's density, its people
// following its own floor area), Esc leaves them as they were. A list picked is given at once.
// Several windows selected are given one pop-up the same way (multiNames, multiKind 'window').
let multiZones = null, multiTwins = null, multiApplying = false, zoneOverride = null, zoneLibShown = null, multiNames = null, multiKind = null;
// the attributes that name a zone rather than a field (left out of a field's key)
const MK_SKIP = new Set(['data-zone', 'data-zone-name', 'data-sched-zone', 'data-id', 'data-name', 'data-v', 'data-c', 'data-now', 'data-day', 'data-mk', 'data-first', 'data-cur']);
const multiFields = (root) => [...root.querySelectorAll('input, select')].filter((el) => el.type !== 'hidden' && !el.closest('[data-sched-zone], .occsched, .schedbox'));
function multiKeys(root) {
  const seen = {}, out = new Map();
  for (const el of multiFields(root)) {
    const a = [...el.attributes].filter((x) => x.name.startsWith('data-') && !MK_SKIP.has(x.name)).map((x) => `${x.name}=${x.value}`).sort().join(' ');
    const k = `${el.tagName}|${el.type}|${a}`, i = (seen[k] = (seen[k] ?? -1) + 1);
    out.set(`${k}#${i}`, el);
  }
  return out;
}
const multiValue = (el) => (el.dataset.cur ?? (el.type === 'checkbox' ? el.checked : el.value));
function multiZonePop(box, zones, key, kind = 'zone') {
  const first = view.find(zones[0]);
  if (!first) return;
  multiNames = zones; multiKind = kind;
  multiZones = kind === 'zone' ? zones : null;
  const { rows } = popContent(kind, first.item);
  if (box.dataset.kind !== `${kind}s`) { box.style.width = box.style.height = ''; box.classList.remove('sized'); }
  box.dataset.kind = `${kind}s`;
  box.innerHTML = `<div class="pophd" title="Drag to move"><span class="popttl tipped" title="${esc(`The settings of ${zones[0]}, selected first (outlined strong); a field reading "varies" differs between them. Click a field to start from ${zones[0]}'s figure; Enter gives it to all ${zones.length}, Esc leaves them as they are. A list picked is given to all at once.`)}">${zones.length} ${kind}s selected</span><span class="popbtns">`
    + `<button type="button" data-pop="min" title="${popMin ? 'Show the details' : 'Fold the details away'}">${popMin ? '▸' : '–'}</button>`
    + '<button type="button" data-pop="close" title="Close this pop-up; the selection stays (Esc lets it go)">×</button></span></div>'
    + `<div class="popbody multi"${popMin ? ' hidden' : ''}>${rows.map((r) => (r.startsWith('<div') ? r : `<div>${r}</div>`)).join('')}</div>`;
  box.hidden = false;
  occScheduleMount(box);
  multiTwins = multiMark(box.querySelector('.popbody'), zones, (z) => { const f = view.find(z); return f ? popContent(kind, f.item).rows.join('') : null; });
  if (key !== popKey) { popKey = key; popPinned = false; placePop(); }
}
// each field's twin in every other zone's settings (made, not shown: rowsOf(zone)): its figure, and its
// attributes (a zone's own index or name) for giving it there; a field that differs reads "varies"
function multiMark(root, zones, rowsOf) {
  const mine = multiKeys(root), twins = new Map();
  for (const z of zones.slice(1, 60)) {
    const html = rowsOf(z);
    if (html == null) continue;
    const d = document.createElement('div');
    d.innerHTML = html;
    twins.set(z, multiKeys(d));
  }
  for (const [k, el] of mine) {
    el.dataset.mk = k;
    const differs = [...twins.values()].some((m) => m.has(k) && multiValue(m.get(k)) !== multiValue(el));
    if (!differs) continue;
    el.classList.add('varies');
    if (el.type === 'checkbox') el.indeterminate = true;
    else if (el.tagName === 'SELECT') { el.dataset.first = el.value; el.insertAdjacentHTML('afterbegin', '<option value="__varies">varies</option>'); el.value = '__varies'; }
    else if (el.classList.contains('tplq')) { el.placeholder = 'varies'; el.classList.remove('tplcur'); }
    else { el.dataset.first = el.value; el.value = ''; el.placeholder = 'varies'; }
  }
  return twins;
}
// a field given to every zone selected: as edited in each zone's own pop-up (its twin's attributes), one
// undo step for all (a template picked goes to all of them at once already: once)
function multiApply(t, zones = multiNames, kind = multiKind, twins = multiTwins) {
  const mk = t.dataset.mk, start = undoStack.length;
  const once = !!(t.dataset.ztpl || t.dataset.ztplRename);
  const data = (el) => [...el.attributes].filter((a) => a.name.startsWith('data-')).map((a) => [a.name, a.value]);
  const own = data(t);
  multiApplying = true;
  try {
    for (const z of once ? [zones[0]] : zones) {
      const twin = z === zones[0] ? null : twins?.get(z)?.get(mk);
      if (twin) for (const [n, v] of data(twin)) if (n !== 'data-mk' && n !== 'data-first') t.setAttribute(n, v);
      zoneOverride = kind === 'zone' ? z : null;
      if (t.type === 'range') t.dispatchEvent(new Event('input', { bubbles: true })); // (a slider acts as it moves)
      t.dispatchEvent(new Event('change', { bubbles: true }));
      for (const [n] of data(t)) t.removeAttribute(n);
      for (const [n, v] of own) t.setAttribute(n, v);
    }
  } finally { zoneOverride = null; multiApplying = false; }
  groupUndo(start, `${zones.length} ${kind}s`);
  t.blur?.(); // (a field with focus is not drawn over)
  showInfo(current());
}
// the edits made since start, one undo step
function groupUndo(start, note) {
  const g = undoStack.splice(Math.min(start, undoStack.length));
  if (g.length <= 1) { undoStack.push(...g); return; }
  undoStack.push({ undo: () => { for (const x of [...g].reverse()) x.undo(); }, redo: () => { for (const x of g) x.redo(); }, what: `${g[0].what}, and ${g.length - 1} more (${note})`, geometry: g.some((x) => x.geometry), view: g.every((x) => x.view) });
}
$('info').addEventListener('focusin', (e) => {
  const t = e.target;
  if (!multiNames || !t.classList?.contains('varies') || t.tagName !== 'INPUT' || t.type === 'checkbox' || t.classList.contains('tplq')) return;
  if (!t.value) { t.value = t.dataset.first ?? ''; t.select?.(); }
});
$('info').addEventListener('keydown', (e) => {
  const t = e.target;
  if (!multiNames || !t.closest?.('.popbody.multi') || t.tagName !== 'INPUT' || /^(checkbox|radio|range)$/.test(t.type)) return;
  if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); multiApply(t); }
}, true); // (Esc: the page's own Escape, below)
$('info').addEventListener('change', (e) => {
  const t = e.target;
  if (!multiNames || multiApplying || !t.closest?.('.popbody.multi') || t.closest('[data-sched-zone], .occsched, .schedbox')) return;
  if (t.classList.contains('tplq')) { e.stopImmediatePropagation(); return; } // (a search box: given when one is picked)
  e.stopImmediatePropagation();
  // a figure left without Enter: nothing given
  if (t.tagName === 'INPUT' && !/^(checkbox|radio|range)$/.test(t.type)) { showInfo(current()); return; }
  if (t.value === '__varies') return;
  multiApply(t);
}, true);

// A pick in a plan or section view: { el (its drawing), x, y (in it), time }.
let drawnPick = null, popInPlan = false;
// Beside the point picked, inside the view (the 3D view's, or the plan or section's it was picked in).
function placePop() {
  const box = $('info');
  if (popInPlan && drawnPick) {
    // beside what is selected as the plan draws it (right of it, left, below, above), where it covers
    // least of it
    const r = drawnPick.el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
    const d = ws.drawings().find((x) => x.host === drawnPick.el);
    // what is selected, on the sheet: a light, piece or crowd as the plan draws it (with room for its
    // brackets and gumball), else the surfaces selected
    const it = occFind(selected), pe = it && [...planEdits].find((x) => x.d.host === drawnPick.el);
    let S = [], around = 0;
    if (pe) { S = occScreenBox(pe, it); around = 34; }
    else if (d) { const o = view.origin || [0, 0, 0]; S = (view.selectedPolys?.flatMap((q) => q.vertices) || []).map((p) => d.toPx(p[0] - o[0], p[1] - o[1])); }
    if (S.length) {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const [x, y] of S) { x0 = Math.min(x0, r.left + x - around); x1 = Math.max(x1, r.left + x + around); y0 = Math.min(y0, r.top + y - around); y1 = Math.max(y1, r.top + y + around); }
      // anywhere in the window (not only over the plan): a plan with no room beside it is not covered for want of it
      const pad = 14, L = 8, R = Math.max(8, innerWidth - w - 8), T = 8, B = Math.max(8, innerHeight - h - 8);
      const clip = ([px, py]) => [Math.max(L, Math.min(px, R)), Math.max(T, Math.min(py, B))];
      const cy = (y0 + y1) / 2 - h / 2, cx = (x0 + x1) / 2 - w / 2;
      const cover = ([px, py]) => Math.max(0, Math.min(px + w, x1) - Math.max(px, x0)) * Math.max(0, Math.min(py + h, y1) - Math.max(py, y0));
      const [x, y] = [[x1 + pad, cy], [x0 - pad - w, cy], [cx, y1 + pad], [cx, y0 - pad - h]].map(clip).reduce((A, B2) => (cover(B2) < cover(A) ? B2 : A));
      Object.assign(box.style, { left: `${Math.round(x)}px`, top: `${Math.round(y)}px`, bottom: '' });
      return;
    }
    const x = Math.max(r.left + 8, Math.min(drawnPick.cx + 16, r.right - w - 8)), y = Math.max(8, Math.min(Math.max(r.top + 8, Math.min(drawnPick.cy + 12, r.bottom - h - 8)), innerHeight - h - 8));
    Object.assign(box.style, { left: `${x}px`, top: `${y}px`, bottom: '' });
    return;
  }
  const v = $('viewer'), at = view.lastPick;
  if (!at) { Object.assign(box.style, { left: '10px', top: '10px', bottom: '' }); return; }
  const w = box.offsetWidth, h = box.offsetHeight, W = v.clientWidth, H = v.clientHeight;
  const x = Math.max(8, Math.min(at[0] + 16, W - w - 8)), y = Math.max(8, Math.min(at[1] + 12, H - h - 8));
  Object.assign(box.style, { left: `${x}px`, top: `${y}px`, bottom: '' });
}
// The Zones and Materials windows resized from their corner: past their default size from then on.
document.addEventListener('pointerdown', (e) => {
  const w = e.target.closest?.('.library');
  if (!w) return;
  const r = w.getBoundingClientRect();
  if (e.clientX > r.right - 18 && e.clientY > r.bottom - 18) w.classList.add('sized');
}, true);
$('info').addEventListener('pointerdown', (e) => {
  // its corner pressed (the browser's resize grip): it may grow past its default width
  const box0 = $('info'), r0 = box0.getBoundingClientRect();
  if (e.clientX > r0.right - 18 && e.clientY > r0.bottom - 18) { box0.classList.add('sized'); popPinned = true; return; }
  const hd = e.target.closest('.pophd');
  if (!hd || e.target.closest('button') || e.button !== 0) return;
  const box = $('info'), x0 = e.clientX - box.offsetLeft, y0 = e.clientY - box.offsetTop;
  const move = (m) => { popPinned = true; Object.assign(box.style, { left: `${m.clientX - x0}px`, top: `${m.clientY - y0}px`, bottom: '' }); };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', () => window.removeEventListener('pointermove', move), { once: true });
});
// After each frame: the pop-up beside the selection's outline on screen (right of it, else left, else
// below), never over it; a window being edited keeps room for its figures.
function followPop() {
  const box = $('info');
  if (box.parentElement === document.body && !drawnPick?.el.isConnected) box.hidden = true; // its plan closed
  if (popPinned || box.hidden || !model || box.parentElement !== $('viewer')) return; // over a plan, it stays where it opened
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  if (box.dataset.kind === 'plane') {
    // Beside a plane's gumball, clear of its arrows.
    if (!view.sections.selected) return;
    const c = view.sections.screen(view.sections.centre(view.sections.selected));
    [x0, x1, y0, y1] = [c.x - 70, c.x + 70, c.y - 70, c.y + 70];
  } else {
    if (!view.selectedPolys?.length) return;
    const pts = view.selectedPolys.flatMap((p) => p.vertices), o = view.origin, q = new THREE.Vector3();
    for (const p of pts) {
      const s2 = view.sections.screen(q.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]));
      x0 = Math.min(x0, s2.x); x1 = Math.max(x1, s2.x); y0 = Math.min(y0, s2.y); y1 = Math.max(y1, s2.y);
    }
  }
  // A massing's handles and figures count as part of it.
  if (massEdit.active && massEdit.svg.childElementCount) {
    const b = massEdit.svg.getBBox();
    x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x + b.width); y0 = Math.min(y0, b.y); y1 = Math.max(y1, b.y + b.height);
  }
  const pad = winEdit.active ? 64 : 14, v = $('viewer'), W = v.clientWidth, H = v.clientHeight, w = box.offsetWidth, h = box.offsetHeight;
  const cy = Math.max(8, Math.min((y0 + y1) / 2 - h / 2, H - h - 8)), cx = Math.max(8, Math.min((x0 + x1) / 2 - w / 2, W - w - 8));
  // Right of it, left, below, above; where none fits clear, the place that covers least of it.
  const places = [[x1 + pad, cy], [x0 - pad - w, cy], [cx, y1 + pad], [cx, y0 - pad - h]]
    .map(([px, py]) => [Math.max(8, Math.min(px, W - w - 8)), Math.max(8, Math.min(py, H - h - 8))]);
  const cover = ([px, py]) => Math.max(0, Math.min(px + w, x1) - Math.max(px, x0)) * Math.max(0, Math.min(py + h, y1) - Math.max(py, y0));
  const [x, y] = places.reduce((a, b) => (cover(b) < cover(a) ? b : a));
  const l = `${Math.round(x)}px`, t = `${Math.round(y)}px`;
  if (box.style.left !== l || box.style.top !== t) Object.assign(box.style, { left: l, top: t, bottom: '' });
}
$('info').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pop]');
  if (!b) return;
  if (b.dataset.pop === 'close') { popShut = popKey; $('info').hidden = true; return; }
  popMin = !popMin;
  showInfo(current());
});

// A heading inside the pop-up.
const popSec = (t, tip = '') => `<div class="popsec"${tip ? ` title="${esc(tip)}"` : ''}>${t}</div>`;
// A figure that can be typed over: a setting of the model, applied when Enter is pressed or it is left.
const popNum = (key, value, unit, tip, digits = 2, extra = '') => `<span class="popv"><input class="popnum" data-zset="${key}"${extra} value="${value === null || value === undefined ? '' : +Number(value).toFixed(digits)}" ${value === null || value === undefined ? 'disabled placeholder="–"' : ''} title="${esc(tip)}"> ${unit}</span>`;

function popContent(kind, item) {
  const rows = [];
  const deg = (x) => (x === null ? '' : `${Math.round(x)}°`);
  if (kind === 'plane') { const v = namedViews().find((x) => x.plane === item.id); return { title: esc(v ? v.name : item.name), rows: planeRows(item) }; }
  if (kind === 'viewair') return { title: `Air | ${esc(item.name)}`, rows: airRows(item, false) };
  let title;
  if (kind === 'surface') {
    title = `${esc(item.csType)} | ${esc(item.zone)}`;
    rows.push(`<span class="muted">${esc(item.name)}</span>`,
      `${fmt(item.area, 2)} m² | ${item.azimuth === null ? (item.tilt < 90 ? 'faces up' : 'faces down') : `faces ${deg(item.azimuth)} from north`} | tilt ${deg(item.tilt)}`);
    if (item.adjacentZone) rows.push(`Shared with zone ${esc(item.adjacentZone)}`);
    { const ms = massingSide(kind, item); if (ms) rows.push(...sideRows(ms)); }
    rows.push(...assemblyRows(item));
    rows.push(...faceLineRows(item));
  } else if (kind === 'window') {
    const r = windowRect(model, item.name), floor = model.zones[item.zone].bottom;
    title = `Window | ${dirWord(item.azimuth)} | level ${levelOf(item) + 1}`;
    rows.push(`<span class="muted">${esc(item.name)}, ${esc(item.zone)}</span>`,
      r ? `${fmt(r.s1 - r.s0, 2)} × ${fmt(r.z1 - r.z0, 2)} m, sill ${fmt(r.z0 - floor, 2)} m | ${fmt(item.area, 2)} m²` : `${fmt(item.area, 2)} m² | ${fmt(item.height, 2)} m tall`,
      item.operableFraction ? `Operable fraction ${fmt(item.operableFraction.value, 2)}` : 'Not operable');
    const ms = massingSide(kind, item);
    if (ms) title = `Window ${ms.index + 1} of ${ms.n}`;
    if (ms) rows.push(...sideRows(ms, true));
    rows.push(...pathRows(massing && massingOpening(massing, item.name)?.id));
  } else if (kind === 'roof') {
    const r = roofById(item.id);
    if (!r) return { title: 'Roof', rows: [] };
    title = `Roof ${r.id}`;
    const lv = levelsNow() || [], opt = (from, cur) => lv.map((l, i) => (i >= from ? `<option value="${i}"${i === cur ? ' selected' : ''}>${esc(l.name)}</option>` : '')).join('');
    let faces = [];
    try { faces = roofFaces(r.eave, r.z0, r.ridge, r.z1); } catch { /* none */ }
    const slopes = [...new Set(faces.filter((f) => !f.upright && Math.abs(f.plane.n[2]) < 1 - 1e-9).map((f) => Math.round((Math.acos(Math.abs(f.plane.n[2])) * 180) / Math.PI)))].sort((a, b) => a - b);
    const cut = r.imported ? r.zones : roofCuts(massing, r.id);
    if (r.imported) {
      rows.push(`${r.ridge.line ? 'Ridge' : 'Deck'} | ${r.eave.length} eave edges${slopes.length ? ` | pitch ${slopes.map((d) => `${d}°`).join(', ')}` : ''}`,
        `<span class="muted" title="Read from the model's own roof surfaces: the zones whose tops they are follow the roof as it is edited">Covers ${esc(cut.join(', '))}</span>`);
      if (!r.fits) rows.push('<span class="muted" title="Made again from its eave boundary and its ridge or deck, it would not pass through all its surfaces\' corners">Not one loft: shown, not edited</span>');
      else {
        if (Number.isInteger(r.base) && Number.isInteger(r.top)) rows.push(
          `<span class="barsel"><span class="tipped" title="The level its eaves are at">Eave</span><select data-act="roof-base" data-id="${r.id}">${opt(0, r.base)}</select></span>`,
          `<span class="barsel"><span class="tipped" title="The level its ridge or deck is at">Ridge</span><select data-act="roof-top" data-id="${r.id}">${opt(r.base + 1, r.top)}</select></span>`);
        rows.push(`<div class="poprow"><button type="button" class="pbtn" data-act="roof-edit" data-id="${r.id}" title="Back to drawing its eave boundary and ridge or deck, in a plan: draw over them, switch between them, Enter twice to put them back (Esc: as it was)">Edit boundaries</button></div>`);
      }
      return { title, rows };
    }
    rows.push(`${r.ridge.line ? 'Ridge' : 'Deck'} | ${r.eave.length} eave edges${slopes.length ? ` | pitch ${slopes.map((d) => `${d}°`).join(', ')}` : ''}`,
      `<span class="muted" title="The zones standing within its eave boundary that rise past its eave: their tops follow the roof">${cut.length ? `Cuts ${esc(cut.join(', '))}` : 'Cuts no zone'}</span>`,
      `<span class="barsel"><span class="tipped" title="The level its eaves are at">Eave</span><select data-act="roof-base" data-id="${r.id}">${opt(0, r.base)}</select></span>`,
      `<span class="barsel"><span class="tipped" title="The level its ridge or deck is at">Ridge</span><select data-act="roof-top" data-id="${r.id}">${opt(r.base + 1, r.top)}</select></span>`,
      `<div class="poprow"><button type="button" class="pbtn" data-act="roof-edit" data-id="${r.id}" title="Back to drawing its eave boundary and ridge or deck, in a plan: draw over them, switch between them, Enter twice to put them back (Esc: as it was)">Edit boundaries</button><button type="button" class="pbtn danger" data-act="roof-del" data-id="${r.id}" title="Take the roof out (Delete): the zones under it stand to their full height again; Ctrl+Z puts it back">Delete roof</button></div>`);
  } else if (kind === 'crowd' || kind === 'light' || kind === 'furn') {
    const r = occRows(kind, item.name);
    title = r.title;
    rows.push(...r.rows);
  } else if (kind === 'path') {
    const p = massing && pathOf(massing, item.id);
    if (!p) return { title: 'Airflow path', rows: [] };
    title = `Airflow path ${p.id + 1}`;
    const all = pathOpenings(massing), mine = (x) => x.path === p.id, nd = all.doors.filter(mine).length, nw = all.openings.filter(mine).length;
    rows.push(`${p.pts.length} control points | ${nw} window${nw === 1 ? '' : 's'}, ${nd} door${nd === 1 ? '' : 's'}`,
      `<label title="To the left every bend of the stroke kept, to the right only its broad way, with fewer control points. Points dragged by hand go when it is set again.">Smoothness <input type="range" data-act="path-smooth" data-id="${p.id}" min="0" max="100" value="${Math.round(p.smooth * 100)}"></label>`,
      `<div class="poprow"><button type="button" class="pbtn" data-act="path-apply" data-id="${p.id}" title="Its doors and windows become the model's own, staying where they are; the path goes">Apply</button><button type="button" class="pbtn danger" data-act="path-del" data-id="${p.id}" title="Take the path out, with the doors and windows it makes (Delete); Ctrl+Z puts it back">Delete path</button></div>`);
  } else if (kind === 'wall') {
    const w = massing?.walls?.find((x) => x.id === item.id);
    if (!w) return { title: 'Wall', rows: [] };
    title = `Wall | ${esc(w.asm || 'Generic Exterior Wall')}`;
    rows.push(...freeWallRows(w));
  } else if (kind === 'door') {
    title = 'Door';
    rows.push(item.partnerZone ? `Between ${esc(item.zone)} and ${esc(item.partnerZone)}` : `${esc(item.zone)} to outdoors`, `${fmt(item.width, 2)} × ${fmt(item.height, 2)} m`);
    rows.push(...pathRows(massingDoorId(item.name)));
    if (item.own) rows.push(`<div class="poprow"><button type="button" class="pbtn danger" data-act="door-del" data-name="${esc(item.name)}" title="Take this door out of the model (Delete); Ctrl+Z puts it back">Delete door</button></div>`);
    else rows.push('<span class="muted" title="Added by the tool for the airflow network, as the model has no opening between these rooms. A door put here with the Door tool takes its place.">Added for the airflow network</span>');
  } else if (kind === 'zone') {
    title = `Zone | ${esc(item.name)}`;
    rows.push(`${fmt(item.floorArea.value, 1)} m² floor | ${fmt(item.volume.value, 0)} m³ | ${fmt(item.height, 2)} m high`);
    rows.push(`<div class="ztabs" role="tablist">${ZONE_TABS.map(([k, label, tip]) => `<button type="button" role="tab" data-ztab="${k}" aria-selected="${k === zoneTab}" title="${esc(tip)}">${label}</button>`).join('')}</div>`);
    const all = zoneRows(item), v = all.findIndex((r) => r.includes('>Ventilation<'));
    if (zoneTab === 'use') rows.push(...spaceTemplateRows(item.name), ...zoneLevelRows(item), ...all.slice(0, v < 0 ? all.length : v));
    else if (zoneTab === 'vent') rows.push(...(v < 0 ? [] : all.slice(v + 1)));
    else if (zoneTab === 'asm') rows.push(...zoneAssemblyRows(item.name));
  } else {
    title = 'Shading surface';
    rows.push(esc(item.name));
  }
  if (airflow && (kind !== 'zone' || zoneTab === 'air')) {
    const air = airLines(kind, item);
    if (air.length) rows.push(popSec(kind === 'window' ? 'Opening' : 'Air'), ...air);
    if (kind === 'window' && air.length) {
      rows.push(`<div class="poprow"><label class="chk" title="The window type and opening amount set here go to every window on this window's level, on all sides of the building"><input type="checkbox" data-apply="sides"${applyAll.sides ? ' checked' : ''}> Apply to all sides</label>`
        + `<label class="chk" title="The window type and opening amount set here go to the windows on this side of the building on every level"><input type="checkbox" data-apply="levels"${applyAll.levels ? ' checked' : ''}> Apply to all levels</label></div>`);
    }
    if (kind === 'zone') rows.push(...roomButton(item.name));
    if (kind === 'surface' || kind === 'window') rows.push(`Room: ${co2Line(item.zone)}`);
    if (kind === 'surface') rows.push(...wallButton(item));
  }
  for (const c of model.checks.filter((c) => c.objects.includes(item.name))) {
    const cls = c.level === 'error' ? 'error-text' : c.level === 'warning' ? 'warning-text' : 'muted';
    rows.push(`<span class="${cls}">${esc(c.message)}</span>`);
  }
  return { title, rows };
}

// A plane's fill or particles: their gradient (picked from a list showing each; the swatch beside
// flips it) and their range (typed; Sync sets it once to what this cut shows, rounded).
function gradientRows(which, field, shown) {
  const p = airTarget(), a = p.air, key = `${which}Ramp`, flipKey = `${which}Flip`, rangeKey = `${which}Range`;
  const now = a[key] || shown?.ramp || 'coolwarm', flip = !!a[flipKey], unit = UNITS[field], d = field === 'co2' ? 0 : field === 'speed' ? 3 : 1;
  const f = (v) => (v === null || v === undefined ? '' : String(+Number(v).toFixed(d)));
  const per = field === 'co2' ? 2 : field === 'speed' ? 0.002 : 0.05; // a value a pixel, dragged
  const used = shown?.range, data = shown?.data;
  if (!data) p.awaitShown = true; // drawn before its cut has values: drawn again once it has (drawSlices)
  const pick = Object.entries(RAMPS).map(([k, r]) => `<button type="button" class="ramppick${k === now ? ' on' : ''}" data-ramp-pick="${k}" data-which="${which}"><i class="rampsw" style="background:${rampCss(k, flip)}"></i>${r.name}</button>`).join('');
  return [
    `<span class="popkv"><span class="tipped" title="The colours the values run through, low to high. Click the swatch to run them the other way.">Gradient</span><span class="popv"><details class="dd rampdd"><summary>${RAMPS[now].name}</summary><div class="ddmenu rampmenu">${pick}</div></details> <button type="button" class="rampsw flipsw" data-air-flip="${flipKey}" style="background:${rampCss(now, flip)}" title="Flip the gradient: ${flip ? 'low to high again' : 'high to low'}">⇄</button></span></span>`,
    `<span class="popkv"><span class="tipped" title="The values at the two ends of the gradient: type them, or Sync to set them once to the lowest and highest on this cut now, rounded (they then hold as the air changes).${field === 'speed' ? ' Speed runs on a log scale.' : ''}">Range</span><span class="popv"><input class="popnum short scrubnum" data-air="${which}Lo" data-per="${per}" data-digits="${d}" value="${f(used?.[0])}" title="Drag left or right, or type"> – <input class="popnum short scrubnum" data-air="${which}Hi" data-per="${per}" data-digits="${d}" value="${f(used?.[1])}" title="Drag left or right, or type"> ${unit} <button type="button" class="pbtn" data-air-sync="${rangeKey}" data-field="${field}"${data ? '' : ' disabled'} title="Set the range to this cut's lowest and highest now${data ? `, ${f(shown.suggest[0])} … ${f(shown.suggest[1])} ${unit}` : ''}, once">Sync</button></span></span>`,
    capRow(a[`${which}Cap`], which, 'data-air'),
    data ? `<span class="muted">On this cut now: ${f(data[0])} … ${f(data[1])} ${unit}</span>` : '',
  ].filter(Boolean);
}
// Caps: a toggle and the two colours, below the range and above it (each a swatch opening the picker).
function capRow(cap, which, attr) {
  const c = { ...CAP_DEFAULT, ...cap };
  return `<span class="popkv"><span class="tipped" title="Colour values below the range's low end, and above its high end, in a colour of their own, so what falls outside the range stands out (click a swatch to pick its colour)">Caps</span><span class="popv"><label class="chk"><input type="checkbox" ${attr}="${which}CapOn"${c.on ? ' checked' : ''}> on</label> below <button type="button" class="capsw" data-cap="${which}:lo" style="background:${c.lo}" title="Below the range: ${c.lo}"></button> above <button type="button" class="capsw" data-cap="${which}:hi" style="background:${c.hi}" title="Above the range: ${c.hi}"></button></span></span>`;
}

// A clipping plane's own view of the air: what its cut is coloured by, and its particles (their
// colour, density and speed), so planes can show different things. Moving it is its gumball's job.
const TIMES = (k) => `×${k < 1 ? k.toFixed(2).replace(/0$/, '') : k}`;
function planeRows(p) {
  const a = p.air, opt = (list, now) => list.map(([v, l]) => `<option value="${v}"${v === now ? ' selected' : ''}>${l}</option>`).join('');
  const fields = [['', 'None'], ['temperature', 'Temperature'], ['speed', 'Speed'], ['co2', 'CO₂']];
  const made = namedViews().filter((v) => v.plane === p.id), kindWord = p.kind === 'plan' ? 'plan' : 'section';
  const suggest = planeViewName(p);
  return [
    // opened over its plan or section: back to the 3D view; in 3D: to its view
    ...(popInPlan && made.length ? [`<div class="poprow"><button type="button" class="pbtn" data-plane-3d title="Show the 3D view, with this plane selected there">Go to 3D view</button></div>`]
      : made.map((v) => `<div class="poprow"><button type="button" class="pbtn" data-plview-open="${v.id}" title="Show ${esc(v.name)}, the ${v.kind} view linked to this plane (moving either moves the other), with its settings over it">Go to ${v.kind} view</button>${made.length > 1 ? ` <span class="muted">${esc(v.name)}</span>` : ''}</div>`)),
    // a plane bound to a view already (one made from a plan's Cut in 3D, say) needs no view of its own
    ...(made.length ? [] : [`<div class="poprow"><input class="popname" data-plview-name placeholder="${esc(suggest)}" title="The view's name (Tab takes the suggestion)"><button type="button" class="pbtn" data-plview title="A ${kindWord} view of this cut, named and linked to this plane: show it from its name here, or pick it in a plan or section view">Create ${kindWord} view</button></div>`]),
    ...planeShowRows(p, popInPlan && made.length),
    ...airRows(p, true),
  ];
}
// Whether a plane cuts the 3D view (Clip on; Clip in 3D, seen from its plan or section) and whether it
// shows its data (its fill, cell arrows and particles), in 3D and in its views alike: apart, so its data
// can show with the 3D view whole (seen through a wireframe or a see-through building).
function planeShowRows(p, inView) {
  return [
    `<label class="chk" title="${inView ? 'Cut the 3D view here' : 'Cut the 3D view at this plane'}: what it removes is hidden. Not ticked, the 3D view is whole (the plane and its settings kept), and its data, if shown, is drawn inside the building."><input type="checkbox" data-air="on"${p.off ? '' : ' checked'}> ${inView ? 'Clip in 3D' : 'Clip on'}</label>`,
    `<label class="chk" title="Its air (fill, cell arrows and particles) on the cut, in 3D and in its plan or section view alike, whether or not it clips the 3D view"><input type="checkbox" data-air="data"${p.dataOff ? '' : ' checked'}> Show data</label>`,
  ];
}
// The days the tool's runs gave surface temperatures for (a week's rerun laid over a results file
// leaves the other hours empty), as date ranges: ['9 Jul–15 Jul']; null with none at all.
function surfaceDays() {
  const first = results?.surfaces && Object.values(results.surfaces)[0];
  if (!first) return null;
  const spans = [];
  let a = null;
  for (let i = 0; i <= first.length; i++) {
    const on = i < first.length && first[i] !== null && first[i] !== undefined;
    if (on && a === null) a = i;
    if (!on && a !== null) { spans.push([Math.floor(a / 24) + 1, Math.floor((i - 1) / 24) + 1]); a = null; }
  }
  return spans.map(([d0, d1]) => (d0 === d1 ? dateOf(d0).label : `${dateOf(d0).label}–${dateOf(d1).label}`));
}
// The air on a cut (a clipping plane's, or a plan or section view's): its fill and its particles.
// plane: a clipping plane (it may show the 3D particles beyond it).
function airRows(p, plane) {
  const a = p.air, opt = (list, now) => list.map(([v, l]) => `<option value="${v}"${v === now ? ' selected' : ''}>${l}</option>`).join('');
  const fields = [['', 'None'], ['temperature', 'Temperature'], ['speed', 'Speed'], ['co2', 'CO₂'], ['adaptive', 'Comfort: adaptive'], ['pmv', 'Comfort: PMV']];
  return [
    popSec('Fill', 'The cut filled with the air where it passes through rooms'),
    `<span class="popkv"><span class="tipped" title="Fill the cut where it passes through rooms with the air's temperature, speed or CO2, at the opacity beside (drag it left or right, or type it). Point at the cut to read the values there, and its zone's averages.">Data</span><span class="popv"><select class="popsel" data-air="field">${opt(fields, a.field)}</select>${a.field ? ` <input class="popnum short scrubnum" data-air="fillOpacity" data-min="5" data-max="100" value="${Math.round((a.fillOpacity ?? 0.82) * 100)}" title="Opacity: drag left or right, or type">%` : ''}</span></span>`,
    ...(a.field ? [`<span class="popkv"><span class="tipped" title="Gradient: values blended between the centres of the room air's cells, so the fill is smooth and a point reads between cells. Cells: each cell filled with its own value, as the solver holds it, and a point reads its cell's value.">Cells</span><span class="popv"><select class="popsel" data-air="display">${opt([['gradient', 'Gradient'], ['cells', 'Cells']], a.display || 'gradient')}</select></span></span>`] : []),
    ...(a.field ? gradientRows('fill', a.field, p.shown?.fill) : []),
    `<label class="chk" title="An arrow in each room-air cell the cut passes through, along the cell's own velocity as it lies in the cut (air crossing the cut is not drawn; point at a cell for all three parts). Lengths in proportion to speed: the fastest on all the cuts showing arrows is 0.9 of a cell."><input type="checkbox" data-air="arrows"${a.arrows ? ' checked' : ''}> Cell arrows</label>`,
    popSec('Particles', 'Particles moving with the air within this plane, trailing, as in a 2D section: its own, apart from the 3D particles'),
    `<span class="popkv"><span class="tipped" title="Particles in this plane, coloured by the air's temperature, speed or CO2 where each is, or plain black, at the opacity beside (drag it left or right, or type it); None: no particles in it">Data</span><span class="popv"><select class="popsel" data-air="color">${opt([['none', 'None'], ['temperature', 'Temperature'], ['speed', 'Speed'], ['co2', 'CO₂'], ['plain', 'Plain (black)']], a.particles ? a.color : 'none')}</select>${a.particles ? ` <input class="popnum short scrubnum" data-air="partOpacity" data-min="5" data-max="100" value="${Math.round((a.partOpacity ?? 1) * 100)}" title="Opacity: drag left or right, or type">%` : ''}</span></span>`,
    ...(a.particles && a.color !== 'plain' ? gradientRows('part', a.color, p.shown?.part) : []),
    ...(a.particles ? [`<span class="popkv"><span class="tipped" title="How many particles in this plane: a share of all the particles' density (Display settings ▸ Airflow particles), which with their speed is set there for every view alike">Density</span><span class="popv"><input type="range" data-air="density" min="0" max="1" step="0.05" value="${Math.min(1, a.density ?? 1)}"> <output>×${+Math.min(1, a.density ?? 1).toFixed(2)}</output></span></span>`] : []),
    ...(plane ? [`<label class="chk" title="The 3D airflow particles seen through this cut: off, only the cut's own particles show there. Each plane decides for what is seen through it."><input type="checkbox" data-air="beyond"${a.beyond ? ' checked' : ''}> Show 3D particles beyond</label>`] : []),
  ].map((r) => r.replace('Fill the cut where', plane ? 'Fill the cut where' : 'Fill the view\'s cut where'));
}
// Its settings changed: the cut redrawn (density and speed as the slider moves).
function onAir(e) {
  const t = e.target, key = t.dataset?.air, p = airTarget();
  if (!key || !p) return;
  const a = p.air;
  if (key === 'on') { p.off = !t.checked; view.sections.changed(); drawSlices(true); showInfo(current()); legend(); try { ws.redraw(); } catch { /* before the views */ } return; }
  if (key === 'data') { p.dataOff = !t.checked; view.sections.changed(); drawSlices(true); showInfo(current()); legend(); try { ws.redraw(); } catch { /* before the views */ } return; }
  if (key === 'particles') a.particles = t.checked;
  else if (/^(fill|part)(Lo|Hi)$/.test(key)) {
    // a range's end typed (or slid: as it moves, the cut alone redrawn): held there, the other end as shown
    if (e.type !== 'change' && !t.dataset.scrubbing) return;
    const which = key.startsWith('fill') ? 'fill' : 'part', rk = `${which}Range`, sh = p.shown?.[which];
    const v = Number(String(t.value).replace(',', '.'));
    if (t.value.trim() === '' || !Number.isFinite(v)) { showInfo(current()); return; }
    const r = [...(a[rk] || sh?.range || [v, v])];
    r[key.endsWith('Lo') ? 0 : 1] = v;
    a[rk] = r[0] <= r[1] ? r : [r[1], r[0]];
    if (e.type !== 'change') { drawSlices(true); legend(); return; }
  } else if (/^(fill|part)CapOn$/.test(key)) { const ck = key.replace('On', ''); a[ck] = { ...CAP_DEFAULT, ...a[ck], on: t.checked }; }
  else if (key === 'color') { a.color = t.value; a.particles = t.value !== 'none'; a.partRange = null; }
  else if (key === 'field') { a.field = t.value; a.fillRange = null; } // another kind of data: its own range
  else if (key === 'partOpacity') { const v = Number(String(t.value).replace(',', '.')); if (Number.isFinite(v)) a.partOpacity = Math.max(0.05, Math.min(1, v / 100)); return; } // the particles take it as they move
  else if (key === 'fillOpacity') {
    const v = Number(String(t.value).replace(',', '.'));
    if (Number.isFinite(v)) a.fillOpacity = Math.max(0.05, Math.min(1, v / 100));
    if (e.type === 'input') { slices.setOpacity?.(p, a.fillOpacity); return; } // as it is dragged: the fill alone
  }
  else if (key === 'beyond') { a.beyond = t.checked; view.sections.changed(); }
  else if (key === 'arrows') a.arrows = t.checked;
  else if (key === 'density') a.density = Math.max(0, Math.min(1, Number(t.value)));
  else if (key === 'speed') a.speed = Number(t.value);
  else a[key] = t.value;
  if (key === 'density') t.nextElementSibling.textContent = `×${+a.density.toFixed(2)}`;
  if (key !== 'speed') drawSlices(true);
  if (e.type === 'change' && key !== 'density' && key !== 'speed') {
    if (t.tagName === 'SELECT') t.blur(); // so the pop-up is redrawn with the rows the choice brings or takes
    showInfo(current());
  }
  legend();
}
$('info').addEventListener('input', onAir);
// A plane's gradient picked or flipped, a range synced once to what the cut shows
$('info').addEventListener('click', (e) => onAirClick(e));
function onAirClick(e) {
  const p = airTarget(), b = e.target.closest('[data-ramp-pick], [data-air-flip], [data-air-sync]');
  if (!b || !p) return;
  if (b.dataset.rampPick) p.air[`${b.dataset.which}Ramp`] = b.dataset.rampPick;
  else if (b.dataset.airFlip) p.air[b.dataset.airFlip] = !p.air[b.dataset.airFlip];
  else {
    const which = b.dataset.airSync === 'fillRange' ? 'fill' : 'part', sh = p.shown?.[which];
    if (sh?.data) p.air[b.dataset.airSync] = niceRange(sh.field, sh.data[0], sh.data[1]);
  }
  drawSlices(true); showInfo(current()); legend();
}
// A gradient list opens over the pop-up, not inside its scrolling body
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (!d.classList?.contains('rampdd') || !d.open) return;
  const r = d.querySelector('summary').getBoundingClientRect(), m = d.querySelector('.rampmenu');
  // under the field where it fits (scrolling if it must), else above it, below the settings bar
  const below = innerHeight - r.bottom - 10, above = r.top - $('drop').getBoundingClientRect().bottom - 10;
  const up = below < 150 && above > below;
  Object.assign(m.style, { position: 'fixed', left: `${Math.round(r.left)}px`, maxHeight: `${Math.max(100, up ? above : below)}px`, overflowY: 'auto' });
  m.style.top = up ? `${Math.round(r.top - 2 - Math.min(m.scrollHeight, above))}px` : `${Math.round(r.bottom + 2)}px`;
}, true);
// A figure dragged left or right (the fill's opacity): a percent for every 2 px; a click types it.
$('info').addEventListener('pointerdown', (e) => onScrub(e));
function onScrub(e) {
  const t = e.target.closest('input.scrubnum');
  if (!t || e.button !== 0) return;
  // per: the value a pixel moves (half a percent by default); digits: as it is shown
  const x0 = e.clientX, v0 = Number(t.value || t.placeholder), lo = Number(t.dataset.min ?? -Infinity), hi = Number(t.dataset.max ?? Infinity);
  const per = Number(t.dataset.per || 0.5), digits = Number(t.dataset.digits || 0);
  if (!Number.isFinite(v0)) return;
  let moved = false;
  const move = (m) => {
    if (!moved && Math.abs(m.clientX - x0) < 3) return;
    if (!moved) { moved = true; t.blur(); t.dataset.scrubbing = '1'; }
    m.preventDefault();
    t.value = String(+Math.max(lo, Math.min(hi, v0 + (m.clientX - x0) * per)).toFixed(digits));
    t.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); delete t.dataset.scrubbing; if (moved) t.dispatchEvent(new Event('change', { bubbles: true })); };
  addEventListener('pointermove', move); addEventListener('pointerup', up);
}
$('info').addEventListener('click', (e) => {
  const p = view.sections.selected, b = e.target.closest('[data-plview], [data-plview-open], [data-plane-3d]');
  if (!b || !p) return;
  if (b.dataset.plviewOpen !== undefined) { ws.openData(Number(b.dataset.plviewOpen)); return; }
  if (b.hasAttribute('data-plane-3d')) { if (ws.show3d()) { drawnPick = null; popKey = null; popInPlan = false; showInfo(current()); } return; }
  const input = $('info').querySelector('[data-plview-name]'), name = input.value.trim() || input.placeholder;
  viewFromPlane(p, name);
});
$('info').addEventListener('keydown', (e) => {
  const t = e.target;
  if (t.matches?.('input.popnum[data-air]') && e.key === 'Tab' && !t.value && t.placeholder) { t.value = t.placeholder; e.preventDefault(); t.dispatchEvent(new Event('change', { bubbles: true })); return; }
  if (t.matches?.('input.popnum[data-air]') && e.key === 'Enter') { t.blur(); e.stopPropagation(); return; }
  if (!t.matches?.('[data-plview-name]')) return;
  if (e.key === 'Tab' && !t.value) { t.value = t.placeholder; e.preventDefault(); }
  if (e.key === 'Enter') { e.preventDefault(); t.nextElementSibling.click(); }
  e.stopPropagation();
});
$('info').addEventListener('change', onAir);

const dirWord = (az) => (az === null || az === undefined ? 'skylight' : ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(az / 45) % 8]);

// Surface films (inside + outside, m2.K/W, ISO 6946) for a construction's U-value by surface type.
const FILMS = { wall: 0.13 + 0.04, floor: 0.17 + 0.04, roof: 0.1 + 0.04, ceiling: 0.1 + 0.04 };
const materialNames = () => ['Material', 'Material:NoMass', 'Material:AirGap'].flatMap((t) => Object.keys(model.epjson[t] || {})).sort();

// A surface's assembly: the construction it takes (any of the model's opaque ones), drawn in section
// with its two sides named, and its layers to change (outside first). Changing a layer changes every
// surface with that assembly; a copy gives this surface one of its own.
function assemblyRows(s) {
  const ep = model.epjson, base = baseConstruction(s.construction);
  const users = constructionUses(ep, base);
  const opts = asmOptions(base, CLASS_TYPE[s.csType]);
  // The construction's outside layer faces the other side of the surface; on a shared surface that
  // takes the reversed one, the construction's outside faces this zone.
  const other = s.boundary === 'Surface' ? `Zone ${s.adjacentZone}` : s.boundary === 'Outdoors' ? 'Exterior' : /ground/i.test(s.boundary) ? 'Ground' : s.boundary;
  const mine = s.boundary === 'Surface' ? `Zone ${s.zone}` : 'Interior';
  const [outside, inside] = s.construction.endsWith('_FLIPPED') ? [mine, other] : [other, mine];
  const along = String(s.surfaceType).toLowerCase() === 'wall' ? 'wall' : String(s.surfaceType).toLowerCase() === 'floor' ? 'floor' : 'roof';
  return [popSec('Assembly', 'The construction of this surface. Partitions and slabs shared by two zones take it on both sides, reversed on the other.'),
    `<select class="popsel wide" data-act="construction" title="Give this surface another of the model's assemblies">${opts}</select>`,
    `<div class="poprow"><button type="button" class="pbtn" data-act="asm-edit" data-v="${esc(base)}" title="Open this assembly in the library (Assemblies), with its layers">Edit assembly</button></div>`,
    ...assemblyEditor(base, { outside, inside, along, users, film: FILMS[String(s.surfaceType).toLowerCase()] ?? 0.17, open: layersOpen, copy: true })];
}

// The location line of a massing zone's wall: where its surface sits in the wall's thickness (drawing
// only: the thermal model takes the line as drawn). Set here, it is the wall's own, apart from the view's
// Walls setting; Flip (or Space) turns the finish to the other side.
const lineOpts = (now) => WALL_LINES.map(([v, l]) => `<option value="${v}"${v === now ? ' selected' : ''}>${l}</option>`).join('');
function faceLineRows(s) {
  const t = massing && String(s.surfaceType).toLowerCase() === 'wall' && massingTarget({ kind: 'surface', item: s });
  if (!t || !Number.isInteger(t.face)) return [];
  const own = wallLine(massing, t.zone, t.face), now = own || (wallMode() === 'thin' ? 'interior' : wallMode());
  return [popSec('Location line', 'Where this wall\'s surface sits in its thickness, as drawn: at its centre, or at its exterior or interior finish (the wall\'s body then lies to the other side). For drawing only: the thermal model takes the surface as modelled.'),
    `<div class="poprow"><select class="popsel" data-fline title="${own ? 'This wall\'s own' : 'As the view\'s Walls setting, until set here'}">${lineOpts(now)}</select>`
    + (now !== 'centre' ? '<button type="button" class="pbtn" data-act="fline-flip" title="Turn the finish to the other side (Space)">Flip</button>' : '')
    + (own ? '' : '<span class="muted">as the view</span>') + '</div>'];
}
// A drawn wall standing free (on no zone's face): its assembly, its levels, its location line; its ends
// are dragged in the views.
function freeWallRows(w) {
  const ep = model.epjson, lv = massing.levels, len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
  const asm = Object.keys(ep.Construction || {}).filter((n) => !n.endsWith('_FLIPPED') && !constructionProperties(ep, n)?.glazing && !/slab|floor|roof/i.test(n)).sort();
  const now = w.asm || 'Generic Exterior Wall';
  const lvOpt = (from, to, at) => lv.map((l, L) => (L >= from && L <= to ? `<option value="${L}"${L === at ? ' selected' : ''}>${esc(l.name)}</option>` : '')).join('');
  return [`<span class="muted">${fmt(len, 2)} m long | standing free: it closes no zone. Drag its ends in a view.</span>`,
    popSec('Assembly', 'What the wall is built of; its thickness is drawn from it'),
    `<div class="poprow"><select class="popsel wide" data-wall="asm">${asm.map((n) => `<option${n === now ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`,
    `<div class="poprow"><button type="button" class="pbtn" data-act="asm-edit" data-v="${esc(now)}" title="Open this assembly in the library (Assemblies), to set its layers">Edit assembly</button></div>`,
    popSec('Levels'),
    `<div class="poprow"><span class="tipped" title="The level it stands on">Base</span><select class="popsel" data-wall="base">${lvOpt(0, w.top - 1, w.base)}</select><span class="tipped" title="The level it reaches">Top</span><select class="popsel" data-wall="top">${lvOpt(w.base + 1, lv.length - 1, w.top)}</select></div>`,
    popSec('Location line', 'Where the line it was drawn on sits in its thickness: its centre, or its exterior or interior finish. Flip (or Space) turns the finish to the other side.'),
    `<div class="poprow"><select class="popsel" data-wall="line">${lineOpts(w.line || 'centre')}</select>`
    + (w.line && w.line !== 'centre' ? '<button type="button" class="pbtn" data-act="wall-flip" title="Turn the finish to the other side (Space)">Flip</button>' : '') + '</div>',
    '<div class="poprow"><button type="button" class="pbtn danger" data-act="wall-del" title="Take the wall out (Delete)">Delete wall</button></div>'];
}
// The wall selected (a free one, or a massing zone's wall surface) turned to show its finish on the other side.
function flipSelected() {
  const found = current();
  if (found?.kind === 'wall') { massingChange((x) => flipWall(x, found.item.id), 'wall flipped'); return true; }
  if (found?.kind !== 'surface' || !massing) return false;
  const t = massingTarget(found);
  if (!t || !Number.isInteger(t.face)) return false;
  const own = wallLine(massing, t.zone, t.face), now = own || (wallMode() === 'thin' ? 'interior' : wallMode());
  if (now === 'centre') return false;
  massingChange((x) => setFaceLine(x, t.zone, t.face, now === 'exterior' ? 'interior' : 'exterior'), 'wall flipped');
  return true;
}
// An assembly opened in the Materials and assemblies window, in view.
function editAssembly(name) {
  const q = asmItems().find((x) => x.id === name);
  if (!q) return;
  occLib.focus = { cat: q.cat, id: name };
  occLibReveal('assemblies'); occLib.refresh();
}

// Layers of an assembly, drawn and listed, for the pop-up and the Materials and assemblies window.
// along: 'wall' (outside left), 'roof' (outside on top) or 'floor' (outside below).
function assemblyEditor(base, { outside = 'Exterior', inside = 'Interior', along = 'wall', users = constructionUses(model.epjson, base), film = 0.17, open = true, copy = false } = {}) {
  const ep = model.epjson, c = constructionProperties(ep, base);
  if (!c) return [];
  const rows = [`<div class="popdraw" data-c="${esc(base)}">${assemblyDrawing(base, { outside, inside, along })}</div>`,
    `RSI ${fmt(c.R, 2)} m²·K/W | U ${c.R === null ? '–' : fmt(1 / (c.R + film), 3)} W/m²·K | ${fmt((c.thickness || 0) * 1000, 0)} mm | <span title="Surfaces and windows with this assembly (both sides of shared ones count)">${users} surface${users === 1 ? '' : 's'}</span>`];
  if (copy) rows.push(`<button class="pbtn more" data-act="layers" aria-expanded="${open}">${open ? 'Layers ▴' : 'Layers ▸'}</button>`);
  if (!open) return rows;
  const mats = materialNames(), layers = layersOf(ep.Construction[base]);
  rows.push(`<div class="lside" data-c="${esc(base)}">▲ ${esc(outside)} side</div>`);
  rows.push(`<div class="layers" data-c="${esc(base)}">${layers.map((m, i) => {
    const thick = materialType(ep, m) === 'Material';
    return `<div class="poplayer" data-c="${esc(base)}" data-i="${i}"><span class="lgrip" title="Drag to move this layer towards the ${esc(outside)} or ${esc(inside)} side">⠿</span><span class="lnum" title="${i ? `Layer ${i + 1} from the ${esc(outside)} side` : `Outermost, on the ${esc(outside)} side`}">${i + 1}</span>`
      + `<select class="popsel" data-act="layer-mat" data-i="${i}" title="${esc(m)}">${mats.map((n) => `<option${n === m ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`
      + (thick ? `<input class="popnum" data-act="layer-thk" data-i="${i}" value="${+(ep.Material[m].thickness * 1000).toFixed(1)}" title="Thickness, mm"> mm` : '<span class="muted" title="A layer without mass: a resistance only">R only</span>')
      + `<button type="button" class="pbtn x" data-act="layer-dup" data-i="${i}" title="Duplicate: another layer of ${esc(m)} after this one"${layers.length < 10 ? '' : ' disabled'}>⧉</button>`
      + `<button type="button" class="pbtn x" data-act="layer-del" data-i="${i}" title="Take this layer out"${layers.length > 1 ? '' : ' disabled'}>×</button></div>`;
  }).join('')}</div>`);
  rows.push(`<div class="lside" data-c="${esc(base)}">▼ ${esc(inside)} side</div>`,
    `<div class="poprow" data-c="${esc(base)}"><button class="pbtn" data-act="layer-add" title="A new layer on the ${esc(inside)} side, of the innermost one's material (pick another in its list)">New layer</button>`
    + `<button class="pbtn" data-act="layer-mats" title="The model's materials: what each is made of (a layer's thickness is set here, in its assembly)">Materials</button>`
    + `<span class="muted">${users > 1 ? `Changes all ${users} surfaces with this assembly` : ''}</span></div>`);
  if (copy) rows.push(`<div class="poprow" data-c="${esc(base)}"><input class="popname" data-act="copy-name" placeholder="${esc(base)} copy" title="A name for the copy: Tab takes the one suggested"><button class="pbtn" data-act="copy" title="A copy of this assembly, with its own materials, given to this surface only (and its other side)">Copy for this surface</button></div>`);
  return rows;
}

// What a material looks like in section, from what it is made of: insulation (low conductivity),
// masonry and concrete (dense), timber, a board, a resistance-only layer or an air gap.
function materialLook(ep, name) {
  const type = materialType(ep, name), m = ep[type]?.[name] || {};
  if (type === 'Material:AirGap' || /air ?(gap|space|cavity)/i.test(name)) return 'gap';
  if (type !== 'Material') return 'res';
  // By name first: densities overlap (a hollow clay block weighs what timber does).
  const n = name.toLowerCase();
  if (/insul|wool|eps|xps|polystyrene|polyiso|pir|foam|fibre|fiber|cellulose|batt|cork|hemp/.test(n)) return 'ins';
  if (/plaster|gypsum|board|render|stucco|tile|carpet|screed|membrane/.test(n)) return 'board';
  if (/concrete|brick|block|clay|porotherm|masonry|stone|mortar|cement|terrazzo/.test(n)) return 'mas';
  if (/wood|timber|ply|osb|clt|lumber|glulam|lvl|oak|pine|spruce|fir/.test(n)) return 'wood';
  if (/steel|metal|alumin|copper|zinc/.test(n)) return 'metal';
  if (m.conductivity <= 0.07) return 'ins';
  if (m.density >= 1500) return 'mas';
  if (m.density >= 350 && m.density <= 900 && m.conductivity <= 0.3) return 'wood';
  if (m.density > 4000) return 'metal';
  return 'board';
}

// The assembly in section: each layer as wide as it is thick (thin ones kept visible), patterned by
// what it is, numbered as listed, the two sides named.
function assemblyDrawing(base, { outside, inside, along }) {
  const ep = model.epjson, layers = layersOf(ep.Construction[base]);
  const t = layers.map((m) => (materialType(ep, m) === 'Material' ? ep.Material[m].thickness : 0));
  const total = t.reduce((a, b) => a + b, 0) || 1, wall = along === 'wall';
  const span = wall ? 200 : 74, minW = 5;
  const raw = t.map((x) => Math.max(minW, (x / total) * span)), k = span / raw.reduce((a, b) => a + b, 0);
  const size = raw.map((x) => Math.max(minW * Math.min(1, k * 1.6), x * k));
  const W = wall ? 300 : 300, H = wall ? 74 : size.reduce((a, b) => a + b, 0) + 30;
  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="asm" role="img" aria-label="${esc(base)} in section">${ASM_DEFS}`;
  let at = wall ? 50 : 15;
  // Layers in their order from the outside side: left to right in a wall, top down in a roof,
  // bottom up in a floor.
  const order = layers.map((m, i) => i);
  if (along === 'floor') { at = 15 + size.reduce((a, b) => a + b, 0); }
  order.forEach((i) => {
    const look = materialLook(ep, layers[i]), w = size[i];
    const tip = `${i + 1}. ${layers[i]}${t[i] ? `, ${fmt(t[i] * 1000, 0)} mm` : ''}${ep.Material?.[layers[i]] ? `, k ${ep.Material[layers[i]].conductivity} W/m·K` : ''}`;
    let x, y, bw, bh;
    if (wall) { x = at; y = 10; bw = w; bh = 48; at += w; }
    else if (along === 'roof') { x = 60; y = at; bw = 180; bh = w; at += w; }
    else { at -= w; x = 60; y = at; bw = 180; bh = w; }
    s += `<g><title>${esc(tip)}</title><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" class="ly ${look}" fill="url(#asm-${look})"/>`;
    if ((wall ? bw : bh) >= 12) s += `<text x="${(x + bw / 2).toFixed(1)}" y="${(y + bh / 2 + 3).toFixed(1)}" class="lyn">${i + 1}</text>`;
    s += '</g>';
  });
  if (wall) {
    s += `<text x="45" y="38" class="side" text-anchor="end">${esc(short(outside))}</text><text x="${at + 5}" y="38" class="side">${esc(short(inside))}</text>`;
  } else {
    const top = along === 'roof' ? outside : inside, bottom = along === 'roof' ? inside : outside, y1 = 15 + size.reduce((a, b) => a + b, 0);
    s += `<text x="150" y="11" class="side" text-anchor="middle">${esc(short(top))}</text><text x="150" y="${y1 + 12}" class="side" text-anchor="middle">${esc(short(bottom))}</text>`;
  }
  return s + '</svg>';
}
const short = (t) => (t.length > 16 ? t.slice(0, 15) + '…' : t);
// Patterns for the section's layers, in the drawings' greys.
const ASM_DEFS = `<defs>
  <pattern id="asm-ins" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#FBF6EA"/><path d="M0 6 Q2 0 4 4 T8 2" fill="none" stroke="#C9A85C" stroke-width=".8"/></pattern>
  <pattern id="asm-mas" width="5" height="5" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#E2E4E1"/><line x1="0" y1="0" x2="0" y2="5" stroke="#7D8A87" stroke-width=".8"/></pattern>
  <pattern id="asm-wood" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#EFE2CC"/><path d="M0 2 h6 M0 5 h6" stroke="#B48A55" stroke-width=".5"/></pattern>
  <pattern id="asm-board" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#F1F2EF"/><circle cx="2" cy="2" r=".45" fill="#9AA5A2"/></pattern>
  <pattern id="asm-metal" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#9AA5A2"/></pattern>
  <pattern id="asm-res" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#FDFDFC"/></pattern>
  <pattern id="asm-gap" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#FDFDFC"/></pattern>
</defs>`;

// A zone's settings, read from its objects, each typed over: occupancy with its schedule through the
// day picked, lights, equipment, outdoor air, infiltration and when its windows open.
function zoneRows(z) {
  const ep = model.epjson, s = zoneSettings(ep, z.name), rows = [];
  const hourAt = hourIndex(Number($('day').value), hourEnding()), dayStart = hourIndex(Number($('day').value), 1);
  rows.push(popSec('Occupancy', 'People in the zone: Typical (a full normal day, 1.0 on its schedule), Max (the most it may hold, 2.0 on its schedule), and a schedule of how many are there each hour'));
  // Typical set from ASHRAE 62.1's default density, or Custom: typed below
  if (z.people) {
    const A = z.floorArea.value, use = ep[USE_TYPE]?.[z.name];
    const groups = (rows, src, label) => {
      const by = new Map();
      for (const r of rows) if (r[2] != null) (by.get(r[0]) || by.set(r[0], []).get(r[0])).push(r);
      return [...by].map(([g, rs]) => `<optgroup label="${esc(`${label} | ${g}`)}">${rs.map((r) => {
        const n = src === 'ashrae' ? ashraePeople(r, A) : vbblPeople(r, A), on = use?.src === src && use.use === `${src}|${r[1]}`;
        return `<option value="${src}|${esc(r[1])}"${on ? ' selected' : ''}>${esc(r[1])} | ${src === 'ashrae' ? `${r[2]}/100 m²` : `${r[2].toFixed(2)} m²/person`} → ${fmt(n, src === 'ashrae' ? 1 : 0)}</option>`;
      }).join('')}</optgroup>`).join('');
    };
    const tip = "Typical: the people on a full normal day, 1.0 on the occupancy schedule. Set it from ASHRAE 62.1-2013 Table 6.2.2.1's default occupant density (the zone's population in typical use, where the actual one is not known), or type your own below (Custom). Each option shows the people it gives this zone.";
    const custom = !use || use.src !== 'ashrae', was = use?.src === 'custom' && use.use ? ` | changed from ${use.use.split('|')[1]}` : use?.src === 'vbbl' ? ` | set from VBBL ${use.use.split('|')[1]}` : '';
    rows.push(`<span class="popkv"><span class="tipped" title="${esc(tip)}">Typical</span><select class="popsel" data-zuse title="${esc(tip)}"><option value="custom"${custom ? ' selected' : ''}>${esc(`Custom${was}`)}</option>${groups(ASHRAE_62_1, 'ashrae', 'ASHRAE 62.1')}</select></span>`);
  } else rows.push('<span class="popkv"><span class="tipped" title="Typical: the people on a full normal day, 1.0 on the occupancy schedule. The zone has none yet: type a number, density or area each below.">Typical</span><span></span></span>');
  // the peak as a number of people, people per m2 or m2 per person: any one typed, the others follow from
  // the floor area; EnergyPlus is given the one typed (its People object's method), marked
  {
    const d = z.people?.density?.value ?? null, A = z.floorArea.value, how = s.peopleMethod;
    const set = (m) => (how === m ? ' data-set="1"' : '');
    const tip = (what) => `${what}. Type any one of the three: the others follow from the zone's floor area (${fmt(A, 1)} m²). EnergyPlus is given the one typed; it is outlined.`;
    // each figure dragged left or right, or typed (onScrub; set as it is let go)
    const scrub = (html, per, digits, min = 0) => html.replace('class="popnum"', `class="popnum scrubnum" data-per="${per}" data-digits="${digits}" data-min="${min}"`).replace(/title="([^"]*)"/, 'title="$1: drag left or right, or type"');
    rows.push(
      `<span class="popkv sub"><span class="tipped" title="${esc(tip('Typical: the people on a full normal day (1.0 on the schedule)'))}">Number</span>${scrub(popNum('peopleCount', d == null ? null : d * A, 'people', 'Typical number of people', 1, set('People')), 0.1, 1)}</span>`,
      `<span class="popkv sub"><span class="tipped" title="${esc(tip('Typical people per square metre of floor'))}">Density</span>${scrub(popNum('peoplePerArea', d, 'people/m²', 'Typical people per square metre of floor', 4, set('People/Area')), 0.0005, 4)}</span>`,
      `<span class="popkv sub"><span class="tipped" title="${esc(tip('Floor area per person, typically'))}">Area each</span>${scrub(popNum('areaPerPerson', d ? 1 / d : null, 'm²/person', 'Square metres of floor per person, typically', 2, set('Area/Person')), 0.02, 2, 0.1)}</span>`);
  }
  // Max: the most people it may hold (2.0 on the schedule), from VBBL's occupant load or typed; not set: Typical
  if (z.people) {
    const A = z.floorArea.value, mx = ep[MAX_TYPE]?.[z.name], tp = occTargetPeople(z.name);
    const mTip = "Max: the most people the zone may hold, 2.0 on the occupancy schedule (a profile above 1.0 fills it from Typical towards Max: 1.5 halfway). Set it from VBBL 2025 Table 3.1.17.1's occupant load (a floor area per person, for exits: the most the room holds; the tool rounds it up), or type your own. Not set: Typical is the most. Drawn places beyond Max are flagged.";
    const vb = (() => { const by = new Map(); for (const r of VBBL_2025) (by.get(r[0]) || by.set(r[0], []).get(r[0])).push(r); return [...by].map(([g, rs]) => `<optgroup label="${esc(`VBBL 2025 | ${g}`)}">${rs.map((r) => `<option value="vbbl|${esc(r[1])}"${mx?.src === 'vbbl' && mx.use === `vbbl|${r[1]}` ? ' selected' : ''}>${esc(r[1])} | ${r[2].toFixed(2)} m²/person → ${vbblPeople(r, A)}</option>`).join('')}</optgroup>`).join(''); })();
    // its number, density and area each: any one typed, the others follow from the floor area (the
    // number kept; the one typed outlined); empty: not set, Typical's shown greyed
    const n = mx && Number.isFinite(mx.people) ? mx.people : null, by = n == null ? null : mx.by || 'people';
    const mTyp = (what) => `${what}. Type any one of the three: the others follow from the zone's floor area (${fmt(A, 1)} m²); empty: not set (Typical is the most, shown greyed). The one typed is outlined.`;
    // (dragged left or right, or typed: onScrub; empty, the drag starts from Typical's)
    const per = { people: [0.1, 0], density: [0.0005, 0], area: [0.02, 0.1] };
    const mNum = (k, v, ph, unit, tip, digits) => `<span class="popv"><input class="popnum scrubnum" data-zmaxn="${k}" data-per="${per[k][0]}" data-digits="${digits}" data-min="${per[k][1]}"${by === k ? ' data-set="1"' : ''} value="${v == null ? '' : +v.toFixed(digits)}" placeholder="${ph == null || !Number.isFinite(ph) ? '' : +ph.toFixed(digits)}" title="${esc(tip)}: drag left or right, or type"> ${unit}</span>`;
    const under = mx && tp != null && n != null && tp > n ? ' <span class="warn" title="Typical is more than Max: Max is used">under Typical</span>' : '';
    rows.push(
      `<span class="popkv"><span class="tipped" title="${esc(mTip)}">Max</span><select class="popsel" data-zmax title="${esc(mTip)}"><option value="none"${mx ? '' : ' selected'}>Not set (Typical)</option><option value="custom"${mx?.src === 'custom' ? ' selected' : ''}>Custom</option>${vb}</select></span>`,
      `<span class="popkv sub"><span class="tipped" title="${esc(mTyp('Max: the most people the zone may hold (2.0 on the schedule)'))}">Number</span>${mNum('people', n, tp, 'people', 'The most people the zone may hold', 1).replace(/<\/span>$/, `${under}</span>`)}</span>`,
      `<span class="popkv sub"><span class="tipped" title="${esc(mTyp('Max people per square metre of floor'))}">Density</span>${mNum('density', n == null ? null : n / A, tp == null ? null : tp / A, 'people/m²', 'The most people per square metre of floor', 4)}</span>`,
      `<span class="popkv sub"><span class="tipped" title="${esc(mTyp('Floor area per person at Max'))}">Area each</span>${mNum('area', n ? A / n : null, tp ? A / tp : null, 'm²/person', 'Square metres of floor per person at Max', 2)}</span>`);
  }
  // a schedule's picker, and under it its editor (schededit.js, occScheduleMount) where it is the one
  // chosen (one at a time: occupancy at first), else a button to choose it
  // (the hour now on the clock the schedule keeps: daylight time where the model has it, as EnergyPlus
  // reads schedules, schedules.js hourlyValues, so the bar marked is the one in use)
  const schedBox = (kind) => {
    if (schedOpen !== kind) return `<div class="poprow"><button type="button" class="pbtn" data-act="sched-open" data-kind="${kind}" title="Its calendars and profiles, to change (the one shown now closes)">Edit schedule</button></div>`;
    const dst = daylightSavingDays(ep), d0 = Math.floor(dayStart / 24), sh = dst && d0 >= dst[0] && d0 <= dst[1] ? 1 : 0, h = hourAt - dayStart + sh;
    return `<div class="schedinline" data-sched-zone="${esc(z.name)}" data-kind="${kind}" data-now="${h % 24}" data-day="${d0 + Math.floor(h / 24)}"></div>`;
  };
  const schedRow = (kind, key, cur, tip) => {
    // the schedules people, lights and equipment follow (ClimateStudio's availability and CO2 ones left out)
    const loads = loadSchedules(ep), opts = schedulesOfType(ep, 'Fraction', cur).filter((n) => loads.has(n) || n === cur).map((n) => `<option${n === cur ? ' selected' : ''}>${esc(n)}</option>`).join('');
    // DOE's model buildings' schedules of this kind, by set and building (brought in when chosen)
    const protoKind = { occ: 'occupancy', lights: 'lighting', equip: 'equipment' }[kind], byB = new Map();
    for (const p of prototypeSchedules(protoKind).sort((a, b) => Object.keys(SETS).indexOf(a.set) - Object.keys(SETS).indexOf(b.set))) {
      if (ep['Schedule:Year']?.[prototypeName(p)]) continue;
      const g = `${SETS[p.set][0]} | ${p.building}`;
      (byB.get(g) || byB.set(g, []).get(g)).push(p);
    }
    const protos = [...byB].map(([g, l]) => `<optgroup label="${esc(g)}">${l.map((p) => `<option value="${esc(`proto|${p.set}|${p.building}|${p.name}`)}">${esc(`${p.name}${prototypeNote(p) ? ` (${prototypeNote(p)})` : ''}`)}</option>`).join('')}</optgroup>`).join('');
    const out = [`<select class="popsel wide" data-zset="${key}" title="${esc(`${tip}. Below this model's own: the schedules of DOE's model buildings - the ASHRAE 90.1-2019 prototypes and the 2004 commercial reference buildings (from EnergyPlus's example files) - brought into the model as templates when chosen.`)}"><optgroup label="This model">${opts}</optgroup>${protos}</select>`];
    // the editor open: Duplicate and New beside the list (schededit.js puts them there)
    if (schedOpen === kind) out[0] = `<div class="poprow schedtop">${out[0]}<span class="schedbtns"></span></div>`;
    out.push(schedBox(kind));
    return out;
  };
  if (s.peopleSchedule) {
    rows.push(...schedRow('occ', 'peopleSchedule', s.peopleSchedule, 'The fraction of the peak present each hour'));
    const values = scheduleValues(s.peopleSchedule);
    if (values) {
      const now = values[hourAt] ?? 0, people = occPeopleAt(z.name, now) ?? 0;
      rows.push(`${fmt(people, 1)} people now (${fmt(now, 2)} on the schedule)`);
    }
  }
  rows.push(...occBudget(z.name));
  // the configuration it holds (the library's), to open another or save what it holds; what its people
  // are doing is theirs (each crowd's, each piece of furniture's)
  if (z.people) {
    const cfgs = (occ.configs || []).filter((c) => c.zone === z.name), st = configStatus(occ, z.name, cfgZoneOf), cur = st.id != null ? cfgFind(st.id) : null;
    const pres = occPresentNow(), w = occActNow(z.name, pres), drawn = pres.zones[z.name] != null;
    const sTip = cur ? (st.changed ? `What ${z.name} holds now saved over ${cur.name}` : `${z.name} holds ${cur.name} as saved`) : `What ${z.name} holds now (its people, furniture and lights) saved as a new configuration, in the library`;
    rows.push(popSec('Configuration', "Its people, furniture and lights kept under a name (Populate ▸ Configurations, in the library): open another, or save what it holds. Keyframes change them through the day"),
      `<span class="popkv"><span class="tipped" title="The configuration it holds: another opens it here, replacing what the zone holds (Ctrl+Z puts it back)">Configuration</span><span class="popv"><select class="popsel" data-zcfg>${cur ? '' : `<option value="" selected>${cfgs.length ? 'None open' : 'None saved'}</option>`}${cfgs.map((c) => `<option value="${c.id}"${cur?.id === c.id ? ' selected' : ''}>${esc(c.name)}${cur?.id === c.id && st.changed ? ' (changed)' : ''}</option>`).join('')}</select> <button type="button" class="pbtn" data-act="zcfgsave" data-zone="${esc(z.name)}" title="${esc(sTip)}"${cur && !st.changed ? ' disabled' : ''}>${cur ? 'Save' : 'Save as new'}</button></span></span>`,
      ...(w ? [`<span class="tipped" title="${esc(drawn ? 'Each person present now at their own activity (a crowd\'s, or the furniture\'s they sit at: set in their pop-up or the library), averaged: EnergyPlus\'s activity level for the zone, hour by hour' : 'Nothing drawn in it: the model\'s own activity')}">${fmt(w, 0)} W per person now${drawn ? '' : " (the model's)"}</span>`] : []));
  }
  rows.push(popSec('Loads'),
    `<span class="popkv"><span class="tipped" title="Typical: the lighting power per square metre of floor at 1.0 on the schedule (the space use's). Lights drawn are drawn to it: those over it stay off.">Lights</span>${popNum('lightsPerArea', s.lightsPerArea, 'W/m²', 'Lighting power per square metre of floor, at full use', 2)}</span>`);
  if (z.lights) {
    const lr = occLightsRec(z.name);
    rows.push(`<span class="popkv sub"><span></span><span class="popv"><label class="chk" title="EnergyPlus given the fittings drawn in the zone (their watts, no more than Typical) as 1.0 on the schedule, in place of Typical. Off, or none drawn: Typical."><input type="checkbox" data-zlights="asDrawn"${lr.asDrawn ? ' checked' : ''}> As drawn</label> <label class="chk" title="On: the lights dim, each on order's arrays together, the next order coming on once those are full. Off: whole fittings switch on one after another, so the lights as drawn are rounded to whole fittings (EnergyPlus gets a copy of the schedule for the zone)."><input type="checkbox" data-zlights="dim"${lr.dim ? ' checked' : ''}> Dimming</label></span></span>`);
  }
  if (s.lightsSchedule) rows.push(...schedRow('lights', 'lightsSchedule', s.lightsSchedule, 'The fraction of the lighting power on each hour'));
  rows.push(`<span class="popkv"><span>Equipment</span>${popNum('equipmentPerArea', s.equipmentPerArea, 'W/m²', 'Equipment power per square metre of floor, at full use', 2)}</span>`);
  if (s.equipmentSchedule) rows.push(...schedRow('equip', 'equipmentSchedule', s.equipmentSchedule, 'The fraction of the equipment power on each hour'));
  // the outdoor air rates from ASHRAE 62.1 Table 6.2.2.1 (Rp per person, Ra per m2), or Custom: typed below
  const air = ep[AIR_TYPE]?.[z.name], airCustom = !air || air.src === 'custom', airWas = air?.src === 'custom' && air.use ? ` | changed from ${air.use.split('|')[1]}` : '';
  const airTip = 'The outdoor air rates from ASHRAE 62.1-2013 Table 6.2.2.1 for an occupancy category (Rp per person plus Ra per square metre of floor), or your own typed below (Custom). Choosing an ASHRAE occupancy above sets these too.';
  const airGroups = (() => { const by = new Map(); for (const r of ASHRAE_62_1) (by.get(r[0]) || by.set(r[0], []).get(r[0])).push(r); return [...by].map(([g, rs]) => `<optgroup label="${esc(`ASHRAE 62.1 | ${g}`)}">${rs.map((r) => `<option value="ashrae|${esc(r[1])}"${air?.src === 'ashrae' && air.use === `ashrae|${r[1]}` ? ' selected' : ''}>${esc(r[1])} | ${r[3]} L/s·p + ${r[4]} L/s·m²</option>`).join('')}</optgroup>`).join(''); })();
  rows.push(popSec('Ventilation', 'Mechanical: the outdoor air the zone\'s ideal loads supply (people and floor area add up). Infiltration: air leaking in, as air changes per hour. Natural: windows open when the room is warmer than this.'),
    ...(s.outdoorAirPerPerson !== null ? [`<span class="popkv"><span class="tipped" title="${esc(airTip)}">From</span><select class="popsel" data-zair title="${esc(airTip)}"><option value="custom"${airCustom ? ' selected' : ''}>${esc(`Custom${airWas}`)}</option>${airGroups}</select></span>`] : []),
    `<span class="popkv"><span>Outdoor air</span>${popNum('outdoorAirPerPerson', s.outdoorAirPerPerson === null ? null : s.outdoorAirPerPerson * 1000, 'L/s·person', 'Mechanical outdoor air per person', 2, ' data-scale="0.001"')}</span>`,
    `<span class="popkv"><span></span>${popNum('outdoorAirPerArea', s.outdoorAirPerArea === null ? null : s.outdoorAirPerArea * 1000, 'L/s·m²', 'Mechanical outdoor air per square metre of floor', 3, ' data-scale="0.001"')}</span>`,
    `<span class="popkv"><span>Infiltration</span>${popNum('infiltrationAch', s.infiltrationAch, 'ach', 'Air changes per hour leaking in', 3)}</span>`,
    `<span class="popkv"><span>Windows open above</span>${popNum('ventMinIndoor', s.ventMinIndoor, '°C', 'Natural ventilation: the room temperature above which its windows open', 1)}</span>`,
    ...(s.ventMinOutdoor != null ? [`<span class="popkv"><span class="tipped" title="Its windows open for warmth only with outdoors between these (and warmer inside than out): below, too cold to let in; above, too hot. -100 and 100: no limit. The fresh air by CO2 and floor area (runs without systems) opens them whatever the weather.">Outdoors from</span>${popNum('ventMinOutdoor', s.ventMinOutdoor, '°C', 'The lowest outdoor temperature its windows open at for warmth', 1)}</span>`,
      `<span class="popkv"><span>to</span>${popNum('ventMaxOutdoor', s.ventMaxOutdoor, '°C', 'The highest outdoor temperature its windows open at for warmth', 1)}</span>`] : []));
  // its windows' opening now, all at once ("varies" where they differ), and kept as a keyframe
  const zw = net ? wkLinks().filter((l) => l.from === z.name) : [];
  if (zw.length) {
    const ps = zw.map((l) => Math.round(100 * wkNow(l))), same = ps.every((x) => x === ps[0]);
    rows.push(`<span class="popkv"><span class="tipped" title="How far its ${zw.length} window${zw.length === 1 ? ' is' : 's are'} open now, a share of fully open; moved, every one of them opens to it (set by hand: it holds until the hour reaches a window's next keyframe)">Windows</span><span class="popv"><input type="range" data-act="zamount" data-zone="${esc(z.name)}" min="0" max="100" step="1" value="${same ? ps[0] : Math.round(ps.reduce((a, b) => a + b, 0) / ps.length)}"${same ? '' : ' class="varies"'}> <output class="opv" data-zamount="${esc(z.name)}">${same ? `${ps[0]}%` : 'varies'}</output></span></span>`,
      `<div class="poprow"><button type="button" class="pbtn" data-act="zkf" data-zone="${esc(z.name)}" title="Its ${zw.length} window${zw.length === 1 ? '' : 's'} kept at ${zw.length === 1 ? 'its opening' : 'their openings'} now as a keyframe at this date and hour, in the calendar: each opens to at least that until its next keyframe, its venting (Windows open above) opening it further and letting it back">◆ Keyframe windows</button></div>`);
  }
  return rows;
}

const CO2_HELP = `The mean over this hour: by the tool, from a balance over the airflow network run through the ${CO2_HOURS} hours before: the people in each zone (its Typical and Max on its occupancy schedule, as EnergyPlus is given them) breathing out CO2 at its activity, outdoor air coming in through windows, leaks and any ventilation equipment, and air passing between rooms. Windows and doors are held as set now for those hours. Outdoor air is about 400 ppm; above 1000 ppm rooms feel stuffy. Where the results report CO2 for every zone, each zone's level is EnergyPlus's instead, as its temperature is.`;

// A zone's CO2 from the tool, with the results' own figure beside it where they report one.
function co2Line(zone) {
  const co2 = airflow?.co2?.[zone], recorded = airflow?.conditions.zones[zone]?.co2;
  return `<span id="co2-line" data-zone="${esc(zone)}"><span title="${esc(CO2_HELP)}">CO₂ ${co2 === undefined ? '…' : `${fmt(co2, 0)} ppm`}</span>`
    + `${recorded !== null && recorded !== undefined ? ` <span class="muted" title="Zone Air CO2 Concentration in the results, the mean over this hour">(results: ${fmt(recorded, 0)} ppm)</span>` : ''}</span>`;
}

// The zone's outdoor air against ASHRAE 62.1's minimum (Rp x people now + Ra x floor area, while
// occupied), from the network: air arriving from other rooms counts only by its share of outdoor air
// (src/solver/freshair.js). With a system-less rerun's results, also the area-rate tracer (1 = exactly
// Ra x area received).
const systemLessOn = () => $('run-systemless')?.checked !== false;
let targetsCache = null;
function freshAirLine(zone) {
  if (!targetsCache || targetsCache.model !== model) targetsCache = { model, targets: freshAirTargets(model) };
  const T = targetsCache.targets, i = net.zones.indexOf(zone.name), t = T[zone.name];
  if (!t || i < 0) return '';
  // every zone's requirement now: the tracer each gives off in the balance
  const at = (name) => (name ? scheduleValues(name)?.[airflow.hourAt] ?? 1 : 1);
  const now = net.zones.map((z) => {
    const tz = T[z], mz = model.zones[z];
    const people = tz.people * (mz.people ? at(mz.people.schedule) : 0);
    return { people, need: requiredOutdoorAir(tz, people, at(tz.schedule) > 0) };
  });
  const r = outdoorAirByZone(net, airflow.solution, now.map((x) => x.need))[i], { people, need } = now[i];
  const short = need > 0 && r.level > 1.005;
  const tip = `Outdoor air this zone effectively receives now, from the airflow network: as if every room gave off a tracer at the rate ASHRAE asks of it, so air reaching this room through other rooms counts only as fresh as it still is. Against ASHRAE 62.1 (Table 6.2.2.1): ${fmt(t.rp, 2)} L/s per person × ${fmt(people, 1)} people + ${fmt(t.ra, 2)} L/s per m² × ${fmt(t.area, 0)} m², while occupied${t.fromModel ? ' (rates from the model)' : ' (office space rates: the model has none for this zone)'}.${isToilet(zone.name) ? ' A toilet is ventilated by exhaust instead (ASHRAE 62.1 Section 6.5).' : ''}`;
  const tr = results ? zoneAtTime(results, zone.name, airflow.H)?.tracer : null;
  const trTxt = tr !== null && tr !== undefined ? ` | <span title="EnergyPlus's area-rate tracer this hour: 1 means the zone receives exactly Ra × floor area of outdoor air (in steady state); below 1 is more">area rate ${fmt(tr, 2)}</span>` : '';
  const got = Number.isFinite(r.effective) ? `${fmt(r.effective, 0)} L/s` : 'all it needs';
  return `<span title="${esc(tip)}"${short ? ' class="warn"' : ''}>Outdoor air ${need > 0 ? `${got} of ${fmt(need, 0)} L/s (ASHRAE 62.1)` : `${fmt(r.effective, 0)} L/s straight from outdoors (unoccupied)`}</span>${trTxt}`;
}

// Air moving through a zone, or through a window, door or surface leak, from the latest solution.
function airLines(kind, item) {
  const m3h = (kg) => fmt((kg / 1.2) * 3600, 0);
  if (kind === 'zone') {
    const q = (airflow.flows.throughflow[net.zones.indexOf(item.name)] / 1.2) * 3600;
    const c = airflow.conditions.zones[item.name];
    return [`Air at ${fmt(c.t, 1)} °C${results ? ' (from results)' : ''}; ${fmt(q, 0)} m³/h through the zone, ${fmt(q / item.volume.value, 1)} air changes/h`, co2Line(item.name), freshAirLine(item)]; // (its people and lights: in its Occupancy section)
  }
  // A wall between two zones is one link in the network, named after one of its two surfaces.
  let i = net.links.findIndex((l) => l.name === item.name);
  if (i < 0 && kind === 'surface' && item.adjacentSurface) i = net.links.findIndex((l) => l.name === item.adjacentSurface);
  if (i < 0) return [];
  const r = airflow.solution.links[i], l = net.links[i], other = l.to ?? 'outdoors';
  const what = l.type === 'crack' ? 'Leakage' : 'Air';
  const lines = [`${what}: ${m3h(r.forward)} m³/h ${esc(l.from)} → ${esc(other)}, ${m3h(r.backward)} m³/h ${esc(other)} → ${esc(l.from)}`];
  if (l.control === 'zone') {
    // The sash: its type, hinge and the angle it opens to; a note when it cannot give what is asked.
    const s = sashOf(l.name), now = airflow.conditions.open[l.name], need = sashFor(l, wantedMax(l)), mx = maxFactorOf(l);
    const types = Object.entries(SASH_TYPES).map(([k, t]) => `<option value="${k}"${k === s.type ? ' selected' : ''}>${t.label}</option>`).join('');
    lines.push(openTypeRow(l));
    lines.push(`Sash <select data-act="sash" data-name="${esc(l.name)}" title="${esc(Object.values(SASH_TYPES).map((t) => `${t.label}: ${t.help}, up to ${t.maxAngle}°`).join('. '))}">${types}</select>`
      + (s.type === 'casement' ? ` <button class="quiet" data-act="hinge" data-name="${esc(l.name)}">hinged ${s.hinge}</button>` : ''));
    lines.push(`Opening <input type="range" data-act="amount" data-name="${esc(l.name)}" min="0" max="100" step="1" value="${Math.round(100 * (now > 0 && mx > 0 ? Math.min(1, now / mx) : 0))}" title="How far it opens, as a share of its maximum opening factor (100% = ${fmt(mx, 2)}: that share of the opening open, the sash at the angle that frees it)"> <output data-for="${esc(l.name)}">${esc(amountText(l))}</output>`);
    if (l.type !== 'crack') {
      const k = wkAt(l.name), hand = windowSet.has(l.name) || roomSet.has(l.from);
      lines.push(`<button type="button" class="pbtn" data-act="wkf" data-name="${esc(l.name)}" title="Kept at its opening now as a keyframe at this date and hour, in the calendar (the windows selected, if several): it opens to at least that until its next keyframe, its room's venting (Windows open above) opening it further and letting it back">◆ Keyframe</button>${k ? ` <span class="muted tipped" title="${esc(`Its keyframe from ${kfWhen(k.k.h)}: at least ${Math.round(k.amount * 100)}% open until its next${hand ? '. Set by hand now: that holds until the hour reaches its next keyframe' : ''}`)}">${Math.round(k.amount * 100)}% from ${esc(kfWhen(k.k.h))}${hand ? ' | set by hand' : ''}</span>` : ''}`);
    }
    if (!need.reachable) {
      lines.push(`<span class="warning-text">At its ${SASH_TYPES[s.type].maxAngle}° limit this sash frees ${fmt(100 * need.maxFraction, 0)}% of the opening, not the ${fmt(100 * wantedMax(l), 0)}% ${openType(l.name) ? 'its type' : 'the model'} asks for; its maximum is ${fmt(need.maxFraction, 2)}.</span>`);
    }
  }
  if (l.door) lines.push(openTypeRow(l), `Opening <input type="range" data-act="amount" data-name="${esc(l.name)}" min="0" max="100" step="1" value="${Math.round(100 * (airflow.conditions.open[l.name] > 0 ? doorAmountOf(l.name) : 0))}" title="How far the door opens, as a share of its maximum opening factor (100% = ${fmt(maxFactorOf(l), 2)}, the leaf at ${DOOR_MAX_ANGLE}°)"> <output data-for="${esc(l.name)}">${esc(amountText(l))}</output>`);
  if (l.door && l.type !== 'crack') {
    const k = wkAt(l.name);
    lines.push(`<button type="button" class="pbtn" data-act="wkf" data-name="${esc(l.name)}" title="Kept at its opening now as a keyframe at this date and hour, in the calendar's Doors layer (the windows and doors selected, if several): it holds that opening until its next keyframe">◆ ${k && k.k.h === nowH() ? 'Keyframed' : 'Keyframe'}</button>${k ? ` <span class="muted">${k.k.h === nowH() ? '' : `as keyframed ${esc(kfWhen(k.k.h))}: `}${Math.round(k.amount * 100)}%</span>` : ''}`);
  }
  if (l.control === 'zone' || l.door) {
    const open = airflow.conditions.open[l.name] > 0, what = l.door ? 'door' : 'window';
    if (l.door && !open) lines.push(`Closed: leaks like a 1 cm gap under it`);
    lines.push(`<button class="quiet" data-act="window" data-name="${esc(l.name)}" data-open="${open ? 0 : 1}">${open ? 'Close' : 'Open'} this ${what}</button>`);
  }
  return lines;
}

// A window's or door's type in its pop-up: the library's of its kind, or the model's own (its maximum).
function openTypeRow(l) {
  const cat = l.door ? 'door' : 'window', t = openType(l.name);
  const opts = OPEN_TYPES.filter((x) => x.cat === cat).map((x) => `<option value="${esc(x.id)}"${x === t ? ' selected' : ''}>${esc(x.name)} | max ${fmt(x.maxFactor, 2)}</option>`).join('');
  return `Type <select data-act="otype" data-name="${esc(l.name)}" title="Its type, from the library's Openings (picking one there does the same): its size, sash and maximum opening factor. ${l.door ? 'As drawn' : 'As in the model'}: the model's own opening factor"><option value=""${t ? '' : ' selected'}>${l.door ? 'As drawn' : 'As in the model'} | max ${fmt(l.openFactor, 2)}</option>${opts}</select>`;
}
// What a window's opening amount gives now: its angle, the free share of the opening, and the opening
// factor EnergyPlus gets; or closed.
function amountText(l) {
  const now = airflow.conditions.open[l.name];
  if (!(now > 0)) return 'closed';
  const mx = maxFactorOf(l), pct = mx > 0 ? fmt(Math.min(100, (100 * now) / mx), 0) : '0';
  if (l.door) return `${pct}%: ${fmt(doorAmountOf(l.name) * DOOR_MAX_ANGLE, 0)}°, opening factor ${fmt(now, 2)} of ${fmt(mx, 2)}`;
  return `${pct}%: opening factor ${fmt(now, 2)} of ${fmt(mx, 2)}, the sash at ${fmt(sashFor(l, now).angle, 0)}°`;
}

// ---------- a massing's windows in its pop-ups (the facade-windows skill) ----------
// The face a selected wall or window of a massing is on: its zone, face, the window's place and how
// many the array makes. null for anything else.
function massingSide(kind, item) {
  if (!massing) return null;
  let at;
  if (kind === 'window') { const w = massingWindow(massing, item.name); at = w && { zone: w.zone, face: w.face, index: w.index }; }
  else if (kind === 'surface') { const t = massingTarget({ kind, item }); at = t && Number.isInteger(t.face) ? { zone: t.zone, face: t.face } : null; }
  if (!at) return null;
  const g = massing.zones[at.zone].faces[at.face];
  return { ...at, n: g ? unitLayout(g, faceLength(massing, at.zone, at.face)).n : 0 };
}
// A massing's zone deleted (Delete, or its pop-up); its levels stay.
function removeZone(i) {
  if (!massing || massing.zones.length < 2) { popMessage('The last zone stays: a massing needs one.'); return; }
  view.select(null);
  massingChange((x) => deleteZone(x, i), 'zone deleted');
}
// Zones left floating (held up by nothing) are hatched grey in the view.
function markFloating() { view.setFloating(massing ? floatingZones(massing).map((i) => zoneName(massing, i)) : []); }
// A massing's zone stands on a base level and reaches a top level: pushing its roof or floor moves
// those levels, and so every zone on them.
function zoneLevelRows(item) {
  const i = massing ? massingGeometry(massing).findIndex((z) => z.name === item.name) : -1;
  if (i < 0) return [];
  const z = massing.zones[i], opts = (now, from, to) => massing.levels.map((lv, L) => (L >= from && L <= to ? `<option value="${L}"${L === now ? ' selected' : ''}>${esc(lv.name || levelName(L))}</option>` : '')).join('');
  return [`<div class="poprow"><span class="tipped" title="The level this zone stands on and the level its roof reaches. Its roof and floor handles move these levels, and with them every zone on them.">Levels</span>`
    + `<select class="popsel" data-zlevel="base" data-zone="${i}" title="Base level">${opts(z.base, 0, z.top - 1)}</select> to <select class="popsel" data-zlevel="top" data-zone="${i}" title="Top level">${opts(z.top, z.base + 1, massing.levels.length - 1)}</select>`
    + (massing.zones.length > 1 ? `<button type="button" class="quiet" data-zdelete="${i}" title="Delete this zone (Delete). Its levels stay, empty or not; a storey is taken out from its level's pop-up (click the level's marker). A zone left held up by nothing is hatched grey.">Delete zone</button>` : '') + '</div>'];
}
$('info').addEventListener('click', (e) => { const b = e.target.closest('[data-zdelete]'); if (b && massing) removeZone(Number(b.dataset.zdelete)); });
$('info').addEventListener('change', (e) => {
  const el = e.target.closest('[data-zlevel]');
  if (!el || !massing) return;
  const i = Number(el.dataset.zone), key = el.dataset.zlevel, L = Number(el.value);
  massingChange((x) => { x.zones[i][key] = L; }, `zone ${i + 1} ${key} level set to ${massing.levels[L].name}`);
});
// A face named for the way it looks: 'South face', 'North-east face'.
const COMPASS_WORD = { N: 'North', NE: 'North-east', E: 'East', SE: 'South-east', S: 'South', SW: 'South-west', W: 'West', NW: 'North-west' };
const faceWord = (at) => `${COMPASS_WORD[compassWord(faceBearing(massing, at.zone, at.face))]} face`;
let sideMore = false, applyAsk = false; // More ▸ open; Apply to array asking about the others broken out
function sideRows(at, isolated = false) {
  const z = massing.zones[at.zone], g = z.faces[at.face], rows = [], k = at.index;
  const seg = (act, opts, now, tip) => `<span class="seg mini" title="${esc(tip)}">${opts.map(([v, l]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${v === now}">${l}</button>`).join('')}</span>`;
  const chk = (act, on, text, tip) => `<label class="chk" title="${esc(tip)}"><input type="checkbox" data-act="${act}"${on ? ' checked' : ''}> ${text}</label>`;
  rows.push(popSec(`${faceWord(at)} | windows`, 'The window array on this face of the zone: set out along it by number or spacing, every window of it the same type unless broken out'));
  if (!g) {
    rows.push(`<div class="poprow"><button type="button" class="pbtn" data-act="sw-one" title="A 1.5 × 1.8 m window, sill 900 mm, in the middle of the side (lower if the wall is short). Make it an array from its pop-up.">One window</button>`
      + `<select class="popsel" data-act="sw-preset" title="Punched windows: 1.5 × 1.8 m at 3 m spacing. Window wall: glass from the floor to the slab, bay to bay, at 1.5 m spacing. Curtain wall: the same, flush."><option value="" selected hidden>From preset…</option>${Object.entries(PRESETS).map(([key, p]) => `<option value="${key}">${p.label}</option>`).join('')}</select></div>`);
    return rows;
  }
  if (isolated && k !== undefined) rows.push(`<div class="poprow"><span class="tipped" title="How this window type's edges hold as the zone's height or the window's bay changes. Fixed: its own width and height, the sill above the floor. Offsets: the sill above the floor, the head a set distance under the slab, each jamb a set distance in from its bay - a window wall is Offsets of 0. Proportional: each edge a share of the wall's height and of the bay. Switching never moves the glass.">Size</span> ${seg('sw-size', SIZES, unitOf(g, k).size || 'fixed', 'How the edges hold')}</div>`);
  rows.push(`<div class="poprow">${chk('sw-array', isArray(g), 'Array', 'On: the window repeats along the side at a spacing that leaves wall between. Off: one window, in the middle.')}`
    + (isArray(g) ? seg('sw-by', [['spacing', 'Spacing'], ['number', 'Number']], g.winBy === 'spacing' ? 'spacing' : 'number', 'Spacing keeps the pitch as the side changes length; Number keeps the count. Switching keeps the layout as it is.') : '') + '</div>');
  rows.push(`<div class="poprow"><span class="tipped" title="Where the array stands on the face: its length is set by the grips at the ends of its bracket in the view (or typed there). Justified left, centre or right, it keeps that end, or its middle, where it is as the face changes length.">Justify</span> ${seg('sw-just', JUSTS, g.just || 'centre', 'The edge of the face the array keeps to')}`
    + (g.len > 0 ? '<button type="button" class="pbtn" data-act="sw-full" title="The array set out along the whole face again">Full face</button>' : '') + '</div>');
  rows.push(`<div class="poprow">${chk('sw-sides', z.linkFaces, 'Apply to all faces', 'On: the zone\'s other faces take these windows and follow every later change to them. Off: each face keeps its own.')}`
    + chk('sw-above', z.linkAbove, 'Apply to zones above', 'On: the zones stacked above take these windows on their face looking the same way, and follow every later change to them.') + '</div>');
  // windows taken out of the array: put back; the array made separate windows
  const gone = removedOf(g);
  if (gone.length && isArray(g)) rows.push(`<div class="poprow"><span class="muted">${gone.length === 1 ? `Window ${gone[0] + 1} is` : `Windows ${gone.map((j) => j + 1).join(', ')} are`} taken out</span><button type="button" class="pbtn" data-act="sw-putback" title="Put the windows taken out of the array back in their bays">Put back</button></div>`);
  if (isArray(g)) rows.push(`<div class="poprow"><button type="button" class="pbtn" data-act="sw-explode" title="Every window of the array becomes a window of its own, where it is and as big, edited one by one (each jamb moved on its own); the array goes">Make separate windows</button></div>`);
  {
    const broken = brokenOf(g), others = broken.filter((j) => j !== k);
    if (k !== undefined && isArray(g)) {
      if (g.broken?.[k]) {
        rows.push(`<b>Window ${k + 1} | broken from array</b>`);
        if (applyAsk && others.length) rows.push(`<div class="poprow">${others.length === 1 ? `Window ${others[0] + 1} is` : `Windows ${others.map((j) => j + 1).join(', ')} are`} broken too: <button type="button" class="pbtn" data-act="sw-apply" data-o="rebind" title="They take the array's new type too">Rebind them</button><button type="button" class="pbtn" data-act="sw-apply" data-o="keep" title="They keep their own types">Keep broken</button><button type="button" class="quiet" data-act="sw-cancel">Cancel</button></div>`);
        else rows.push(`<div class="poprow"><button type="button" class="pbtn" data-act="sw-revert" title="It drops its own type and follows the array again">Revert to array</button><button type="button" class="pbtn" data-act="sw-apply" title="The array lays this window's type from now on">Apply to array</button></div>`);
      } else {
        rows.push(`<div class="poprow"><button type="button" class="pbtn" data-act="sw-break" title="This window takes a copy of the array's type as its own, so its edits are its own. It keeps its place in the array.">Break window ${k + 1} from array</button></div>`);
        if (others.length) rows.push(`<div class="poprow">${others.length === 1 ? `Window ${others[0] + 1} is` : `Windows ${others.map((j) => j + 1).join(', ')} are`} broken. <button type="button" class="pbtn" data-act="sw-rebind-all" title="Every broken window of the side follows the array again">Rebind all</button></div>`);
      }
    } else if (broken.length) rows.push(`<div class="poprow">${broken.length === 1 ? `Window ${broken[0] + 1} is` : `Windows ${broken.map((j) => j + 1).join(', ')} are`} broken. <button type="button" class="pbtn" data-act="sw-rebind-all" title="Every broken window of the side follows the array again">Rebind all</button></div>`);
  }
  return rows;
}
// An edit to a selected face's windows, carried to the faces and zones linked to it.
function sideEdit(at, fn, what) {
  const word = faceWord(at);
  return massingChange((x) => { fn(x, x.zones[at.zone].faces[at.face]); spreadSide(x, at.zone, at.face); }, `${word}: ${what}`);
}
function sideAction(el) {
  const found = current(), at = found && massingSide(found.kind, found.item);
  if (!at) return;
  const act = el.dataset.act, i = at.zone, f = at.face, k = at.index;
  if (act !== 'sw-apply' && act !== 'sw-cancel') applyAsk = false;
  if (act === 'sw-more') { sideMore = !sideMore; showInfo(found); }
  else if (act === 'sw-putback') sideEdit(at, (x, g) => putBackUnits(g), 'windows put back');
  else if (act === 'sw-explode') { view.select(null); massingChange((x) => { explodeArray(x, i, f); }, `${faceWord(at)}: windows made separate`); }
  else if (act === 'sw-one' || (act === 'sw-preset' && el.value)) {
    if (!sideEdit(at, (x) => addWindows(x, i, f, act === 'sw-one' ? null : el.value), act === 'sw-one' ? 'a window added' : `${PRESETS[el.value].label.toLowerCase()} added`)) return;
    // the window added (the first of a preset's) is selected
    const w = massingGeometry(massing)[i]?.windows.find((x) => x.face === f);
    if (w && model.windows[w.name]) view.select(w.name);
  }
  else if (act === 'sw-size') sideEdit(at, (x) => setWindowSize(x, i, f, k, el.dataset.v), `windows sized ${el.dataset.v}`);
  else if (act === 'sw-array') sideEdit(at, (x, g) => setArray(g, el.checked), el.checked ? 'an array' : 'one window');
  else if (act === 'sw-by') sideEdit(at, (x) => setBy(x, i, f, el.dataset.v), `set out by ${el.dataset.v}`);
  else if (act === 'sw-just') sideEdit(at, (x) => setJustify(x, i, f, el.dataset.v), `windows justified ${el.dataset.v}`);
  else if (act === 'sw-full') sideEdit(at, (x, g) => { delete g.len; delete g.off; }, 'windows along the whole face');
  else if (act === 'sw-sides') sideEdit(at, (x) => { x.zones[i].linkFaces = el.checked; }, el.checked ? 'applied to all faces' : 'faces kept apart');
  else if (act === 'sw-above') sideEdit(at, (x) => { x.zones[i].linkAbove = el.checked; }, el.checked ? 'applied to the zones above' : 'zones above kept apart');
  else if (act === 'sw-break') sideEdit(at, (x, g) => breakWindow(g, k), `window ${k + 1} broken from its array`);
  else if (act === 'sw-revert') sideEdit(at, (x, g) => revertWindow(g, k), `window ${k + 1} back in its array`);
  else if (act === 'sw-apply') {
    const others = brokenOf(massing.zones[i].faces[f]).filter((j) => j !== k);
    if (others.length && !el.dataset.o) { applyAsk = true; showInfo(found); return; }
    applyAsk = false;
    sideEdit(at, (x, g) => applyToArray(g, k, el.dataset.o || 'keep'), `window ${k + 1}'s type given to the array`);
  } else if (act === 'sw-cancel') { applyAsk = false; showInfo(found); }
  else if (act === 'sw-rebind-all') sideEdit(at, (x, g) => { g.broken = {}; }, 'broken windows back in the array');
  else if (act === 'sw-remove') sideEdit(at, (x) => { x.zones[i].faces[f] = null; }, 'windows removed');
}
$('info').addEventListener('click', (e) => { const b = e.target.closest('button[data-act^="sw-"]'); if (b && massing) sideAction(b); });
$('info').addEventListener('change', (e) => { const el = e.target.closest('[data-act^="sw-"]'); if (el && massing) sideAction(el); });

// A button to open or close all the operable windows on one wall.
function wallButton(surface) {
  const own = net.links.filter((l) => l.control === 'zone' && surface.windows.includes(l.name));
  if (!airflow || !own.length) return [];
  const anyOpen = own.some((l) => airflow.conditions.open[l.name] > 0);
  return [`<button class="quiet" data-act="wall" data-surface="${esc(surface.name)}" data-open="${anyOpen ? 0 : 1}">${anyOpen ? 'Close' : 'Open'} the windows on this wall</button>`];
}
// A button to open or close all of a room's operable windows.
function roomButton(zone) {
  const own = net.links.filter((l) => l.control === 'zone' && l.from === zone);
  if (!airflow || !own.length) return [];
  const anyOpen = own.some((l) => airflow.conditions.open[l.name] > 0);
  return [`<button class="quiet" data-act="room" data-zone="${esc(zone)}" data-open="${anyOpen ? 0 : 1}">${anyOpen ? 'Close' : 'Open'} the windows of ${esc(zone)}</button>`];
}

// The legends' parts: a colour's chip, and a bar of data to point at (bandPick): which bar it is
// (surf: Colour by's data; fill: a cut's fill; part: particles), its data, range, direction, unit and
// figures.
const lgChip = (color, label, title = '') => `<span${title ? ` title="${esc(title)}"` : ''}><i style="background:${color}"></i>${esc(label)}</span>`;
const hexes = (colors) => colors.map((c) => '#' + c.getHexString()).join(',');
const bandBar = (kind, colors, field, range, flip, unit, digits) => `<i class="lgramp" data-band="${kind}|${field}|${range[0]}|${range[1]}|${flip ? 1 : 0}|${esc(unit)}|${digits}" title="${esc(BAND_TIPS[kind])}" style="background:linear-gradient(90deg,${hexes(colors)});width:${LEGEND_BAR}px"></i>`;
const AIR_UNIT = { temperature: '°C', speed: 'm/s', co2: 'ppm', adaptive: 'K', pmv: '' }, AIR_WORD = { temperature: 'temperature', speed: 'speed', co2: 'CO₂', adaptive: 'adaptive comfort', pmv: 'PMV' };
const airFigure = (k, v) => (k === 'speed' ? +v.toPrecision(2) : k === 'co2' ? Math.round(v) : fmt(v, 1));
// a cut's fill or particles (kind), or the 3D particles, by their gradient over their range
function cutKey(sh, who, kind) {
  const stops = [0, 0.25, 0.5, 0.75, 1].map((x) => rampAt(sh.ramp, sh.flip ? 1 - x : x));
  const how = sh.how || 'over the range set in its pop-up';
  const cap = sh.cap?.on ? (c) => `<i class="capkey" style="background:${c}"></i>` : () => '';
  const air = sh.field === 'adaptive' ? 'K from the adaptive model\'s comfort temperature (Display settings ▸ People ▸ Comfort)' : sh.field === 'pmv' ? 'PMV, standing, with the clothing set in Display settings ▸ People ▸ Comfort' : `air ${AIR_WORD[sh.field]}`;
  return `<span title="${who}: ${air}, ${how}${sh.field === 'speed' ? ', on a log scale' : ''}${sh.cap?.on ? '; below and above the range in the colours at its ends' : ''}">${cap(sh.cap?.lo)}${bandBar(kind, stops, sh.field, sh.range, sh.flip, AIR_UNIT[sh.field], sh.field === 'co2' ? 0 : sh.field === 'speed' ? 3 : 1)}${cap(sh.cap?.hi)}${who}: ${AIR_WORD[sh.field]} ${airFigure(sh.field, sh.range[0])} … ${airFigure(sh.field, sh.range[1])} ${AIR_UNIT[sh.field]}</span>`;
}
// a clipping plane's keys: its fill and its particles
function planeKeys(q, fillWho, partWho) {
  const items = [];
  if (q.shown?.fill) items.push(cutKey(q.shown.fill, fillWho, 'fill'));
  if (q.shown?.part) items.push(cutKey(q.shown.part, partWho, 'part'));
  else if (q.air.particles && q.air.color === 'plain') items.push(lgChip('#000000', `${partWho}: plain`));
  return items;
}
// A plan or section view's own legend: the keys of the plane linked to it, as it draws its air.
const viewKeys = (q) => (q && !q.dataOff && slices.visible ? planeKeys(q, 'Air', 'Particles').join('') : '');
// a category's figures, shown beside its name on its legend
function categoryNote(mode, c) {
  if (mode === 'assembly') { const k = model.constructions[c]; return k ? (k.glazing ? `${k.layers.length} layer${k.layers.length > 1 ? 's' : ''}, glazing` : `RSI ${fmt(k.R, 2)} m²K/W | ${fmt((k.C || 0) / 1000, 0)} kJ/m²K stored`) : ''; }
  if (mode === 'material') return `${fmt((view.materialCapacity().get(c) || 0) / 1000, 0)} kJ/m³K`;
  return '';
}

function legend() {
  const chip = lgChip;
  const items = [];
  const cbMode = $('color-by').value, cb = CB[cbMode];
  if (cb && CATEGORICAL.has(cbMode)) {
    // the categories in their order along the gradient, a segment each: pointed at, its name (with an
    // assembly's R and heat stored, a face material's heat stored per m3), and only its faces coloured
    const head = { type: ['Surface type', 'Each surface type its own colour, spread along the gradient'], zone: ['Zone', 'Each zone its own colour: the side of a surface within a zone takes that zone\'s'],
      assembly: ['Assembly', 'Each assembly its own colour, by name; each side of a surface between two zones shows the assembly of the zone it faces'],
      material: ['Face material', 'The material at each face: the outside layer on the side a surface faces out, the inside layer within its zone. Ordered by the heat it stores per m³, least to most, so the gradient\'s far end is the heaviest: exposed thermal mass'] }[cbMode];
    const cats = view.categories || [], n = cats.length;
    if (n) {
      const segs = cats.map((c, i) => `#${view.categoryColor(i).getHexString()} ${(100 * i / n).toFixed(3)}% ${(100 * (i + 1) / n).toFixed(3)}%`).join(',');
      const w = Math.min(LEGEND_BAR * 2, Math.max(LEGEND_BAR, n * 12));
      items.push(`<span title="${esc(head[1])}">${head[0]}<i class="lgramp lgcat" data-band="cat|${cbMode}|${n}" title="${esc(BAND_TIPS.cat)}" style="background:linear-gradient(90deg,${segs});width:${w}px"></i>${n}</span>`);
    }
  } else if (cb) {
    const unit = cb.unit, f = (v) => fmt(v, cb.digits);
    const stops = [0, 0.25, 0.5, 0.75, 1].map((x) => rampAt(cb.ramp, cb.flip ? 1 - x : x)), capI = cb.cap?.on ? (c) => `<i class="capkey" style="background:${c}"></i>` : () => '';
    const what = {
      pressure: ['Pressure', 'Pressure difference across each surface in the hour solved, inside minus outside at its height, each side seen from the zone it faces. Low end: outside pressure is higher, so air is pushed into the room through any opening or leak; high end: pushed out. Square-root scale either side of 0, so small differences still show.'],
      co2: ['CO₂', `${CO2_HELP} Each zone's surfaces take its colour, on the side within it.`],
      people: ['Occupancy', 'People per square metre of floor in each zone this hour: its peak density times its occupancy schedule\'s fraction now, on the side of each surface within it.'],
      surftemp: ['Surface', 'Each face of every surface and window at its own temperature this hour, as EnergyPlus works it out: the side a surface faces (out of its zone, or into the next zone) at its outside face\'s, the side within its zone at its inside face\'s; walls drawn thick, their edges at the mean of the two.'],
    }[cbMode];
    const values = view.shownValues().length;
    if (cbMode === 'co2' && !airflow) items.push('<span class="muted">CO₂ needs the airflow on</span>');
    else if (cbMode === 'surftemp' && !values) {
      // a rerun's surfaces cover its own days only: say which, and that this date needs a rerun
      const days = surfaceDays();
      items.push(days?.length
        ? `<span class="muted" title="Surface temperatures come from the tool's own EnergyPlus runs, for the days each ran. Rerun for this date (Run ▸ Run EnergyPlus, a week to the date shown), or go to a date the runs cover.">Surface temperatures run for ${esc(days.join(', '))} only: rerun for ${esc(dateOf(Number($('day').value)).label)}</span>`
        : '<span class="muted" title="Surface temperatures come from the tool\'s own EnergyPlus runs (Run EnergyPlus), not from a results file read in">Surface temperature needs an EnergyPlus run</span>');
    }
    else if (cb.range) items.push(`<span title="${esc(what[1])}${cb.cap?.on ? ' Below and above the range in the colours at its ends.' : ''}">${capI(cb.cap?.lo)}${bandBar('surf', stops, FIELD_OF[cbMode], cb.range, cb.flip, unit, cb.digits)}${capI(cb.cap?.hi)}${what[0]} ${f(cb.range[0])} … ${f(cb.range[1])} ${unit}</span>`);
    if (cbMode === 'pressure') items.push(chip(NO_PRESSURE, 'No airflow across it', 'Surfaces on the ground or between parts of the same zone carry no flow in the network.'));
    if (cbMode === 'surftemp' && values) {
      const st = view.surfTemps, outside = Object.keys(st?.out || {}).length;
      const gap = [...Object.keys(model.surfaces), ...Object.keys(model.windows)].some((n) => st?.in[n] == null || st?.out[n] == null);
      if (gap) items.push(chip(NO_PRESSURE, outside ? 'No result' : 'Outside faces: no result', outside ? 'Not in the run loaded: surfaces EnergyPlus reported nothing for (added since it ran, say).' : 'The run loaded has inside faces only: Run EnergyPlus again for the outside faces.'));
    }
  }
  // (only colour scales here: the wind rose's speeds show on pointing at it, windTip)
  if (sky.shown && sky.layers.dots && weather) {
    const names = ventBandLabels(ventLimits());
    items.push('<span title="Every daylit hour of the weather file, as a dot where the sun stood then, by whether the windows may open">Weather hours:</span>');
    for (const b of VENT_BANDS) items.push(chip(b.color, names[b.key][0], names[b.key][1]));
  }
  // The cuts: each plane's fill and its particles, by their gradient over their range.
  const shownPlanes = slices.visible ? view.sections.planes.filter((q) => q.shown && !q.dataOff) : [];
  for (const q of shownPlanes) {
    const who = shownPlanes.length > 1 ? q.name : 'Cut';
    items.push(...planeKeys(q, who, `${who} particles`));
  }
  // the people's comfort (Display settings ▸ People ▸ Comfort)
  if (cfShown(COMFORT)) items.push(comfortKey(COMFORT.model, COMFORT.g[COMFORT.model], [...comfortVals.values()]));
  // the 3D particles, by their own colour setting (Layers)
  if ($('show-air').checked && air.gradient) items.push(cutKey({ field: $('air-color').value, ...air.gradient, how: 'over the range set in Display settings' }, 'Particles', 'part'));
  if (view.problems.length) items.push(chip(PROBLEM, 'Geometry fault', 'A surface a model check finds standing wrong: facing the wrong way, not closing its zone, out of line with its partner. Red on both sides; its arrow points the way EnergyPlus takes as its outside, from the order of its corner points. The checks are listed under Model details.'));
  $('legend').innerHTML = items.join('');
  try { ws.keys(); } catch { /* before the views are made */ }
  try { airCorner(); } catch { /* before the room air's corner is made */ }
  bandMark(); // a band pointed at keeps its place on the bar drawn again
}

// Pointing at a legend's bar (under the 3D view, or a plan's or section's) picks what to show alone.
// A data bar: a band of values about the pointer, its value shown on the bar; only what has values in
// the band keeps its colour, fading towards the band's edges. A surface or fill bar: the faces where
// Colour by shows the same data (the rest white) and the cuts' fills of it (in 3D and in the plan and
// section views: the other cells left empty), with the particles hidden; a particles bar: only the
// particles of its data in the band, with the fills hidden. The band: BAND.w of the bar either side, its
// outer BAND.f feathered; the wheel widens or narrows it, Shift+wheel softens or sharpens it.
// A category's bar: a segment each; pointed at, its name, and only its faces coloured (no feathering).
const LEGEND_BAR = 140; // px
const BAND = { w: 0.05, f: 0.5 };
const BAND_HOW = ' Scroll to widen or narrow the band of values; Shift+scroll to soften or sharpen its edges.';
const BAND_TIPS = {
  surf: `Point at a value: only the faces with it keep their colour, and the cuts' fills of the same data only the cells with it (in 3D, plans and sections); the particles hide meanwhile.${BAND_HOW}`,
  fill: `Point at a value: only the cells with it are filled (in 3D, plans and sections), and only the faces with it keep their colour where the display mode shows the same data; the particles hide meanwhile.${BAND_HOW}`,
  part: `Point at a value: only the particles carrying it show (in 3D, plans and sections); the fills hide meanwhile.${BAND_HOW}`,
  cat: 'Point at one: its name, and only its faces keep their colour.',
  people: `Point at a value: only the people at it keep their colour, and the cuts' fills of the same comfort only the cells with it; the particles hide meanwhile.${BAND_HOW}`,
};
let bandAt = null; // { key: the bar's data-band, x: 0 to 1 along it, box: the legend it is in }
let bandFrame = 0;
const catAt = (x, n) => Math.min(n - 1, Math.max(0, Math.floor(x * n)));
// what is pointed at: { on: 'fill' | 'part', field, band } or { on: 'cat', mode, cat }, or null
function bandNow() {
  if (!bandAt) return null;
  const p = bandAt.key.split('|');
  if (p[0] === 'cat') { const c = view.categories?.[catAt(bandAt.x, Number(p[2]))]; return c === undefined ? null : { on: 'cat', mode: p[1], cat: c }; }
  return { on: p[0] === 'part' ? 'part' : 'fill', field: p[1], band: bandOf(p[1], bandAt.x, BAND.w, BAND.f, Number(p[2]), Number(p[3]), p[4] === '1') };
}
function bandPick() {
  bandFrame = 0;
  const band = bandNow();
  view.setBand(band);
  slices.setBand(band);
  air.band = band;
  if (comfortVals.size) comfortTint(); // (people pointed at, or no longer)
  if (!air.playing) view.render();
  bandMark();
}
const bandSoon = () => { if (!bandFrame) bandFrame = requestAnimationFrame(bandPick); };
const bandEl = () => (bandAt?.box?.isConnected ? [...bandAt.box.querySelectorAll('.lgramp')].find((x) => x.dataset.band === bandAt.key) : null);
// the marker on the bar: a line at the value, its figure above, and the band's extent (its feathered
// ends paler); on a category's bar, its segment and its name
function bandMark() {
  let m = $('band-mark');
  const el = bandEl();
  if (!el) { if (m) m.hidden = true; if (bandAt) { bandAt = null; bandSoon(); } return; }
  if (!m) { m = document.createElement('div'); m.id = 'band-mark'; m.innerHTML = '<i class="bw"></i><i class="bl"></i><b></b>'; document.body.append(m); }
  const r = el.getBoundingClientRect(), p = bandAt.key.split('|');
  if (!(r.width > 0)) { m.hidden = true; return; }
  Object.assign(m.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  m.hidden = false;
  const bw = m.querySelector('.bw'), bl = m.querySelector('.bl'), b = m.querySelector('b');
  if (p[0] === 'cat') {
    const n = Number(p[2]), i = catAt(bandAt.x, n), c = view.categories?.[i] ?? '', note = categoryNote(p[1], c), seg = r.width / n;
    Object.assign(bw.style, { left: `${i * seg}px`, width: `${seg}px`, background: 'rgba(24,33,31,.28)' });
    bl.style.left = `${(i + 0.5) * seg}px`;
    b.textContent = note ? `${c} | ${note}` : c;
    b.style.left = `${(i + 0.5) * seg}px`;
    return;
  }
  const [, field, lo, hi, flip, unit, digits] = p, x = bandAt.x, v = bandOf(field, x, 0, 0, Number(lo), Number(hi), flip === '1')[0];
  const w = BAND.w * r.width, core = w * (1 - BAND.f);
  Object.assign(bw.style, { left: `${x * r.width - w}px`, width: `${2 * w}px`, background: `linear-gradient(90deg, rgba(24,33,31,0) 0, rgba(24,33,31,.28) ${w - core}px, rgba(24,33,31,.28) ${w + core}px, rgba(24,33,31,0) 100%)` });
  bl.style.left = `${x * r.width}px`;
  b.textContent = `${Number(v).toFixed(Number(digits))} ${unit}`;
  b.style.left = `${x * r.width}px`;
}
// (on the whole page: the plan and section views' legends are drawn by the workspace)
const bandOff = () => { if (bandAt) { bandAt = null; bandSoon(); } };
document.addEventListener('pointermove', (e) => {
  const el = e.target.closest?.('.legend .lgramp');
  if (!el) { bandOff(); return; }
  const r = el.getBoundingClientRect();
  if (!(r.width > 0)) return; // (a legend not shown)
  bandAt = { key: el.dataset.band, x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), box: el.closest('.legend') };
  bandSoon();
});
document.documentElement.addEventListener('pointerleave', bandOff);
document.addEventListener('wheel', (e) => {
  const el = e.target.closest?.('.legend .lgramp');
  if (!el || el.classList.contains('lgcat')) return;
  e.preventDefault();
  const up = (e.deltaY || e.deltaX) < 0;
  if (e.shiftKey) BAND.f = Math.min(1, Math.max(0, BAND.f + (up ? 0.1 : -0.1)));
  else BAND.w = Math.min(0.5, Math.max(0.005, BAND.w * (up ? 1.25 : 0.8)));
  bandSoon();
}, { passive: false });

// ----- comfort (src/model/comfort.js): on the people, and as a cut's data -----
// The adaptive model (ASHRAE 55) by default, or PMV; PMV's clothing an ensemble of ASHRAE 55's
// (Addendum h) or EnergyPlus's dynamic model, the chair seated people sit on; each model's gradient.
const COMFORT = {
  people: false, signs: true, size: 0.4, model: 'adaptive', clothing: 'dynamic', chair: 'none',
  g: { adaptive: { ramp: 'coolwarm', range: [-5, 5], unit: 'K', digits: 1 }, pmv: { ramp: 'coolwarm', range: [-3, 3], unit: '', digits: 1 },
    // head to ankle: % dissatisfied, 5 % its limit; above it (failing) in the cap's colour
    vgrad: { ramp: 'traffic', range: [0, 5], unit: '%', digits: 1, cap: { ...CAP_DEFAULT, on: true } } },
};
const COMFORT_WORD = { adaptive: 'Adaptive', pmv: 'PMV', vgrad: 'Head to ankle' };
const DEFAULT_WATTS = 120; // W per person where a zone's activity is not known (about 1.15 met)
let comfortCache = null;
// The hour's conditions for comfort: the prevailing mean outdoor temperature (30 days, from the weather
// file), the outdoor air at 6 am (the dynamic clothing model), and each zone's mean radiant temperature
// (EnergyPlus's where the results have it, else its inside faces' by area, else its air's), water
// vapour pressure (its humidity in the results) and metabolic rate (its activity now).
function comfortNow() {
  if (!model || !airflow) return null;
  const day = Number($('day').value), H = airflow.H ?? airflow.hourAt + 0.5;
  const key = `${day}|${H}|${!!results}|${airflow.hourAt}|${weather?.fileName}`;
  if (comfortCache?.key === key && comfortCache.airflow === airflow) return comfortCache;
  const temps = weather ? weather.hours.map((h) => h.t) : null;
  const tpma = temps ? prevailingMean(temps, day) : null, t6 = temps ? temps[hourIndex(day, 6)] : Number($('t-out').value);
  const rm = radiantMeans(model, airflow.conditions.surfaceT || {}), P = airflow.outdoor?.pressure ?? 101325, zones = {}, pres = occPresentNow();
  for (const z of Object.keys(model.zones)) {
    const r = results ? zoneAtTime(results, z, H, P) : null, ta = airflow.conditions.zones?.[z]?.t ?? r?.t ?? 20;
    const tr = r?.mrt ?? rm[z] ?? ta, w = r?.w ?? null;
    const watts = occActNow(z, pres) ?? DEFAULT_WATTS;
    zones[z] = { tr, from: r?.mrt != null ? 'EnergyPlus' : rm[z] != null ? 'its surfaces' : 'its air', pa: w != null ? (P * w) / (0.621945 + w) : null, met: metOf(watts) };
  }
  comfortCache = { key, airflow, tpma, t6, zones };
  return comfortCache;
}
// The clothing's clo before a chair and movement: the ensemble picked, or the dynamic model's today.
const comfortClo = (c) => (COMFORT.clothing === 'dynamic' ? cloDynamic(c.t6) : ENSEMBLES[Number(COMFORT.clothing)]?.[1] ?? 0.61);
// Comfort at air temperature ta (degC) and speed vel (m/s) in a zone: the adaptive model's K from its
// comfort temperature (comfort.js adaptive), or PMV (at met, a person's own activity; else the zone's
// people's); null where unknown (no zone, no weather file).
function comfortValue(kind, ta, vel, zone, seated = false, met = null) {
  const c = comfortNow(), z = c?.zones[zone];
  if (!z || !Number.isFinite(ta)) return null;
  if (kind === 'adaptive') return c.tpma == null ? null : adaptive(operative(ta, z.tr), c.tpma, vel).dev;
  met ??= z.met;
  return pmvPpd({ ta, tr: z.tr, vel, pa: z.pa, met, clo: cloOf(comfortClo(c), { seated, chair: COMFORT.chair, met }) }).pmv;
}
// The same, in words, for the probes.
function comfortText(kind, ta, vel, zone, seated = false) {
  const c = comfortNow(), z = c?.zones[zone];
  if (!z || !Number.isFinite(ta)) return '';
  const to = operative(ta, z.tr), rad = `radiant ${fmt(z.tr, 1)} °C (${z.from})`;
  if (kind === 'adaptive') {
    if (c.tpma == null) return 'Adaptive comfort needs a weather file';
    const a = adaptive(to, c.tpma, vel), sgn = a.dev > 0 ? '+' : '';
    return `${sgn}${fmt(a.dev, 1)} K from ${fmt(a.tcomf, 1)} °C (${a.ok90 ? 'within 90 %' : a.ok80 ? 'within 80 %' : 'outside 80 %'} acceptable${a.applies ? '' : `; prevailing ${fmt(c.tpma, 1)} °C is outside the model's 10 to 33.5 °C`}) | operative ${fmt(to, 1)} °C, ${rad}`;
  }
  const clo = cloOf(comfortClo(c), { seated, chair: COMFORT.chair, met: z.met }), r = pmvPpd({ ta, tr: z.tr, vel, pa: z.pa, met: z.met, clo });
  return `PMV ${r.pmv > 0 ? '+' : ''}${fmt(r.pmv, 2)} | PPD ${fmt(r.ppd, 0)} % | ${fmt(z.met, 1)} met, ${fmt(clo, 2)} clo, ${rad}`;
}

// The people present, each at their comfort: the air's temperature and speed averaged over ASHRAE 55's
// heights for seated or standing, in the zone they are in, by each model (adaptive, PMV, and head to
// ankle where it can be assessed); coloured on a model's gradient, in 3D (Display settings ▸ People ▸ Comfort) and in each
// plan by its own settings (its Layers). Worked out again as the air changes.
let comfortVals = new Map(), comfortTimer = 0, comfortVer = 0; // place key -> { adaptive, pmv, vgrad, ... }
// Head to ankle (ASHRAE 55-2023 5.3.5.4): assessed only where the air is known at all three heights and
// moves no faster than 0.1 m/s on average (above it, elevated air speed, the standard waives it); the
// whole body's sensation, PMV with the air of the two upper heights.
const VGRAD_STILL = 0.1;
function comfortPeople() {
  comfortTimer = 0;
  const vals = new Map(), s = comfortWanted() && occPresent?.size ? roomAirSample() : null;
  if (s) {
    for (const p of occPlacesNow()) {
      if (!occPresent.has(p.key)) continue;
      const H = HEIGHTS[p.seated ? 'seated' : 'standing'], at = [];
      let zone = null;
      for (const h of H) {
        const z = p.z + h;
        if (!s.inside(p.x, p.y, z)) { at.push(null); continue; }
        at.push({ t: s.temperature(p.x, p.y, z), v: Math.hypot(...s.velocity(p.x, p.y, z)) });
        zone ??= s.zoneName(p.x, p.y, z);
      }
      const ok = at.filter(Boolean), n = ok.length;
      if (!n) continue;
      const t = ok.reduce((x, q) => x + q.t, 0) / n, v = ok.reduce((x, q) => x + q.v, 0) / n;
      const met = metOf(wattsOf(p.act));
      const e = { t, v, zone, seated: p.seated, level: occFind(p.name)?.level ?? null, adaptive: comfortValue('adaptive', t, v, zone, p.seated), pmv: comfortValue('pmv', t, v, zone, p.seated, met), vgrad: null, vg: null };
      if (n === 3 && v <= VGRAD_STILL) {
        const ts = comfortValue('pmv', (at[1].t + at[2].t) / 2, (at[1].v + at[2].v) / 2, zone, p.seated, met);
        if (ts !== null) { e.vg = { ...verticalGradient(at[0].t, at[2].t, H[2], ts), ts }; e.vgrad = e.vg.ppd; }
      }
      if (e.adaptive !== null || e.pmv !== null) vals.set(p.key, e);
    }
  }
  comfortVals = vals;
  comfortVer++;
  for (const b of document.querySelectorAll('[data-cf-sync]')) b.disabled = !vals.size; // (Sync: once there are values)
  comfortTint();
  legend();
}
const comfortSoon = () => { if (!comfortTimer) comfortTimer = setTimeout(comfortPeople, 400); };
// Wanted: in 3D, or in a plan with its own comfort on.
// (a plan's own, made on first asking: colour off, signs on, as in 3D)
const planCf = (v) => (v ? v.layers?.cf ?? (v.layers = { ...(v.layers || {}), cf: { on: false, signs: true, size: COMFORT.size, model: COMFORT.model, g: structuredClone(COMFORT.g) } }).cf : null);
// shown at all, in colours or in signs (3D: COMFORT; a plan: its own)
const cfShown = (st) => !!st && (!!st.on || !!st.people || !!st.signs);
function comfortWanted() {
  if (cfShown(COMFORT)) return true;
  try { return namedViews().some((v) => cfShown(planCf(v))); } catch { return false; }
}
// a model's colours for the people with a value in it (64 steps along the range, so few materials;
// a band picked on a legend: white but those in it)
function comfortColours(model, g, band = bandNow(), keep = () => true) {
  const col = new THREE.Color(), out = new Map(), [lo, hi] = g.range;
  const on = band?.on === 'fill' && band.field === model ? band.band : null;
  for (const [k, e] of comfortVals) {
    const val = e[model];
    if (val == null || !keep(e)) continue;
    const q = val < lo || val > hi ? val : lo + (Math.round(((val - lo) / (hi - lo || 1)) * 64) / 64) * (hi - lo);
    colourOf(g, 'linear', q, col);
    if (on) col.lerpColors(new THREE.Color('#FFFFFF'), col.clone(), Math.round(bandWeight(on, val) * 8) / 8);
    out.set(k, `#${col.getHexString()}`);
  }
  return out;
}
let comfortHex = new Map();
function comfortTint() {
  const out = cfShown(COMFORT) ? comfortColours(COMFORT.model, COMFORT.g[COMFORT.model]) : new Map();
  const was = [...comfortHex].join();
  comfortHex = out;
  occView.retint();
  let plans = false;
  try { plans = namedViews().some((v) => cfShown(planCf(v))); } catch { /* before the views */ }
  if ([...out].join() !== was || plans) try { ws.selection(); } catch { /* before the views */ } // the plans' people too
}
occView.tintOf = (key) => (COMFORT.people ? comfortHex.get(key) ?? null : null);
// a plan's people in its own comfort colours (null: its comfort is off), kept until they change
const planHexCache = new Map();
function planComfortHex(v) {
  const cf = planCf(v);
  if (!cfShown(cf)) return null;
  const g = cf.g[cf.model], band = bandNow(), key = `${comfortVer}|${cf.model}|${JSON.stringify(g)}|${band ? JSON.stringify(band) : ''}`;
  let c = planHexCache.get(v.id);
  if (c?.key !== key) planHexCache.set(v.id, (c = { key, hex: comfortColours(cf.model, g, band, (e) => e.level === v.level) }));
  return c.hex;
}
// How uncomfortable each is, for their movements (occupancy3d.js): -1 (cold) to 1 (hot), from nothing
// at half the comfort band (adaptive 1.25 K, of ASHRAE 55's 90 % band of +-2.5 K; PMV 0.25, of its
// comfort zone of +-0.5) to the most at 5 K, or PMV 2.5; still for head to ankle (no hot or cold). **own**
const FEEL = { adaptive: [1.25, 5], pmv: [0.25, 2.5] };
occView.feelOf = (key) => {
  const x = COMFORT.people && FEEL[COMFORT.model] ? comfortVals.get(key)?.[COMFORT.model] : null;
  if (x == null) return 0;
  const [a, b] = FEEL[COMFORT.model], k = Math.min(1, Math.max(0, (Math.abs(x) - a) / (b - a)));
  return Math.sign(x) * k;
};
// The sign over each person's head (thermo.js): a face in five steps, and a thermometer filled by their
// value over the model's range in its legend colour. Adaptive: comfortable within ASHRAE 55's 90 %
// acceptability band (+-2.5 K), hot or cold to its 80 % band (+-3.5 K), the hottest or coldest past it.
// PMV: comfortable within its comfort zone (+-0.5), hot or cold to +-1.5 (where the seven-point scale
// rounds to slightly warm or cool), the hottest or coldest past it (**own** split). None for head to
// ankle. { kind, level, hex } or null.
const SIGN_STEPS = { adaptive: [2.5, 3.5], pmv: [0.5, 1.5] };
function comfortSign(key, model, g, hex) {
  const x = comfortVals.get(key)?.[model], [a, b] = SIGN_STEPS[model] || [];
  if (x == null || a == null || !hex) return null;
  const kind = x > b ? 'hottest' : x > a ? 'hot' : x < -b ? 'coldest' : x < -a ? 'cold' : 'ok';
  return { kind, level: thermoLevel(x, g.range), hex };
}
occView.iconOf = (key) => (COMFORT.signs ? comfortSign(key, COMFORT.model, COMFORT.g[COMFORT.model], comfortHex.get(key)) : null);
occView.signSize = () => COMFORT.size;
// The legend's key of the people's comfort in a model (list: the people it is for).
const COMFORT_TIP = {
  pmv: 'Each person\'s PMV, cold -3 to hot +3; ±0.5 is ASHRAE 55\'s comfort zone',
  vgrad: 'Head to ankle (ASHRAE 55-2023, 5.3.5.4): the percentage dissatisfied by air warmer at the head than at the ankles; above 5 % fails. Not assessed (left uncoloured) where the air moves faster than 0.1 m/s, which the standard waives, or is not known at all three heights',
};
function comfortKey(model, g, list) {
  const c = comfortNow(), cap = g.cap?.on ? (x) => `<i class="capkey" style="background:${x}"></i>` : () => '';
  const stops = [0, 0.25, 0.5, 0.75, 1].map((x) => rampAt(g.ramp, g.flip ? 1 - x : x)), f = (v) => fmt(v, g.digits);
  if (model === 'adaptive' && c && c.tpma == null) return '<span class="muted">Adaptive comfort needs a weather file</span>';
  if (!list.length) return `<span class="muted" title="Comfort is worked out for the people present, in the room air">People: no one present${airflow ? '' : ' (the airflow is off)'}</span>`;
  const tip = model === 'adaptive' ? `Each person: K from the adaptive model's comfort temperature${c ? `, ${fmt(0.31 * c.tpma + 17.8, 1)} °C (prevailing mean outdoor ${fmt(c.tpma, 1)} °C${c.tpma < 10 || c.tpma > 33.5 ? ': outside the 10 to 33.5 °C the model applies to' : ''})` : ''}; within ±3.5 K 80 % acceptable, ±2.5 K 90 %` : COMFORT_TIP[model];
  let tail = '';
  if (model === 'vgrad') {
    const fail = list.filter((e) => e.vg && !e.vg.ok).length, na = list.filter((e) => !e.vg).length;
    tail = ` | ${fail ? `${fail} fail` : 'none fail'}${na ? `, ${na} not assessed` : ''}`;
  }
  return `<span title="${esc(tip)}">${cap(g.cap?.lo)}${bandBar('people', stops, model, g.range, g.flip, g.unit, g.digits)}${cap(g.cap?.hi)}People: ${COMFORT_WORD[model]} ${f(g.range[0])} … ${f(g.range[1])} ${g.unit}${tail}</span>`;
}
// The rows of a model's settings (prefix: cf in 3D's Layers, pcf in a plan's): the model, PMV's
// clothing and chair (3D only: they hold for every view), its gradient, range (Sync) and caps.
const COMFORT_MODEL_TIP = 'Adaptive (ASHRAE 55, section 5.4): how far each person\'s operative temperature (air and mean radiant, averaged) is from the comfort temperature the past month\'s weather gives, 0.31 × its prevailing mean outdoor temperature + 17.8 °C; within ±3.5 K is 80 % acceptable, ±2.5 K 90 %, the warm limits raised by air moving past them (0.6, 0.9, 1.2 m/s: 1.2, 1.8, 2.2 K, above 25 °C). For people who can open windows, doing light work; it applies with a prevailing mean of 10 to 33.5 °C. PMV (Fanger, ISO 7730, as EnergyPlus): the predicted mean vote on the seven-point scale, cold -3 to hot +3, from the air, the radiant temperature, air speed, humidity, activity and clothing; ±0.5 is ASHRAE 55\'s comfort zone. Head to ankle (ASHRAE 55-2023, 5.3.5.4 and Appendix I4): the percentage dissatisfied by the air warmer at the head (1.1 m seated, 1.7 m standing) than at the ankles (0.1 m); it fails above 5 %. The gradient allowed depends on how warm the person feels overall (PMV with the air at the two upper heights): 7.82 − 0.87 (PMV − 1.91)² K/m, about 4.6 K/m when neutral, less when cool. Not assessed where the air moves faster than 0.1 m/s on average (elevated air speed, which the standard waives it for) or is not known at all three heights; meant for under 1.3 met and 0.7 clo, conservative above.';
function comfortRowsHTML(st, p, canSync, plan = false) {
  const g = st.g[st.model], f = (v) => (v === null || v === undefined ? '' : String(+Number(v).toFixed(g.digits)));
  const opt = (list, now) => list.map(([v, l, t]) => `<option value="${v}"${String(v) === String(now) ? ' selected' : ''}${t ? ` title="${esc(t)}"` : ''}>${esc(l)}</option>`).join('');
  const pick = Object.entries(RAMPS).map(([k, r]) => `<button type="button" class="ramppick${k === g.ramp ? ' on' : ''}" data-${p}-ramp="${k}"><i class="rampsw" style="background:${rampCss(k, g.flip)}"></i>${r.name}</button>`).join('');
  let h = `<div class="layrow layitem"><span class="tipped" title="${esc(COMFORT_MODEL_TIP + (plan ? ' PMV\'s clothing and chair are set in the 3D view\'s Display settings ▸ People ▸ Comfort.' : ''))}">Model</span><select class="ddsel" data-${p}="model">${opt([['adaptive', 'Adaptive'], ['pmv', 'PMV'], ['vgrad', 'Head to ankle']], st.model)}</select></div>`;
  if (!plan && st.model !== 'adaptive') {
    h += `<div class="layrow layitem"><span class="tipped" title="What people wear: EnergyPlus's dynamic clothing model (from the outdoor air at 6 am: 1.0 clo in the cold to 0.46 clo at 26 °C and above), or one of ASHRAE 55's typical ensembles (Addendum h to 55-2010, Table 5.2.2.2A). Lowered for movement above 1.2 met (× (0.6 + 0.4/met), to 2.0 met).">Clothing</span><select class="ddsel" data-cf="clothing">${opt([['dynamic', 'By the weather (dynamic)'], ...ENSEMBLES.map(([l, c], i) => [i, `${l} | ${c} clo`])], COMFORT.clothing)}</select></div>`;
    h += `<div class="layrow layitem"><span class="tipped" title="The insulation a chair adds to seated people (Addendum h, Table 5.2.2.2C, for 0.5 to 1.2 clo standing). Cuts take people standing.">Chair</span><select class="ddsel" data-cf="chair">${opt(Object.entries(CHAIRS).map(([k, [l, c]]) => [k, c ? `${l} +${c} clo` : l]), COMFORT.chair)}</select></div>`;
  }
  h += `<div class="layrow layitem"><span class="tipped" title="The colours the people's comfort runs through, low to high. Click the swatch to run it the other way.">Gradient</span><span><details class="dd rampdd"><summary>${RAMPS[g.ramp].name}</summary><div class="ddmenu rampmenu">${pick}</div></details> <button type="button" class="rampsw flipsw" data-${p}-flip style="background:${rampCss(g.ramp, g.flip)}" title="Flip the gradient">⇄</button></span></div>`;
  h += `<div class="layrow layitem"><span class="tipped" title="The values at the two ends of the gradient: type them, or Sync to set them once to the people shown now (${plan ? 'on this plan\'s level' : 'not those a clipping plane takes away'}): ${st.model === 'vgrad' ? 'the lowest to the highest' : 'comfortable (0) kept in the middle, the ends as far from it as the furthest of them, hot or cold'}">Range</span><span><input class="popnum short" data-${p}-end="0" value="${f(g.range[0])}"> – <input class="popnum short" data-${p}-end="1" value="${f(g.range[1])}"> ${g.unit} <button type="button" class="pbtn" data-${p}-sync${canSync ? '' : ' disabled'}>Sync</button></span></div>`;
  h += `<div class="layrow layitem">${capRow(g.cap, p, `data-${p}cap`).replace(/^<span class="popkv">|<\/span>$/g, '')}</div>`;
  if (st.signs) h += `<div class="layrow layitem"><span class="tipped" title="How tall the signs' faces are, in metres in the model${plan ? '' : ' (so they grow as the view comes nearer: zoom in to read the thermometers)'}">Sign size</span><span><input type="range" data-${p}-size min="0.1" max="1.5" step="0.05" value="${st.size ?? 0.4}"> <output class="opv">${fmt(st.size ?? 0.4, 2)} m</output></span></div>`;
  return h;
}
// a change to a model's settings (st: COMFORT or a plan's own), from its rows: whether it was one
function comfortSet(st, p, e) {
  const t = e.target, d = t.dataset, g = st.g[st.model];
  if (d[`${p}Size`] !== undefined) {
    if (e.type === 'click') return false;
    st.size = Number(t.value);
    if (t.nextElementSibling) t.nextElementSibling.textContent = `${fmt(st.size, 2)} m`;
    return 'size';
  }
  if (e.type === 'change') {
    if (d[p] === 'model') st.model = t.value;
    else if (d[p] && p === 'cf') COMFORT[d[p]] = t.value;
    else if (d[`${p}cap`] !== undefined) g.cap = { ...CAP_DEFAULT, ...g.cap, on: t.checked };
    else if (d[`${p}End`] !== undefined) { const v = Number(String(t.value).replace(',', '.')); if (!Number.isFinite(v)) return false; g.range = [...g.range]; g.range[Number(d[`${p}End`])] = v; if (g.range[0] > g.range[1]) g.range.reverse(); }
    else return false;
    return true;
  }
  const b = t.closest(`[data-${p}-ramp], [data-${p}-flip], [data-${p}-sync]`);
  if (!b) return false;
  const bd = b.dataset;
  if (bd[`${p}Ramp`]) g.ramp = bd[`${p}Ramp`];
  else if (`${p}Flip` in bd) g.flip = !g.flip;
  else return 'sync';
  return true;
}
// Sync: a model's range to these people's values. Adaptive and PMV: about comfortable (0) in the
// middle, out to the furthest of them either way (so the hot stay warm-coloured, the cold cool);
// head to ankle: the lowest to the highest.
function comfortSync(st, list) {
  const v = list.map((e) => e[st.model]).filter((x) => x != null);
  if (!v.length) return;
  const lo = Math.min(...v), hi = Math.max(...v), M = Math.max(Math.abs(lo), Math.abs(hi));
  st.g[st.model].range = st.model === 'vgrad' ? niceRange(st.model, lo, hi) : niceRange(st.model, -M, M);
}
// The Comfort settings (Layers): the model, PMV's clothing and chair, and the people's gradient.
function comfortMenu() {
  $('comfort-rows').innerHTML = comfortRowsHTML(COMFORT, 'cf', comfortVals.size > 0);
  $('comfort-rows').hidden = !cfShown(COMFORT);
}
// a setting changed: the people and the cuts showing comfort again
function comfortChanged() {
  comfortCache = null;
  comfortMenu();
  comfortPeople();
  if (view.sections.planes.some((p) => p.air.field === 'adaptive' || p.air.field === 'pmv')) drawSlices(true);
}
$('show-comfort').addEventListener('change', (e) => { COMFORT.people = e.target.checked; comfortChanged(); });
$('show-comfort-signs').addEventListener('change', (e) => { COMFORT.signs = e.target.checked; comfortChanged(); });
setTimeout(comfortMenu); // (signs on from the start: their settings shown)
$('comfort-rows').addEventListener('change', (e) => { const r = comfortSet(COMFORT, 'cf', e); if (r === 'size') view.render(); else if (r) comfortChanged(); });
$('comfort-rows').addEventListener('input', (e) => { if (e.target.matches('[data-cf-size]') && comfortSet(COMFORT, 'cf', e)) view.render(); });
$('comfort-rows').addEventListener('click', (e) => {
  const r = comfortSet(COMFORT, 'cf', e);
  if (!r) return;
  if (r === 'sync') {
    // the people shown: not those a clipping plane takes away (all of them, where it would take every one)
    // (the people seen: not those the clipping planes take away, nor hidden; none seen, the range kept)
    const shown = occView.shownKeys();
    comfortSync(COMFORT, [...comfortVals].filter(([k]) => shown.has(k)).map(([, x]) => x));
  }
  comfortMenu(); comfortTint(); legend();
});
comfortMenu();
// A plan's own comfort (its Layers): off until turned on, then the 3D view's model and gradients
// copied to it, set apart from them; its people those on its level.
const planPeople = (v) => [...comfortVals.values()].filter((e) => e.level === v.level);
const planComfort = {
  rows(v) {
    const cf = planCf(v);
    let h = `<div class="layrow" data-pcf-view="${v.id}"><label class="chk" title="The people on this plan in the colour of their comfort, by this plan's own settings (the 3D view's are its own, in its Display settings ▸ People ▸ Comfort)"><input type="checkbox" data-pcf="on"${cf?.on ? ' checked' : ''}> Colour by comfort</label></div>`
      + `<div class="layrow" data-pcf-view="${v.id}"><label class="chk" title="A sign over each person on this plan, by this plan's own settings: a face for how they feel (the hottest, hot, comfortable, cold, the coldest: past ASHRAE 55's 80 % adaptive band, past its 90 % band, within it; PMV ±1.5 and ±0.5), and beside it a thermometer filled to their comfort (half full: comfortable; full: the end of the range furthest from it) in its colour on the gradient"><input type="checkbox" data-pcf="signs"${cf?.signs ? ' checked' : ''}> Comfort signs</label></div>`;
    if (cfShown(cf)) h += `<div data-pcf-view="${v.id}">${comfortRowsHTML(cf, 'pcf', planPeople(v).length > 0, true)}</div>`;
    return h;
  },
  on(v, e) {
    let cf = planCf(v);
    const k = e.type === 'change' && e.target.dataset.pcf;
    if (k === 'on' || k === 'signs') {
      if (!cf) { cf = { on: false, signs: false, size: COMFORT.size, model: COMFORT.model, g: structuredClone(COMFORT.g) }; v.layers = { ...(v.layers || {}), cf }; }
      cf[k] = e.target.checked;
      if (e.target.checked) comfortPeople(); // (worked out for the plan, if not for 3D)
    } else {
      if (!cf) return false;
      const r = comfortSet(cf, 'pcf', e);
      if (!r) return false;
      if (r === 'sync') comfortSync(cf, planPeople(v));
      if (r === 'size') { try { ws.selection(); } catch { /* before the views */ } return e.type === 'change'; } // (while dragged: drawn, its rows kept)
    }
    planHexCache.delete(v.id);
    try { ws.selection(); } catch { /* before the views */ }
    return true;
  },
  key(v) { const cf = planCf(v); return v && cfShown(cf) ? comfortKey(cf.model, cf.g[cf.model], planPeople(v)) : ''; },
};

// Colour by: each mode's own gradient, kept as it is changed. Categories (type, zone, assembly, face
// material) each take their own colour, spread along the gradient; data (pressure, CO2, occupancy,
// surface temperature) run over a range, with caps below and above it. A range not yet set is synced
// to the first values shown (and holds after; Sync sets it again).
const CB = {
  type: { ramp: 'spectral' },
  zone: { ramp: 'spectral' },
  assembly: { ramp: 'spectral' },
  material: { ramp: 'heat' },
  pressure: { ramp: 'coolwarm', range: null, unit: 'Pa', digits: 1, per: 0.05 },
  co2: { ramp: 'traffic', range: [400, 1600], unit: 'ppm', digits: 0, per: 2 },
  people: { ramp: 'blues', range: null, unit: 'people/m²', digits: 2, per: 0.002 },
  surftemp: { ramp: 'coolwarm', range: null, unit: '°C', digits: 1, per: 0.05 },
};
const PRESSURE_ENDS = [0.5, 1, 2, 3, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100];
// the range Sync gives: the values shown now (every face's), rounded out; pressure even about 0
function cbSynced(mode) {
  const v = view.shownValues();
  if (!v.length) return null;
  const lo = Math.min(...v), hi = Math.max(...v);
  if (mode === 'pressure') { const m = Math.max(0.1, Math.abs(lo), Math.abs(hi)), e = PRESSURE_ENDS.find((x) => x >= m) || Math.ceil(m); return [-e, e]; }
  if (mode === 'surftemp') return surfaceRange(v);
  if (mode === 'people') return [0, Math.max(0.05, Math.ceil(hi * 100) / 100)];
  return niceRange('co2', lo, hi);
}
// The mode picked, its gradient given to the view (and the settings and legend redrawn)
function applyCB() {
  const mode = $('color-by').value, g = CB[mode];
  if (g && 'range' in g && !g.range) g.range = (view.colorBy = mode, cbSynced(mode)); // (synced at once where values are shown)
  view.gradient = g ? { ...g, cap: g.cap && { ...CAP_DEFAULT, ...g.cap } } : null;
  view.setColorBy(mode);
  cbMenu();
  legend();
}
// new values in the mode shown: a range not set yet takes them
view.onValues = (mode) => {
  const g = CB[mode];
  if (g && 'range' in g && !g.range && (g.range = cbSynced(mode))) applyCB();
  else legend();
};
// The settings beside Colour by: the gradient (picked from a list showing each; the swatch flips it),
// and for data its range (typed or dragged; Sync) and caps
function cbMenu() {
  const mode = $('color-by').value, g = CB[mode], dd = $('cb-grp');
  dd.hidden = !g;
  if (!g) return;
  const pick = Object.entries(RAMPS).map(([k, r]) => `<button type="button" class="ramppick${k === g.ramp ? ' on' : ''}" data-cb-ramp="${k}"><i class="rampsw" style="background:${rampCss(k, g.flip)}"></i>${r.name}</button>`).join('');
  const f = (v) => (v === null || v === undefined ? '' : String(+Number(v).toFixed(g.digits)));
  const cats = CATEGORICAL.has(mode);
  let h = `<div class="layrow"><span class="tipped" title="${cats ? 'The colours the categories take, spread evenly along it, first to last as the legend lists them' : 'The colours the values run through, low to high'}. Click the swatch to run it the other way.">Gradient</span><span><details class="dd rampdd"><summary>${RAMPS[g.ramp].name}</summary><div class="ddmenu rampmenu">${pick}</div></details> <button type="button" class="rampsw flipsw" data-cb-flip style="background:${rampCss(g.ramp, g.flip)}" title="Flip the gradient: ${g.flip ? 'as it was' : 'the other way'}">⇄</button></span></div>`;
  if (!cats) {
    h += `<div class="layrow"><span class="tipped" title="The values at the two ends of the gradient: drag them left or right, type them, or Sync to set them once to the lowest and highest shown now, rounded (they then hold as the hour changes)${mode === 'pressure' ? '. Pressure runs on a square-root scale either side of 0.' : ''}">Range</span><span><input class="popnum short" data-cb-end="0" data-per="${g.per}" data-digits="${g.digits}" value="${f(g.range?.[0])}" title="Drag left or right, or type"> – <input class="popnum short" data-cb-end="1" data-per="${g.per}" data-digits="${g.digits}" value="${f(g.range?.[1])}" title="Drag left or right, or type"> <span class="muted">${g.unit}</span> <button type="button" class="pbtn" data-cb-sync title="Set the range to the lowest and highest shown now, once">Sync</button></span></div>`;
    h += `<div class="layrow">${capRow(g.cap, 'cb', 'data-cbcap').replace(/^<span class="popkv">|<\/span>$/g, '')}</div>`;
  }
  $('cb-menu').innerHTML = h;
}
$('color-by').addEventListener('change', applyCB);
$('cb-menu').addEventListener('click', (e) => {
  const g = CB[$('color-by').value], b = e.target.closest('[data-cb-ramp], [data-cb-flip], [data-cb-sync]');
  if (!g || !b) return;
  if (b.dataset.cbRamp) g.ramp = b.dataset.cbRamp;
  else if ('cbFlip' in b.dataset) g.flip = !g.flip;
  else { const r = cbSynced($('color-by').value); if (r) g.range = r; }
  applyCB();
});
$('cb-menu').addEventListener('change', (e) => {
  const g = CB[$('color-by').value], t = e.target;
  if (!g) return;
  if (t.dataset.cbcap !== undefined) { g.cap = { ...CAP_DEFAULT, ...g.cap, on: t.checked }; applyCB(); return; }
  if (t.dataset.cbEnd === undefined) return;
  const v = Number(String(t.value).replace(',', '.'));
  if (Number.isFinite(v)) { g.range = [...(g.range || [v, v])]; g.range[Number(t.dataset.cbEnd)] = v; if (g.range[0] > g.range[1]) g.range.reverse(); }
  applyCB();
});
// a range's end dragged left or right: the colours follow as it moves
$('cb-menu').addEventListener('pointerdown', (e) => {
  const t = e.target.closest('input[data-cb-end]'), g = CB[$('color-by').value];
  if (!t || !g?.range || e.button !== 0) return;
  const x0 = e.clientX, v0 = Number(t.value), per = Number(t.dataset.per), digits = Number(t.dataset.digits), k = Number(t.dataset.cbEnd);
  let moved = false;
  const move = (m) => {
    if (!moved && Math.abs(m.clientX - x0) < 3) return;
    if (!moved) { moved = true; t.blur(); }
    m.preventDefault();
    t.value = String(+(v0 + (m.clientX - x0) * per).toFixed(digits));
    g.range[k] = Number(t.value);
    view.gradient = { ...view.gradient, range: [...g.range] };
    view.setColorBy($('color-by').value);
  };
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); if (moved) { if (g.range[0] > g.range[1]) g.range.reverse(); applyCB(); } };
  addEventListener('pointermove', move); addEventListener('pointerup', up);
});
$('show-shading').addEventListener('change', (e) => view.setShadingVisible(e.target.checked));
// The thickness switch: off, the thin surfaces as modelled; on, the location line chosen.
const wallMode = () => ($('wall-thick').checked ? $('walls').value : 'thin');
$('walls').addEventListener('change', () => view.setWalls(wallMode()));
$('wall-thick').addEventListener('change', () => { $('walls').disabled = !$('wall-thick').checked; $('reveals-row').hidden = $('wall-thick').checked; view.setWalls(wallMode()); });
$('reveals').addEventListener('change', (e) => view.setReveals(e.target.checked));
$('reveals-row').hidden = $('wall-thick').checked;
// Room air from the start: the particles clear and the grid solver begins again from still air.
function restartAir() {
  if (!model) return;
  air.clear();
  startGrid(model);
  if ($('room-air').value !== 'grid') field = null;
  solveAir();
}
$('room-air').addEventListener('change', restartAir);
$('restart-air').addEventListener('click', restartAir);
$('window-depth').addEventListener('change', (e) => view.setWindowDepth(e.target.value));
view.windowDepth = $('window-depth').value;
$('fit').addEventListener('click', () => view.frame());
// Zoom to selected: the selection (a surface, window, zone or clipping plane) framed from where the
// camera looks now; the orbit then turns about it.
$('zoom-sel').addEventListener('click', () => {
  const c = current();
  if (c?.kind === 'plane') {
    const p = c.item, f = frameOf(p);
    if (f) { const o = view.origin, P = (u, w) => f.o.clone().addScaledVector(f.u, u).addScaledVector(f.v, w).toArray().map((x, k) => x + o[k]); return view.zoomTo([{ vertices: [P(p.b[0], p.b[2]), P(p.b[1], p.b[2]), P(p.b[1], p.b[3]), P(p.b[0], p.b[3])] }]); }
  }
  const pts = selectionPoints();
  if (pts.length) view.zoomTo([{ vertices: pts }]);
  else if (view.selectedPolys?.length) view.zoomTo(view.selectedPolys);
  else popMessage('Select something first: a surface, window, zone or clipping plane.');
});
// Everything selected as model points, for the orbit's pivot and Zoom to selected: surfaces, windows,
// zones and roofs by their polygons, free walls by their solids, people, furniture and lights by their
// boundary or box (people and furniture up to 1.8 m, lights up to their ceiling).
function selectionPoints() {
  const names = selection.size ? [...selection] : selected ? [selected] : [], out = [], o = view.origin || [0, 0, 0];
  for (const n of names) {
    const it = occFind(n);
    if (it) {
      const P = occKind(it) === 'crowd' ? loopsOf(it.shape).flat() : occLightBox(it), z1 = occKind(it) === 'light' ? it.ceiling ?? it.z + 3 : it.z + 1.8;
      for (const q of P) out.push([q[0], q[1], it.z], [q[0], q[1], z1]);
      continue;
    }
    const f = view.find(n);
    if (f?.polys?.length) for (const p of f.polys) out.push(...p.vertices);
    else for (const v of f?.tris || []) { const a = v.toArray ? v.toArray() : v; if (a.length === 3) out.push(a.map((x, k) => x + o[k])); }
  }
  return out.filter((p) => p.every(Number.isFinite));
}
view.selectionPoints = selectionPoints;
$('projection').addEventListener('click', (e) => {
  const mode = e.target.dataset?.proj;
  if (!mode) return;
  for (const b of $('projection').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === e.target));
  view.setProjection(mode);
});
// Full screen: the view over the others (the workspace's, as every view's); Esc or the button again leaves it.
$('full').addEventListener('click', () => ws.toggleFull($('view3d')));
// A figure beside a slider can be typed over: a click turns it into a box; Enter or leaving the box
// sets the slider (within its range) as if dragged, Esc cancels. parse(text) gives the slider's value
// or null when the text cannot be read.
function typeable(out, slider, parse) {
  out.classList.add('typeable');
  out.title = 'Click to type a value';
  out.addEventListener('click', () => {
    if (slider.disabled || out.hidden) return;
    const box = document.createElement('input');
    box.className = 'valbox';
    box.value = out.textContent.replace(/\s*\(.*\)$/, '');
    out.hidden = true;
    out.after(box);
    box.focus();
    box.select();
    let done = false;
    const finish = (keep) => {
      if (done) return;
      done = true;
      const v = keep ? parse(box.value.trim()) : null;
      box.remove();
      out.hidden = false;
      if (v === null || !Number.isFinite(v)) return;
      slider.value = Math.min(Number(slider.max), Math.max(Number(slider.min), v));
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    };
    box.addEventListener('keydown', (k) => { if (k.key === 'Enter') finish(true); if (k.key === 'Escape') finish(false); });
    box.addEventListener('blur', () => finish(true));
  });
}
const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAYS_BEFORE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
// A date as "15 Jul", "Jul 15", "15/7" (day/month) or a day of the year.
function parseDay(t) {
  const s = t.toLowerCase();
  if (/^\d+$/.test(s)) return Number(s);
  let m = s.match(/^(\d{1,2})\s*\/\s*(\d{1,2})$/);
  if (m) return DAYS_BEFORE[Number(m[2]) - 1] + Number(m[1]);
  m = s.match(/^(\d{1,2})\s*([a-z]{3})/) || s.match(/^([a-z]{3})[a-z]*\s*(\d{1,2})/);
  if (!m) return null;
  const [day, mon] = /^\d/.test(m[1]) ? [m[1], m[2]] : [m[2], m[1]];
  const i = MONTH_NAMES.indexOf(mon.slice(0, 3));
  return i < 0 ? null : DAYS_BEFORE[i] + Number(day);
}
// A time as "14", "14:37" or "14.5": minutes after midnight, standard time.
const parseHour = (t) => {
  const m = t.trim().match(/^(\d{1,2})(?:[:h.](\d{1,2}))?/);
  if (!m) return null;
  const min = Number(m[1]) * 60 + (m[2] ? (t.includes('.') && !t.includes(':') ? Math.round(Number(`0.${m[2]}`) * 60) : Number(m[2])) : 0);
  if (!(min >= 0 && min < 1440)) return null;
  return interpolating() ? min : Math.floor(min / 60) * 60; // whole hours when not interpolating
};
const parseTimes = (t) => { const m = t.replace(',', '.').match(/[\d.]+/); return m ? Number(m[0]) : null; };
typeable($('day-value'), $('day'), parseDay);
typeable($('when'), $('hour'), parseHour);
typeable($('air-density-value'), $('air-density'), (t) => { const k = parseTimes(t); return k > 0 ? Math.log2(k) : null; });
typeable($('air-speed-value'), $('air-speed'), parseTimes);

// A figure set by dragging its name left or right, as at the foot of the Solar Shading Explorer's views:
// `per` of a unit for each pixel moved, kept within min and max (or wrapped round `wrap`); its value
// typed after a click. The input it drives stays in the page (hidden for numbers) and gets an input
// event as if edited, so everything reading it works as before. A disabled input shows faded.
function scrubbable(name, input, { per = 1, digits = 0, min = -Infinity, max = Infinity, wrap = 0, show = null } = {}) {
  const clamp = (v) => (wrap ? ((v % wrap) + wrap) % wrap : Math.min(max, Math.max(min, v)));
  const set = (v) => {
    const f = 10 ** digits;
    input.value = clamp(Math.round(v * f) / f);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  name.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || input.disabled) return;
    e.preventDefault();
    const x0 = e.clientX, v0 = Number(input.value);
    document.body.classList.add('scrubbing');
    const move = (m) => set(v0 + (m.clientX - x0) * per);
    const up = () => { document.body.classList.remove('scrubbing'); window.removeEventListener('pointermove', move); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
  });
  if (show) {
    // The figure follows the input, whoever sets it (the weather file sets the outdoor conditions).
    const own = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    const refresh = () => { show.textContent = Number(input.value).toFixed(digits); show.parentElement.classList.toggle('off', input.disabled); };
    Object.defineProperty(input, 'value', { get() { return own.get.call(this); }, set(v) { own.set.call(this, v); refresh(); } });
    const ownDisabled = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'disabled') || Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'disabled');
    Object.defineProperty(input, 'disabled', { get() { return ownDisabled.get.call(this); }, set(v) { ownDisabled.set.call(this, v); refresh(); } });
    refresh();
    show.title = 'Click to type a value';
    show.addEventListener('click', () => {
      if (input.disabled) return;
      const box = document.createElement('input');
      box.className = 'valbox';
      box.value = show.textContent;
      show.hidden = true;
      show.after(box);
      box.focus();
      box.select();
      let done = false;
      const finish = (keep) => {
        if (done) return;
        done = true;
        const v = Number(box.value.replace(',', '.').trim());
        box.remove();
        show.hidden = false;
        if (keep && box.value.trim() && Number.isFinite(v)) set(v);
      };
      box.addEventListener('keydown', (k) => { if (k.key === 'Enter') finish(true); if (k.key === 'Escape') finish(false); });
      box.addEventListener('blur', () => finish(true));
    });
  }
}
for (const el of document.querySelectorAll('.barval[data-for]')) {
  const d = el.dataset;
  scrubbable(el.querySelector('.scrub'), $(d.for), { per: Number(d.per), digits: Number(d.digits), min: d.min ? Number(d.min) : -Infinity, max: d.max ? Number(d.max) : Infinity, wrap: Number(d.wrap || 0), show: el.querySelector('.val') });
}
// The sliders' names drag them too: a day for every 4 px, 2 minutes for every 1 px.
for (const [id, per] of [['day', 0.25], ['hour', 2]]) scrubbable($(id).previousElementSibling, $(id), { per, min: Number($(id).min), max: Number($(id).max) });

// Play day: the day's clock runs from From to To at the speed asked (Speed: an hour of the day in an
// hour, down to an hour in a second). At each weather step the conditions change: the weather between
// the weather file's hours (a straight line; the wind as a vector, so it turns the short way), the
// rooms' temperatures and CO2 between the results' hours, the windows as the results or the keyframes
// have them; the network is solved again and the room air takes the new flows.
//
// The simulated room air keeps up one of two ways, chosen by the speed and how fast this computer runs
// the air at the Resolution set (its pace, air seconds a second):
//  - following (the speed within the pace): the air runs in step with the clock, its physics in time
//    with the day;
//  - settling (faster): at each weather step the air runs, as fast as the computer can, until it has
//    settled under the new conditions (the worker's test: its change has stopped falling), then on.
//    The clock slows, smoothly, as it nears a step the air has not settled for, so it never passes
//    one unsettled: the speed asked is played where the computer allows, and the speed played is shown.
// Before the clock starts, the air settles under the first step (Settling). The rooms' averages (their
// temperature and CO2) are the results' throughout, settled or not: settling is the pattern within them.
let stepping = false, gridAirTime = 0, gridPace = null, gridState = null; // the worker's latest: air time, air seconds it can run a second, its settling
let play = null; // while playing: { H (hours since 1 January 00:00), H1, Hfrom, next (the next weather step), regime, air0, H0, warming }
let playAt = null; // the moment the conditions are for while playing: { H, outdoor }
let settleAirTypical = 120; // s of air steps have taken to settle lately (Example 02: 90-190)
const pad2 = (h) => String(h).padStart(2, '0');
// The span of the day played, From to To (hours), named on its menu.
function playSpan() {
  const from = Number($('play-from').value), to = Math.max(from + 1, Number($('play-to').value));
  $('play-span').textContent = `${pad2(from)}:00–${pad2(to)}:00`;
  return [from, to];
}
// Resolution: the room air's cells (Example 02 at 2 s steps: 1 m cells 86x real time, 0.75 m 28x,
// 0.5 m 11x). As the day plays faster than the air's own steps, it is carried in steps of up to 2 s
// (close to its own steps: PLAN.md).
const quality = () => ({ cell: Number($('room-quality').value) || 0.75, cap: Number($('air-step').value) || 2 });
const roomCell = () => quality().cell;
const PLAY_STEPS = [null, 10, 15, 20, 30, 60]; // minutes; null: Auto
const playSpeed = () => 3600 ** (Number($('play-speed').value) / 1000); // seconds of the day a second, asked
const simulating = () => $('room-air').value === 'grid' && !!worker;
// following or settling: following while the speed asked is within the computer's pace
const playRegime = () => (!simulating() ? null : playSpeed() <= 0.8 * (gridPace ?? 1) ? 'follow' : 'settle');
// The weather step (min). Auto: following, the finest; settling, the shortest that lets the air
// settle at the speed asked (its time on screen, at the computer's pace, gives the air it typically
// needs), else the longest.
function playStepMin() {
  const set = PLAY_STEPS[Number($('play-step').value)];
  if (set) return set;
  if (playRegime() !== 'settle') return 10;
  const pace = gridPace ?? 1, k = playSpeed();
  return PLAY_STEPS.slice(1).find((m) => (m * 60 / k) * pace >= settleAirTypical * 1.2) ?? 60;
}
// The fastest the day can play without waiting for the air, at this Resolution and weather step.
function playMax() {
  if (!simulating() || !gridPace) return null;
  return Math.max(gridPace, ((play?.stepMin ?? playStepMin()) * 60 * gridPace) / settleAirTypical);
}
// the speed named as an hour of the day in so long: 1 h in 1 h … 1 h in 1 s
function speedLabel(k) {
  const per = 3600 / k, r = (x) => +x.toFixed(x < 10 ? 1 : 0);
  return `1 h in ${per >= 3599 ? '1 h' : per >= 60 ? `${r(per / 60)} min` : `${r(per)} s`}`;
}
const times = (k) => `${k < 10 ? +k.toFixed(1) : Math.round(k)}×`;
const SPEED_STOPS = [1, 6, 60, 360, 3600].map((k) => (1000 * Math.log(k)) / Math.log(3600));
function playControls() {
  const set = PLAY_STEPS[Number($('play-step').value)];
  $('play-step-value').textContent = set ? `${set} min` : `Auto (${play?.stepMin ?? playStepMin()} min)`;
  const k = playSpeed(), max = playMax();
  $('play-speed-value').textContent = `${speedLabel(k)} (${times(k)})`;
  // the most the day can play at without waiting for the air: estimated once the air has settled
  // under its conditions (how fast it runs, and how much air a step takes)
  const est = simulating() && (!gridState?.settled || !gridPace) ? 'Estimating maximum playback speed for these settings…' : max ? `Estimated maximum playback speed for these settings: about ${times(max)}` : '';
  if ($('play-max').textContent !== est) $('play-max').textContent = est;
}
$('play-speed').addEventListener('input', (e) => {
  // close to a round speed (an hour in an hour, 10 min, 1 min, 10 s, 1 s), it takes it
  const v = Number(e.target.value), near = SPEED_STOPS.find((x) => Math.abs(x - v) < 14);
  if (near !== undefined) e.target.value = String(Math.round(near));
  playControls();
});
$('play-step').addEventListener('input', () => { playControls(); if (play) play.next = Math.min(play.next, Math.floor(play.H * 60 / playStepMin() + 1e-9) * playStepMin() / 60 + playStepMin() / 60); });
// Resolution: the rooms divided again at its cells, and the air started again on them (the two lists,
// in the play menu and on the Run tab, are one setting)
function setQuality(v) {
  $('room-quality').value = v;
  if (!model || !net) return;
  rooms = roomsOf(model);
  air.setGrid(rooms.g, Object.values(model.zones).reduce((sum, z) => sum + z.volume.value, 0));
  restartAir();
  if (play) { play.regime = null; play.warming = true; }
  playControls();
}
$('room-quality').addEventListener('change', (e) => setQuality(e.target.value));
// the air step: the worker told at once, and the pace measured afresh
$('air-step').addEventListener('change', () => { gridPace = null; if (play) play.regime = null; else worker?.postMessage({ type: 'live', mode: 'free', cap: quality().cap, rate: heldRate() }); playControls(); });
// Turbulence: the worker switches at once, and the air settles again under it
const turbulenceOn = () => $('turbulence').value === 'chen';
// A list's recommended choice: "(recommended)" after it while the list is open, not in the closed box.
for (const sel of document.querySelectorAll('select')) {
  const rec = sel.querySelector('option[data-rec]');
  if (!rec) continue;
  const plain = rec.textContent, show = (on) => { rec.textContent = on ? `${plain} (recommended)` : plain; };
  sel.addEventListener('pointerdown', () => show(true));
  sel.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') show(true); });
  for (const ev of ['change', 'blur']) sel.addEventListener(ev, () => show(false));
}
$('run-systemless')?.addEventListener('change', () => { if (!model) return; net = buildNetwork(model, { systemLess: systemLessOn() }); startGrid(model); solveAir(); updateRun(); });
$('turbulence').addEventListener('change', () => { gridPace = null; worker?.postMessage({ type: 'turbulence', on: turbulenceOn() }); if (play) play.regime = null; airCorner(); });
// The held time's speed while its air settles: as fast as the computer can (null), or real time (1);
// settled, it runs in real time.
function heldRate() { return $('held-speed').value === 'real' ? 1 : null; }
const heldLabel = () => (heldRate() ? 'real time' : 'fast');
$('held-speed').addEventListener('change', () => {
  if (!play) worker?.postMessage({ type: 'live', mode: 'free', rate: heldRate() });
  airCorner();
});
playControls();

// The weather at H (hours since 1 January 00:00): the file's hours read at the moments they end,
// values between them in a straight line; the wind as a vector, so it turns the short way, its speed
// in a straight line.
function weatherAtTime(H) {
  const k = Math.floor(H), f = H - k, at = (i) => { const j = ((i % 8760) + 8760) % 8760; return outdoorAt(weather, Math.floor(j / 24) + 1, (j % 24) + 1); };
  const a = at(k - 1), b = at(k), mix = (x, y) => x + (y - x) * f, R = Math.PI / 180;
  const u = mix(a.windSpeed * Math.sin(a.windDirection * R), b.windSpeed * Math.sin(b.windDirection * R));
  const v = mix(a.windSpeed * Math.cos(a.windDirection * R), b.windSpeed * Math.cos(b.windDirection * R));
  const dir = Math.hypot(u, v) > 1e-6 ? ((Math.atan2(u, v) / R) + 360) % 360 : a.windDirection;
  return { t: mix(a.t, b.t), w: mix(a.w, b.w), pressure: mix(a.pressure, b.pressure), windSpeed: mix(a.windSpeed, b.windSpeed), windDirection: dir };
}
// whether the air has settled under the conditions of the step now (a report of the worker's since)
const airSettled = () => !!(gridState?.at > play?.stepAt && gridState.settled);
function setPlaying(on) {
  if (play) cancelAnimationFrame(play.raf);
  const was = !!play;
  play = null; playAt = null;
  $('play').classList.toggle('on', on);
  $('play').textContent = on ? '❚❚ Pause' : '▶ Play day';
  if (!on) {
    worker?.postMessage({ type: 'live', mode: 'free', rate: heldRate() });
    $('play-status').textContent = '';
    if (was) applyHour(); // the hour as picked, whole
    return;
  }
  const [from, to] = playSpan(), D = (Number($('day').value) - 1) * 24, start = clockMin() / 60;
  // from the hour shown, unless it is outside the span or Play from beginning is on
  const h0 = !$('play-start').checked && start >= from && start < to ? start : from;
  play = { H: D + h0, H1: D + to, Hfrom: D + from, next: D + h0, regime: null, air0: gridAirTime, H0: D + h0, last: performance.now(), warming: simulating(), shown: 0 };
  playStep();
  play.raf = requestAnimationFrame(playFrame);
}
function playFrame(now) {
  const P = play;
  if (!P) return;
  const dt = Math.min(1, Math.max(0, (now - P.last) / 1000)); // a pause (a hidden tab) does not jump the day
  P.last = now;
  const sim = simulating();
  // first, the air settles under the step (Settling: at the start, or on air started again), as fast as it can
  if (P.warming && sim && P.warmWorker !== worker) { worker.postMessage({ type: 'live', mode: 'settle', cap: quality().cap }); P.warmWorker = worker; }
  if (P.warming && (!sim || airSettled())) { P.warming = false; P.regime = null; }
  let rate = P.warming ? 0 : playSpeed(); // seconds of the day a second
  // settling: slower as the clock nears a step the air has not settled for, never past it
  if (!P.warming && sim && playRegime() === 'settle' && !airSettled()) {
    const leftDay = (P.next - P.H) * 3600, airLeft = Math.max(SAMPLE_AIR, settleAirTypical - (gridState?.settling ?? 0));
    rate = Math.min(rate, Math.max(0, leftDay / (airLeft / (gridPace ?? 1))));
    if (P.H + (dt * rate) / 3600 >= P.next) rate = 0;
  }
  P.H += (dt * rate) / 3600;
  P.rate = rate;
  if (P.H >= P.H1) {
    if (!$('play-loop').checked) { setPlaying(false); return; }
    P.H = P.Hfrom; P.next = P.Hfrom; P.regime = null;
  }
  if (P.H >= P.next - 1e-9) playStep();
  // the room air: the worker told how to keep up, and how much of the day has passed
  if (sim && !P.warming) {
    const regime = playRegime();
    if (regime !== P.regime) {
      P.regime = regime;
      worker.postMessage({ type: 'live', mode: regime, cap: quality().cap });
      if (regime === 'follow') { P.air0 = gridAirTime; P.H0 = P.H; }
    }
    if (regime === 'follow') worker.postMessage({ type: 'target', air: P.air0 + (P.H - P.H0) * 3600 });
  }
  // the speed played, over the last few seconds
  (P.track ||= []).push([now, P.H]);
  while (P.track.length > 2 && now - P.track[0][0] > 5000) P.track.shift();
  const [w0, h0] = P.track[0];
  P.played = now - w0 > 1000 ? ((P.H - h0) * 3600) / ((now - w0) / 1000) : null;
  playClock(P.H);
  airCorner();
  sky.setTime(Math.floor(P.H / 24) + 1, P.H - Math.floor(P.H / 24) * 24); // the sun to the minute
  playStatus();
  P.raf = requestAnimationFrame(playFrame);
}
const SAMPLE_AIR = 10; // s of air the worker measures the air's change over
// A weather step: the conditions at its moment, as if the time were picked by hand.
function playStep() {
  const P = play;
  // the air the step before took to settle, for the steps to come
  if (P.stepAt && gridState?.settled && gridState.at > P.stepAt && !gridState.still) settleAirTypical = settleAirTypical * 0.7 + Math.min(300, P.settledAir ?? gridState.settling) * 0.3;
  P.settledAir = null;
  P.stepMin = playStepMin();
  const stepH = P.stepMin / 60, Hs = Math.floor(P.H / stepH + 1e-9) * stepH;
  P.next = Hs + stepH;
  P.stepAt = performance.now();
  const day = Math.floor(Hs / 24) + 1, hour = Math.floor(Hs - (day - 1) * 24);
  stepping = true;
  $('day').value = day; $('hour').value = Math.round((Hs - (day - 1) * 24) * 60);
  stepping = false;
  $('day-value').textContent = dateOf(day).label;
  followWinKeys(Math.floor(Hs));
  updateRun();
  playAt = { H: Hs, outdoor: weather ? weatherAtTime(Hs) : null };
  if (playAt.outdoor) {
    weatherHour = playAt.outdoor;
    $('t-out').value = +playAt.outdoor.t.toFixed(2);
    $('wind').value = +playAt.outdoor.windSpeed.toFixed(2);
    $('wind-dir').value = Math.round(playAt.outdoor.windDirection);
  }
  solveAir();
  drawRose();
  if (model) showInfo(current());
}
// The day's clock, to the minute.
function playClock(H) {
  const m = Math.floor((H - Math.floor(H)) * 60), h = Math.floor(H) % 24;
  $('when').textContent = `${pad2(h)}:${pad2(m)}`;
}
// How the day is playing, beside the play button: Settling before it starts; the speed asked, and the
// speed played where waiting for the air holds it back.
function playStatus() {
  const P = play, k = playSpeed();
  let text, tip = `${speedLabel(k)} asked; weather step ${P.stepMin} min${PLAY_STEPS[Number($('play-step').value)] ? '' : ' (Auto)'}.`;
  if (P.warming) { text = 'Settling'; tip += ' The room air is settling under the first step before the clock starts.'; }
  else if (!simulating()) { text = times(k); tip += ' Ideal flow keeps up at any speed: it has no time of its own (no buoyancy or momentum).'; }
  else {
    const regime = playRegime(), played = P.played;
    text = played !== null && played < 0.9 * k ? `${times(played)} of ${times(k)}` : times(k);
    tip += regime === 'follow'
      ? ' The room air runs in step with the day: its physics in time with it.'
      : ` At each weather step the room air settles under the new conditions as fast as the computer can (about ${gridPace ? Math.round(gridPace) : '?'} s of air a second at this Resolution); the clock slows where it must so as not to pass a step before its air has settled (lately ${Math.round(settleAirTypical)} s of air a step).`;
    if (played !== null && played < 0.9 * k) tip += ` Playing at about ${times(played)}: faster than this, the air could not settle at each step. A coarser Resolution, or a longer weather step, plays faster.`;
  }
  if ($('play-status').textContent !== text) $('play-status').textContent = text;
  $('play-status').title = tip;
}

// ---------- window keyframes (occupancy.js setWinKey...; PLAN.md, Window keyframes) ----------
// Each window's opening kept at an hour of the year: ◆ Keyframe (Windows and doors: every window), the
// calendar's Keyframe with Windows ticked (the zones' windows), a zone's Ventilation (its windows) or a
// window's pop-up (the windows selected). From its hour each window opens to at least its keyframe's
// until its next; its zone's venting may open it further and lets it back (airflow-network.js
// windowKeyframes). A window set by hand holds until the hour reaches its next keyframe (wkShown), unless
// kept as one.
let wkShown = {};
const wkOn = () => !!occ.keys?.some((k) => k.wins);
const wkZoneOf = (n) => net?.links.find((l) => l.name === n)?.from ?? null;
// a window's keyframe at hour h of the year ({ k, amount }), or null
function wkAt(name, h = nowH()) { const z = wkZoneOf(name); return z ? winKeyAt(occ, z, name, h) : null; }
// the windows (not doors) a keyframe can hold, of those named
const wkLinks = (names) => (net?.links || []).filter((l) => !l.door && l.control === 'zone' && l.type !== 'crack' && (!names || names.includes(l.name)));
// the doors a keyframe can hold (their own layer), of those named
const dkLinks = (names) => (net?.links || []).filter((l) => l.door && l.type !== 'crack' && (!names || names.includes(l.name)));
// a window's (or door's) opening now, a share of fully open
const wkNow = (l) => { const mx = maxFactorOf(l), f = airflow?.conditions?.open?.[l.name] ?? 0; return mx > 0 ? Math.min(1, f / mx) : 0; };
// Windows (which: 'win'), doors ('door') or both ('both') keyframed at the hour shown to their openings
// now, the doors in keyframes of their own: one undo step. Returns how many.
function wkKey(names, what = '', which = 'win') {
  if (VIEW_ONLY && which !== 'door') return rerunRefused() || 0; // (windows keyframed: EnergyPlus's; doors are live)
  const H = nowH(), ls = [...(which !== 'door' ? wkLinks(names) : []), ...(which !== 'win' ? dkLinks(names) : [])];
  const word0 = which === 'door' ? 'doors' : which === 'both' ? 'windows or doors' : 'windows';
  if (!ls.length) { popMessage(`No ${word0} to keyframe here.`, true); return 0; }
  const by = {};
  for (const l of ls) ((by[l.from] ||= [{}, {}])[l.door ? 1 : 0])[l.name] = +wkNow(l).toFixed(3);
  const nd = ls.filter((l) => l.door).length, nw = ls.length - nd;
  const word = what || (ls.length === 1 ? ls[0].name : [nw ? `${nw} window${nw === 1 ? '' : 's'}` : '', nd ? `${nd} door${nd === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and '));
  occCommit(`${word} keyframed at ${kfWhen(H)}`, () => {
    for (const [z, [w, d]] of Object.entries(by)) { if (Object.keys(w).length) setWinKey(occ, z, H, w); if (Object.keys(d).length) setWinKey(occ, z, H, d, true); }
  });
  wkSync(H);
  popMessage(`${word} keyframed at ${kfWhen(H)}.`);
  kcalRender(); showKeyframes(); showInfo(current());
  return ls.length;
}
// the windows taken as at their keyframes at hour h
function wkSync(h = nowH()) { wkShown = {}; for (const l of [...wkLinks(), ...dkLinks()]) { const k = wkAt(l.name, h); if (k) wkShown[l.name] = k.k.id; } }
// The hour moved: a window reaching another of its keyframes lets go of what was set by hand.
function followWinKeys(h) {
  if (!wkOn()) return;
  for (const l of [...wkLinks(), ...dkLinks()]) {
    const k = wkAt(l.name, h);
    if (!k || wkShown[l.name] === k.k.id) continue;
    wkShown[l.name] = k.k.id;
    windowSet.delete(l.name); amountSet.delete(l.name);
  }
}
// every keyframed window's opening through the year (for EnergyPlus), or null
const wkHours = () => (wkOn() ? winKeyHours(occ, wkZoneOf) : null);
// The Windows and doors ◆ Keyframe: every window as it is now, at this hour
function showKeyframes() {
  $('keyframe').disabled = !model;
  const n = [...wkLinks(), ...dkLinks()].filter((l) => { const k = wkAt(l.name); return k && k.k.h === nowH(); }).length;
  $('keyframe').textContent = n ? '◆ Keyframed' : '◆ Keyframe';
}
$('keyframe').addEventListener('click', () => wkKey(null, 'Every window and door', 'both'));

let edits = 0;
// Moves to the hour starting at h (0 to 23), as the Time slider would.
function setHour(h) {
  stepping = true;
  $('hour').value = h * 60;
  $('hour').dispatchEvent(new Event('input', { bubbles: true }));
  stepping = false;
}
$('play').addEventListener('click', () => setPlaying(!play));
$('day').addEventListener('input', () => { if (!stepping && play) setPlaying(false); }); // another day ends the day played
// Skips the day played to moment H, kept within its span (From to To): the conditions there at once.
function skipTo(H) {
  const P = play;
  if (!P) return;
  H = Math.min(P.H1 - 1 / 600, Math.max(P.Hfrom, H));
  if (Math.abs(H - P.H) < 1 / 3600) { $('hour').value = Math.round((P.H - Math.floor(P.H / 24) * 24) * 60); return; }
  P.H = H; P.next = H; P.track = []; P.played = null;
  if (P.regime === 'follow') { P.air0 = gridAirTime; P.H0 = H; worker?.postMessage({ type: 'target', air: P.air0 }); }
  playStep();
  playClock(P.H);
  $('hour').value = Math.round((P.H - Math.floor(P.H / 24) * 24) * 60);
  sky.setTime(Math.floor(P.H / 24) + 1, P.H - Math.floor(P.H / 24) * 24);
}
for (const id of ['play-from', 'play-to']) $(id).addEventListener('input', playSpan);
playSpan();

// The settings bar folds to one line; the view takes the height left under it.
// The top menu's tabs: one panel at a time; the one last used comes back.
// (on a phone, viewonly.js: the settings folded to one line as a model is read, for the view to have
// the screen)
function ribbon(k, auto = false) {
  for (const b of document.querySelectorAll('.ribtabs [data-rib]')) b.setAttribute('aria-selected', String(b.dataset.rib === k));
  for (const p of document.querySelectorAll('.calcbar .ribbon')) p.hidden = p.dataset.panel !== k;
  document.body.classList.remove('bartucked');
  try { localStorage.setItem('natvent-ribbon', k); } catch { /* not kept */ }
  if (PHONE && auto) tuck(true);
}
for (const b of document.querySelectorAll('.ribtabs [data-rib]')) b.addEventListener('click', () => ribbon(b.dataset.rib));
// The tabs put in another order by sliding one along the row (it follows the pointer, the others
// step aside as it passes their middle); the order kept.
{
  const bar = document.querySelector('.ribtabs'), tabs = () => [...bar.querySelectorAll('[data-rib]')];
  try { const order = JSON.parse(localStorage.getItem('nvv.ribtabs') || 'null'); if (Array.isArray(order)) for (const k of order) { const b = bar.querySelector(`[data-rib="${k}"]`); if (b) bar.appendChild(b); } } catch { /* not kept */ }
  let drag = null, slid = false;
  bar.addEventListener('click', (e) => { if (slid) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  for (const b of tabs()) {
    b.title += ' (drag it along to put the tabs in another order)';
    b.addEventListener('pointerdown', (e) => { if (e.button === 0) drag = { b, x0: e.clientX, left0: b.getBoundingClientRect().left, moving: false, id: e.pointerId }; });
  }
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    const { b } = drag;
    if (!drag.moving) {
      if (Math.abs(e.clientX - drag.x0) < 5) return;
      drag.moving = true; b.classList.add('ribdrag'); try { b.setPointerCapture(drag.id); } catch { /* (no such pointer) */ }
    }
    // past a neighbour's middle: it steps aside
    const at = b.getBoundingClientRect().left - (Number(b.style.getPropertyValue('--dx')) || 0), x = drag.left0 + e.clientX - drag.x0;
    for (const o of tabs()) {
      if (o === b) continue;
      const r = o.getBoundingClientRect(), mid = r.left + r.width / 2;
      if (r.left < at && x < mid) { bar.insertBefore(b, o); break; }
      if (r.left > at && x + b.offsetWidth > mid) { bar.insertBefore(b, o.nextSibling); }
    }
    const now = b.getBoundingClientRect().left - (Number(b.style.getPropertyValue('--dx')) || 0);
    b.style.setProperty('--dx', String(x - now));
    b.style.transform = `translateX(${x - now}px)`;
  });
  const drop = () => {
    if (!drag) return;
    const { b, moving } = drag;
    drag = null;
    if (!moving) return;
    b.classList.remove('ribdrag'); b.style.transform = ''; b.style.removeProperty('--dx');
    // (the click that ends the slide does not open the tab)
    slid = true; setTimeout(() => { slid = false; }, 0);
    try { localStorage.setItem('nvv.ribtabs', JSON.stringify(tabs().map((x) => x.dataset.rib))); } catch { /* not kept */ }
  };
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);
}
try { const k = localStorage.getItem('natvent-ribbon'); if (k && document.querySelector(`.ribtabs [data-rib="${k}"]`)) ribbon(k); } catch { /* not kept */ }
function tuck(on = !document.body.classList.contains('bartucked')) {
  document.body.classList.toggle('bartucked', on);
  $('tuck').textContent = on ? '▾' : '▴';
  $('tuck').title = on ? 'Show all the settings' : 'Fold the settings to one line';
  dispatchEvent(new Event('resize')); // the views take the height it frees or needs (workspace.js sizes their rows)
}
$('tuck').addEventListener('click', () => tuck());
new ResizeObserver(() => document.documentElement.style.setProperty('--cbh', `${$('drop').offsetHeight}px`)).observe($('drop'));
// A menu in a view's bar closes on a click anywhere outside it.
document.addEventListener('pointerdown', (e) => {
  for (const d of document.querySelectorAll('details.dd[open], details.kflay[open]')) if (!d.contains(e.target) && !d.classList.contains('keep')) d.open = false;
});

// The model's details below the view: summary, checks, zones, surfaces and constructions.
function fillDetails(m) {
  const zones = Object.values(m.zones);
  const windows = Object.values(m.windows);
  const ventilated = zones.filter((z) => z.ventilation);
  const floorArea = zones.reduce((s, z) => s + z.floorArea.value, 0);
  $('summary').innerHTML = [
    ['EnergyPlus', m.source.energyPlusVersion || '?'],
    ['Zones', zones.length],
    ['Floor area', `${fmt(floorArea, 0)} m²`],
    ['Windows', windows.length],
    ['Naturally ventilated zones', ventilated.length],
    ['Shading surfaces', m.shading.length],
    ['Timesteps per hour', m.site.timestepsPerHour ?? '?'],
  ].map(([k, v]) => `<span>${k} <b>${esc(v)}</b></span>`).join('');

  const order = { error: 0, warning: 1, info: 2 };
  const checks = [...m.checks].sort((a, b) => order[a.level] - order[b.level]);
  // Each check links to the first surface or window it names (else its zone) in the 3D view.
  const target = (c) => c.objects.find((n) => m.surfaces[n] || m.windows[n]) || c.objects.find((n) => m.zones[n]);
  $('checks').innerHTML = checks.length
    ? checks.map((c) => `<li class="${c.level}"><span class="level">${c.level}</span> ${esc(c.message)}`
      + (target(c) ? ` <button class="object" data-name="${esc(target(c))}">Show in 3D</button>` : '') + '</li>').join('')
    : '<li class="info"><span class="level">OK</span> No problems found.</li>';

  $('zones').innerHTML = `<tr>
      <th>Zone</th><th>Floor area<br>m²</th><th>Volume<br>m³</th><th>Height<br>m</th><th>Windows</th><th>Glazing<br>m²</th>
      <th>Operable<br>fraction</th><th>Opens above<br>°C</th><th>People<br>per m²</th><th>Activity<br>W/person</th>
      <th>Lighting<br>W/m²</th><th>Equipment<br>W/m²</th><th>Infiltration<br>ach</th></tr>`
    + zones.map((z) => `<tr>
      <td>${esc(z.name)}</td>${cell(z.floorArea, 1)}${cell(z.volume, 0)}<td>${fmt(z.height, 2)}</td>
      <td>${z.windows.length}</td><td>${z.windows.length ? fmt(z.glazingArea, 1) : '–'}</td>
      ${cell(z.ventilation?.operableFraction, 2)}${cell(z.ventilation?.controls.minIndoorTemperature, 0)}
      ${cell(z.people?.density, 4)}${cell(z.people?.activityLevel, 1)}
      ${cell(z.lights?.powerDensity, 2)}${cell(z.equipment?.powerDensity, 2)}
      ${z.infiltration ? `<td title="${esc(`${z.infiltration.method}, ZoneInfiltration:DesignFlowRate "${z.infiltration.name}"`)}">${fmt(z.infiltration.airChangesPerHour, 3)}</td>` : '<td class="muted">–</td>'}
    </tr>`).join('');

  const byType = {};
  for (const s of Object.values(m.surfaces)) {
    const t = (byType[s.csType] ||= { count: 0, area: 0, constructions: new Set() });
    t.count++; t.area += s.area; t.constructions.add(s.construction.replace(/_FLIPPED$/, ''));
  }
  const glazing = windows.reduce((s, w) => s + w.area, 0);
  $('surfaces').innerHTML = '<tr><th>Type</th><th>Surfaces</th><th>Area m²</th><th>Constructions</th></tr>'
    + Object.entries(byType).sort((a, b) => b[1].area - a[1].area).map(([t, v]) =>
      `<tr><td>${esc(t)}</td><td>${v.count}</td><td>${fmt(v.area, 0)}</td><td>${esc([...v.constructions].join(', '))}</td></tr>`).join('')
    + `<tr><td>Glazing</td><td>${windows.length}</td><td>${fmt(glazing, 0)}</td><td>${esc([...new Set(windows.map((w) => w.construction))].join(', '))}</td></tr>`;

  const uses = {};
  for (const s of [...Object.values(m.surfaces), ...windows]) uses[s.construction] = (uses[s.construction] || 0) + 1;
  $('constructions').innerHTML = '<tr><th>Construction</th><th>Layers</th><th>Thickness<br>m</th><th>R<br>m²·K/W</th><th>Heat capacity<br>kJ/m²·K</th><th>U-factor<br>W/m²·K</th><th>Used by</th></tr>'
    + Object.values(m.constructions).filter((c) => !c.name.endsWith('_FLIPPED')).map((c) => `<tr>
      <td>${esc(c.name)}</td><td>${c.layers.length}</td><td>${c.thickness ? fmt(c.thickness, 3) : '<span class="muted">–</span>'}</td>
      <td>${c.R === null ? '<span class="muted">–</span>' : fmt(c.R, 2)}</td>
      <td>${c.C === null ? '<span class="muted">–</span>' : fmt(c.C / 1000, 0)}</td>
      <td>${c.uFactor === undefined ? '<span class="muted">–</span>' : fmt(c.uFactor, 3)}</td>
      <td>${(uses[c.name] || 0) + (uses[c.name + '_FLIPPED'] || 0)}</td></tr>`).join('');
}

function render(m) {
  looseViews = { views: [] };
  impNames = [];
  queueMicrotask(() => { ensureLevelPlans(); vbar.render(); levelEdits.select(null); });
  fillDetails(m);
  winEdit.stop();
  undoStack.length = 0; redoStack.length = 0; modelEdited = false; runBase = modelPrint(); lastRerun = 0; lastRun.week = lastRun.year = 0; axisCache = null; schedCache.clear();
  edits = 0;
  wkShown = {};
  $('lib-open').disabled = false;
  renderLibrary();
  $('results').hidden = false;
  view.resize();
  view.setModel(m, { doors: interiorDoors(m), walls: wallMode() });
  ws.reset(); // a new model: the 3D view alone again
  hover.clear();
  net = buildNetwork(m, { systemLess: systemLessOn() });
  rooms = roomsOf(m);
  field = null;
  startGrid(m);
  $('restart-air').disabled = false;
  updateRun();
  air.setGrid(rooms.g, Object.values(m.zones).reduce((s, z) => s + z.volume.value, 0));
  occ = { ...newOccupancy(), lib: occ.lib }; occCache.clear(); occLit = null; kfShown = {}; kcal.sel = new Set(); kcal.day = null; // another model: the library kept
  const saved = m.epjson[POPULATE_TYPE]?.Populate; // its people, furniture and lights, if it keeps them
  if (saved) {
    for (const k of ['crowds', 'lights', 'furniture']) occ[k] = occClone(saved[k] || []);
    occ.configs = occClone(saved.configs || []); occ.zoneCfg = occClone(saved.zoneCfg || {}); occ.keys = occClone(saved.keys || []);
    for (const p of saved.lib || []) if (!presetOf(occ, p.id)) occ.lib.push(occClone(p)); // (its library items of its own: e.g. a desk for typing)
    for (const it of [...occ.lights, ...occ.furniture]) {
      const b = it.box;
      if (!it.confine?.shape && !it.confine?.zones?.length && b.bw > 0 && b.bh > 0) it.confine = { ...(it.confine || {}), shape: { kind: 'rect', c: [...b.c], u: [...b.u], hw: b.bw / 2, hh: b.bh / 2 } };
      if ('seats' in it) it.seed ??= it.id;
    }
    queueMicrotask(() => { for (const L of occ.lights) if (!L.zone) { const z = occParentZone(L); if (z) L.zone = z; } }); // (once the floors can be read)
    occ.next = Math.max(saved.next || 1, ...['crowds', 'lights', 'furniture', 'configs', 'keys'].flatMap((k) => occ[k].map((x) => x.id + 1)));
    delete m.epjson[POPULATE_TYPE];
  }
  occView.update(occ, occFigures, null);
  $('results-file').value = '';
  windowSet.clear(); roomSet.clear(); sashSet.clear(); amountSet.clear();
  const a = ((footprintAxis(m).azimuth - m.site.northAxis) * Math.PI) / 180;
  view.longAxis = Math.atan2(Math.cos(a), Math.sin(a)); // the footprint's long side, from model x
  view.cube.setNorth(m.site.northAxis, buildingNorth(m)); // (true north: the north axis anticlockwise from the model's +y, which EnergyPlus turns clockwise from it)
  view.frame(); // framed again now its norths are known: from the south-west of the building's north
  sky.turned = null;
  setResults(null); // results belong to the previous model; this also solves the network
  queueMicrotask(airCorner);
  if ($('show-air').checked) air.play();
  applyCB(); // (Colour by, with its gradient)
  view.setShadingVisible($('show-shading').checked);
  view.select(null);
  legend();
}

// A door's name: one the tool adds (…:door) or one of the model's own.
function isDoor(n) { return n.endsWith(':door') || !!model?.doors?.[n]; }
// ---------- editing the model ----------
// Each edit changes the .epJSON (src/model/edit.js); the model is read again from it and everything
// drawn and solved is rebuilt, keeping the camera, the cuts, the selection and the results (which
// are then stale: their room temperatures were recorded for the model as it was).
const undoStack = [], redoStack = [];
// modelEdited: the model differs from the one the results were run with (runBase, its print): undone
// back to it, or changed back by hand (an assembly changed and changed back), it no longer does.
let modelEdited = false, runBase = '', lastRerun = 0;
// (its print: keys in order and empty types left out, as an undone edit may leave them reordered or empty)
function modelPrint() {
  const canon = (v) => {
    if (Array.isArray(v)) return v.map(canon);
    if (!v || typeof v !== 'object') return v;
    const o = {};
    for (const k of Object.keys(v).sort()) o[k] = canon(v[k]);
    return o;
  };
  const ep = model?.epjson || {}, s = JSON.stringify(Object.keys(ep).sort().filter((t) => !(ep[t] && typeof ep[t] === 'object' && !Array.isArray(ep[t]) && !Object.keys(ep[t]).length)).map((t) => [t, canon(ep[t])]));
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return `${s.length}:${(h >>> 0).toString(36)}`;
}
// geometry: the edit moves or resizes something, so the room air's cells are laid out again (about a
// second for Example_02); settings and assemblies keep them.
function applyEdit(change, what, { geometry = false } = {}) {
  if (!model) return false;
  if (VIEW_ONLY) return rerunRefused();
  let e;
  try { e = edit(model.epjson, (tx) => change(tx, model)); } catch (err) { popMessage(err.message); return false; }
  if (!e.changed) return false;
  undoStack.push({ ...e, what, geometry });
  if (undoStack.length > 100) undoStack.shift();
  redoStack.length = 0;
  refreshModel(geometry);
  return true;
}
// ---------- the Window tool: a window put on a wall where the pointer is, in 3D or in a plan ----------
let placing = null, offer3d = null, offerMesh = null;
// What a window on wall `wall` at model point p would be: { wall, r (its rectangle in the wall's frame),
// ends (its two jambs at the sill, model points), problem }. Sized as the wall's other windows (else the
// zone's, else 1200 x 1500 mm), its sill 900 mm above the wall's foot; centred on the pointer, snapped
// to the wall's middle within 150 mm, else to 50 mm along it.
// The Door tool's offer is the same, a door: DOOR's size standing on the wall's foot; on a massing's wall,
// the face it is on and how far along it (massing: { zone, face, u }), tried on a copy to see it is made.
function offerAt(wall, p, kind = placing) {
  const s = model?.surfaces[wall], ext = s && wallExtent(model, wall), door = kind === 'door';
  if (!ext) return null;
  const mt = massing && massingTarget({ kind: 'surface', item: s });
  let w, h, sill;
  const T = OPEN_TYPES.find((x) => x.id === openActive[door ? 'door' : 'window']) || OPEN_TYPES.find((x) => x.cat === (door ? 'door' : 'window'));
  if (door) { w = T.w; sill = DOOR.sill; h = Math.min(T.h, ext.z1 - ext.z0 - sill - 0.05); }
  else { w = T.w; h = T.h; sill = T.sill; }
  const f = ext.frame, at = p[0] * f.right[0] + p[1] * f.right[1];
  // snapped within 150 mm to the wall's middle, or to the middle of either face of the wall as drawn
  // (its thickness), or to stand clear of either face's ends; else to 50 mm
  const snaps = [(ext.s0 + ext.s1) / 2, ...faceSnaps(wall, f, w)].map((x) => [x, Math.abs(x - at)]).filter(([, d]) => d < 0.15).sort((a, b) => a[1] - b[1]);
  const c = snaps.length ? snaps[0][0] : Math.round(at / 0.05) * 0.05;
  const r = { s0: c - w / 2, s1: c + w / 2, z0: ext.z0 + sill, z1: ext.z0 + sill + h };
  const P = (ss, z) => [f.right[0] * ss + f.out[0] * f.plane, f.right[1] * ss + f.out[1] * f.plane, z];
  let problem = openingProblem(model, wall, r, door ? 'Door' : 'Window'), onMassing = null;
  if (massing) {
    if (!mt || !Number.isInteger(mt.face)) problem ||= door ? 'Doors go in walls.' : 'Windows go in walls.';
    else if (!door && s.boundary === 'Surface') problem ||= 'Windows go in outside walls.';
    else {
      onMassing = { zone: mt.zone, face: mt.face, u: alongFace(mt, P(c, 0)), w, h, sill };
      // tried on a copy: made there, or not
      if (!problem) {
        const trial = structuredClone(massing), d = door ? addDoor(trial, mt.zone, mt.face, onMassing.u) : addOpening(trial, mt.zone, mt.face, onMassing.u, { w, h, sill });
        if (typeof d === 'string') problem = d;
        else if (!doorGeometry(trial).some((z) => (door ? z.doors.some((x) => x.id === d.id) : z.windows.some((x) => x.opening === d.id)))) problem = `The ${door ? 'door' : 'window'} does not fit there.`;
      }
    }
  }
  // the window or door it would overlap, drawn with it (it may be above or below the plan's cut)
  const cn = /would overlap (.+?) \(/.exec(problem || '')?.[1], co = cn && windowRect(model, cn);
  const clash = co ? { name: cn, ends: [P(co.s0, co.z0), P(co.s1, co.z0)], corners: [P(co.s0, co.z0), P(co.s1, co.z0), P(co.s1, co.z1), P(co.s0, co.z1)] } : null;
  return { kind: door ? 'door' : 'window', wall, r, ends: [P(r.s0, r.z0), P(r.s1, r.z0)], corners: [P(r.s0, r.z0), P(r.s1, r.z0), P(r.s1, r.z1), P(r.s0, r.z1)], out: f.out, problem, massing: onMassing, clash };
}
// Where an opening w wide may stand on a wall drawn thick (its solid in the 3D view): at the middle of
// each of its two faces, and against each face's ends (WINDOW_EDGE clear). Positions along the wall's
// frame (s); none for a wall drawn thin.
function faceSnaps(wall, f, w) {
  const tris = view.solidOf?.get(wall), o = view.origin || [0, 0, 0];
  if (!tris?.length) return [];
  const pts = [];
  for (let i = 0; i < tris.length; i += 3) {
    const x = tris[i] + o[0], y = tris[i + 1] + o[1];
    pts.push([x * f.right[0] + y * f.right[1], x * f.out[0] + y * f.out[1] - f.plane]);
  }
  const lo = Math.min(...pts.map((q) => q[1])), hi = Math.max(...pts.map((q) => q[1])), out = [], e = 0.02;
  for (const side of [lo, hi]) {
    const s = pts.filter((q) => Math.abs(q[1] - side) < 1e-3).map((q) => q[0]);
    if (!s.length) continue;
    const a = Math.min(...s), b = Math.max(...s);
    out.push((a + b) / 2, a + w / 2 + e, b - w / 2 - e);
  }
  return out;
}
// How far along face (mt: { zone, face }) of the massing a model point is: in the plan's own axes
// (before the building's turn), from the face's first corner.
function alongFace(mt, p) {
  const q = turnPlan(p, -(massing.rot || 0)), { A, U } = doorFaceAxes(massing, mt.zone, mt.face);
  return (q[0] - A[0]) * U[0] + (q[1] - A[1]) * U[1];
}
// The windows' and doors' names now (the model's and the doors the tool adds), to find those placed.
const openingNames = () => new Set([...Object.keys(model?.windows || {}), ...Object.keys(model?.doors || {}), ...(view.doors || []).map((d) => d.name)]);
function placeOffer(o) {
  if (!o || o.problem) return;
  const before = openingNames(), type = openActive[o.kind];
  if (o.massing) {
    const { zone, face, u, w, h, sill } = o.massing;
    const c = typeAsm(openTypeOf(type));
    if (o.kind === 'door') massingChange((x) => { const d = addDoor(x, zone, face, u); if (c && typeof d === 'object') d.asm = c; }, 'door added');
    else massingChange((x) => { const d = addOpening(x, zone, face, u, { w, h, sill }); if (c && typeof d === 'object') d.glazing = c; }, 'window added');
  } else applyEdit((tx, m) => addWindow(tx, m, o.wall, o.r, o.kind === 'door' ? 'Door' : 'Window', typeAsm(openTypeOf(type)) || (o.kind === 'door' ? zoneDoorAsm(tx, m, m.surfaces[o.wall]?.zone) : null)), `${o.kind} added on ${o.wall}`, { geometry: true });
  // the one placed takes the type placed
  const added = [...openingNames()].filter((n) => !before.has(n));
  for (const n of added) typeSet.set(n, type);
  if (added.length) solveAir();
}
// A massing's window put on its own, moved or resized in its wall (r: edit.js's rectangle).
function openingEdit(name, r) {
  const at = massingOpening(massing, name), f = windowRect(model, name)?.frame;
  if (!at || !f) return false;
  const c = (r.s0 + r.s1) / 2, u = alongFace(at, [f.right[0] * c + f.out[0] * f.plane, f.right[1] * c + f.out[1] * f.plane]);
  return massingChange((x) => { setOpening(x, at.id, at.zone, at.face, u, { w: r.s1 - r.s0, h: r.z1 - r.z0, sill: r.z0 - at.z0 }); }, 'window moved or resized');
}
function setPlacing(kind) {
  if (VIEW_ONLY && kind) { rerunRefused(); kind = null; }
  placing = kind;
  if (occLibOpen) try { occLib.refresh(); } catch { /* the library not made yet */ }
  $('place-window').setAttribute('aria-pressed', String(kind === 'window'));
  $('place-door').setAttribute('aria-pressed', String(kind === 'door'));
  $('openings-btn').setAttribute('aria-pressed', String(!!kind));
  if (kind) { openLast = kind; try { localStorage.setItem('nvv.openlast', kind); } catch { /* not kept */ } }
  if (!kind) { offer3d = null; showOffer(null); }
  if (kind) { view.select(null); tools.stop?.(); cmdLine?.remember(TOOL_COMMAND[kind]); occLibReveal('openings'); }
  ws.selection?.(); // the plans' offers drawn again (gone)
}
// a new door's assembly where its type gives none: its zone's Doors class (its set's, brought in), or null
function zoneDoorAsm(tx, m, zone) {
  if (!zone) return null;
  const pick = ZT.zoneSetNow(tx.epjson, m, zone).door ?? ZT.zoneSetOf(tx.epjson, tx.epjson[ZT.ZONE_ZSET]?.[zone]?.set)?.cls.door;
  if (!pick) return null;
  if (tx.epjson.Construction?.[pick]) return pick;
  return pick === ZT.DEFAULT_DOOR ? ZT.addDefaultDoor(tx) : null;
}
// The offered window in 3D: its pane just out from the wall, glass (red where it does not fit).
function showOffer(o) {
  if (offerMesh) { offerMesh.traverse((x) => { x.geometry?.dispose(); x.material?.dispose(); }); view.scene.remove(offerMesh); offerMesh = null; }
  if (o) {
    const og = view.origin, pts = o.corners.map((q) => new THREE.Vector3(q[0] - og[0] + o.out[0] * 0.04, q[1] - og[1] + o.out[1] * 0.04, q[2] - og[2]));
    const col = o.problem ? '#C0442B' : o.kind === 'door' ? TYPE_COLORS.Door : '#2F6F68', g = new THREE.BufferGeometry().setFromPoints([pts[0], pts[1], pts[2], pts[0], pts[2], pts[3]]);
    offerMesh = new THREE.Group();
    offerMesh.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthTest: false })));
    offerMesh.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: col, depthTest: false })));
    // the one it would overlap, outlined
    if (o.clash) offerMesh.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(o.clash.corners.map((q) => new THREE.Vector3(q[0] - og[0] + o.out[0] * 0.05, q[1] - og[1] + o.out[1] * 0.05, q[2] - og[2]))), new THREE.LineBasicMaterial({ color: '#C0442B', depthTest: false })));
    offerMesh.renderOrder = 40;
    offerMesh.userData.noSection = true;
    view.scene.add(offerMesh);
  }
  view.render();
}
$('place-window').addEventListener('click', () => setPlacing(placing === 'window' ? null : 'window'));
$('openings-btn').addEventListener('click', () => { if (massing || model) setPlacing(placing ? null : openLast); });
$('populate-btn').addEventListener('click', () => {
  if (!massing && !model) return;
  if (POP_TOOLS.includes(tools.tool)) { tools.stop(); return; }
  setPlacing(null); tools.start(popLast);
});
$('place-door').addEventListener('click', () => setPlacing(placing === 'door' ? null : 'door'));
$('draw-zone').addEventListener('click', () => { if (!model || massing) return; if (tools.tool === 'room') tools.stop(); else { setPlacing(null); tools.start('room'); } });
view.renderer.domElement.addEventListener('pointermove', (e) => {
  if (!placing || (e.buttons && !libDrag)) return; // (a library tile dragged in: the offer follows it)
  const h = view.hitAt(e), o = view.origin, s = h && (h.kind === 'surface' ? h.item : h.kind === 'window' ? model.surfaces[h.item.parent] : null);
  offer3d = s ? offerAt(s.name, [h.point.x + o[0], h.point.y + o[1], h.point.z + o[2]]) : null;
  view.renderer.domElement.style.cursor = offer3d ? 'copy' : 'not-allowed';
  showOffer(offer3d);
});
view.placeAt = () => { if (!placing) return false; placeOffer(offer3d); return true; };
addEventListener('keydown', (e) => { if (placing && (e.key === 'Escape' || e.key === 'Enter')) { setPlacing(null); e.preventDefault(); e.stopImmediatePropagation(); } }, true);
// ---------- the selection ----------
let selection = new Set(), keepSelection = false;
// Selects names (the last the one whose pop-up and handles show); add: to what is selected (one already
// selected, added again alone, is let go).
function selectNames(names, add = false) {
  names = names.filter(Boolean);
  let next;
  if (add) {
    next = new Set(selection.size ? selection : selected ? [selected] : []);
    if (names.length === 1 && next.has(names[0]) && next.size > 1) next.delete(names[0]); else for (const n of names) next.add(n);
  } else next = new Set(names);
  const primary = names.length && next.has(names[names.length - 1]) ? names[names.length - 1] : [...next].pop() ?? null;
  selection = next;
  keepSelection = true;
  try { view.select(primary); } finally { keepSelection = false; }
  if (primary) showInfo(current());
  ws.selection();
}
// What a thing selected is, in a word.
function kindOf(n) {
  if (String(n).startsWith('wall:')) return 'wall';
  const it = occFind(n);
  if (it) return occKind(it) === 'crowd' ? 'crowd' : occKind(it) === 'furn' ? 'furniture array' : 'light array';
  const f = view.find(n);
  return f?.kind === 'surface' ? 'wall' : f?.kind || 'item';
}
// The things selected that count on their own: a zone's walls go with their zone.
function principalOf(set) {
  return [...set].filter((n) => { const f = !String(n).startsWith('wall:') && view.find(n); return !(f?.kind === 'surface' && set.has(f.item.zone)); });
}
// Delete on several: zones (a massing's), drawn walls and an imported model's windows, at once.
function deleteMany() {
  const names = principalOf(selection);
  const zones = massing ? massingGeometry(massing) : [], zi = names.map((n) => zones.findIndex((z) => z.name === n)).filter((i) => i >= 0);
  const walls = names.filter((n) => String(n).startsWith('wall:')).map((n) => Number(n.slice(5)));
  const paths = names.filter((n) => String(n).startsWith('path:')).map((n) => Number(n.slice(5)));
  const wins = !massing ? names.filter((n) => model.windows[n]) : [];
  const singles = massing ? names.map((n) => massingOpening(massing, n)?.id).filter((id) => id !== undefined) : [];
  const doorIds = massing ? names.map(massingDoorId).filter((id) => id !== null) : [], doorsOwn = !massing ? names.filter((n) => model.doors?.[n]) : [];
  selection = new Set();
  view.select(null);
  if (massing && (zi.length || walls.length || doorIds.length || singles.length || paths.length)) massingChange((x) => { for (const id of paths) deletePath(x, id); for (const id of singles) deleteOpening(x, id); for (const id of doorIds) deleteDoor(x, id); for (const id of walls) deleteWall(x, id); for (const i of zi.sort((a, b) => b - a)) deleteZone(x, i); }, `${zi.length + walls.length + doorIds.length} deleted`);
  if (doorsOwn.length) applyEdit((tx) => { for (const n of doorsOwn) { tx.remove('FenestrationSurface:Detailed', n); const p = model.doors[n].partner; if (p && tx.epjson['FenestrationSurface:Detailed']?.[p]) tx.remove('FenestrationSurface:Detailed', p); } }, `${doorsOwn.length} doors deleted`, { geometry: true });
  if (wins.length) applyEdit((tx) => { for (const n of wins) tx.remove('FenestrationSurface:Detailed', n); }, `${wins.length} windows deleted`, { geometry: true });
}
$('info').addEventListener('click', (e) => {
  const one = e.target.closest('[data-pick-one]');
  if (one) { selectNames([one.dataset.pickOne]); return; }
  if (e.target.closest('button[data-act="multi-del"]')) deleteMany();
});

// ---------- a wall between rooms deleted: which room's settings to keep ----------
// The rooms either side light up (orange); a click on one of them, or its button, keeps its settings
// for the room they make together; Esc or Cancel leaves the wall.
let mergeAsk = null, mergeMarks = null;
function deleteWallAsk({ walls = [], zones = [] }) {
  const same = zones.filter((i) => massing.zones[i] && massing.zones[i].base === massing.zones[zones[0]].base && massing.zones[i].top === massing.zones[zones[0]].top);
  if (same.length < 2) { if (walls.length) massingChange((x) => { for (const id of walls) deleteWall(x, id); }, 'wall deleted'); return; }
  mergeAsk = { walls, zones: same };
  const names = same.map((i) => zoneName(massing, i)), box = $('info');
  box.dataset.kind = 'merge';
  box.innerHTML = `<div class="pophd"><span class="popttl">Delete wall | one room</span></div><div class="popbody"><div class="muted">The rooms either side become one. Keep the settings of:</div>`
    + `<div class="poprow">${names.map((n, k) => `<button type="button" class="pbtn" data-merge-keep="${same[k]}">${esc(n)}</button>`).join(' ')}</div>`
    + '<div class="poprow"><button type="button" class="pbtn" data-merge-cancel>Cancel</button></div></div>';
  box.hidden = false;
  popKey = 'merge'; popPinned = false; placePop();
  markMerge(names);
  ws.selection();
}
function markMerge(names) {
  if (mergeMarks) { mergeMarks.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); view.scene.remove(mergeMarks); mergeMarks = null; }
  if (names?.length) {
    const o = view.origin, pos = [];
    for (const n of names) for (const p of view.find(n)?.polys || []) p.vertices.forEach((a, i) => { const b = p.vertices[(i + 1) % p.vertices.length]; pos.push(a[0] - o[0], a[1] - o[1], a[2] - o[2], b[0] - o[0], b[1] - o[1], b[2] - o[2]); });
    mergeMarks = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), new THREE.LineBasicMaterial({ color: '#D9822B', depthTest: false }));
    mergeMarks.renderOrder = 41;
    mergeMarks.userData.noSection = true;
    view.scene.add(mergeMarks);
  }
  view.render();
}
function mergeEnd() { mergeAsk = null; markMerge(null); $('info').hidden = true; popKey = null; ws.selection(); }
function mergeKeep(i) {
  const { walls, zones } = mergeAsk;
  mergeEnd();
  let why = null;
  massingChange((x) => {
    for (const id of walls) deleteWall(x, id);
    const r = mergeZones(x, [i, ...zones.filter((z) => z !== i)], false);
    if (typeof r === 'string') why = r;
  }, 'wall deleted; rooms made one');
  if (why) popMessage(why);
}
$('info').addEventListener('click', (e) => {
  const k = e.target.closest('[data-merge-keep]');
  if (k && mergeAsk) { mergeKeep(Number(k.dataset.mergeKeep)); return; }
  if (e.target.closest('[data-merge-cancel]') && mergeAsk) mergeEnd();
});
addEventListener('keydown', (e) => { if (mergeAsk && e.key === 'Escape') { mergeEnd(); e.stopImmediatePropagation(); } }, true);
// The rooms a drawn wall, or a zone's wall shared with another zone, stands between.
function wallBetween(found) {
  if (!massing || !found) return null;
  if (found.kind === 'wall') {
    const j = (massing.walls || []).findIndex((w) => w.id === found.item.id), zones = new Set();
    massing.zones.forEach((z, i) => z.plate.forEach((_, k) => { if (wallsOn(massing, i, k).includes(j)) zones.add(i); }));
    return { walls: [found.item.id], zones: [...zones] };
  }
  const t = found.kind === 'surface' && massingTarget(found);
  if (!t || !Number.isInteger(t.face)) return null;
  const others = sharingFaces(massing, t.zone, t.face).map(([j]) => j);
  if (!others.length) return null;
  return { walls: wallsOn(massing, t.zone, t.face).map((j) => massing.walls[j].id), zones: [t.zone, ...others] };
}

// ---------- the command line (cmdline.js) ----------
// the command each tool is (a tool begun from its button is the last command, for Enter to repeat)
const TOOL_COMMAND = { wall: 'Wall', add: 'Zone', split: 'Split zone', face: 'Split wall', push: 'Push pull', corner: 'Corner', extend: 'Extend', align: 'Align', path: 'Airflow path', room: 'Draw zone', merge: 'Merge zones', mergefaces: 'Merge surfaces', seam: 'Remove seam', window: 'Window', door: 'Door' };
let cmdLine = null;
// Each command does what its button or key does; a massing's tools need a massing.
{
  const click = (id) => () => $(id)?.click();
  const tool = (t) => () => { if (!massing && !model) return; setPlacing(null); tools.start(t); };
  const key = (k, o = {}) => () => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...o }));
  const look = (d) => () => view.lookFrom(new THREE.Vector3(...d));
  const proj = (p) => () => $('projection').querySelector(`[data-proj="${p}"]`)?.click();
  cmdLine = commandLine(document.querySelector('.cmdline'), [
    { name: 'Wall', also: ['Draw wall'], run: tool('wall'), title: 'Draw walls in a plan' },
    { name: 'Window', also: ['Add window'], run: () => setPlacing('window'), title: 'Put windows on walls' },
    { name: 'Door', also: ['Add door'], run: () => setPlacing('door'), title: 'Put doors in walls' },
    { name: 'Draw zone', also: ['Zone draw', 'Room'], run: () => (massing ? tools.start('add') : model && (setPlacing(null), tools.start('room'))), title: 'Draw a new zone (an imported model)' },
    { name: 'Zone', also: ['Add zone'], run: tool('add') },
    { name: 'Split zone', run: tool('split') },
    { name: 'Split wall', run: tool('face') },
    { name: 'Push pull', also: ['Pushpull', 'Extrude'], run: tool('push') },
    { name: 'Align', also: ['AL'], run: tool('align'), title: 'Align walls to a line' },
    { name: 'Airflow path', also: ['Path', 'Draw path', 'Air path'], run: tool('path'), title: 'Draw the way the air is meant to go: doors and windows where it crosses walls' },
    { name: 'Corner', also: ['Trim'], run: tool('corner') },
    { name: 'Extend', run: tool('extend') },
    { name: 'Merge zones', run: tool('merge') },
    { name: 'Merge surfaces', also: ['Merge walls'], run: tool('mergefaces') },
    { name: 'Remove seam', run: tool('seam') },
    { name: 'Keyframe configurations', also: ['Keyframe all', 'Keyframes'], run: () => kfAll(), title: 'Keyframe every zone in the active view at this hour to the configuration it holds (saved as it is)' },
    { name: 'Next keyframe', also: ['Keyframe next'], run: () => kfJump(1), title: 'To the next keyframe (of the zones selected, else of all)' },
    { name: 'Previous keyframe', also: ['Keyframe previous'], run: () => kfJump(-1), title: 'To the keyframe before (of the zones selected, else of all)' },
    { name: 'Calendar', also: ['Keyframe calendar'], run: () => { $('kcal-dd').open = true; kcalRender(); }, title: 'The calendar of the keyframes' },
    { name: 'Save configurations', also: ['Save all configurations', 'Configurations'], run: () => { const n = cfgUnsaved().length; if (!n) { popMessage('Every zone in this view is saved as it is.'); return; } occLib.api.onConfigSaveAll(''); }, title: 'Save every zone in the active view that is not saved as it is (a plan: the zones on its level; 3D: all) as a new configuration each' },
    { name: 'Populate', also: ['Library', 'People', 'Furniture', 'Lights'], run: () => { occLibReveal('populate'); occLibShow(); }, title: 'Open the Populate library: people, furniture and lights to draw' },
    { name: 'Delete', run: key('Delete') },
    { name: 'Undo', run: () => undo() },
    { name: 'Redo', run: () => redo() },
    { name: 'Clipping plane', also: ['Section', 'Cut'], run: () => model && view.sections.startPlacing('section', false) },
    { name: 'Zoom selected', also: ['Zoom'], run: click('zoom-sel') },
    { name: 'Zoom extents', also: ['Fit'], run: click('fit') },
    { name: 'Full screen', run: click('full') },
    { name: 'Perspective', run: proj('perspective') },
    { name: 'Parallel', also: ['Orthographic'], run: proj('parallel') },
    { name: 'Top', also: ['Plan view'], run: look([0, 0, 1]) },
    { name: 'Front', run: look([0, -1, 0]) },
    { name: 'Back', run: look([0, 1, 0]) },
    { name: 'Left', run: look([-1, 0, 0]) },
    { name: 'Right', run: look([1, 0, 0]) },
    { name: 'North up', run: () => view.cube.orientNorth('true') },
    { name: 'Building north up', run: () => view.cube.orientNorth('building') },
    { name: 'Play day', also: ['Play', 'Pause'], run: click('play') },
    { name: 'Restart air', run: click('restart-air') },
    { name: 'Run EnergyPlus', also: ['EnergyPlus', 'Simulate'], run: click('run-eplus') },
    { name: 'Draw from scratch', run: click('new-blank') },
    { name: 'Basic SEEP built', run: click('new-massing') },
    { name: 'Open', also: ['Import'], run: click('file') },
    { name: 'Export', also: ['Save'], run: click('export') },
  ], {
    taken: () => !!(tools.tool === 'wall' && tools.wall?.typed),
    idle: () => !tools.tool && !placing && !view.sections.placing,
    area: (t) => !!t?.closest?.('#viewer, .vrow') && !t.closest('input, select, textarea, button, .vfloat, #info, .pop'),
  });
}

// A window taken out of an imported model (a massing's windows are its arrays'), with its other side
// on a wall between zones.
function deleteWindow(name) {
  if (!model?.windows[name]) return;
  view.select(null);
  const single = massing && massingOpening(massing, name);
  if (single) { for (const m of [windowSet, sashSet, amountSet]) m.delete(name); massingChange((x) => deleteOpening(x, single.id), 'window deleted'); return; }
  const other = model.epjson['FenestrationSurface:Detailed']?.[name]?.outside_boundary_condition_object;
  for (const m of [windowSet, sashSet, amountSet]) m.delete(name);
  applyEdit((tx) => { tx.remove('FenestrationSurface:Detailed', name); if (other && tx.epjson['FenestrationSurface:Detailed']?.[other]) tx.remove('FenestrationSurface:Detailed', other); }, `window ${name} deleted`, { geometry: true });
}
// A massing's door, by the name it has in the model: its id in massing.doors, or null.
function massingDoorId(name) {
  if (!massing) return null;
  for (const z of doorGeometry(massing)) { const d = z.doors.find((x) => x.name === name); if (d) return d.id; }
  return null;
}
// A door of the model's own taken out: from the massing, or from the .epJSON with its other side.
function deleteDoorNamed(name) {
  const d = model?.doors?.[name];
  if (!d) return;
  view.select(null);
  windowSet.delete(name);
  const id = massingDoorId(name);
  if (id !== null) { massingChange((x) => deleteDoor(x, id), 'door deleted'); return; }
  applyEdit((tx) => { tx.remove('FenestrationSurface:Detailed', name); if (d.partner && tx.epjson['FenestrationSurface:Detailed']?.[d.partner]) tx.remove('FenestrationSurface:Detailed', d.partner); }, `door ${name} deleted`, { geometry: true });
}
$('info').addEventListener('click', (e) => { const b = e.target.closest('button[data-act="door-del"]'); if (b) deleteDoorNamed(b.dataset.name); });
$('info').addEventListener('click', (e) => { const b = e.target.closest('button[data-act="win-del"]'); if (b) deleteWindow(b.dataset.name); });
// A cap's swatch: the colour picker, the plane (or the 3D particles) taking the colour as it is picked;
// one undo step for the whole pick.
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-cap]');
  if (!b) return;
  const [which, end] = b.dataset.cap.split(':');
  if (which === 'pcf') {
    const id = Number(b.closest('[data-pcf-view]')?.dataset.pcfView), v = namedViews().find((x) => x.id === id), cf = planCf(v);
    if (!cf) return;
    const g = cf.g[cf.model], cap = (g.cap = { ...CAP_DEFAULT, ...g.cap });
    openColorPicker(b, cap[end], (hex) => { cap[end] = hex; b.style.background = hex; planHexCache.delete(id); ws.selection(); ws.keys(); });
    return;
  }
  if (which === 'cf') {
    const g = COMFORT.g[COMFORT.model], cap = (g.cap = { ...CAP_DEFAULT, ...g.cap });
    openColorPicker(b, cap[end], (hex) => { cap[end] = hex; b.style.background = hex; comfortTint(); legend(); });
    return;
  }
  if (which === 'cb') {
    const g = CB[$('color-by').value];
    if (!g) return;
    const cap = (g.cap = { ...CAP_DEFAULT, ...g.cap });
    openColorPicker(b, cap[end], (hex) => { cap[end] = hex; b.style.background = hex; applyCB(); });
    return;
  }
  if (which === 'air') {
    const cap = (air.gradient.cap = { ...CAP_DEFAULT, ...air.gradient.cap });
    openColorPicker(b, cap[end], (hex) => { cap[end] = hex; b.style.background = hex; legend(); });
    return;
  }
  const p = airTarget();
  if (!p) return;
  const before = view.sections.state(), ck = `${which}Cap`;
  openColorPicker(b, ({ ...CAP_DEFAULT, ...p.air[ck] })[end], (hex) => {
    p.air[ck] = { ...CAP_DEFAULT, ...p.air[ck], [end]: hex };
    b.style.background = hex; b.title = `${end === 'lo' ? 'Below' : 'Above'} the range: ${hex}`;
    drawSlices(true); legend();
  }, () => { if (JSON.stringify(before.map((q) => q.air)) !== JSON.stringify(view.sections.planes.map((q) => q.air))) view.sections.commit(before, 'cap colour picked'); });
});
// Undo for the settings in pop-ups: the windows' states and the clipping plane's settings, as they were
// when the pop-up was pressed, against how they are after a change or a click in it; and the same for
// the window settings on the Modelling tab.
let popBefore = null;
// the windows' and doors' states (their modes, and each one's own setting) as they are now
function windowState() {
  return { windows: $('windows').value, doors: $('doors').value,
    windowSet: [...windowSet], roomSet: [...roomSet], sashSet: [...sashSet].map(([k, v]) => [k, { ...v }]), amountSet: [...amountSet] };
}
const sameState = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const popSnap = () => ({ win: windowState(), planes: view.sections.selected ? view.sections.state() : null, viewAir: airRecord() ? { rec: airRecord(), air: structuredClone(airRecord().air) } : null });
function setWindowState(s) {
  $('windows').value = s.windows; $('doors').value = s.doors;
  windowSet.clear(); roomSet.clear(); sashSet.clear(); amountSet.clear();
  for (const [n, v] of s.windowSet) windowSet.set(n, v);
  for (const [n, v] of s.roomSet) roomSet.set(n, v);
  for (const [n, v] of s.sashSet) sashSet.set(n, { ...v });
  for (const [n, v] of s.amountSet) amountSet.set(n, v);
  solveAir();
  if (model) showInfo(current());
  legend();
}
function popCommit() {
  const b = popBefore;
  popBefore = null;
  if (!b || !model) return;
  const win = windowState();
  // a touch device (viewonly.js): windows set apart from the results would want a rerun (doors are live)
  const apart = (w) => results && (w.windows !== 'results' || w.windowSet.some(([n]) => !isDoor(n)) || w.roomSet.length);
  if (VIEW_ONLY && !sameState(b.win, win) && apart(win)) { setWindowState(b.win); rerunRefused(); return; }
  // nothing changed yet (a list opened by a click, its choice to come): the state before is kept for it
  const planesSame = !b.planes || JSON.stringify(b.planes.map((p) => p.air)) === JSON.stringify(view.sections.planes.map((p) => p.air));
  if (sameState(b.win, win) && planesSame && (!b.viewAir || JSON.stringify(b.viewAir.air) === JSON.stringify(b.viewAir.rec.air))) { popBefore = b; return; }
  if (!sameState(b.win, win)) {
    undoStack.push({ undo: () => setWindowState(b.win), redo: () => setWindowState(win), what: 'windows set', view: true });
    if (undoStack.length > 100) undoStack.shift();
    redoStack.length = 0;
  }
  if (b.planes && JSON.stringify(b.planes.map((p) => p.air)) !== JSON.stringify(view.sections.planes.map((p) => p.air))) view.sections.commit(b.planes, 'clipping plane settings changed');
  // a plan or section view's air settings: one step back to how they were
  const va = b.viewAir;
  if (va && JSON.stringify(va.air) !== JSON.stringify(va.rec.air)) {
    const was = va.air, now = structuredClone(va.rec.air), set = (x) => { va.rec.air = structuredClone(x); drawSlices(true); if (airView === va.rec.id) showInfo(current()); legend(); };
    undoStack.push({ undo: () => set(was), redo: () => set(now), what: 'view air settings changed', view: true });
    if (undoStack.length > 100) undoStack.shift();
    redoStack.length = 0;
  }
}
for (const el of [$('info'), $('windows'), $('doors'), $('windows-reset')]) {
  el.addEventListener('pointerdown', () => { popBefore = popSnap(); }, true);
  el.addEventListener('keydown', () => { popBefore ??= popSnap(); }, true);
  for (const ev of ['change', 'click']) el.addEventListener(ev, () => setTimeout(popCommit), false);
}
function undo() { const e = undoStack.pop(); if (!e) return; e.undo(); redoStack.push(e); if (!e.view) refreshModel(e.geometry); }
function redo() { const e = redoStack.pop(); if (!e) return; e.redo(); undoStack.push(e); if (!e.view) refreshModel(e.geometry); }
// Clipping planes moved, turned, resized, added or removed: undone like the model's edits, but they
// change only the view.
view.sections.onCommit = (before, after, what) => {
  undoStack.push({ undo: () => { view.sections.setState(before); vbar.render(); }, redo: () => { view.sections.setState(after); vbar.render(); }, what, view: true });
  if (undoStack.length > 100) undoStack.shift();
  redoStack.length = 0;
  vbar.render(); // Create section lists the planes
};
// A message: at the head of the selection's pop-up when it is open, else a notice over the view for a
// few seconds.
// On a touch device (viewonly.js) a change that would want EnergyPlus run again is not made, and said so.
function rerunRefused() {
  popMessage('Requires a rerun: unavailable on mobile.', true);
  setTimeout(() => { if (model) showInfo(current()); if (!$('massing').hidden) massingUI.render(); }); // (settings back as they were)
  return false;
}
function popMessage(text, float = false) {
  const body = !float && !$('info').hidden && $('info').querySelector('.popbody');
  if (body) { body.insertAdjacentHTML('afterbegin', `<div class="error-text popmsg">${esc(text)}</div>`); return; }
  let t = document.querySelector('.notice');
  if (!t) { t = document.createElement('div'); t.className = 'notice'; document.body.appendChild(t); }
  t.textContent = text;
  // over the view shown (the 3D view, else the plan or section open: the 3D view hidden has no size)
  let r = $('viewer').getBoundingClientRect();
  if (!r.width) r = [...document.querySelectorAll('.view')].map((v) => v.getBoundingClientRect()).find((x) => x.width > 0) || { left: 0, top: 0, width: innerWidth };
  Object.assign(t.style, { left: `${r.left + r.width / 2}px`, top: `${Math.max(8, r.top + 12)}px` });
  t.hidden = false;
  clearTimeout(popMessage.timer);
  popMessage.timer = setTimeout(() => { t.hidden = true; }, 5000);
}
function refreshModel(geometry = true) {
  impRoofCache = null; // the roofs read again from the edited surfaces
  const keep = selected, keepPlane = view.sections.selected;
  queueMicrotask(markFloating);
  const m = importEpJSON(model.epjson, { fileName: model.source.fileName });
  model = m;
  modelEdited = modelPrint() !== runBase;
  edits++;
  axisCache = null; schedCache.clear();
  queueMicrotask(refreshScheduleEditor); // an occupancy schedule open in its editor: as it is now
  fillDetails(m);
  view.setModel(m, { doors: interiorDoors(m), walls: wallMode(), keep: true });
  showPaths();
  hover.clear();
  if (geometry) {
    net = buildNetwork(m, { systemLess: systemLessOn() });
    rooms = roomsOf(m);
  }
  field = null;
  startGrid(m);
  air.setGrid(rooms.g, Object.values(m.zones).reduce((s, z) => s + z.volume.value, 0));
  for (const map of [windowSet, sashSet, amountSet]) for (const k of [...map.keys()]) if (!m.windows[k] && !isDoor(k)) map.delete(k);
  view.cube.setNorth(m.site.northAxis, buildingNorth(m)); // (true north: the north axis anticlockwise from the model's +y, which EnergyPlus turns clockwise from it)
  applyCB();
  view.setShadingVisible($('show-shading').checked);
  applyHour(); // solves the air with the model as it is now
  if ($('show-air').checked) air.play();
  winEdit.refresh();
  massEdit.refresh();
  if (keepPlane) view.sections.select(keepPlane); else view.select(keep);
  renderLibrary();
  legend();
}
// Esc leaves any pop-up: from a box in one, the pop-up closes (its selection let go); an open menu
// folds; then the selection goes (below); then the Zones and Materials windows close.
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const t = e.target, win = t.closest?.('#info, .lvpop, #massing, #library');
  if (t.matches?.('.tplq')) return; // a search box's own (tplSearch)
  if (win && t.matches('input, select, textarea')) {
    e.preventDefault(); e.stopImmediatePropagation();
    t.blur();
    // several zones' field: left as it was, the zones still selected (multiZonePop)
    if (win.id === 'info' && multiNames && t.closest('.popbody.multi')) showInfo(current());
    else if (win.id === 'info') { if (winEdit.active) winEdit.stop(); view.sections.select(null); view.select(null); }
    else if (win.classList.contains('lvpop')) levelEdits.select(null);
    else win.hidden = true;
    return;
  }
  const menus = [...document.querySelectorAll('details.dd[open]:not(.floated)')];
  if (menus.length && !t.closest?.('.floatedit')) { for (const d of menus) d.open = false; e.stopImmediatePropagation(); }
}, true);
document.addEventListener('keydown', (e) => {
  if (!model || e.target.closest?.('input, select, textarea')) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z' && !e.shiftKey) { undo(); e.preventDefault(); }
  else if ((e.ctrlKey || e.metaKey) && (k === 'y' || (k === 'z' && e.shiftKey))) { redo(); e.preventDefault(); }
  else if (e.key === 'Escape' && !view.sections.selected) {
    if (selected) view.select(null);
    else if (levelEdits.selected === null && !tools.tool) { $('massing').hidden = true; $('library').hidden = true; }
  } else if (e.key === ' ' && massing && selected && !tools.tool) {
    if (flipSelected()) e.preventDefault();
  } else if (e.key === 'Delete' && principalOf(selection).length > 1) {
    deleteMany();
    e.preventDefault();
  } else if (e.key === 'Delete' && massing && wallBetween(current())?.zones.length > 1) {
    deleteWallAsk(wallBetween(current()));
    e.preventDefault();
  } else if (e.key === 'Delete' && current()?.kind === 'window' && (!massing || massingOpening(massing, current().item.name))) {
    deleteWindow(current().item.name);
    e.preventDefault();
  } else if (e.key === 'Delete' && current()?.kind === 'door' && current().item.own) {
    deleteDoorNamed(current().item.name);
    e.preventDefault();
  } else if (e.key === 'Delete' && !massing && current()?.kind === 'roof') {
    popMessage("An imported model's roof is the zones' own top: change its shape, levels or outline instead.");
    e.preventDefault();
  } else if (e.key === 'Delete' && massing && current()?.kind === 'roof') {
    const id = current().item.id;
    view.select(null);
    massingChange((x) => deleteRoof(x, id), 'roof deleted');
    e.preventDefault();
  } else if (e.key === 'Delete' && massing && current()?.kind === 'path') {
    const id = current().item.id;
    view.select(null);
    massingChange((x) => deletePath(x, id), 'airflow path deleted');
    e.preventDefault();
  } else if (e.key === 'Delete' && massing && current()?.kind === 'wall') {
    const f = current();
    view.select(null);
    massingChange((x) => deleteWall(x, f.item.id), 'wall deleted');
    e.preventDefault();
  } else if (e.key === 'Delete' && massing && selected) {
    const found = current(), at = found && massingSide(found.kind, found.item), zt = found?.kind === 'zone' && massingTarget(found);
    const g = at && massing.zones[at.zone].faces[at.face];
    // a window of an array: that one taken out (Put back in its pop-up); a wall: all its windows
    if (g && found.kind === 'window' && at.index !== undefined && isArray(g)) { view.select(null); sideEdit(at, (x, gg) => removeUnit(gg, at.index), `window ${at.index + 1} taken out`); e.preventDefault(); }
    else if (g) { sideEdit(at, (x) => { x.zones[at.zone].faces[at.face] = null; }, 'windows removed'); e.preventDefault(); }
    else if (zt) { removeZone(zt.zone); e.preventDefault(); }
  }
});

// Settings typed in the pop-up and in the Materials and assemblies window: a zone's, an assembly's
// layers, a material's figures, names. Tab in a name box takes its suggestion.
const assemblyOf = (t) => t.closest('[data-c]')?.dataset.c;
function onChange(e) {
  const named = e.target.closest?.('[data-zone-name]')?.dataset.zoneName;
  const t = e.target, zone = zoneOverride || (named && model?.zones[named] ? named : selected && model?.zones[selected] ? selected : null);
  if (!model) return;
  if (t.dataset.ztpl && zone) { if (t.value !== 'custom') zoneTemplateGive(t.dataset.ztpl, t.value, zone); return; }
  if (t.dataset.ztplRename && zone) {
    const from = t.dataset.v, to = t.value.trim(), sp = t.dataset.ztplRename === 'space';
    if (to && to !== from) applyEdit((tx) => (sp ? ZT.renameSpaceUse(tx, from, to) : ZT.renameZoneSet(tx, from, to)), `${from} renamed ${to}`);
    showInfo(current());
    return;
  }
  if (t.dataset.zclass && zone) {
    const k = t.dataset.zclass, v = t.value;
    applyEdit((tx, m) => { if (v) ZT.setZoneClass(tx, m, zone, k, v); else { const r = tx.epjson[ZT.ZONE_ZSET]?.[zone]; if (r?.classes?.[k]) { const c = { ...r.classes }; delete c[k]; tx.get(ZT.ZONE_ZSET, zone).classes = c; } } }, `${zone} ${k} assembly ${v || 'none'}`);
    showInfo(current());
    return;
  }
  if (t.dataset.zcons && zone) {
    const list = Object.values(model.surfaces).filter((x) => x.zone === zone && x.csType === t.dataset.zcons);
    applyEdit((tx, m) => { if (TYPICAL_ASSEMBLIES[t.value]) addTypicalAssembly(tx, t.value); for (const x of list) setSurfaceConstruction(tx, m, x.name, t.value); }, `${zone} ${t.dataset.zcons} assembly ${t.value}`);
    return;
  }
  // the configuration it holds (opened), and the activity of that one or, with none open, the zone's own
  if (t.matches('[data-zcfg]') && zone) { t.blur(); if (t.value) cfgPick(t.value); showInfo(current()); return; }
  // the zone's activity (ACTIVITY_TYPE, the tool's own record; Typical not set: none)
  if (t.matches('[data-zact]') && zone) {
    const k = t.dataset.zact, v = t.value;
    t.blur();
    if (k === 'schedule' || (k === 'typ' && v && !occActRec(zone))) schedOpen = 'act'; // (a schedule picked, or the activity first set: its editor open)
    if (k === 'typ' && !v) applyEdit((tx) => { if (tx.epjson[ACTIVITY_TYPE]?.[zone]) tx.remove(ACTIVITY_TYPE, zone); }, `zone ${zone} activity: the model's`);
    else applyEdit((tx) => { const o = tx.get(ACTIVITY_TYPE, zone, true); if (v) o[k] = v; else delete o[k]; if (!o.schedule || o.schedule === ACT_ALLDAY) { addActAllDay(tx); o.schedule = ACT_ALLDAY; } }, `zone ${zone} activity ${{ typ: 'typical', min: 'min', max: 'max', schedule: 'schedule' }[k]} ${v ? (ACTIVITIES[v]?.label || v) : 'none'}`);
    showInfo(current()); massingUI.render(); occDraw();
    return;
  }
  // the zone's lighting setting (LIGHTS_TYPE, the tool's own record; none: not as drawn, dimming)
  if (t.matches('[data-zlights]') && zone) {
    const k = t.dataset.zlights, on = t.checked;
    applyEdit((tx) => { const o = tx.get(LIGHTS_TYPE, zone, true); o[k] = on; if (!o.asDrawn && o.dim !== false) tx.remove(LIGHTS_TYPE, zone); }, `zone ${zone} lights ${k === 'asDrawn' ? 'as drawn' : 'dimming'} ${on ? 'on' : 'off'}`);
    showInfo(current()); massingUI.render(); occDraw();
    return;
  }
  // the zone's Max: from VBBL's occupant load, typed (Custom), or not set (MAX_TYPE, the tool's own record)
  if (t.matches('[data-zmax]') && zone) {
    const [src, use] = t.value.split('|'), A = model.zones[zone].floorArea.value;
    t.blur();
    if (src === 'none') applyEdit((tx) => { if (tx.epjson[MAX_TYPE]?.[zone]) tx.remove(MAX_TYPE, zone); }, `zone ${zone} max not set`);
    else if (src === 'custom') applyEdit((tx) => { const o = tx.get(MAX_TYPE, zone, true); o.src = 'custom'; if (!Number.isFinite(o.people)) o.people = Math.ceil(occTargetPeople(zone) ?? 0); }, `zone ${zone} max custom`);
    else {
      const row = VBBL_2025.find((r) => r[1] === use);
      if (!row) return;
      applyEdit((tx) => Object.assign(tx.get(MAX_TYPE, zone, true), { src: 'vbbl', use: `vbbl|${use}`, people: vbblPeople(row, A), by: 'people' }), `zone ${zone} max: VBBL 2025 ${use}`);
    }
    showInfo(current()); massingUI.render(); occDraw();
    return;
  }
  if (t.matches('[data-zmaxn]') && zone) {
    // typed as a number, a density or an area each: kept as the number of people (and which was typed)
    const v = String(t.value).trim(), x = Number(v.replace(',', '.')), k = t.dataset.zmaxn || 'people', A = model.zones[zone].floorArea.value;
    const n = k === 'density' ? x * A : k === 'area' ? (x > 0 ? A / x : NaN) : x;
    if (v === '') applyEdit((tx) => { if (tx.epjson[MAX_TYPE]?.[zone]) tx.remove(MAX_TYPE, zone); }, `zone ${zone} max not set`);
    else if (Number.isFinite(n) && n >= 0) applyEdit((tx) => { const o = tx.get(MAX_TYPE, zone, true); delete o.use; Object.assign(o, { src: 'custom', people: n, by: k }); }, `zone ${zone} max ${fmt(n, 1)}`);
    showInfo(current()); massingUI.render(); occDraw();
    return;
  }
  // the zone's Typical from a code figure (occupancies.js), kept as the tool's own record of it
  if (t.matches('[data-zuse], [data-zair]') && zone) {
    const air = t.matches('[data-zair]'), [src, use] = t.value.split('|'), A = model.zones[zone].floorArea.value, type = air ? AIR_TYPE : USE_TYPE;
    t.blur();
    const hasAir = zoneSettings(model.epjson, zone).outdoorAirPerPerson !== null;
    const setAir = (tx, row) => { if (!hasAir) return; setZoneSetting(tx, zone, 'outdoorAirPerPerson', row[3] / 1000); setZoneSetting(tx, zone, 'outdoorAirPerArea', row[4] / 1000); Object.assign(tx.get(AIR_TYPE, zone, true), { src: 'ashrae', use: `ashrae|${row[1]}` }); };
    if (src === 'custom') applyEdit((tx) => { const o = tx.get(type, zone, true); o.src = 'custom'; }, `zone ${zone} ${air ? 'outdoor air' : 'occupancy'} custom`);
    else {
      const row = (src === 'ashrae' ? ASHRAE_62_1 : VBBL_2025).find((r) => r[1] === use);
      if (!row) return;
      applyEdit((tx) => {
        if (air) { setAir(tx, row); return; }
        if (src === 'ashrae') { setZoneSetting(tx, zone, 'peoplePerArea', row[2] / 100); setAir(tx, row); } else setZoneSetting(tx, zone, 'peopleCount', vbblPeople(row, A));
        Object.assign(tx.get(USE_TYPE, zone, true), { src, use: `${src}|${use}` });
      }, `zone ${zone} ${air ? 'outdoor air' : 'occupancy'}: ${src === 'ashrae' ? 'ASHRAE 62.1' : 'VBBL 2025'} ${use}`);
    }
    showInfo(current()); massingUI.render();
    return;
  }
  // a prototype building's schedule chosen: brought into the model (a template), and given to the zone
  const schedKind = { peopleSchedule: 'occ', lightsSchedule: 'lights', equipmentSchedule: 'equip' }[t.dataset.zset];
  if (schedKind && zone && t.tagName === 'SELECT') schedOpen = schedKind; // a schedule picked: its editor open
  if (t.dataset.zset && zone && t.tagName === 'SELECT' && t.value.startsWith('proto|')) {
    const [, set, b, n] = t.value.split('|'), proto = findPrototype(set, b, n);
    t.blur();
    if (proto) applyEdit((tx) => setZoneSetting(tx, zone, t.dataset.zset, addPrototype(tx, proto, (types, x) => freeEpName(tx.epjson, types, x))), `zone ${zone}: ${prototypeName(proto)}`);
    showInfo(current()); massingUI.render();
    return;
  }
  if (t.dataset.zset && zone) {
    const v = t.tagName === 'SELECT' ? t.value : Number(String(t.value).replace(',', '.')) * Number(t.dataset.scale || 1);
    if (t.tagName !== 'SELECT' && !(Number.isFinite(v) && (t.dataset.zset === 'areaPerPerson' ? v > 0 : v >= 0))) { showInfo(current()); return; }
    // a peak typed: custom, no longer a code figure
    const k = t.dataset.zset, kind = ['peopleCount', 'peoplePerArea', 'areaPerPerson'].includes(k) ? USE_TYPE : ['outdoorAirPerPerson', 'outdoorAirPerArea'].includes(k) ? AIR_TYPE : null;
    applyEdit((tx) => {
      setZoneSetting(tx, zone, k, v);
      const was = kind && tx.epjson[kind]?.[zone];
      if (was && was.src !== 'custom') Object.assign(tx.get(kind, zone), { src: 'custom', use: was.use });
    }, `zone ${zone} ${k}`);
    if (schedKind) { showInfo(current()); massingUI.render(); }
    return;
  }
  // a free wall's settings, a massing wall's location line
  if (t.dataset.wall) {
    const f = current();
    if (f?.kind !== 'wall') return;
    const k = t.dataset.wall, v = k === 'base' || k === 'top' ? Number(t.value) : t.value;
    massingChange((x) => { const w = x.walls.find((y) => y.id === f.item.id); if (w) w[k] = v; }, `wall ${k} set`);
    return;
  }
  if (t.dataset.fline !== undefined) {
    const f = current(), at = f && massingTarget(f);
    if (at && Number.isInteger(at.face)) massingChange((x) => setFaceLine(x, at.zone, at.face, t.value), 'location line set');
    return;
  }
  const s = selected && model.surfaces[selected], base = assemblyOf(t);
  const num = () => Number(String(t.value).replace(',', '.'));
  const act = t.dataset.act;
  if (act === 'asm-type') {
    const name = t.dataset.v;
    applyEdit((tx) => setAssemblyType(tx, name, t.value), `${name} listed as ${ASM_TYPES[t.value]}`);
    occLib.focus = { cat: ASM_CAT[t.value], id: name }; occLibShow();
    return;
  }
  if (act === 'glz-gap' && base) { if (num() > 0) applyEdit((tx) => GZ.setGap(tx, base, Number(t.dataset.i), { thickness: num() / 1000 }), `gap of ${base}`); else refreshPanels(); occLibShow(); return; }
  if (act === 'glz-gas' && base) { applyEdit((tx) => GZ.setGap(tx, base, Number(t.dataset.i), { gas: t.value }), `gas of ${base}`); occLibShow(); return; }
  if (act === 'glz-pane' && base) { applyEdit((tx) => GZ.setPane(tx, base, Number(t.dataset.i), t.value), `pane of ${base}`); occLibShow(); return; }
  if (act === 'construction' && s) applyEdit((tx, m) => setSurfaceConstruction(tx, m, s.name, t.value), `assembly of ${s.name}`);
  else if (act === 'layer-mat' && base) applyEdit((tx) => setLayer(tx, base, Number(t.dataset.i), { material: t.value }), `layer of ${base}`);
  else if (act === 'layer-thk' && base) {
    if (num() > 0) applyEdit((tx) => setLayer(tx, base, Number(t.dataset.i), { thickness: num() / 1000 }), `layer of ${base}`);
    else refreshPanels();
  } else if (act === 'mat-field') {
    const m = t.closest('[data-m]').dataset.m;
    if (num() > 0) applyEdit((tx) => setMaterialField(tx, m, t.dataset.f, num() / Number(t.dataset.per || 1)), `material ${m}`);
    else refreshPanels();
  } else if (act === 'mat-name') {
    const m = t.closest('[data-m]').dataset.m;
    if (t.value.trim() && t.value.trim() !== m) { if (occLib.focus?.cat === 'mat' && occLib.focus.id === m) occLib.focus = { cat: 'mat', id: t.value.trim() }; applyEdit((tx) => rename(tx, 'material', m, t.value), `material ${m} renamed`); }
  } else if (act === 'asm-name' && base) {
    if (t.value.trim() && t.value.trim() !== base) { applyEdit((tx) => rename(tx, 'construction', base, t.value), `assembly ${base} renamed`); }
  }
}
function onKey(e) {
  const t = e.target;
  if (e.key === 'Enter' && t.matches('input.popnum, input.libname')) t.blur();
  if (e.key === 'Tab' && t.matches('input.popname') && !t.value) { t.value = t.placeholder; e.preventDefault(); }
  if (e.key === 'Enter' && t.matches('input.popname')) t.closest('.poprow')?.querySelector('[data-act=copy]')?.click();
  e.stopPropagation();
}
// A door or window an airflow path makes: which path, and a button to make it the model's own.
function pathRows(id) {
  if (!isPathOpening(id)) return [];
  const n = Number(id.slice(1).split('.')[0]);
  return [`<div class="poprow"><span class="muted">Made by airflow path ${n + 1}</span><button type="button" class="pbtn" data-act="path-release" data-id="${id}" title="Make it the model's own: it stays where it is as the path moves, and the path makes it no more">Release</button></div>`];
}
// the airflow path's pop-up: its smoothness (one step when let go), apply, delete; an opening released
$('info').addEventListener('change', (e) => {
  const t = e.target;
  if ((t.dataset?.act === 'roof-base' || t.dataset?.act === 'roof-top') && !massing && model) {
    const id = Number(t.dataset.id), z = levelsNow()?.[Number(t.value)]?.z;
    roofEdit(id, t.dataset.act === 'roof-base' ? { z0: z } : { z1: z }, t.dataset.act === 'roof-base' ? 'roof eave level set' : 'roof ridge level set');
    showInfo(current());
    return;
  }
  if ((t.dataset?.act === 'roof-base' || t.dataset?.act === 'roof-top') && massing) {
    const id = Number(t.dataset.id), v = Number(t.value), act = t.dataset.act;
    massingChange((x) => { const r = roofOf(x, id); if (!r) return; if (act === 'roof-base') { r.base = v; if (r.top <= v) r.top = Math.min(v + 1, x.levels.length - 1); } else r.top = v; }, act === 'roof-base' ? 'roof eave level set' : 'roof ridge level set');
    showInfo(current());
    return;
  }
  if (t.dataset?.act !== 'path-smooth' || !massing) return;
  const id = Number(t.dataset.id);
  massingChange((x) => { setPathSmooth(x, id, Number(t.value) / 100); }, 'airflow path smoothness set');
});
$('info').addEventListener('click', (e) => {
  const re = e.target.closest('button[data-act="roof-edit"]');
  if (re) { editRoofOutlines(Number(re.dataset.id)); return; }
  const rb = e.target.closest('button[data-act="roof-del"]');
  if (rb && massing) { const id = Number(rb.dataset.id); view.select(null); massingChange((x) => deleteRoof(x, id), 'roof deleted'); return; }
  const b = e.target.closest('button[data-act^="path-"]');
  if (!b || !massing) return;
  const act = b.dataset.act, id = b.dataset.id;
  if (act === 'path-apply') { view.select(null); massingChange((x) => applyPath(x, Number(id)), 'airflow path applied'); }
  else if (act === 'path-del') { view.select(null); massingChange((x) => deletePath(x, Number(id)), 'airflow path deleted'); }
  else if (act === 'path-release') massingChange((x) => releasePathOpening(x, id), 'opening released from its path');
});
function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (!b || !model || b.disabled) return;
  const s = selected && model.surfaces[selected], base = assemblyOf(b), i = Number(b.dataset.i), act = b.dataset.act;
  if (act === 'layers') { layersOpen = !layersOpen; showInfo(current()); }
  else if (act === 'glz-move' && base) { applyEdit((tx) => GZ.movePane(tx, base, i, Number(b.dataset.dir)), `pane of ${base} moved`); occLibShow(); }
  else if (act === 'glz-del' && base) { applyEdit((tx) => GZ.removePane(tx, base, i), `pane of ${base} taken out`); occLibShow(); }
  else if (act === 'glz-add' && base) { applyEdit((tx) => GZ.addPane(tx, base), `pane added to ${base}`); occLibShow(); }
  else if (act === 'asm-edit') editAssembly(b.dataset.v);
  else if (act === 'wall-flip' || act === 'fline-flip') flipSelected();
  else if (act === 'wall-del') { const f = current(); if (f?.kind === 'wall') { const b = wallBetween(f); view.select(null); if (b?.zones.length > 1) deleteWallAsk(b); else massingChange((x) => deleteWall(x, f.item.id), 'wall deleted'); } }
  else if (act === 'layer-del' && base) applyEdit((tx) => removeLayer(tx, base, i), `layer of ${base}`);
  else if (act === 'layer-dup' && base) applyEdit((tx) => addLayer(tx, base, i + 1, layersOf(tx.epjson.Construction[base])[i]), `layer of ${base}`);
  else if (act === 'layer-mats') { occLibReveal('materials'); occLibShow(); }
  else if (act === 'layer-add' && base) applyEdit((tx) => { const l = layersOf(tx.epjson.Construction[base]); addLayer(tx, base, l.length, l[l.length - 1]); }, `layer of ${base}`);
  else if (act === 'copy' && s && base) {
    const box = b.closest('.poprow').querySelector('[data-act=copy-name]'), name = (box.value || box.placeholder).trim();
    if (name) applyEdit((tx, m) => { copyConstruction(tx, base, name); setSurfaceConstruction(tx, m, s.name, name); }, `copy of ${base}`);
  } else if (act === 'winedit' && model.windows[selected]) {
    if (winEdit.name === selected) winEdit.stop(); else winEdit.start(selected);
    showInfo(current());
  } else if (act === 'asm-new') {
    const first = materialNames()[0];
    let made = null;
    if (first) applyEdit((tx) => { made = newConstruction(tx, 'New assembly', [first]); }, 'new assembly');
    if (made) editAssembly(made);
  } else if (act === 'mat-dup') {
    let made = null;
    applyEdit((tx) => { made = copyMaterial(tx, b.dataset.v, `${b.dataset.v} copy`); }, `material ${b.dataset.v} duplicated`);
    if (made) { editMaterial(made); $('objlib').querySelector(`.olmatrow[data-m="${CSS.escape(made)}"] input[data-act="mat-name"]`)?.select(); }
  } else if (act === 'mat-new') {
    let made = null;
    applyEdit((tx) => { made = newMaterial(tx, $('lib-kind').value, 'New material'); }, 'new material');
    if (made) { editMaterial(made); $('objlib').querySelector(`.olmatrow[data-m="${CSS.escape(made)}"] input[data-act="mat-name"]`)?.select(); }
  }
  else if (act === 'mat-del') applyEdit((tx) => removeMaterial(tx, b.dataset.v), `material ${b.dataset.v} removed`);
}
$('massing').addEventListener('change', onChange);
for (const id of ['info', 'library', 'objlib']) {
  $(id).addEventListener('change', onChange);
  $(id).addEventListener('keydown', onKey);
  $(id).addEventListener('click', onClick);
}
function refreshPanels() { showInfo(current()); renderLibrary(); massingUI.render(); }
// The library's templates as the Assemblies tab's picker: by set, each assembly's type named
// ----- "From the library…": the templates, searched -----
// Typed words, each found anywhere in a name (or its set, or what it is made of), narrow the list; a
// click, or Enter on the one lit (the arrows move it), brings it into the model (templatePicked).
const TPL_LISTS = {
  'asm-tpl': () => [
    ...CS_ASSEMBLIES.map(([n, type, set, layers]) => ({ v: `a|${n}`, name: n, note: `${ASM_TYPES[type] || type} | RSI ${fmt(csRsi(layers), 2)}`, group: CS_SETS[set][0], set })),
    ...CS_GLAZING.map(([n, set, u]) => ({ v: `g|${n}`, name: n, note: `Glazing | U ${fmt(u, 2)}`, group: CS_SETS[set][0], set })),
  ].sort((a, b) => a.set - b.set),
  'mat-tpl': () => Object.entries(CS_MATERIALS).map(([n, r]) => ({ v: n, name: n, note: `k ${r[2]} | ρ ${r[3]} | c ${r[4]}`, group: r[0] }))
    .sort((a, b) => (a.group === 'DOE reference buildings') - (b.group === 'DOE reference buildings') || a.group.localeCompare(b.group) || a.name.localeCompare(b.name)),
};
// a template assembly's RSI (m²·K/W, its layers only, no air films): each layer's thickness over its
// material's conductivity
const csRsi = (layers) => layers.reduce((r, [m, t]) => { const k = CS_MATERIALS[m]?.[2]; return r + (k > 0 ? t / k : 0); }, 0);
const tplCache = {};
const tplItems = (act) => (/^type-/.test(act) ? typeAsmItems(act.slice(5)) : /^ztpl-/.test(act) ? zoneTplItems(act.slice(5)) : (tplCache[act] ||= TPL_LISTS[act]()));
// a zone's templates (the model's own first): space uses with their people, lighting and equipment
function zoneTplItems(kind) {
  const f = (v, d) => (v === null || v === undefined ? null : fmt(v, d));
  if (kind === 'space') return ZT.spaceUses(model.epjson).map((t) => ({ v: t.key, name: t.name, group: t.group, note: [f(t.v.people, 3) && `${f(t.v.people, 3)} p/m²`, f(t.v.lights, 1) && `lights ${f(t.v.lights, 1)}`, f(t.v.equip, 1) && `equip. ${f(t.v.equip, 1)} W/m²`].filter(Boolean).join(' | ') }));
  return ZT.zoneSets(model.epjson).map((t) => ({ v: t.key, name: t.name, group: t.group, note: '' }));
}
// cur: the value it holds now (a zone's template), shown as its placeholder (cls tplcur: in ink)
function tplSearch(act, title, { placeholder = 'From the library…', data = '', cls = '', cur = null } = {}) {
  return `<div class="tplpick" data-tpl="${act}" ${data}><input type="search" class="popsel tplq ${cls}" placeholder="${esc(placeholder)}" title="${esc(title)}" autocomplete="off" spellcheck="false"${cur === null ? '' : ` data-cur="${esc(cur)}"`}><div class="tpllist" hidden></div></div>`;
}
function tplFilter(box) {
  const input = box.querySelector('.tplq'), list = box.querySelector('.tpllist');
  const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const mats = box.dataset.tpl === 'mat-tpl', figs = (note) => Object.fromEntries(note.split(' | ').map((x) => x.split(' ')));
  const found = (box._items || tplItems(box.dataset.tpl)).filter((x) => { if (mats) return matMatch(input.value, `${x.name} ${x.group}`, figs(x.note)); const h = `${x.name} ${x.group} ${x.note}${/glazing/i.test(x.note) ? ' window' : ''}`.toLowerCase(); return words.every((w) => h.includes(w)); });
  const shown = found.slice(0, 300);
  let g = null, html = '';
  const lit = words.length ? 0 : Math.max(0, shown.findIndex((x) => x.on)); // nothing typed: the one it has
  shown.forEach((x, i) => {
    if (x.group !== g) { g = x.group; if (g) html += `<div class="tplgrp">${esc(g)}</div>`; }
    html += `<div class="tplopt${i === lit ? ' on' : ''}" data-v="${esc(x.v)}" title="${esc(x.name)}"><span class="tplname">${esc(x.name)}</span>${x.note ? `<span class="tplnote">${esc(x.note)}</span>` : ''}</div>`;
  });
  if (!shown.length) html = '<div class="tplnone">None contains that</div>';
  else if (found.length > shown.length) html += `<div class="tplnone">${found.length - shown.length} more: type more to narrow</div>`;
  list.innerHTML = html;
  // over everything, below the box (above it where there is more room there)
  const r = input.getBoundingClientRect(), below = innerHeight - r.bottom, up = below < 240 && r.top > below, w = Math.max(r.width, 300);
  Object.assign(list.style, { left: `${Math.max(4, Math.min(r.left, innerWidth - w - 4))}px`, width: `${w}px`, maxHeight: `${Math.min(340, (up ? r.top : below) - 8)}px`, top: up ? '' : `${r.bottom + 2}px`, bottom: up ? `${innerHeight - r.top + 2}px` : '' });
  list.hidden = false;
  if (lit) list.querySelector('.tplopt.on')?.scrollIntoView({ block: 'nearest' });
}
function tplChoose(o) {
  const box = o.closest('.tplpick'), input = box.querySelector('.tplq');
  input.value = ''; box.querySelector('.tpllist').hidden = true; input.blur();
  if (box._pick) box._pick(o.dataset.v); else templatePicked(box.dataset.tpl, o.dataset.v, box);
}
// ----- a long list (a schedule, a Typical or Max, an assembly...) opened as a search box -----
// A list of SEL_MIN options or more, in a pop-up, the library or the Zones window, opens as the
// templates' search box over it (any words of an option or its group); the list underneath keeps its
// value and gets the change, so it is handled as before. Keys on the list itself work as a list's.
const SEL_MIN = 8;
function selSearch(sel) {
  document.querySelector('.tplpick.selpick')?.remove();
  const r = sel.getBoundingClientRect(), cur = sel.selectedOptions[0];
  const box = document.createElement('div');
  box.className = 'tplpick selpick';
  box._items = [...sel.options].filter((o) => !o.disabled && o.value !== '__varies')
    .map((o) => ({ v: o.value, name: o.textContent, note: '', group: o.parentElement.tagName === 'OPTGROUP' ? o.parentElement.label : '', on: o === cur }));
  box._pick = (v) => { box.remove(); if (sel.value === v && !sel.classList.contains('varies')) return; sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true })); };
  box.innerHTML = `<input type="search" class="popsel tplq tplcur" autocomplete="off" spellcheck="false" placeholder="${esc(cur && cur.value !== '__varies' ? cur.textContent : 'varies')}" title="Type any words of one to find it; Enter or a click picks it, Esc leaves it as it is"><div class="tpllist" hidden></div>`;
  Object.assign(box.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, zIndex: 60 });
  box.querySelector('.tplq').style.height = `${r.height}px`;
  document.body.appendChild(box);
  box.querySelector('.tplq').focus();
  tplFilter(box);
}
document.addEventListener('mousedown', (e) => {
  const sel = e.target.closest?.('select');
  if (!sel || sel.disabled || sel.multiple || e.button !== 0 || sel.options.length < SEL_MIN || !sel.closest('#info, #objlib, #library, #massing')) return;
  e.preventDefault(); // (not the browser's own list)
  selSearch(sel);
}, true);
// let go (a pick, Esc, a click elsewhere) or its pane scrolled: gone
document.addEventListener('focusout', (e) => { const b = e.target.closest?.('.tplpick.selpick'); if (b) setTimeout(() => b.remove(), 0); });
document.addEventListener('scroll', (e) => { const b = document.querySelector('.tplpick.selpick'); if (b && !b.contains(e.target)) b.remove(); }, true);
document.addEventListener('focusin', (e) => { if (e.target.matches?.('.tplq')) tplFilter(e.target.closest('.tplpick')); });
document.addEventListener('input', (e) => { if (e.target.matches?.('.tplq')) { tplFilter(e.target.closest('.tplpick')); matRowsFilter(e.target); } });
// The materials' search (at the foot of the Materials tab) narrows the model's own materials too: by any
// words of a name or any figure (k, ρ, c...), as the library's below it.
function matRowsFilter(input) {
  if (input.closest('.tplpick')?.dataset.tpl !== 'mat-tpl') return;
  const q = input.value;
  for (const box of document.querySelectorAll('.objlib .olmats')) {
    // (the list keeps its height while narrowed, so the search below it stays where it is)
    if (q.trim() && !box.style.minHeight) box.style.minHeight = `${box.offsetHeight}px`;
    if (!q.trim()) box.style.minHeight = '';
    const words = [...box.querySelectorAll('.olmathd [data-ol-matsort]')].slice(1).map((x) => x.textContent.replace(/[▾▴]/g, '').trim());
    for (const row of box.querySelectorAll('.olmatrow[data-m]')) {
      const ins = [...row.querySelectorAll('input')], props = Object.fromEntries(ins.slice(1).map((x, n) => [words[n], x.value]));
      row.hidden = !matMatch(q, ins[0].value, props);
    }
  }
}
// A materials search: any words of the name (or the figures), and a property's letter followed by a
// figure (k 0.89, ρ 800: p or rho for ρ, c 1000) matches that property's figure.
const MAT_KEYS = { k: 'k', p: 'ρ', rho: 'ρ', 'ρ': 'ρ', c: 'c', d: 'ρ' };
function matMatch(q, name, props) {
  const t = q.trim().toLowerCase().split(/\s+/).filter(Boolean), hay = `${name} ${Object.values(props).join(' ')}`.toLowerCase();
  const num = (x) => /^[\d.,]+$/.test(x || '');
  for (let i = 0; i < t.length; i++) {
    const key = MAT_KEYS[t[i]];
    if (key && num(t[i + 1])) {
      const v = props[key] ?? props[Object.keys(props).find((n) => n.toLowerCase() === key)];
      if (v === undefined || !String(v).includes(t[i + 1].replace(',', '.'))) return false;
      i++;
    } else if (!hay.includes(t[i])) return false;
  }
  return true;
}
document.addEventListener('focusout', (e) => { if (e.target.matches?.('.tplq')) { const l = e.target.closest('.tplpick').querySelector('.tpllist'); setTimeout(() => { l.hidden = true; }, 0); } });
document.addEventListener('pointerdown', (e) => { const o = e.target.closest?.('.tplopt'); if (o) { e.preventDefault(); tplChoose(o); } else if (e.target.closest?.('.tpllist')) e.preventDefault(); });
document.addEventListener('keydown', (e) => {
  if (!e.target.matches?.('.tplq')) return;
  const box = e.target.closest('.tplpick'), list = box.querySelector('.tpllist'), opts = [...list.querySelectorAll('.tplopt')], i = opts.findIndex((o) => o.classList.contains('on'));
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (list.hidden) { tplFilter(box); return; }
    const j = Math.max(0, Math.min(opts.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
    opts[i]?.classList.remove('on'); opts[j]?.classList.add('on'); opts[j]?.scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter') { e.preventDefault(); if (opts[i] && !list.hidden) tplChoose(opts[i]); }
  else if (e.key === 'Escape') { e.preventDefault(); if (list.hidden || !e.target.value) { e.target.blur(); if (box.classList.contains('selpick')) box.remove(); } else { e.target.value = ''; tplFilter(box); } }
  e.stopPropagation(); // the keys are the box's (in the capture: before the library's and the page's own)
}, true);
// a template picked: an assembly (a|name) or glazing (g|name) brought in and opened in the library; a
// material brought in 100 mm thick and shown in Materials
function templatePicked(act, v, box) {
  if (/^type-/.test(act)) { occLib.api.onSet(box.dataset.type, 'asm', v); return; }
  if (/^ztpl-/.test(act)) { const z = multiZones?.[0] || box.closest('[data-zone-name]')?.dataset.zoneName || selected; if (model?.zones[z]) zoneTemplateGive(act.slice(5), v, z); return; }
  if (act === 'asm-tpl') {
    const [k, name] = [v.slice(0, 1), v.slice(2)];
    let made = null;
    applyEdit((tx) => { made = k === 'g' ? addCsGlazing(tx, name) : addCsAssembly(tx, name); }, `${name} from the library`);
    const q = made && asmItems().find((x) => x.id === made);
    if (q) { occLib.focus = { cat: q.cat, id: made }; occLib.shut?.delete(q.cat); occLibShow(); requestAnimationFrame(() => $('objlib').querySelector(`[data-ol-pick="${CSS.escape(made)}"]`)?.scrollIntoView({ block: 'nearest' })); }
  } else if (act === 'mat-tpl') {
    let made = null;
    applyEdit((tx) => { made = addCsMaterial(tx, v, 0.1); }, `${v} from the library`);
    if (made) editMaterial(made);
  }
}
// ----- the model's assemblies in the library (its Assemblies tab) -----
// Each one's section: its type (edit.js assemblyTypeOf: its own, else the surfaces using it most, else
// its name), or glazing; its tile drawn in section (a wall's outside at the left, a roof's on top, a
// floor's below), its R and thickness.
const ASM_CAT = { Facade: 'asm-facade', Partition: 'asm-partition', Roof: 'asm-roof', InteriorFloor: 'asm-intfloor', ExteriorFloor: 'asm-extfloor', GroundFloor: 'asm-ground', Door: 'asm-door' };
const alongOf = (cat) => (cat === 'asm-facade' || cat === 'asm-partition' || cat === 'asm-door' ? 'wall' : cat === 'asm-roof' ? 'roof' : 'floor');
// The model's opaque assemblies as a picker's options, grouped by type (first: the one given, as a
// surface's class would have), cur selected; extra: names to list though they are not in the model yet.
function asmOptions(cur, first = null, extra = []) {
  const items = asmItems().filter((q) => q.cat !== 'asm-glazing'), types = Object.keys(ASM_TYPES).sort((a, b) => (b === first) - (a === first));
  const more = extra.filter((n) => !items.some((q) => q.id === n)).map((n) => `<option${n === cur ? ' selected' : ''}>${esc(n)}</option>`).join('');
  return more + types.map((t) => { const l = items.filter((q) => q.type === t); return l.length ? `<optgroup label="${esc(ASM_TYPES[t])}">${l.map((q) => `<option${q.id === cur ? ' selected' : ''}>${esc(q.id)}</option>`).join('')}</optgroup>` : ''; }).join('');
}
const ASM_FILL = { ins: '#F3E3BD', mas: '#C9CECB', wood: '#E3CBA2', board: '#ECEDEA', metal: '#9AA5A2', gap: '#FFFFFF', res: '#DADDDB' };
let asmCache = null;
function asmItems() {
  if (!model) return [];
  if (asmCache?.m === model && asmCache.n === undoStack.length) return asmCache.items;
  const ep = model.epjson, count = {};
  for (const s of Object.values(model.surfaces || {})) { const n = baseConstruction(s.construction || ''), c = (count[n] ||= {}); c[s.csType] = (c[s.csType] || 0) + 1; }
  for (const d of Object.values(model.doors || {})) { const n = baseConstruction(d.construction || ''), c = (count[n] ||= {}); c.Door = (c.Door || 0) + 1; }
  const items = [];
  for (const name of Object.keys(ep.Construction || {}).filter((n) => !n.endsWith('_FLIPPED')).sort()) {
    const c = constructionProperties(ep, name);
    if (!c) continue;
    const type = c.glazing ? null : assemblyTypeOf(ep, name, count[name]), cat = type ? ASM_CAT[type] : 'asm-glazing';
    items.push({ id: name, cat, type, name, uses: constructionUses(ep, name), pic: asmPic(ep, name, cat), fig: c.glazing ? (c.uFactor ? `U ${fmt(c.uFactor, 2)}` : 'glazing') : `RSI ${fmt(c.R, 2)} | ${fmt((c.thickness || 0) * 1000, 0)} mm`, rsi: c.glazing ? (c.uFactor ? 1 / c.uFactor : null) : c.R, thick: c.thickness || 0 });
  }
  asmCache = { m: model, n: undoStack.length, items };
  return items;
}
function asmPic(ep, name, cat) {
  const svg = (g) => `<svg viewBox="0 0 64 44" width="64" height="44" aria-hidden="true">${g}</svg>`;
  if (cat === 'asm-glazing') {
    // in section, outside at the left: panes and gaps as thick as they are (a simple glazing: one band)
    const gl = layersOf(ep.Construction[name] || {}), gt = gl.map((m) => { const ty = materialType(ep, m); return ty === 'WindowMaterial:SimpleGlazingSystem' ? 0 : ep[ty]?.[m]?.thickness || 0; });
    const tot = gt.reduce((a, b) => a + b, 0);
    if (!tot) return svg('<rect x="28" y="6" width="8" height="32" fill="#5AA6E0" fill-opacity="0.25" stroke="#2F6F68" stroke-width="1"/>');
    const span = Math.min(44, 8 + tot * 600), raw = gt.map((x) => Math.max(2, (x / tot) * span)), k = span / raw.reduce((a, b) => a + b, 0);
    let at = (64 - span) / 2, g = '';
    gl.forEach((m, i) => {
      const w = raw[i] * k, glass = materialType(ep, m) === 'WindowMaterial:Glazing';
      g += `<rect x="${at.toFixed(1)}" y="6" width="${w.toFixed(1)}" height="32" fill="${glass ? '#5AA6E0' : '#FFFFFF'}" fill-opacity="${glass ? 0.4 : 1}" stroke="#2F6F68" stroke-width="${glass ? 0.8 : 0.4}"${glass ? '' : ' stroke-dasharray="1.5 1.5"'}/>`;
      at += w;
    });
    return svg(g);
  }
  const layers = layersOf(ep.Construction[name] || {}), t = layers.map((m) => (materialType(ep, m) === 'Material' ? ep.Material[m].thickness || 0 : 0));
  const wall = alongOf(cat) === 'wall', span = wall ? 44 : 30, tot = t.reduce((a, b) => a + b, 0) || 1, raw = t.map((x) => Math.max(2.5, (x / tot) * span)), k = span / (raw.reduce((a, b) => a + b, 0) || 1);
  let at = wall ? (64 - span) / 2 : (44 - span) / 2, g = '';
  const order = alongOf(cat) === 'floor' ? layers.map((m, i) => i).reverse() : layers.map((m, i) => i);
  for (const i of order) {
    const w = raw[i] * k, f = ASM_FILL[materialLook(ep, layers[i])] || '#DADDDB';
    g += wall ? `<rect x="${at.toFixed(1)}" y="6" width="${w.toFixed(1)}" height="32" fill="${f}" stroke="#56625F" stroke-width="0.6"/>` : `<rect x="6" y="${at.toFixed(1)}" width="52" height="${w.toFixed(1)}" fill="${f}" stroke="#56625F" stroke-width="0.6"/>`;
    at += w;
  }
  return svg(g);
}
// an assembly's settings in the library: its section and layers, as a surface's pop-up shows them
function asmPane(name) {
  const q = asmItems().find((x) => x.id === name);
  if (!q) return '';
  if (q.cat === 'asm-glazing') return glazingPane(name, q);
  const along = alongOf(q.cat);
  const type = `<label class="olrow"><span class="tipped" title="Type: where it is listed, in the library and the assembly lists (any assembly can go on any wall, roof or floor)">Type</span><select class="popsel" data-act="asm-type" data-v="${esc(name)}">${Object.entries(ASM_TYPES).map(([t, l]) => `<option value="${t}"${t === q.type ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  return type + assemblyEditor(name, { along, film: FILMS[along] ?? 0.17 }).map((r) => (r.startsWith('<div') ? r : `<div>${r}</div>`)).join('');
}
// A glazing in the library: its figures and its layers, outside to inside, each with its thickness (glass
// and gas; a simple glazing is one layer with none: EnergyPlus takes its U, SHGC and visible
// transmittance for the whole window), shown greyed: a glazing is taken as tested, not changed here
function glazingPane(name, q) {
  const ep = model.epjson, c = constructionProperties(ep, name), layers = layersOf(ep.Construction[name] || {});
  const copy = GZ.glazingCopyOf(ep, name), editable = copy && GZ.isLayeredGlazing(ep, name);
  const tested = copy
    ? `Not tested: a copy of ${copy.from}, changed here. Its gaps' thickness and gas can be changed, and its panes added, taken out, moved or swapped for another of the model's glass; a pane's own thickness cannot (its optical data were measured at it)`
    : "A glazing is taken as tested: its figures are its maker's or its standard's, so they are not changed here. Duplicate it to change a copy's gaps and panes, or bring another in from the library";
  const ucalc = "EnergyPlus works out its U and SHGC from the layers when it runs (its window calculation: each gap's convection and radiation, so a gap's resistance is not in proportion to its thickness, and past about 13 to 16 mm the gas starts to circulate); nothing is added up here";
  const figs = c.uFactor ? `U ${fmt(c.uFactor, 2)} W/m²·K | SHGC ${fmt(c.shgc, 2)} | VT ${fmt(c.visibleTransmittance, 2)}` : `${fmt((c.thickness || 0) * 1000, 1)} mm | <span class="tipped" title="${esc(ucalc)}">U from EnergyPlus</span>`;
  const KIND = { 'WindowMaterial:Glazing': 'glass', 'WindowMaterial:Gas': 'gas', 'WindowMaterial:GasMixture': 'gas', 'WindowMaterial:SimpleGlazingSystem': 'simple', 'WindowMaterial:Shade': 'shade', 'WindowMaterial:Blind': 'blind' };
  if (editable) return glazingCopyPane(name, q, layers, KIND, figs, tested);
  const rows = layers.map((m, i) => {
    const type = materialType(ep, m), f = ep[type]?.[m] || {}, kind = KIND[type] || 'layer';
    const t = kind === 'simple' ? '<span class="muted" title="A simple glazing has no layers in EnergyPlus: its U-factor, SHGC and visible transmittance stand for the whole window, glass and gaps together, so it has no thickness">no thickness</span>'
      : `<input class="popnum" disabled value="${f.thickness ? +(f.thickness * 1000).toFixed(1) : '–'}" title="Thickness, mm (${tested.split(':')[0].toLowerCase()})"> mm`;
    const note = kind === 'gas' ? (f.gas_type || 'gas') : kind === 'glass' ? 'glass' : kind;
    return `<div class="poplayer glz"><span class="lnum" title="${i ? `Layer ${i + 1} from the outside` : 'Outermost, on the outside'}">${i + 1}</span><span class="lname" title="${esc(m)} (${esc(note)})">${esc(m.replace(/_\d*\.\d+_.*$/, '').trim())}</span>${t}</div>`;
  });
  return `<div class="popdraw">${glazingDrawing(ep, layers, KIND)}</div><div class="muted"><span>${figs}</span> | ${q.uses} window${q.uses === 1 ? '' : 's'} | <span class="tipped" title="${esc(tested)}">${copy ? 'not tested' : 'tested'}</span></div>`
    + `<div class="lside">▲ Outside</div><div class="layers glz">${rows.join('')}</div><div class="lside">▼ Inside</div>`;
}
// a layered glazing's copy: each pane a list of the model's glass (its thickness greyed), moved out or in
// or taken out; each gap its thickness and gas; a pane added on the inside (glazing.js)
function glazingCopyPane(name, q, layers, KIND, figs, tested) {
  const ep = model.epjson, glass = Object.keys(ep['WindowMaterial:Glazing'] || {}).sort();
  const panes = layers.map((m, i) => (KIND[materialType(ep, m)] === 'glass' ? i : -1)).filter((i) => i >= 0);
  const short = (m) => m.replace(/_\d*\.\d+_.*$/, '').trim();
  const rows = layers.map((m, i) => {
    const f = ep[materialType(ep, m)]?.[m] || {}, k = panes.indexOf(i), num = `<span class="lnum" title="${i ? `Layer ${i + 1} from the outside` : 'Outermost, on the outside'}">${i + 1}</span>`;
    if (k >= 0) {
      return `<div class="poplayer glz">${num}<select class="popsel lname" data-act="glz-pane" data-i="${i}" title="${esc(`${m}: swap it for another of the model's glass`)}">${glass.map((n) => `<option value="${esc(n)}"${n === m ? ' selected' : ''}>${esc(short(n))}</option>`).join('')}</select>`
        + `<input class="popnum" disabled value="${f.thickness ? +(f.thickness * 1000).toFixed(1) : '–'}" title="Thickness, mm: the pane's own (its optical data were measured at it)"> mm`
        + `<button type="button" class="pbtn x" data-act="glz-move" data-dir="-1" data-i="${i}" title="Move this pane one place out"${k > 0 ? '' : ' disabled'}>▲</button>`
        + `<button type="button" class="pbtn x" data-act="glz-move" data-dir="1" data-i="${i}" title="Move this pane one place in"${k < panes.length - 1 ? '' : ' disabled'}>▼</button>`
        + `<button type="button" class="pbtn x" data-act="glz-del" data-i="${i}" title="Take this pane out, with its gap"${panes.length > 1 ? '' : ' disabled'}>×</button></div>`;
    }
    return `<div class="poplayer glz gap">${num}<select class="popsel lname" data-act="glz-gas" data-i="${i}" title="The gas in this gap">${GZ.GASES.map((g) => `<option${g === f.gas_type ? ' selected' : ''}>${g}</option>`).join('')}</select>`
      + `<input class="popnum" data-act="glz-gap" data-i="${i}" value="${f.thickness ? +(f.thickness * 1000).toFixed(1) : ''}" title="The gap's thickness, mm"> mm</div>`;
  });
  return `<div class="popdraw">${glazingDrawing(ep, layers, KIND)}</div><div class="muted"><span>${figs}</span> | ${q.uses} window${q.uses === 1 ? '' : 's'} | <span class="tipped" title="${esc(tested)}">not tested</span></div>`
    + `<div class="lside">▲ Outside</div><div class="layers glz">${rows.join('')}</div><div class="lside">▼ Inside</div>`
    + `<div class="poprow"><button type="button" class="pbtn" data-act="glz-add" title="Another pane on the inside, of the innermost one's glass, behind a gap as the innermost one (EnergyPlus takes up to ${GZ.MAX_PANES})"${panes.length < GZ.MAX_PANES ? '' : ' disabled'}>New pane</button></div>`;
}
// a glazing in section, outside at the left: glass panes and gas gaps as thick as they are (a simple
// glazing: one band, the whole window)
function glazingDrawing(ep, layers, KIND) {
  const t = layers.map((m) => { const ty = materialType(ep, m); return KIND[ty] === 'simple' ? 0 : ep[ty]?.[m]?.thickness || 0; });
  const total = t.reduce((a, b) => a + b, 0), W = 300, H = 74, span = 200;
  let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="asm" role="img" aria-label="The glazing in section">`;
  if (!total) {
    s += `<g><title>A simple glazing: one U, SHGC and visible transmittance for the whole window</title><rect x="140" y="10" width="20" height="48" fill="#5AA6E0" fill-opacity="0.25" stroke="#2F6F68" stroke-width="1"/></g>`;
    return s + '<text x="135" y="38" class="side" text-anchor="end">Outside</text><text x="165" y="38" class="side">Inside</text></svg>';
  }
  const raw = t.map((x) => Math.max(3, (x / total) * span)), k = span / raw.reduce((a, b) => a + b, 0);
  let at = 50;
  layers.forEach((m, i) => {
    const w = raw[i] * k, kind = KIND[materialType(ep, m)], glass = kind === 'glass';
    s += `<g><title>${esc(`${i + 1}. ${m.replace(/_\d*\.\d+_.*$/, '').trim()}, ${fmt(t[i] * 1000, 1)} mm`)}</title><rect x="${at.toFixed(1)}" y="10" width="${w.toFixed(1)}" height="48" fill="${glass ? '#5AA6E0' : '#FFFFFF'}" fill-opacity="${glass ? 0.35 : 1}" stroke="#2F6F68" stroke-width="${glass ? 1 : 0.5}"${glass ? '' : ' stroke-dasharray="2 2"'}/>`;
    if (w >= 12) s += `<text x="${(at + w / 2).toFixed(1)}" y="37" class="lyn">${i + 1}</text>`;
    s += '</g>';
    at += w;
  });
  return s + `<text x="45" y="38" class="side" text-anchor="end">Outside</text><text x="${at + 5}" y="38" class="side">Inside</text></svg>`;
}
// The assembly the selection has, for the library: a surface's, a drawn wall's
function asmSelected() {
  const f = current();
  if (f?.kind === 'wall') { const w = massing?.walls?.find((x) => x.id === f.item.id), id = w && (w.asm || 'Generic Exterior Wall'); return w ? { cat: asmItems().find((x) => x.id === id)?.cat || 'asm-facade', id } : null; }
  const s = selected && model?.surfaces[selected];
  if (!s) return null;
  const id = baseConstruction(s.construction), q = asmItems().find((x) => x.id === id);
  return q ? { cat: q.cat, id } : null;
}
// An assembly given to the selection (a surface, a drawn wall, a window's glazing); true when given.
function asmGive(id) {
  const f = current(), q = asmItems().find((x) => x.id === id);
  if (!q) return false;
  if (f?.kind === 'wall') { if (q.cat === 'asm-glazing') return false; massingChange((x) => { const w = x.walls.find((y) => y.id === f.item.id); if (w) w.asm = id; }, `wall given ${id}`); return true; }
  const s = selected && model?.surfaces[selected];
  if (s && q.cat !== 'asm-glazing') { applyEdit((tx, m) => setSurfaceConstruction(tx, m, s.name, id), `assembly of ${s.name}`); return true; }
  const w = selected && model?.windows[selected];
  if (w && q.cat === 'asm-glazing') { openGiveAsm([w.name], id); return true; }
  return false;
}
// The library follows the selection: an array, crowd or light at Populate, a window or door at
// Openings, a surface or drawn wall at Assemblies (open or not as it was).
let libFollowed = null;
function libFollow() {
  if (selected === libFollowed) return;
  libFollowed = selected;
  newAsked = null; // New asked over another selection: let go
  if (!selected || !occLibOpen) return;
  const f = current();
  const tab = occFind(selected) ? 'populate'
    : model?.windows[selected] || (view.doors || []).some((d) => d.name === selected) || net?.links.some((l) => l.name === selected && l.door) ? 'openings'
    : f?.kind === 'wall' || model?.surfaces[selected] ? 'assemblies' : null;
  if (!tab) return;
  occLib.focus = null;
  if (occLib.tab !== tab) occLib.setTab(tab); else occLib.refresh();
}

// ---------- massing ----------
// A building modelled from scratch: zones standing on levels, each face with a window array
// (src/model/massing.js). The massing is kept beside the model; each change to it rewrites the model's
// geometry as one undoable edit, keeping the assemblies, loads and settings changed since.
let massing = null;
const massingUI = massingPanel($('massing'), {
  get: () => massing, model: () => model, change: massingChange,
  zoneExtra: (name) => zoneExtraRows(name),
  // Shift: added to the selection (or let go), as Shift-click in a view; a plain click: that zone alone
  onPick: (name, add) => {
    if (!model?.zones[name]) return;
    if (add) { view.addMode = true; showInfo(view.find(name)); return; }
    if (selected !== name || selection.size > 1) { view.clicked = true; view.select(name); }
  },
  chosen: () => (model ? principalOf(selection).filter((n) => model.zones[n]) : []),
  onRendered: (box) => { occScheduleMount(box); zsetMark(box); },
});
// Several zones selected, the Zones window shows the first's settings (its .zset): a field reading
// "varies" differs between them, and a change is given to all of them as the pop-up gives it (multiApply,
// one undo step). The schedules are each zone's own.
let zsetZones = null, zsetTwins = null;
function zsetMark(box) {
  zsetZones = zsetTwins = null;
  const set = box.querySelector('.zset'), zones = principalOf(selection).filter((n) => model?.zones[n]);
  if (!set || zones.length < 2 || set.dataset.zoneName !== zones[0]) return;
  zsetZones = zones;
  zsetTwins = multiMark(set, zones, (z) => `<div class="zset" data-zone-name="${esc(z)}">${zoneExtraRows(z)}</div>`);
}
$('massing').addEventListener('focusin', (e) => {
  const t = e.target;
  if (!zsetZones || !t.closest?.('.zset') || !t.classList?.contains('varies') || t.tagName !== 'INPUT' || t.type === 'checkbox' || t.classList.contains('tplq')) return;
  if (!t.value) { t.value = t.dataset.first ?? ''; t.select?.(); }
});
$('massing').addEventListener('change', (e) => {
  const t = e.target;
  if (!zsetZones || multiApplying || !t.closest?.('.zset') || t.closest('[data-sched-zone], .occsched, .schedbox') || t.classList.contains('tplq')) return;
  e.stopImmediatePropagation();
  if (t.value === '__varies') return;
  multiApply(t, zsetZones, 'zone', zsetTwins);
  massingUI.render();
}, true);
// A zone's settings in the Zones window: its space use and ventilation (as its pop-up), and its
// assemblies by surface class (ClimateStudio's construction template), each class set for all the
// zone's surfaces of it at once.
function zoneExtraRows(name) {
  const z = model?.zones[name];
  if (!z) return '';
  const rows = [...zoneRows(z), ...zoneConstructionRows(name)];
  return rows.map((r) => (r.startsWith('<div') ? r : `<div>${r}</div>`)).join('');
}
// The zone pop-up's tabs (as ClimateStudio's zone settings): its space use (levels, occupancy, loads),
// ventilation, assemblies (each class of its surfaces, or a whole set at once) and the air through it.
const ZONE_TABS = [
  ['use', 'Space use', 'Its levels, people, lighting and equipment'],
  ['vent', 'Ventilation', 'Outdoor air, infiltration and when its windows open'],
  ['asm', 'Assemblies', 'The assembly of each class of its surfaces, or a typical set for all of them'],
  ['air', 'Air', 'The air through it now, and its windows'],
];
let zoneTab = 'use';
$('info').addEventListener('click', (e) => {
  const t = e.target.closest('[data-ztab]');
  if (t) { zoneTab = t.dataset.ztab; showInfo(current()); return; }
  const b = e.target.closest('[data-ztpl-save], [data-ztpl-dup], [data-ztpl-del]');
  if (b && model) zoneTemplateAct(b);
});
// ----- zone templates (zonetemplates.js): an assembly set and a space use, each on its tab's first line -----
// The zones a template goes to: the selected zones, else the one in the pop-up.
const tplZones = (zone) => { const zs = [...selection].filter((n) => model.zones[n]); return zs.length > 1 && zs.includes(zone) ? zs : [zone]; };
// the zones selected (not the zone of a surface or array selected)
const tplSelZones = () => (model ? [...new Set([selected, ...selection])].filter((n) => n && model.zones[n]) : []);
const tplDensity = (zone) => model.zones[zone]?.people?.density?.value ?? null;
// the template's line: its list (Custom while the zone no longer matches its own, "changed from" it),
// and under it Save (Custom: a name, then saved as the model's own), or the name to rename it, Duplicate
// and Delete (the model's own), or Duplicate (the library's: a copy of the model's own, to change)
const name0 = (key) => key.slice(key.indexOf('|') + 1);
function templateRows(kind, zone, list, st, tip) {
  const word = kind === 'zset' ? 'set' : 'space use', on = st.matches ? st.key : null, from = st.key && !st.matches ? (st.set || st.use)?.name : null;
  // a search box (any words typed, as the library's), the zone's own shown in it (Custom while it no
  // longer matches one)
  const cur = on ? list.find((t) => t.key === on)?.name || name0(on) : `Custom${from ? ` | changed from ${from}` : ''}`;
  const rows = [`<div class="poprow">${tplSearch(`ztpl-${kind}`, `${tip}. Type any words of its name or group to find one`, { placeholder: cur, cls: 'tplcur', cur: on || 'custom' })}</div>`];
  const own = on && on.startsWith('own|'), name = on ? on.slice(on.indexOf('|') + 1) : null;
  if (!on) {
    const ph = from && st.key.startsWith('own|') ? from : from ? `${from} copy` : `A name for this ${word}`;
    rows.push(`<div class="poprow"><input class="popname" data-ztpl-name="${kind}" placeholder="${esc(ph)}" title="${esc(`A name for this zone's ${word}, saved as one of the model's own${from && st.key.startsWith('own|') ? `. Left as ${from}: that ${word} takes this zone's, and so does every zone of it` : ''}`)}"><button type="button" class="pbtn" data-ztpl-save="${kind}" title="${esc(`Save this zone's ${word} as one of the model's own, under the name typed`)}">Save</button></div>`);
  } else if (own) {
    rows.push(`<div class="poprow"><input class="popname" data-ztpl-rename="${kind}" data-v="${esc(name)}" value="${esc(name)}" title="${esc(`Its name: type a new one to rename it (the zones of it follow)`)}"><button type="button" class="pbtn" data-ztpl-dup="${kind}" title="${esc(`A copy of it, given to this zone, to change and save`)}">Duplicate</button><button type="button" class="pbtn danger" data-ztpl-del="${kind}" title="${esc(`Take it out of the model (the zones of it keep what they have, as Custom)`)}">Delete</button></div>`);
  } else rows.push(`<div class="poprow"><button type="button" class="pbtn" data-ztpl-dup="${kind}" title="${esc(`A copy of it as one of the model's own, given to this zone, to change and save (the library's stay as they are)`)}">Duplicate</button></div>`);
  return rows;
}
function spaceTemplateRows(zone) {
  const st = ZT.spaceUseState(model.epjson, zone, tplDensity(zone));
  return [popSec('Space use template', "People, lighting and equipment (each with its schedule) and the outdoor air of a kind of space, given to the zone at once: the model's own, or the library's (ASHRAE 90.1-2019 and NECB 2020 space types, the DOE reference buildings). Change a figure below and the zone is Custom: save it under a name to keep it as the model's own."),
    ...templateRows('space', zone, ZT.spaceUses(model.epjson), st, 'The space use: picked, it is given to this zone (or the selected zones) at once')];
}
// a class's picture: the zone in section, the surfaces of the class drawn heavy
const CLASS_ICONS = {
  facade: '<rect x="5" y="3" width="12" height="10"/><path class="k" d="M5 3v10M17 3v10"/>',
  roof: '<rect x="5" y="4" width="12" height="9"/><path class="k" d="M4 4h14"/>',
  slab: '<rect x="5" y="1" width="12" height="14"/><path class="k" d="M5 8h12"/>',
  ground: '<rect x="5" y="2" width="12" height="9"/><path class="k" d="M5 11h12"/><path d="M1 11h3M18 11h3M2 13l2-2M19 13l2-2"/>',
  exposed: '<path d="M2 2h16v6M2 8v-6M8 8v6h10V8"/><path class="k" d="M2 8h6"/>',
  partition: '<rect x="2" y="3" width="18" height="10"/><path class="k" d="M11 3v10"/>',
  groundwall: '<path d="M1 5h20"/><rect x="5" y="5" width="12" height="9"/><path class="k" d="M5 5v9M17 5v9"/>',
  glazing: '<rect x="5" y="3" width="12" height="10"/><path class="k" d="M5 6v4M17 6v4"/>',
  door: '<path d="M2 14h18"/><rect x="7" y="2" width="8" height="12"/><path class="k" d="M13 8h1"/>',
};
const classIcon = (k) => `<svg class="zcls" viewBox="0 0 22 16" aria-hidden="true">${CLASS_ICONS[k]}</svg>`;
function zoneAssemblyRows(name) {
  const ep = model.epjson, st = ZT.zoneSetState(ep, model, name);
  const rows = [popSec('Zone assemblies template', "An assembly for each class of surface, as a BIM tool's wall, floor and roof types, given to the zone at once (a shared surface's other side too, reversed): the model's own, the tool's typical sets, or the library's (ASHRAE 90.1-2019 and NECB 2020 by climate zone, the DOE reference buildings). Pick another for a class below and the zone is Custom: save it under a name to keep it as the model's own."),
    ...templateRows('zset', name, ZT.zoneSets(ep), st, 'The assembly set: picked, it is given to this zone (or the selected zones) at once')];
  rows.push(popSec('Construction', "Each class of the zone's surfaces: picked here, it goes to every surface of the class in this zone (and the other side of those it shares). A class it has no surface of is kept for it, and saved with the set"));
  const has = ZT.zoneClasses(model, name), kept = ep[ZT.ZONE_ZSET]?.[name]?.classes || {}, set = st.set?.cls || {};
  const count = {};
  for (const s of Object.values(model.surfaces)) if (s.zone === name && CLASS_KEY[s.csType]) count[CLASS_KEY[s.csType]] = (count[CLASS_KEY[s.csType]] || 0) + 1;
  count.glazing = model.zones[name]?.windows.length || 0;
  count.door = Object.values(model.doors || {}).filter((d) => d.zone === name).length;
  const names = Object.keys(ep.Construction || {});
  for (const [k, label, cls] of ZT.ZONE_CLASSES) {
    const present = k in has, cur = present ? has[k] : kept[k] ?? set[k] ?? '', glz = k === 'glazing';
    const typical = glz ? Object.keys(TYPICAL_GLAZING).filter((n) => !names.includes(n)) : k === 'door' ? (names.includes(ZT.DEFAULT_DOOR) ? [] : [ZT.DEFAULT_DOOR]) : [...new Set(Object.values(ASSEMBLY_SETS).map((x) => x[k]?.[0]).filter((n) => n && !names.includes(n)))];
    // the glazing: the model's glazings (the library's: given by a set, or dropped from the library)
    const mine = glz ? asmItems().filter((q) => q.cat === 'asm-glazing').map((q) => q.id) : null;
    const opts = (present && cur === null ? '<option selected disabled>mixed</option>' : '') + (present ? '' : `<option value=""${cur ? '' : ' selected'}>None</option>`)
      + (glz ? [...(cur && !mine.includes(cur) ? [cur] : []), ...mine].map((n) => `<option${n === cur ? ' selected' : ''}>${esc(n)}</option>`).join('') : asmOptions(cur, CLASS_TYPE[cls], cur && !names.includes(cur) ? [cur] : []))
      + (typical.length ? `<optgroup label="Typical (added when picked)">${typical.filter((n) => n !== cur).map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</optgroup>` : '');
    const what = glz ? 'window' : k === 'door' ? 'door' : 'surface';
    const tip = `${glz ? "The zone's windows (and the other side of an inside one)" : k === 'door' ? "The zone's doors (and the other side of each): a set gives its own door where its library has one (the DOE reference buildings' swinging door), else the tool's default 40 mm wood door" : CLASS_TIPS[cls] || label}: ${present ? `${count[k]} ${what}${count[k] > 1 ? 's' : ''}` : `none in this zone (kept for it, and saved with the set)`}`;
    rows.push(`<span class="popkv zclsrow${present ? '' : ' absent'}"><span class="tipped" title="${esc(tip)}">${classIcon(k)}${esc(label)}</span><select class="popsel wide" data-zclass="${k}">${opts}</select></span>`);
  }
  return rows;
}
// a template given to the zone (or the selected zones), one undo step
function zoneTemplateGive(kind, key, zone, only = null) {
  const sp = kind === 'space', zs = only || tplZones(zone), label = name0(key), start = undoStack.length;
  applyEdit((tx, m) => (sp ? ZT.applySpaceUse(tx, zs, key, (types, n) => freeEpName(tx.epjson, types, n)) : ZT.applyZoneSet(tx, m, zs, key)), `${zs.length === 1 ? zone : `${zs.length} zones`}: ${label}`);
  if (sp) for (const z of zs) if (model.epjson[USE_TYPE]?.[z]) applyEdit((tx) => tx.remove(USE_TYPE, z), `${z}: Typical from ${label}`);
  groupUndo(start, label);
  showInfo(current());
}
// Save, Duplicate or Delete on a template's line
function zoneTemplateAct(b) {
  const zone = multiZones?.[0] || (selected && model.zones[selected] ? selected : null);
  if (!zone) return;
  const kind = b.dataset.ztplSave || b.dataset.ztplDup || b.dataset.ztplDel, sp = kind === 'space', ep = model.epjson;
  const st = sp ? ZT.spaceUseState(ep, zone, tplDensity(zone)) : ZT.zoneSetState(ep, model, zone);
  const recType = sp ? ZT.SPACE_TYPE : ZT.ZSET_TYPE, freeOwn = (n) => { let x = n, i = 2; while (ep[recType]?.[x]) x = `${n} ${i++}`; return x; };
  const fn = (tx) => (types, n) => freeEpName(tx.epjson, types, n);
  if (b.dataset.ztplSave) {
    const box = b.closest('.poprow').querySelector('[data-ztpl-name]'), name = (box.value || box.placeholder).trim();
    if (!name || /^A name for/.test(name)) { box.focus(); return; }
    applyEdit((tx, m) => (sp ? ZT.saveSpaceUse(tx, zone, name, tplDensity(zone), fn(tx)) : ZT.saveZoneSet(tx, m, zone, name)), `${zone}: ${sp ? 'space use' : 'assembly set'} saved as ${name}`);
  } else if (b.dataset.ztplDup) {
    if (!st.key) return;
    const from = (st.set || st.use).name, name = freeOwn(`${from} copy`);
    applyEdit((tx, m) => {
      const key = sp ? ZT.duplicateSpaceUse(tx, st.key, name, fn(tx)) : ZT.duplicateZoneSet(tx, st.key, name);
      if (sp) ZT.applySpaceUse(tx, tplZones(zone), key, fn(tx)); else ZT.applyZoneSet(tx, m, tplZones(zone), key);
    }, `${from} duplicated as ${name}`);
  } else if (b.dataset.ztplDel) {
    const name = st.key?.startsWith('own|') && st.key.slice(4);
    if (name) applyEdit((tx) => (sp ? ZT.removeSpaceUse(tx, name) : ZT.removeZoneSet(tx, name)), `${sp ? 'space use' : 'assembly set'} ${name} deleted`);
  }
  showInfo(current());
}
const CLASS_TIPS = { Facade: 'Walls to the outside', Partition: 'Walls between zones', Roof: 'Roofs to the outside', Slab: 'Floors and ceilings between zones', 'External Floor': 'Floors over the outside', 'Ground Slab': 'Floors on the ground', 'Ground Wall': 'Walls against the ground' };
function zoneConstructionRows(name) {
  const by = new Map();
  for (const s of Object.values(model.surfaces)) if (s.zone === name) { if (!by.has(s.csType)) by.set(s.csType, []); by.get(s.csType).push(s); }
  if (!by.size) return [];
  const ep = model.epjson, names = Object.keys(ep.Construction || {}).filter((n) => !n.endsWith('_FLIPPED') && !constructionProperties(ep, n)?.glazing).sort();
  const rows = [popSec('Construction', 'The assembly of each class of the zone\'s surfaces: picked here, it goes to every surface of the class in this zone (and the other side of those it shares)')];
  for (const [cls, list] of by) {
    const now = new Set(list.map((s) => baseConstruction(s.construction))), one = now.size === 1 ? [...now][0] : null;
    const key = CLASS_KEY[cls], typical = [...new Set(Object.values(ASSEMBLY_SETS).map((set) => set[key]?.[0]).filter((n) => n && !names.includes(n)))];
    const opts = (one ? '' : '<option selected disabled>mixed</option>') + asmOptions(one, CLASS_TYPE[cls])
      + (typical.length ? `<optgroup label="Typical (added when picked)">${typical.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</optgroup>` : '');
    rows.push(`<span class="popkv"><span class="tipped" title="${esc(CLASS_TIPS[cls] || cls)}: ${list.length} surface${list.length > 1 ? 's' : ''}">${esc(cls)}</span><select class="popsel wide" data-zcons="${esc(cls)}">${opts}</select></span>`);
  }
  return rows;
}
// The plan and section views changed (made, renamed, re-cut, deleted): undone like the clipping planes,
// touching only the views, not the model.
function viewsChange(mutate, what) {
  const host = viewsHost();
  const before = structuredClone(host.views || []);
  mutate(host);
  const after = structuredClone(host.views || []);
  const put = (v) => { host.views = structuredClone(v); massingUI.render(); viewsChanged(); };
  undoStack.push({ undo: () => put(before), redo: () => put(after), what, view: true });
  if (undoStack.length > 100) undoStack.shift();
  redoStack.length = 0;
  viewsChanged();
  return true;
}
// ---------- the views workspace: the 3D view, plans and sections in rows (workspace.js) ----------
// The named plan and section views live with the massing (so storeys put in or taken out carry their
// plans); a model opened from a file keeps them here instead.
let looseViews = { views: [] };
const viewsHost = () => massing || looseViews;
const namedViews = () => viewsHost().views || [];
const planeById = (id) => (id === null || id === undefined ? null : view.sections.planes.find((p) => p.id === id) || null);
const ws = workspace({
  host: document.querySelector('main#results > .views'), view3dEl: $('view3d'), view,
  // Model details: a view (its content moved out of the old fold under the views)
  detailsEl: (() => { const d = $('details'), sec = d.querySelector('section'); d.hidden = true; d.open = true; return sec; })(),
  views: namedViews,
  levels: () => levelsNow(),
  planeOf: (id) => planeById(namedViews().find((v) => v.id === id)?.plane),
  setCut: (id, cut, live) => live ? (() => { const v = namedViews().find((y) => y.id === id); if (v) { v.cut = cut; viewsChanged(); } })() : viewsChange((x) => { const v = x.views.find((y) => y.id === id); if (v) v.cut = cut; }, `plan cut ${fmt(cut, 2)} m above its level`),
  planAir: { rows: planAirRows, on: planAirOn },
  // a section's people, furniture and lights: as 3D draws them
  occGroup: () => occView.group,
  slices,
  busy: () => !!tools.tool || !!placing,
  norths: () => view.cube.norths || null,
  defaultNorth: () => 'building', // plans: the building's own north up (its walls square to the view) unless a plan chooses another
  // under each zone's name in plans: its peak occupancy, the zone's people at their most (its target)
  airKey: (q, v) => viewKeys(q) + (v?.kind === 'plan' ? planComfort.key(v) : ''), planComfort,
  // the people drawn there now, and its target: Typical by the occupancy schedule's share now (towards
  // Max above 1), places or not; then its Max
  zoneNote: (zn) => {
    const t = occTargetPeople(zn), m = occMaxPeople(zn);
    if (!(t > 0)) return '';
    const pr = zoneNowPeople()[zn];
    return `${pr ? `drawn ${pr.drawn} | target ${+pr.want.toFixed(1)}` : `target ${+t.toFixed(1)}`}${m != null ? ` | max ${+m.toFixed(1)}` : ''} people`;
  },
  wind: () => (weather ? { speed: Number($('wind').value) || 0, dir: Number($('wind-dir').value) || 0 } : null),
  // a plan edited as the 3D view is: its zones, walls and windows picked and pushed, the tools at work
  editorFor: (d) => (d.host.addEventListener('pointerdown', (e) => {
    const r = d.host.getBoundingClientRect();
    if (getComputedStyle(d.host).position === 'static') d.host.style.position = 'relative';
    drawnPick = { el: d.host, x: e.clientX - r.left, y: e.clientY - r.top, cx: e.clientX, cy: e.clientY, time: performance.now() };
  }, true), new PlanEdit(d, {
    view, tools, massing: () => massing, selected: () => selected, openPlane: (p) => openPlaneView(p),
    occupancyAt: (pe, e) => occAt(pe, e), occupancyAll: (pe, e) => occAllAt(pe, e), occupancyHover: (pe, name) => { const it = occFind(name); return it ? occItemDrawn(pe, it, 'hover') : ''; }, occupancyDrawn: (pe, sel) => occDrawnIn(pe, sel), occupancyDown: (pe, e, selectedOnly) => occDown(pe, e, selectedOnly), occDragging: () => !!occDrag, libDragging: () => !!libDrag,
    roofs: () => roofList(), levelZ: (L) => levelsNow()?.[L]?.z,
    roofMove: (id, which, k, p) => roofMovePoint(id, which, k, p),
    roofMoveEdge: (id, which, k, v) => roofMoveEdge(id, which, k, v),
    select: (name) => { selectNames(name ? [name] : []); },
    selectNames: (names, add) => selectNames(names, add),
    selection: () => selection,
    firstSelected: () => { const p = principalOf(selection); return p.length > 1 ? p[0] : null; },
    mergeAsk: () => (mergeAsk ? mergeAsk.zones.map((i) => zoneName(massing, i)) : []),
    placing: () => placing,
    offerAt: (wall, p) => offerAt(wall, p),
    placeOffer: (o) => placeOffer(o),
    massingTarget: (name) => { const f = view.find(name); return f && massing ? massingTarget(f) : null; },
    change: massingChange,
    // an imported model's walls (no massing): pushed and pulled in plan, with the zones sharing them
    pushable: (name) => { const s = !massing && model?.surfaces[name]; return !!s && !!s.zone && s.surfaceType === 'Wall' && Math.abs(s.tilt - 90) < 1; },
    pushImported: (name, d) => pushImportedWall(name, d),
    moveImportedCorner: (from, to, z) => moveImportedCorner(from, to, z),
    // whether a window lays as one of an array (not broken out of it): its width changes about its middle
    windowInArray: (name) => { const at = massing && massingWindow(massing, name); return !!at && !massing.zones[at.zone].faces[at.face]?.broken?.[at.index]; },
    // a window on its own made w wide (m) from its jamb at `fixed` (view coordinates), the other moving
    windowEdge: (name, fixed, w) => {
      const R = model && windowRect(model, name), o = view.origin || [0, 0, 0];
      if (!R) return false;
      const s = (fixed[0] + o[0]) * R.frame.right[0] + (fixed[1] + o[1]) * R.frame.right[1];
      const atLeft = Math.abs(s - R.s0) < Math.abs(s - R.s1), r = clampRect(model, name, atLeft ? { ...R, s1: R.s0 + w } : { ...R, s0: R.s1 - w });
      if (rectProblem(model, name, r)) { popMessage(rectProblem(model, name, r)); return false; }
      if (massing && massingWindow(massing, name)) massingWindowEdit(name, r);
      else if (massing && massingOpening(massing, name)) openingEdit(name, r);
      else applyEdit((tx, mm) => setWindowRect(tx, mm, name, r), `window ${name} jamb moved`, { geometry: true });
      return true;
    },
    // a window's width (m) set about its middle; false if it would not fit
    windowWidth: (name, w) => {
      const R = model && windowRect(model, name);
      if (!R) return false;
      const m = (R.s0 + R.s1) / 2, r = clampRect(model, name, { ...R, s0: m - w / 2, s1: m + w / 2 });
      if (rectProblem(model, name, r)) { popMessage(rectProblem(model, name, r)); return false; }
      if (massing && massingWindow(massing, name)) massingWindowEdit(name, r);
      else if (massing && massingOpening(massing, name)) openingEdit(name, r);
      else applyEdit((tx, mm) => setWindowRect(tx, mm, name, r), `window ${name} width set`, { geometry: true });
      return true;
    },
  })),
  hasTools: () => !!massing || !!model,
  onTake: (rec) => {
    undoStack.push({ undo: () => ws.put(rec), redo: () => ws.take(rec.el), what: 'view removed', view: true });
    if (undoStack.length > 100) undoStack.shift();
    redoStack.length = 0;
  },
});
// the building drawn again (a new model, an edit, walls drawn otherwise): the plans and sections cut again
ws.setTools(tools);
// A level's plan view (its id), made where it has none.
function levelPlan(L) {
  let id = namedViews().find((v) => v.kind === 'plan' && v.level === L)?.id;
  if (id === undefined) {
    const taken = new Set(namedViews().map((v) => v.name)), base = `${levelsNow()[L].name} plan`;
    let name = base;
    for (let k = 2; taken.has(name); k++) name = `${base} ${k}`;
    viewsChange((x) => { x.views ||= []; id = Math.max(0, ...x.views.map((v) => v.id + 1)); x.views.push({ id, kind: 'plan', name, level: L, cut: 1.2 }); }, `plan view ${name} created`);
  }
  return id;
}
// Levels in the views (levels.js): markers in 3D and in sections, a pop-up for the level picked.
const levelHost = () => massing || (model?.levels ? { levels: importedLevels(), imported: true } : null);
const levelEdits = new LevelEdits({
  massing: levelHost, change: massingChange,
  moveImported: (moves, what) => applyEdit((tx, m) => moveLevels(tx, m, moves), what, { geometry: true }),
  renameImported: (L, name) => { impNames[L] = name; levelMarks.draw(); levelEdits.render(); vbar.render(); ws.redraw(); },
  planOf: (L) => namedViews().find((v) => v.kind === 'plan' && v.level === L)?.id ?? null,
  openPlan: (L) => ws.swapIn(levelPlan(L)),
  onSelect: (L) => { if (L !== null && (selected || view.sections.selected)) { view.sections.select(null); view.select(null); } levelMarks.draw(); ws.redraw(); },
});
levelMarks = new LevelMarks3D(view, levelEdits, levelHost);
// an imported model's wall or zone selected in 3D: its push grips and corners (impedit.js)
impEdit = new ImportedHandles3D(view, { on: () => !massing && !!model, model: () => model, selected: () => selected, tools, pushable: (n) => !!importedWall(n), push: (n, d) => pushImportedWall(n, d), moveCorner: (a, b, z) => moveImportedCorner(a, b, z) });
// a free wall's ends, dragged in 3D (wallends.js)
wallEnds = new WallEnds3D(view, { massing: () => massing, selected: () => selected, change: massingChange, tools });
roofGrips = new RoofGrips3D(view, {
  massing: () => massing, roofs: () => roofList(), selected: () => selected, roofMove: (id, which, k, p) => roofMovePoint(id, which, k, p), roofMoveEdge: (id, which, k, v) => roofMoveEdge(id, which, k, v), tools,
  snaps: (z) => { const L = (levelsNow() || []).findIndex((l) => Math.abs(l.z - z) < 0.05); return roofFeet(L >= 0 ? Math.max(0, L - 1) : 0).flat(); },
});
ws.setLevels(levelEdits);
$('show-levels').addEventListener('change', () => { levelMarks.on = $('show-levels').checked; levelMarks.draw(); });
// the View tab: Plan at level, and the views made
const vbar = viewsBar($('view-make'), {
  views: namedViews, levels: () => levelsNow(), changeViews: viewsChange, onOpen: (id) => ws.open(id),
  planes: () => view.sections.planes.filter((p) => !p.forChecks).map((p) => ({ id: p.id, kind: p.kind, name: p.name })),
  fromPlane: (id, show = true) => { const p = planeById(id); return p ? viewFromPlane(p, planeViewName(p), show) : null; },
  relink: (vid, pid) => { const p = planeById(pid); if (p) viewsChange((x) => { const v = x.views.find((q) => q.id === vid); if (v) { v.plane = p.id; v.frame = frameRecord(p); } }, 'section view turned to another plane'); },
  onCreated: (id) => ws.swapIn(id),
  onNewPlane: () => { if (model) view.sections.startPlacing('section', false); },
});
vbar.render();
// the modelling tools' buttons on a plan view's bar: as the 3D view's
document.addEventListener('click', (e) => {
  const b = e.target.closest('.vtools [data-tool]');
  if (!b || (!massing && !model)) return;
  if (tools.tool === b.dataset.tool) tools.stop(); else tools.start(b.dataset.tool);
});
// the building drawn again (a new model, an edit, walls drawn otherwise): each drawn wall's location
// line, the walls standing free, and the plans and sections cut again
let surfaceLines = new Map();
view.surfaceLine = (name) => surfaceLines.get(name) || null;
for (const k of ['setModel', 'setWalls']) {
  const f = view[k].bind(view);
  view[k] = (...a) => {
    surfaceLines = new Map();
    if (massing?.walls?.length) for (const z of massingGeometry(massing)) for (const s of z.surfaces) if (s.type === 'Wall') { const l = wallLine(massing, z.zone, s.face); if (l) surfaceLines.set(s.name, l); }
    const r = f(...a);
    view.setFreeWalls(freeWallSolids());
    ws.redraw();
    return r;
  };
}
// an assembly's thickness (m): its layers' with mass; 0.2 m when it has none
function asmThickness(n) {
  const ep = model?.epjson, c = ep?.Construction?.[n];
  if (!c) return 0.2;
  let t = 0;
  for (const [k, v] of Object.entries(c)) if (k !== 'name' && ep.Material?.[v]?.thickness) t += ep.Material[v].thickness;
  return t || 0.2;
}
// the drawn walls standing free, in model coordinates, at their assembly's thickness
function freeWallSolids() {
  if (!massing?.walls?.length || !model) return [];
  return freeWalls(massing).map((w) => {
    const t = asmThickness(w.asm || 'Generic Exterior Wall'), side = w.side || 1, off = w.line === 'exterior' ? -side * t / 2 : w.line === 'interior' ? side * t / 2 : 0;
    const [a, b] = [w.a, w.b].map((p) => turnPlan(p, massing.rot || 0));
    return { id: w.id, a, b, z0: massing.levels[w.base].z, z1: massing.levels[w.top].z, t, off };
  });
}
// The active tool's settings: a bar at the top of the active view (the view last pressed), not a tab of
// the ribbon: the wall's assembly, levels, location line and chaining for Wall; a tool's options (a
// path's smoothness, Align's and the merges' Multiple, Keep seams). Enter or Esc finishes a tool.
const toolset = document.createElement('div');
toolset.className = 'vtoolset';
toolset.hidden = true;
const wallGroup = document.querySelector('[data-panel="wall"] .ribgrp');
wallGroup.hidden = true;
const roofGroup = document.querySelector('[data-panel="roof"] .ribgrp');
roofGroup.hidden = true;
const crowdGroup = document.querySelector('[data-panel="crowd"] .ribgrp'), lightGroup = document.querySelector('[data-panel="light"] .ribgrp'), furnGroup = document.querySelector('[data-panel="furniture"] .ribgrp');
crowdGroup.hidden = true; lightGroup.hidden = true; furnGroup.hidden = true;
toolset.append(wallGroup, roofGroup, crowdGroup, lightGroup, furnGroup, ...['path-smooth-l', 'align-multi-l', 'merge-multi-l', 'keep-seams-l'].map((id) => $(id)));
$('viewer').appendChild(toolset); // in the page from the start (its controls are looked up by id)
// in the view given (a plan's drawing, as the pointer comes over it), else the active view
// kept in the page (its controls are looked up by id): a view closed with it inside takes it out
function keepToolset() { if (!toolset.isConnected) ($('viewer')?.isConnected ? $('viewer') : document.body).appendChild(toolset); }
function placeToolset(host = null) {
  keepToolset();
  const on = !!tools.tool && [...toolset.children].some((c) => !c.hidden);
  toolset.hidden = !on;
  if (!on) return;
  // the plan given, else the plan the pointer is over, else the active view, else the first view showing
  // (a view closed or hidden is no place for it)
  const seen = (x) => !!x && x.isConnected && x.getClientRects().length > 0;
  let into = seen(host) ? host : seen(tools.ctx?.el) ? tools.ctx.el : null;
  if (!into) {
    const el = [ws.active(), ...document.querySelectorAll('.view')].find(seen) || $('view3d');
    into = el === $('view3d') ? $('viewer') : el.querySelector('.vhost') || el;
  }
  if (into && toolset.parentElement !== into) into.appendChild(toolset);
}
document.addEventListener('pointerdown', () => { if (tools.tool) queueMicrotask(placeToolset); }, true);
// Wall's settings filled from the model while it is on: a massing's wall its assembly, levels, location
// line and chaining; an imported model's (a wall cutting rooms in two, up their whole height) its
// assembly alone
const MASSING_ONLY = ['wall-line'].map((id) => $(id)?.closest('.barsel')).filter(Boolean); // (Chain: both)
function wallTab(on) {
  wallGroup.hidden = !on;
  for (const el of MASSING_ONLY) el.hidden = on !== 'massing';
  if (on === 'imported') {
    const ep = model.epjson, cur = $('wall-asm').value, usualOne = Object.values(ep['BuildingSurface:Detailed'] || {}).find((o) => o.surface_type === 'Wall' && o.outside_boundary_condition === 'Surface')?.construction_name?.replace(/_FLIPPED$/, '');
    const pick = asmItems().some((q) => q.id === cur && q.type) ? cur : usualOne;
    $('wall-asm').innerHTML = asmOptions(pick, asmItems().find((q) => q.id === pick)?.type || 'Facade');
    fillBase();
    return;
  }
  if (on) {
    const ep = model.epjson, cur = $('wall-asm').value || 'Generic Exterior Wall';
    void ep;
    $('wall-asm').innerHTML = asmOptions(cur, asmItems().find((q) => q.id === cur)?.type || 'Facade', [cur]);
    fillBase();
  }
}
// Base: the levels but the top one (the plan's own when drawn over a plan); Top: those above it
function fillBase() {
  const lv = levelsNow() || [], b = Math.max(0, Math.min(Number($('wall-base').value) || 0, lv.length - 2));
  $('wall-base').innerHTML = lv.slice(0, -1).map((l, L) => `<option value="${L}"${L === b ? ' selected' : ''}>${esc(l.name)}</option>`).join('');
  fillTop();
}
function fillTop() {
  const lv = levelsNow() || [], b = Number($('wall-base').value), t = Math.max(Number($('wall-top').value) || 0, b + 1);
  $('wall-top').innerHTML = lv.map((l, L) => (L > b ? `<option value="${L}"${L === Math.min(t, lv.length - 1) ? ' selected' : ''}>${esc(l.name)}</option>` : '')).join('');
}
$('wall-base').addEventListener('change', fillTop);
// Roof's settings: its eave level (the plan's own by default: the storey drawn in becomes the roof's)
// and its ridge's (the next)
function roofTab(on, L = null) {
  roofGroup.hidden = !on;
  if (!on) return;
  const lv = levelsNow() || [], e = Number.isInteger(L) ? Math.min(L, lv.length - 1) : Math.min(Number($('roof-eave').value) || 0, lv.length - 1);
  $('roof-eave').innerHTML = lv.map((l, i) => `<option value="${i}"${i === e ? ' selected' : ''}>${esc(l.name)}</option>`).join('');
  fillRoofTop(Number.isInteger(L) ? e + 1 : null);
}
// the ridge's levels: those above the eave, and a new level a storey above the top one
function fillRoofTop(pick = null) {
  const lv = levelsNow() || [], e = Number($('roof-eave').value), cur = pick ?? Math.max(Number($('roof-top').value) || 0, e + 1);
  $('roof-top').innerHTML = lv.map((l, i) => (i > e ? `<option value="${i}"${i === cur ? ' selected' : ''}>${esc(l.name)}</option>` : '')).join('') + (massing ? `<option value="new"${cur >= lv.length ? ' selected' : ''}>New level above (a storey up)</option>` : '');
}
// Roof's way of drawing: Line (with Chain), Rectangle, Select walls
for (const b of $('roof-draw').querySelectorAll('[data-draw]')) b.addEventListener('click', () => {
  for (const x of $('roof-draw').querySelectorAll('[data-draw]')) x.setAttribute('aria-pressed', String(x === b));
  $('roof-chain-l').hidden = b.dataset.draw !== 'line';
});
$('roof-part').addEventListener('change', () => tools.roofPartSet($('roof-part').value));
// The footprints on a plan's storey, as outlines: a massing's zones standing on it or rising through it;
// an imported model's zones spanning the level (their floors), in the model's coordinates.
function roofFeet(L) {
  if (massing) return massing.zones.filter((z) => z.base <= L && z.top > L).map((z) => z.plate);
  const z = levelsNow()?.[L]?.z;
  if (!model || !Number.isFinite(z)) return [];
  const out = [];
  for (const sh of zoneShapes(model.epjson).values()) if (sh.z0 <= z + 0.05 && sh.z1 > z + 0.05) for (const P of sh.geom) for (const R of P) out.push(R.slice(0, -1));
  return out;
}
// Select walls' Tab: the outline of the footprints joined to the wall s (on L), as segments
function roofLoopAt(L, s) {
  const feet = roofFeet(L);
  if (!feet.length) return null;
  const U = pc.union(...feet.map((R) => [[...R, R[0]]])), m = [(s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2];
  const dist = (p, a, b) => { const d = [b[0] - a[0], b[1] - a[1]], l2 = d[0] ** 2 + d[1] ** 2 || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / l2)); return Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t); };
  for (const P of U) {
    const R = P[0].slice(0, -1);
    if (R.some((a, k) => dist(m, a, R[(k + 1) % R.length]) < 0.05)) return R.map((a, k) => [a, R[(k + 1) % R.length]]);
  }
  return null;
}
// The roofs to draw and edit: a massing's own, else those read from an imported model's roof surfaces
// (kept until the model changes). { id, eave, ridge, z0, z1, base, top, imported, fits, zones, surfaces }
var impRoofCache = null; // eslint-disable-line no-var
function roofList() {
  const lv = levelsNow() || [], at = (z) => { const i = lv.findIndex((l) => Math.abs(l.z - z) < 0.05); return i < 0 ? null : i; };
  if (massing) return (massing.roofs || []).filter((r) => lv[r.base] && lv[r.top]).map((r) => ({ ...r, z0: lv[r.base].z, z1: lv[r.top].z }));
  if (!model) return [];
  if (impRoofCache?.ep !== model.epjson) impRoofCache = { ep: model.epjson, list: detectRoofs(model.epjson) }; // (refreshModel clears it)
  return impRoofCache.list.map((r) => ({ ...r, base: at(r.z0), top: at(r.z1), imported: true }));
}
const roofById = (id) => roofList().find((r) => r.id === id) || null;
// An imported model's Draw wall: the rooms it runs right across on each level from its Base up to (not
// including) its Top (the plan's storey unless set otherwise), each once
function importedPathOpenings(curve, L) {
  const lv = levelsNow() || [], z = lv[L]?.z;
  if (z === undefined) return;
  const hits = [];
  for (const [name, s] of Object.entries(model.surfaces)) {
    if (s.surfaceType !== 'Wall' || !s.zone || !['Surface', 'Outdoors'].includes(s.boundary)) continue;
    const zs = s.vertices.map((p) => p[2]);
    if (!(Math.min(...zs) <= z + 0.1 && Math.max(...zs) > z + 0.1)) continue;
    // the wall's line in plan: its corners' extent along it
    const ext = wallExtent(model, name), f = ext?.frame;
    if (!f) continue;
    const A = [f.right[0] * ext.s0 + f.out[0] * f.plane, f.right[1] * ext.s0 + f.out[1] * f.plane], B = [f.right[0] * ext.s1 + f.out[0] * f.plane, f.right[1] * ext.s1 + f.out[1] * f.plane];
    let at = 0;
    for (let k = 0; k + 1 < curve.length; k++) {
      const p = curve[k], q = curve[k + 1], d = [q[0] - p[0], q[1] - p[1]], e = [B[0] - A[0], B[1] - A[1]], den = d[0] * e[1] - d[1] * e[0], len = Math.hypot(...d);
      if (Math.abs(den) > 1e-12) {
        const w = [A[0] - p[0], A[1] - p[1]], t = (w[0] * e[1] - w[1] * e[0]) / den, r = (w[0] * d[1] - w[1] * d[0]) / den;
        if (t >= 0 && t <= 1 && r >= 0 && r <= 1) hits.push({ wall: name, s, along: at + t * len, p: [p[0] + d[0] * t, p[1] + d[1] * t, z] });
      }
      at += len;
    }
  }
  hits.sort((a, b) => a.along - b.along);
  // the two faces of a wall between rooms crossed at one place: one door
  const one = hits.filter((h, i) => !hits.slice(0, i).some((x) => Math.abs(x.along - h.along) < 0.3 && (x.s.adjacentSurface === h.wall || h.s.adjacentSurface === x.wall)));
  if (!one.length) { popMessage('The path crosses no wall on this level: draw it through the walls, from room to room or out.'); return; }
  const start = undoStack.length, before = openingNames();
  let n = 0;
  const why = [];
  for (const h of one) {
    const kind = h.s.boundary === 'Surface' ? 'door' : 'window', o = offerAt(h.wall, h.p, kind);
    if (!o || o.problem) { why.push(`${h.wall}: ${o?.problem || 'no room for it'}`); continue; }
    try { placeOffer(o); n++; } catch (err) { why.push(`${h.wall}: ${err.message}`); }
  }
  groupUndo(start, 'airflow path');
  const added = [...openingNames()].filter((x) => !before.has(x)).length;
  popMessage(`${added ? `${n} opening${n === 1 ? '' : 's'} placed where the path crosses the walls` : 'No openings placed'}${why.length ? `; not placed: ${why.slice(0, 3).join('; ')}${why.length > 3 ? '…' : ''}` : ''}.`);
}
function cutCrossedAlong(pts, L) {
  const lv = levelsNow() || [], base = Number($('wall-base').value), top = Number($('wall-top').value);
  const from = Number.isInteger(base) && lv[base] ? base : L, to = Number.isInteger(top) && top > from ? top : from + 1, out = [], seen = new Set();
  for (let i = from; i < to && i < lv.length; i++) for (const x of zonesCrossedAlong(model, pts, lv[i].z + 0.1)) if (!seen.has(x.zone)) { seen.add(x.zone); out.push(x); }
  return out;
}
function cutCrossed(a, b, L) {
  const lv = levelsNow() || [], base = Number($('wall-base').value), top = Number($('wall-top').value);
  const from = Number.isInteger(base) && lv[base] ? base : L, to = Number.isInteger(top) && top > from ? top : from + 1, out = [], seen = new Set();
  for (let i = from; i < to && i < lv.length; i++) for (const x of zonesCrossed(model, a, b, lv[i].z + 0.1)) if (!seen.has(x.zone)) { seen.add(x.zone); out.push(x); }
  return out;
}
// a roof's eave boundary and ridge or deck replaced (Edit boundaries), its levels the settings bar's
function roofOutlines(id, eave, ridge) {
  const lv = levelsNow() || [], base = Number($('roof-eave').value), top = Number($('roof-top').value);
  if (massing) return massingChange((m) => { const r = roofOf(m, id); if (!r) return false; const r6 = (P) => P.map((p) => [+p[0].toFixed(6), +p[1].toFixed(6)]); r.eave = r6(eave); r.ridge = ridge.line ? { line: r6(ridge.line) } : { poly: r6(ridge.poly) }; if (lv[base] && lv[top] && top > base) { r.base = base; r.top = top; } }, `roof ${id}'s outlines redrawn`);
  return roofEdit(id, { eave, ridge, ...(lv[base] && lv[top] && top > base ? { z0: lv[base].z, z1: lv[top].z } : {}) }, `roof ${id}'s outlines redrawn`);
}
// Edit boundaries: the Roof tool back on the roof's own outlines, its levels set
function editRoofOutlines(id) {
  const r = roofById(id);
  if (!r) return;
  if (r.imported && !r.fits) { popMessage(`Roof ${id}'s surfaces do not make one loft, so its outlines are not edited.`); return; }
  view.select(null);
  setPlacing?.(null);
  tools.start('roof');
  tools.roofLoad(r);
  if (Number.isInteger(r.base) && Number.isInteger(r.top)) { $('roof-eave').value = String(r.base); fillRoofTop(r.top); }
  popMessage(`Roof ${id}: its outlines to draw over in a plan. Enter twice puts them back; Esc leaves it as it was.`);
}
// a roof's edge moved by v (plan): its two corners (a ridge line: both its ends)
function roofMoveEdge(id, which, k, v) {
  if (massing) return roofEdit(id, (m) => (moveRoofEdge(m, id, which, k, v) ? undefined : false), 'roof edge moved');
  const r = roofById(id);
  if (!r) return false;
  const P = which === 'eave' ? r.eave : r.ridge.line || r.ridge.poly, whole = which === 'ridge' && r.ridge.line, k2 = (k + 1) % P.length;
  const Q = P.map((q, i) => (whole || i === k || i === k2 ? [q[0] + v[0], q[1] + v[1]] : q));
  return roofEdit(id, which === 'eave' ? { eave: Q } : { ridge: r.ridge.line ? { line: Q } : { poly: Q } }, 'roof edge moved');
}
// the roof a surface is part of (a massing's roof pieces are named for it), and a roof's surfaces
function roofOfSurface(name) {
  if (massing) { const m = /:roof(\d+)\./.exec(name); return m ? Number(m[1]) : null; }
  return roofList().find((r) => r.surfaces.includes(name))?.id ?? null;
}
function roofPolys(id) {
  if (!model) return [];
  if (massing) return Object.values(model.surfaces).filter((s) => s.name.includes(`:roof${id}.`));
  return (roofById(id)?.surfaces || []).map((n) => model.surfaces[n]).filter(Boolean);
}
view.roofPolys = (id) => roofPolys(id);
// a roof's corner moved (its grip dragged, in a plan or in 3D)
function roofMovePoint(id, which, k, p) {
  if (massing) return roofEdit(id, (m) => (moveRoofPoint(m, id, which, k, p) ? undefined : false), 'roof corner moved');
  const r = roofById(id);
  if (!r) return false;
  const put = (P) => P.map((q, i) => (i === k ? [...p] : q));
  return roofEdit(id, which === 'eave' ? { eave: put(r.eave) } : { ridge: r.ridge.line ? { line: put(r.ridge.line) } : { poly: put(r.ridge.poly) } }, 'roof corner moved');
}
// A roof given a new shape: { eave?, ridge?, z0?, z1? } for an imported one; a massing's is a mutation
function roofEdit(id, next, what) {
  if (massing) return massingChange(next, what);
  const r = roofById(id);
  if (!r) return false;
  if (!r.fits) { popMessage(`Roof ${id}'s surfaces do not make one loft (an eave boundary up to a ridge or deck), so it is not edited as one.`); return false; }
  const shape = { eave: r.eave, ridge: r.ridge, z0: r.z0, z1: r.z1, ...next };
  if (!(shape.z1 > shape.z0)) { popMessage('The ridge must be above the eave.'); return false; }
  return applyEdit((tx) => { retrimRoof(tx, r, shape); }, what, { geometry: true });
}
$('roof-eave').addEventListener('change', () => fillRoofTop());
function openView(id) { ws.open(id); }
// The named views changed: the workspace's lists, and each plan linked to a plane moves its plane.
function viewsChanged() {
  let moved = false;
  for (const v of namedViews()) {
    const p = planeById(v.plane), z = planZ(v);
    if (p && v.kind === 'plan' && !p.bound) { p.bound = true; moved = true; } // a plan's plane: level, the building's bounds
    if (p && v.kind === 'plan' && Number.isFinite(z) && Math.abs(p.o.z - (z - view.origin[2])) > 1e-6) { p.o.z = z - view.origin[2]; moved = true; }
  }
  if (moved) { view.sections.changed(); if (view.sections.selected) showInfo(current()); }
  ws.listChanged();
  ws.redraw();
  vbar.render();
}
// a plan's cut as a model elevation
// the levels plans are cut above: a massing's own, else those found in an imported model's geometry
// an imported model's levels renamed (by index; kept until another model is opened)
var impNames = [];
function importedLevels() { return model?.levels ? model.levels.map((l, i) => (impNames?.[i] ? { ...l, name: impNames[i] } : l)) : null; }
function levelsNow() { return massing?.levels || importedLevels(); }
// A plan view for every level but the top one (that has nothing above it to cut), made where there is
// none yet: on opening a model, and as levels are added. Returns whether any was made.
function ensureLevelPlans() {
  const lv = levelsNow(), host = viewsHost();
  if (!lv?.length) return false;
  host.views ||= [];
  let made = false;
  for (let L = 0; L < lv.length - 1; L++) {
    if (host.views.some((v) => v.kind === 'plan' && v.level === L)) continue;
    const taken = new Set(host.views.map((v) => v.name)), base = `${lv[L].name} plan`;
    let name = base;
    for (let k = 2; taken.has(name); k++) name = `${base} ${k}`;
    host.views.push({ id: Math.max(-1, ...host.views.map((v) => v.id)) + 1, kind: 'plan', name, level: L, cut: 1.2 });
    made = true;
  }
  if (made) queueMicrotask(() => ws.listChanged());
  return made;
}
// A tool that draws on a level (Wall, Zone drawn, Airflow path) clicked in 3D: a pop-up at the pointer
// asks which plan to draw in, each level's plan view shown when picked (made first where there is none);
// the tool stays on, for the plan.
let planAsk = null;
function askPlan(e) {
  planAsk?.remove();
  const lv = levelsNow();
  if (!lv?.length) return;
  const el = document.createElement('div'), has = (L) => namedViews().some((v) => v.kind === 'plan' && v.level === L);
  el.className = 'lvpop planask';
  el.innerHTML = '<div class="pophd"><span class="popttl">Draw in a plan</span><span class="popbtns"><button type="button" data-x title="Close (Esc)">×</button></span></div>'
    + lv.slice(0, Math.max(1, lv.length - 1)).map((l, L) => `<div class="poprow"><button type="button" class="pbtn" data-lvl="${L}" title="${has(L) ? 'Show the plan view of this level, to draw in' : 'Make a plan view of this level (cut 1.2 m above it) and show it, to draw in'}">${esc(l.name)} plan${has(L) ? '' : ' (new)'}</button></div>`).join('');
  document.body.appendChild(el);
  Object.assign(el.style, { left: `${Math.min(e.clientX + 12, innerWidth - el.offsetWidth - 8)}px`, top: `${Math.max(8, Math.min(e.clientY - 12, innerHeight - el.offsetHeight - 8))}px` });
  planAsk = el;
  const close = () => { el.remove(); if (planAsk === el) planAsk = null; removeEventListener('pointerdown', outside, true); removeEventListener('keydown', esc1, true); };
  const outside = (ev) => { if (!el.contains(ev.target)) close(); };
  const esc1 = (ev) => { if (ev.key === 'Escape') { ev.stopImmediatePropagation(); close(); } };
  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    close();
    if (b.dataset.lvl !== undefined) levelEdits.openPlan(Number(b.dataset.lvl));
  });
  setTimeout(() => { addEventListener('pointerdown', outside, true); addEventListener('keydown', esc1, true); });
}
// An imported model's wall that can be pushed: { name, poly (its corners), n (outward, in plan) }, or null.
function importedWall(name) {
  const s = !massing && model?.surfaces[name];
  if (!s || !s.zone || s.surfaceType !== 'Wall' || Math.abs(s.tilt - 90) > 1) return null;
  // its outward normal in plan (Newell's: the corners run anticlockwise seen from outside)
  const P = s.vertices, nx = P.reduce((t, p, i) => { const q = P[(i + 1) % P.length]; return t + (p[1] - q[1]) * (p[2] + q[2]); }, 0), ny = P.reduce((t, p, i) => { const q = P[(i + 1) % P.length]; return t + (p[2] - q[2]) * (p[0] + q[0]); }, 0), l = Math.hypot(nx, ny);
  return l > 1e-9 ? { name, poly: P, n: [nx / l, ny / l] } : null;
}
// The seams of surface `name` of an imported model: where another surface of its zone, of its type, in
// its plane and facing its way meets it along an edge - [{ a, b (the shared stretch), with }]
function importedSeams(name) {
  const s = model?.surfaces[name];
  if (!s?.zone) return [];
  const nOf = (P) => { const n = [0, 0, 0]; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; n[0] += (p[1] - q[1]) * (p[2] + q[2]); n[1] += (p[2] - q[2]) * (p[0] + q[0]); n[2] += (p[0] - q[0]) * (p[1] + q[1]); }); const l = Math.hypot(...n) || 1; return n.map((x) => x / l); };
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], n = nOf(s.vertices), d = dot3(n, s.vertices[0]), out = [];
  // what lies across it: the zone it faces, or the outside or ground (pieces facing different ones stay apart)
  const across = (x) => (x.adjacentSurface ? `zone ${model.surfaces[x.adjacentSurface]?.zone}` : x.boundary);
  for (const tn of model.zones[s.zone].surfaces) {
    const t = model.surfaces[tn];
    if (!t || tn === name || t.surfaceType !== s.surfaceType || across(t) !== across(s) || dot3(nOf(t.vertices), n) < 1 - 1e-3 || t.vertices.some((p) => Math.abs(dot3(n, p) - d) > 0.01)) continue;
    const S = s.vertices, T = t.vertices;
    S.forEach((p, i) => {
      const q = S[(i + 1) % S.length], e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...e);
      if (L < 1e-6) return;
      const u = e.map((x) => x / L), off = (r) => { const w = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], k = dot3(w, u); return Math.hypot(w[0] - u[0] * k, w[1] - u[1] * k, w[2] - u[2] * k); };
      T.forEach((r, j) => {
        const w = T[(j + 1) % T.length];
        if (off(r) > 0.005 || off(w) > 0.005) return;
        const at = (x) => dot3([x[0] - p[0], x[1] - p[1], x[2] - p[2]], u), k0 = Math.max(0, Math.min(at(r), at(w))), k1 = Math.min(L, Math.max(at(r), at(w)));
        if (k1 - k0 > 0.05) out.push({ a: p.map((x, m) => x + u[m] * k0), b: p.map((x, m) => x + u[m] * k1), with: tn });
      });
    });
  }
  return out;
}
function pushImportedWall(name, d) { return applyEdit((tx, m) => pushSurface(tx, m, name, d), `${name} ${d > 0 ? 'pushed out' : 'pulled in'} ${Math.round(Math.abs(d) * 1000)} mm`, { geometry: true }); }
function moveImportedCorner(from, to, z = null) { return applyEdit((tx, m) => moveCorner(tx, m, from, to, z), `corner moved ${Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) * 1000)} mm`, { geometry: true }); }
// The modelling tools a model has: a massing all of them; an imported model (imported true) Draw wall
// and Split zone (a line cutting its rooms), Add zone (drawn corner by corner) and Push/pull.
const IMPORTED_TITLES = {
  wall: 'Draw wall: in a plan view, click its start and its end, right across the rooms it divides (snapping to the model\'s corners and walls on that level; Shift holds 45°). Each room it crosses is cut in two up its whole height, the new part taking the room\'s settings and its share of the openings.',
  split: 'Split zone: in a plan view, click a line\'s start and end right across a room: it is cut in two there, up its whole height, the new part taking its settings and its share of the openings.',
  add: 'Add zone: in a plan view, click the new zone\'s corners (they snap to the model\'s corners and walls on that level; Shift holds 45°), then the first again or Enter. It stands from that level up to the next at least 2 m above, takes its settings from the zone nearest it, and the walls it meets are split and shared with it. Backspace takes back a corner; Esc stops.',
  align: 'Align: pick the wall to align to, then a wall parallel to it: the wall is pushed or pulled onto its plane, the rooms sharing it moving with it (as Push/pull). With Multiple, keep picking walls to align to the first.',
  merge: 'Merge zones: click the zone whose settings to keep (outlined orange), then the zones to merge with it; with Multiple, click as many as you like, then Enter. The walls, floors and ceilings between them go, with any openings in them; the settings of the zones merged into it go too.',
  mergefaces: 'Merge surfaces: click surfaces of one zone lying in one plane and facing one way (walls running in line, pieces of a floor or roof), one after another; with Multiple, Enter merges them. Surfaces facing different rooms stay apart.',
  seam: 'Remove seam: point at a surface; where another surface of its zone in its plane meets it, the seam nearest the pointer is outlined: click to make the two one surface.',
  push: 'Push or pull a wall square to itself, in 3D or in a plan: drag it out or in (50 mm steps, 100 mm with Shift), or click it to type how far. The rooms sharing it move with it; a sloping roof over it keeps its eave and ridge heights.',
};
function toolMode(imported) {
  document.body.classList.toggle('imp', imported);
  for (const id of ['model-tools', 'create-tools', 'opening-tools', 'populate-tools']) $(id).hidden = false;
  queueMicrotask(occLibShow); // the Populate library, if left open
  $('draw-zone').hidden = true; // Add zone draws an imported model's zones
  for (const b of document.querySelectorAll('.mtools [data-tool]')) {
    if (!b.dataset.title) b.dataset.title = b.title;
    b.title = imported && IMPORTED_TITLES[b.dataset.tool] ? IMPORTED_TITLES[b.dataset.tool] : b.dataset.title;
  }
}
const planZ = (v) => (Number.isInteger(v.level) && levelsNow()?.[v.level] ? levelsNow()[v.level].z + v.cut : v.elev);
// The clipping planes moved: the views linked to them follow (their cut, not an edit of their own).
function planesMoved() {
  const o3 = view.origin || [0, 0, 0];
  let clamped = false;
  for (const v of namedViews()) {
    const p = planeById(v.plane);
    if (!p) continue;
    if (v.kind === 'plan') {
      let z = p.o.z + o3[2];
      const lv = levelsNow(), L = v.level;
      if (Number.isInteger(L) && lv?.[L]) {
        // a plan at a level cuts within its storey: its plane stops at the level and at the top of the storey
        const top = lv[L + 1] ? lv[L + 1].z - 0.01 : Infinity, zz = Math.min(Math.max(z, lv[L].z), top);
        if (zz !== z) { z = zz; p.o.z = z - o3[2]; clamped = true; }
        v.cut = +(z - lv[L].z).toFixed(4);
      } else v.elev = +z.toFixed(4);
    } else v.frame = frameRecord(p);
  }
  if (clamped) { view.sections.changed(); return; } // drawn again where it stopped (this runs again from there)
  ws.redraw();
}
// a plane's frame in model coordinates, for a section view to keep
const frameRecord = (p) => { const o3 = view.origin || [0, 0, 0]; return { o: [p.o.x + o3[0], p.o.y + o3[1], p.o.z + o3[2]], q: p.q.toArray(), b: [...p.b], flip: !!p.flip }; };
// Cut 3D here: the view's linked plane picked, or a plane made at its cut and linked to it.
// Cut in 3D, ticked (on) or not, on a view: its linked plane switched on or off (kept, with its air
// settings), or made where there is none; with on undefined (the view's Air), made or picked.
function cut3d(id, on) {
  const v = namedViews().find((x) => x.id === id), had = planeById(v?.plane);
  if (!v) return;
  if (had && on !== undefined) {
    if (had.off === !on) return;
    const before = view.sections.state();
    had.off = !on;
    view.sections.changed();
    view.sections.commit(before, `${had.name} ${on ? 'cutting' : 'not cutting'} the 3D view`);
    showInfo(current());
    return;
  }
  if (had) { view.sections.select(had); return; }
  if (on === false) return;
  const o3 = view.origin || [0, 0, 0];
  let p;
  if (v.kind === 'plan') {
    const z = planZ(v);
    if (!Number.isFinite(z)) return;
    const c = view.sections.box().getCenter(new THREE.Vector3());
    p = view.sections.add('plan', c.setZ(z - o3[2]));
    if (p) { p.bound = true; view.sections.changed(); } // level, over the whole building, moved up and down only
  } else {
    const f = v.frame, q = new THREE.Quaternion().fromArray(f.q);
    p = view.sections.add('section', new THREE.Vector3(f.o[0] - o3[0], f.o[1] - o3[1], f.o[2] - o3[2]), new THREE.Vector3(1, 0, 0).applyQuaternion(q), f.flip);
    if (p) { p.q.copy(q); p.b = [...f.b]; p.flip = f.flip; view.sections.changed(); }
  }
  // (made from the view's Air: its air shown there, the 3D view left whole until Cut in 3D is ticked)
  if (p && on === undefined) { p.off = true; view.sections.changed(); }
  if (p) { viewsChange((x) => { x.views.find((y) => y.id === id).plane = p.id; }, `${v.name} linked to ${p.name}`); showInfo(current()); }
}
// A plan's or section's Display settings ▸ Data plane: its linked clipping plane's Clip in 3D, Show data
// and air settings, as the plane's pop-up has them in 3D; where it has no plane, ticking either makes
// one at its cut, linked to it (Show data alone: the 3D view left whole).
function planAirRows(v) {
  const p = planeById(v.plane);
  const head = `<div class="laygrp"><div class="layhd"><span><b class="tipped" title="The air on this view's cut, from the clipping plane linked to it: the same plane, and the same settings, as in 3D (moving either moves the other)">Data plane</b>${p ? ` <span class="muted">${esc(p.name)}</span>` : ''}</span></div>`;
  const was = airPanel;
  airPanel = p; // (the rows read their plane as the pop-up's do)
  let rows;
  try { rows = p ? [...planeShowRows(p, true), ...airRows(p, true)] : planeShowRows({ off: true, dataOff: true }, true); } finally { airPanel = was; }
  return `${head}<div class="pairbody">${rows.map((r) => (r.startsWith('<div') ? r : `<div>${r}</div>`)).join('')}</div></div>`;
}
function planAirOn(v, e) {
  const p = planeById(v.plane), t = e.target;
  if (!p) {
    if (e.type !== 'change' || !t.checked) return false;
    cut3d(v.id, t.dataset.air === 'on' ? true : undefined);
    const made = planeById(namedViews().find((x) => x.id === v.id)?.plane);
    if (made && t.dataset.air === 'data') { made.dataOff = false; view.sections.changed(); } // (Show data ticked: made showing it)
    if (made && view.sections.selected === made) view.sections.select(null); // (its settings here, not in a pop-up)
    return true;
  }
  // the pop-up's own handlers, with this plane as theirs (kept a moment for a cap's colour picked)
  airPanel = p;
  setTimeout(() => { if (airPanel === p) airPanel = null; });
  if (e.type === 'change' || e.type === 'input') onAir(e);
  else if (e.type === 'pointerdown') onScrub(e);
  else if (e.type === 'click') { onAirClick(e); return !!t.closest('[data-ramp-pick], [data-air-flip], [data-air-sync]'); }
  return e.type === 'change';
}
// A plan or section view brought forward (made to take a full screen's place) and the selection's
// pop-up opened over it, beside its middle.
async function popOverView(id, at = null) {
  ws.open(id);
  let pe = null;
  for (let k = 0; k < 30 && !pe; k++) {
    await new Promise((r) => setTimeout(r, 50));
    pe = [...planEdits].find((q) => q.d.pin === id && q.d.host.isConnected && q.d.host.getClientRects().length);
  }
  if (!pe) return null;
  const r = pe.d.host.getBoundingClientRect(), c = at && [...tools.contexts].find((x) => pe.d.host.contains(x.el));
  let [x, y] = c ? c.P([...occPlanPt(at), 0]) : [r.width / 2, r.height / 2];
  if (!(x >= 0 && x <= r.width && y >= 0 && y <= r.height)) [x, y] = [r.width / 2, r.height / 2];
  drawnPick = { el: pe.d.host, x, y, cx: r.left + x, cy: r.top + y, time: performance.now() };
  popKey = null;
  return pe;
}
// A view made from a clipping plane's pop-up, named there; linked to the plane.
// a name for a view of a plane's cut, not yet taken
function planeViewName(p) {
  const taken = new Set(namedViews().map((v) => v.name));
  let base;
  if (p.kind === 'plan') {
    const z = p.o.z + (view.origin?.[2] || 0), L = levelUnder(z);
    base = L === null ? `Plan at ${fmt(z, 2)} m` : `${levelsNow()[L].name} plan`;
  } else base = 'Section';
  let k = p.kind === 'plan' ? 1 : namedViews().filter((v) => v.kind === 'section').length + 1, name = p.kind === 'plan' ? base : `${base} ${k}`;
  while (taken.has(name)) name = `${base} ${++k}`;
  return name;
}
// the massing's level whose storey holds height z (the top level not), or null
function levelUnder(z) {
  const lv = levelsNow();
  if (!lv) return null;
  for (let L = lv.length - 2; L >= 0; L--) if (z >= lv[L].z - 1e-6) return z < lv[L + 1].z + 1e-6 ? L : null;
  return null;
}
// A view of plane p's cut, named name and linked to it; shown in the active view's place unless show
// is false (made only: listed under the plane and in Views).
function viewFromPlane(p, name, show = true) {
  const host = viewsHost(), o3 = view.origin || [0, 0, 0];
  let made = null;
  viewsChange((x) => {
    x.views ||= [];
    const id = Math.max(0, ...x.views.map((v) => v.id + 1));
    const z = p.o.z + o3[2], L = p.kind === 'plan' ? levelUnder(z) : null;
    made = p.kind !== 'plan' ? { id, kind: 'section', name, frame: frameRecord(p), plane: p.id }
      : L === null ? { id, kind: 'plan', name, level: null, elev: +z.toFixed(4), cut: 0, plane: p.id }
      : { id, kind: 'plan', name, level: L, cut: +(z - levelsNow()[L].z).toFixed(4), plane: p.id };
    x.views.push(made);
  }, `${p.kind} view ${name} created`);
  void host;
  if (made) { showInfo(current()); if (show) ws.swapIn(made.id); else vbar.render(); }
  return made;
}
// An upright clipping plane drawn: its section view made with it (not shown: double-click its line in
// a plan, or pick it from the plane's View, to show it).
view.sections.dataAtFirst = VIEW_ONLY; // (a touch device: a cut placed shows its air at once, its pop-up maybe out of reach)
view.sections.onDrawn = (p) => { if (p.kind === 'section') viewFromPlane(p, planeViewName(p), false); };
// A section line double-clicked in a plan: its view shown in that plan's place (made first where it has
// none).
function openPlaneView(p) {
  const v = namedViews().find((x) => x.plane === p.id);
  if (v) ws.swapIn(v.id); else viewFromPlane(p, planeViewName(p));
}
// The airflow paths in 3D: each curve at 1.2 m over its level, in the building's axes.
function showPaths() {
  view.setPaths?.(massing ? (massing.paths || []).map((p) => ({ name: `path:${p.id}`, pts: pathCurve(p).map((q) => [...turnPlan(q, massing.rot || 0), massing.levels[p.level].z + 1.2]) })) : []);
}
function massingChange(mutate, what) {
  if (!massing) return false;
  if (VIEW_ONLY) return rerunRefused();
  const before = structuredClone(massing), clash = new Set(roofConflicts(massing));
  mutate(massing);
  // a zone left partly under a roof (its walls would run through the roof's edge): refused
  const now = roofConflicts(massing).filter((n) => !clash.has(n));
  if (now.length) { massing = before; popMessage(`${now.join(', ')} would stand partly under a roof: a roof covers whole zones (draw it round them, or split them along its edge).`); return false; }
  const after = structuredClone(massing);
  if (!applyEdit((tx) => applyMassing(tx, massing, { weather }), what, { geometry: true })) {
    if (JSON.stringify(before) === JSON.stringify(after)) { massing = before; massingUI.render(); return false; }
    // the massing changed, the model not (a wall standing free, a location line): an undo step of its
    // own, and the walls drawn again
    const keep = selected, redraw = () => { view.setWalls(wallMode()); showPaths(); ws.selection?.(); massingUI.render(); levelEdits.render(); if (ensureLevelPlans()) { ws.listChanged(); vbar.render(); } if (keep && view.find(keep)) view.select(keep); else showInfo(current()); };
    undoStack.push({ undo: () => { massing = structuredClone(before); redraw(); }, redo: () => { massing = structuredClone(after); redraw(); }, what, view: true });
    if (undoStack.length > 100) undoStack.shift();
    redoStack.length = 0;
    redraw();
    return true;
  }
  const e = undoStack[undoStack.length - 1], u = e.undo, r = e.redo, target = massEdit.target;
  e.undo = () => { u(); massing = structuredClone(before); queueMicrotask(() => { massingUI.render(); reselect(target); }); };
  e.redo = () => { r(); massing = structuredClone(after); queueMicrotask(() => { massingUI.render(); reselect(target); }); };
  massingUI.render();
  reselect(target);
  levelEdits.render(); vbar.render();
  return true;
}
// The massing rewritten renumbers its surfaces: the face that was selected, found again by its zone
// and face (its largest piece), stays selected.
function reselect(target) {
  if (target?.face === null || target?.face === undefined || target.window !== undefined || !massing) return;
  const zone = massingGeometry(massing)[target.zone];
  if (!zone) return;
  const kinds = target.face === 'roof' ? ['Roof', 'Ceiling'] : target.face === 'floor' ? ['Floor'] : ['Wall'];
  const pick = zone.surfaces.filter((x) => kinds.includes(x.type) && (x.type !== 'Wall' || x.face === target.face) && model.surfaces[x.name])
    .sort((a, b) => model.surfaces[b.name].area - model.surfaces[a.name].area)[0];
  if (pick && pick.name !== selected) view.select(pick.name);
}
// Which zone a selected zone or surface of a massing is, and which face of it (an index along its
// footprint, 'roof' or 'floor'; null: the whole zone). A floor on the ground has no handle of its own.
function massingTarget(found) {
  if (found?.kind === 'window') { const at = massingWindow(massing, found.item.name); return at ? { zone: at.zone, face: at.face, window: at.index } : null; }
  if (found?.kind !== 'zone' && found?.kind !== 'surface') return null;
  const zones = massingGeometry(massing);
  if (found.kind === 'zone') { const i = zones.findIndex((z) => z.name === found.item.name); return i < 0 ? null : { zone: i, face: null }; }
  for (const z of zones) {
    const s = z.surfaces.find((x) => x.name === found.item.name);
    if (!s) continue;
    const face = s.type === 'Wall' ? s.face : s.type === 'Floor' ? (massing.zones[z.zone].base > 0 ? 'floor' : null) : 'roof';
    return face !== null ? { zone: z.zone, face } : null;
  }
  return null;
}
// A massing's window edited in 3D (the facade-windows skill): its edges set its type - the array's, so
// every window of the array changes, unless it is broken out - each kept as its Size says; the glass
// moved along its wall sets the array's pitch. A broken window keeps its own size and place.
function massingWindowEdit(name, r) {
  const at = massingWindow(massing, name), was = windowRect(model, name), g = massing.zones[at.zone].faces[at.face];
  const i = at.zone, f = at.face, k = at.index, mid = faceMiddle(name), word = faceWord(at);
  if (g.broken?.[k]) return massingChange((x) => { breakOutWindow(x, name, r, mid); spreadSide(x, i, f); }, `window ${k + 1} of the ${word} moved or resized`);
  const eq = (a, b) => Math.abs(a - b) < 1e-3, w0 = was.s1 - was.s0, w = r.s1 - r.s0;
  return massingChange((x) => {
    if (!eq(w, w0)) setWindowFigure(x, i, f, k, 'winW', w);
    for (const key of r.z1 > was.z1 ? ['head', 'sill'] : ['sill', 'head']) {
      const v = (key === 'sill' ? r.z0 : r.z1) - at.z0, old = (key === 'sill' ? was.z0 : was.z1) - at.z0;
      if (!eq(v, old)) setWindowFigure(x, i, f, k, key, v);
    }
    if (eq(w, w0) && !eq(r.s0 + r.s1, was.s0 + was.s1)) dragPitch(x, i, f, k, (r.s0 + r.s1) / 2 - mid);
    spreadSide(x, i, f);
  }, `windows of the ${word} changed`);
}
// Where a massing's window's face has its middle, along it (as windowRect measures it): the face's, not
// its wall piece's, which can be shorter where the face meets another zone.
function faceMiddle(name) {
  const at = massingWindow(massing, name), { A, B } = faceAxes(massing, at.zone, at.face), f = windowRect(model, name).frame;
  const M = turnPlan([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], massing.rot || 0);
  return M[0] * f.right[0] + M[1] * f.right[1];
}
// New massing: the starting massing, or a blank one opened in the plan of Level 1 with Draw wall on,
// for its footprint to be drawn.
$('new-massing').addEventListener('click', () => replaceOK(() => newMassing(massing0())));
// Replacing the model open: asked first in the page (a browser's own confirm box may be blocked) when it
// has been changed; done at once when it has not.
function replaceOK(then) {
  if (!model || (!undoStack.length && !modelEdited)) { then(); return; }
  askConfirm('Start a new massing in place of the model open now? Its changes go: export it first to keep them.', 'Start new massing', then);
}
function askConfirm(text, ok, then) {
  const el = document.createElement('div');
  el.className = 'lvpop askconfirm';
  el.innerHTML = `<div class="poprow">${esc(text)}</div><div class="poprow askbtns"><button type="button" class="pbtn" data-no>Cancel</button><button type="button" class="pbtn primary" data-ok>${esc(ok)}</button></div>`;
  document.body.appendChild(el);
  const r = $('viewer').getBoundingClientRect();
  Object.assign(el.style, { left: `${Math.max(8, r.left + r.width / 2 - el.offsetWidth / 2)}px`, top: `${Math.max(8, r.top + 40)}px` });
  const close = () => { el.remove(); removeEventListener('keydown', key, true); };
  const key = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); close(); then(); } };
  el.addEventListener('click', (e) => { if (e.target.closest('[data-no]')) close(); else if (e.target.closest('[data-ok]')) { close(); then(); } });
  addEventListener('keydown', key, true);
  el.querySelector('[data-ok]').focus();
}
function newBlank(draw = true) { if (VIEW_ONLY) { rerunRefused(); return; } replaceOK(() => newBlankNow(draw)); }
function newBlankNow(draw) {
  const m = massingBlank();
  m.views = [{ id: 0, kind: 'plan', name: `${m.levels[0].name} plan`, level: 0, cut: 1.2 }];
  if (!newMassing(m)) return;
  ws.swapIn(0);
  if (draw) tools.start('wall');
}
$('new-blank').addEventListener('click', () => newBlank(true));
// First opened: a new massing, in its Level 1 plan, under the landing page asking where to start (a
// model opened or dropped, a massing drawn from scratch, or an example); File offers the same later.
// Behind it, air (landfluid.js): still until the pointer stirs it, flowing under the drop tile and the buttons.
const landAir = landFluid($('landing'), null);
setTimeout(() => { if (!model) newBlank(false); $('landing').hidden = false; landAir.start(); }, 0);
{
  const land = $('landing'), drop = $('land-drop');
  let back = false; // (opened again from the masthead: Esc returns to the model)
  const done = () => { land.hidden = true; landAir.stop(); back = false; };
  // SEEP in the masthead: the start page again, over the model, Esc back to it
  document.querySelector('.masthead h1').addEventListener('click', () => { land.hidden = false; back = true; landAir.start(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && back && !land.hidden && $('land-helppop').hidden) { e.stopImmediatePropagation(); done(); } }, true);
  $('land-file').addEventListener('change', (e) => { if (e.target.files[0]) { done(); load(e.target.files[0]); } });
  for (const t of [land, drop]) t.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  land.addEventListener('dragleave', (e) => { if (!land.contains(e.relatedTarget)) drop.classList.remove('over'); });
  land.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) { done(); load(f); } });
  $('land-new').addEventListener('click', () => { done(); newBlank(true); }); // (asked first if the model open was changed)
  const help = importHelp($('land-helppop'));
  $('land-help').addEventListener('click', () => help.open());
  $('land-examples').addEventListener('click', (e) => {
    const b = e.target.closest('[data-land]');
    if (!b) return;
    done();
    if (b.dataset.land === 'massing') $('new-massing').click();
    else if (b.dataset.land === 'rhino') $('rhino-example').click();
    else $('examples').querySelector(`[data-i="${b.dataset.land}"]`)?.click();
  });
}
function newMassing(m) {
  massing = m;
  model = importEpJSON(massingEpJSON(massing, { weather }), { fileName: 'Massing.epJSON' });
  startMonday();
  $('status').textContent = '';
  document.title = 'Massing | Seep';
  $('export').disabled = false;
  $('export-idf').disabled = false;
  render(model);
  $('mass-open').hidden = false;
  toolMode(false);
  $('massing').hidden = true;
  massingUI.reset(); massingUI.render();
  vbar.render();
  ws.listChanged();
  ribbon('model', true);
  return true;
}
$('mass-open').addEventListener('click', () => { $('massing').hidden = !$('massing').hidden; massingUI.render(); });

// ---------- the Materials window ----------
// The model's materials, each with the figures that define it, typed over, renamed, duplicated, added
// or (when no assembly uses it) removed. The assemblies are in the library at the left (Assemblies).
function renderLibrary() {
  if (occLibOpen && (occLib.tab === 'assemblies' || occLib.tab === 'materials') && !$('objlib').contains(document.activeElement)) occLib.refresh();
  const box = $('library');
  if (box.hidden || !model) return;
  if (box.contains(document.activeElement) && document.activeElement.matches('input, select')) return;
  const ep = model.epjson, scroll = box.querySelector('.libbody')?.scrollTop || 0;
  let body = '';
  {
    // One table for each kind of material, its figures under column titles that stay in view; a thickness
    // is each assembly's to set (its layers), so it is not one of a material's figures here.
    const fieldsOf = (type) => MATERIAL_FIELDS[type].filter(([f]) => f !== 'thickness');
    for (const type of Object.keys(MATERIAL_FIELDS)) {
      const list = Object.entries(ep[type] || {}).sort(([a], [b]) => a.localeCompare(b));
      if (!list.length) continue;
      body += `<table class="libtable"><thead><tr><th>${MATERIAL_KINDS[type]}</th>`
        + fieldsOf(type).map(([, label, unit]) => `<th class="num">${label}${unit ? `<span class="unit"> ${unit}</span>` : ''}</th>`).join('')
        + '<th class="num" title="Assemblies using it">Used</th><th></th></tr></thead><tbody>';
      const tested = type === 'WindowMaterial:SimpleGlazingSystem'; // a glazing's figures are its test's
      for (const [name, m] of list) {
        const uses = materialUses(ep, name);
        body += `<tr data-m="${esc(name)}"><td><input class="libname" data-act="mat-name" value="${esc(name)}" title="${esc(name)}: type a new name"></td>`
          + fieldsOf(type).map(([f, label, unit, per]) => `<td class="num"><input class="popnum" data-act="mat-field" data-f="${f}" data-per="${per}" value="${+((m[f] ?? 0) * per).toFixed(per > 1 ? 1 : 4)}" title="${label}${unit ? `, ${unit}` : ''}${tested ? ': a tested glazing&#39;s figure, not changed here' : ''}"${tested ? ' disabled' : ''}></td>`).join('')
          + `<td class="num">${uses}</td><td><button type="button" class="pbtn x" data-act="mat-dup" data-v="${esc(name)}" title="Duplicate: a copy of this material, to change on its own">⧉</button>${uses ? '' : `<button type="button" class="pbtn x" data-act="mat-del" data-v="${esc(name)}" title="Remove this material (no assembly uses it)">×</button>`}</td></tr>`;
      }
      body += '</tbody></table>';
    }
    body += `<div class="poprow libfoot"><select id="lib-kind" class="popsel">${Object.entries(MATERIAL_KINDS).filter(([t]) => t !== 'WindowMaterial:SimpleGlazingSystem').map(([t, l]) => `<option value="${t}">${l}</option>`).join('')}</select><button type="button" class="pbtn" data-act="mat-new">New material</button>`
      + `${tplSearch('mat-tpl', "A material from the library's templates (the ASHRAE 90.1, NECB and DOE reference buildings' assemblies' materials), brought in 100 mm thick (set its thickness in each assembly). Type any part of a name or what it is")}</div>`;
  }
  box.innerHTML = `<div class="pophd" title="Drag to move"><span class="popttl">Materials</span>`
    + '<span class="popbtns"><button type="button" data-pop="close" title="Close">×</button></span></div>'
    + `<div class="libbody">${body}</div>`;
  box.querySelector('.libbody').scrollTop = scroll;
}
// Settings ▸ Materials: the library's Materials tab (again, while it is open: folded)
$('lib-open').addEventListener('click', () => {
  if (!occLib.folded && occLib.tab === 'materials' && occLibOpen) { occLib.setFolded(true); occLibShow(); return; }
  occLibReveal('materials'); occLibShow();
});
// A material opened in the library's Materials tab: its row in view and lit a moment, its settings below.
function editMaterial(name) {
  if ($('objlib').contains(document.activeElement)) document.activeElement.blur();
  occLibReveal('materials');
  occLib.focus = { cat: 'mat', id: name };
  occLibShow();
  const row = $('objlib').querySelector(`.olmatrow[data-m="${CSS.escape(name)}"]`);
  if (!row) return;
  row.scrollIntoView({ block: 'center' });
  row.querySelector('input')?.focus();
  row.classList.add('flash');
  setTimeout(() => row.classList.remove('flash'), 1200);
}
// a layer's handle dragged up or down its assembly's list: the layer put where it is let go
document.addEventListener('pointerdown', (e) => {
  const grip = e.target.closest('.lgrip'), row = grip?.closest('.poplayer'), list = row?.closest('.layers');
  if (!grip || !list || e.button !== 0 || !model) return;
  e.preventDefault();
  const base = list.dataset.c, from = Number(row.dataset.i), rows = [...list.querySelectorAll('.poplayer')];
  let to = from;
  row.classList.add('dragging');
  const move = (ev) => {
    // the gap the pointer is over: before the first row whose middle is below it
    to = rows.findIndex((r) => ev.clientY < r.getBoundingClientRect().top + r.getBoundingClientRect().height / 2);
    if (to < 0) to = rows.length;
    rows.forEach((r, k) => { r.classList.toggle('dropbefore', k === to && to !== from && to !== from + 1); r.classList.toggle('dropafter', to === rows.length && k === rows.length - 1 && from !== rows.length - 1); });
  };
  const up = () => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    rows.forEach((r) => r.classList.remove('dragging', 'dropbefore', 'dropafter'));
    const at = to > from ? to - 1 : to;
    if (at !== from) applyEdit((tx) => moveLayerTo(tx, base, from, at), `layer of ${base} moved`);
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
$('library').addEventListener('click', (e) => { if (e.target.closest('[data-pop=close]')) $('library').hidden = true; });
$('library').addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.pophd') || e.target.closest('button') || e.button !== 0) return;
  const box = $('library'), r = box.getBoundingClientRect(), x0 = e.clientX - r.left, y0 = e.clientY - r.top;
  const move = (m) => Object.assign(box.style, { left: `${m.clientX - x0}px`, top: `${m.clientY - y0}px`, right: 'auto' });
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', () => window.removeEventListener('pointermove', move), { once: true });
});

$('info').addEventListener('change', (e) => {
  const a = e.target.dataset?.apply;
  if (a) applyAll[a] = e.target.checked;
});

// Windows on a level, and on a side of the building: for Apply to all sides and Apply to all levels.
const applyAll = { sides: false, levels: false };
let axisCache = null;
const sideOf = (w) => {
  axisCache ??= footprintAxis(model).azimuth;
  return Math.round(((((w.azimuth ?? 0) - axisCache) % 360) + 360) % 360 / 90) % 4;
};
function levelOf(w) {
  const floors = [...new Set(Object.values(model.zones).map((z) => Math.round(z.bottom * 2) / 2))].sort((a, b) => a - b);
  return floors.indexOf(Math.round(model.zones[w.zone].bottom * 2) / 2);
}
// The operable windows a change to one window's type or opening goes to.
function scopeOf(name) {
  const w = model.windows[name];
  if (!w || (!applyAll.sides && !applyAll.levels)) return [name];
  return net.links.filter((l) => l.control === 'zone' && model.windows[l.name]).map((l) => l.name).filter((n) => {
    const x = model.windows[n];
    return n === name || ((applyAll.sides || sideOf(x) === sideOf(w)) && (applyAll.levels || levelOf(x) === levelOf(w)));
  });
}

// Occupancy: the people per m2 in each zone this hour, from its peak density and schedule.
const schedCache = new Map();
function scheduleValues(name) {
  if (!schedCache.has(name)) schedCache.set(name, hourlyValues(model.epjson, name));
  return schedCache.get(name);
}
function peopleNow(hourAt) {
  return Object.fromEntries(Object.values(model.zones).map((z) => [z.name, z.people ? z.people.density.value * (scheduleValues(z.people.schedule)?.[hourAt] ?? 1) : 0]));
}
const peopleTop = () => Math.max(0.02, ...Object.values(model.zones).map((z) => z.people?.density.value || 0));

$('checks').addEventListener('click', (e) => {
  const name = e.target.dataset?.name;
  if (!name) return;
  view.focus(name);
  $('viewer').scrollIntoView({ behavior: 'smooth', block: 'center' });
});

$('file').addEventListener('change', (e) => e.target.files[0] && load(e.target.files[0]));
const drop = $('drop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => {
  e.preventDefault();
  drop.classList.remove('over');
  if (e.dataTransfer.files[0]) load(e.dataTransfer.files[0]);
});
$('export-eso').addEventListener('click', async () => {
  if (!esoSource?.blob) return;
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await esoSource.blob());
    a.download = /\.eso$/i.test(esoSource.name) ? esoSource.name.replace(/^.*[\\/]/, '').replace(/^.*: /, '') : `${esoSource.name}.eso`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } catch (err) { $('results-status').innerHTML = `<span class="error-text">Could not save the results file: ${esc(err.message)}</span>`; }
});
// The model as EnergyPlus's text input (.idf), in its fields' order, each field named after it.
$('export-idf').addEventListener('click', async () => {
  if (!model) return;
  const [{ writeIDF }, idd] = await Promise.all([import('../src/model/idf.js'), import('../src/model/idd-fields.js').then((x) => x.default)]);
  const ep = exportEpJSON(model);
  occApplyLoads(ep); // each zone's people (Typical, Max) and the lights drawn
  const blob = new Blob([writeIDF(ep, idd)], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (model.source.fileName || 'model').replace(/\.(epjson|json|idf)$/i, '') + (modelEdited || undoStack.length ? '_edited' : '_export') + '.idf';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('export').addEventListener('click', () => {
  if (!model) return;
  const ep = exportEpJSON(model);
  occApplyLoads(ep); // each zone's people (Typical, Max) and the lights drawn
  const blob = new Blob([serializeEpJSON(ep)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (model.source.fileName || 'model').replace(/\.(epjson|json|idf)$/i, '') + (modelEdited || undoStack.length ? '_edited' : '_export') + '.epJSON';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});


// ---------- People and lights (a draft; PLAN.md, Designing with people, sections 2 and 5) ----------
// Kept beside the model in the page (src/model/occupancy.js, occupancy3d.js, occtools.js). Each change is
// one undo step (Ctrl+Z); a crowd or light selected in a plan has grips on its outline, a gumball (its
// arrows along the plan's right and up, the square between them moving it freely, the round grip turning
// it) and, on an array of lights, its number each way to drag. Ctrl+C copies the one selected; Ctrl+V
// carries it with the pointer to a plan, on any level, until a click puts it there; Enter or a right
// click pastes it in place, on the level of the plan last pointed at.
const occModelPt = (q) => (massing ? turnPlan(q, massing.rot || 0) : q);
const occModelDir = (u) => (massing ? turnPlan(u, massing.rot || 0) : u);
const occPlanPt = (q) => (massing ? turnPlan(q, -(massing.rot || 0)) : q); // a model point in the plan tools' own axes
const occPlanDir = occPlanPt;
const occModelShape = (sh) => (sh.kind === 'region' ? { kind: 'region', loops: sh.loops.map((L) => L.map(occModelPt)), ...(sh.segs && { segs: sh.segs.map((s) => s.map(occModelPt)) }) } : sh.kind === 'poly' ? { kind: 'poly', pts: sh.pts.map(occModelPt) } : { ...sh, c: occModelPt(sh.c), u: occModelDir(sh.u) });
const occLevelZ = (L) => levelsNow()?.[L]?.z ?? 0;
const occClone = (x) => JSON.parse(JSON.stringify(x));
// The ceiling of the room a point is in on a level: the lowest corner of its ceilings and roofs, less
// the floor build-up above (as drawn); else the next level.
function occCeiling(level, q) {
  const z = occLevelZ(level), zn = floorsAt(model, z).find((f) => insidePoly(f.poly, q))?.zone, zo = model.zones[zn];
  const tops = zo ? zo.surfaces.map((n) => model.surfaces[n]).filter((x) => /ceiling|roof/i.test(String(x?.surfaceType))).map((x) => Math.min(...x.vertices.map((v) => v[2])) - (model.constructions[x.construction]?.thickness || 0)).filter((h) => h > z + 1) : [];
  return tops.length ? Math.min(...tops) : levelsNow()?.[level + 1]?.z ?? z + 3;
}
// One undo step: the people and lights as they were and as they are after fn.
function occCommit(what, fn, from = null) {
  const before = from || occClone(occ);
  fn();
  const after = occClone(occ);
  // (the air solved again: the people and lights populated give the room air its heat and CO2)
  const set = (s) => { occ = occClone(s); occCache.clear(); kfSync(); if (!occFind(selected)) { selectNames([]); showInfo(null); } else showInfo(current()); occDraw(); occLib.refresh(); kcalRender(); solveAir(); };
  undoStack.push({ undo: () => set(before), redo: () => set(after), what, view: true });
  if (undoStack.length > 100) undoStack.shift();
  redoStack.length = 0;
  occDraw();
  occLib.refresh();
  kcalRender();
  solveAir();
}
tools.crowdMode = () => ({ shape: $('crowd-draw').querySelector('[aria-pressed="true"]')?.dataset.draw || (tools.crowdLine?.select || tools.crowdLine?.op ? 'select' : 'rect'), chain: $('crowd-chain').checked, centre: $('crowd-centre').checked, three: $('crowd-3pt').checked, snap: $('crowd-snap').checked });
for (const id of ['crowd-centre', 'crowd-3pt', 'crowd-snap', 'crowd-chain']) $(id).addEventListener('change', () => { tools.crowdClick = null; });
for (const b of $('crowd-draw').querySelectorAll('[data-draw]')) b.addEventListener('click', () => {
  for (const x of $('crowd-draw').querySelectorAll('[data-draw]')) x.setAttribute('aria-pressed', String(x === b));
  $('crowd-chain-l').hidden = b.dataset.draw !== 'line';
  $('crowd-centre-l').hidden = b.dataset.draw !== 'rect' && b.dataset.draw !== 'ellipse';
  $('crowd-3pt-l').hidden = $('crowd-centre-l').hidden;
  $('crowd-snap-l').hidden = b.dataset.draw === 'pick' || b.dataset.draw === 'zone' || b.dataset.draw === 'one';
  // lines and picked walls gather together: only a chain or a line half drawn is let go
  if (tools.crowdLine) { tools.crowdLine.pts = []; tools.crowdLine.open = null; tools.crowdLine.select = false; tools.crowdLine.sel = []; tools.crowdLine.op = null; tools.crowdLine.first = null; }
  boundOpButtons(null);
  tools.crowdClick = null;
  queueMicrotask(placeToolset);
});
// Edit boundary turned to selecting its lines, or to Corner, Extend or Align on them: no drawing shape
// is on (the bar's buttons let go), and the Modify tool used shown pressed.
function boundOpButtons(op) { for (const b of document.querySelectorAll('.mtools [data-tool]')) b.setAttribute('aria-pressed', String(!!op && b.dataset.tool === op)); }
tools.onBoundSelect = (c) => {
  for (const x of $('crowd-draw').querySelectorAll('[data-draw]')) x.setAttribute('aria-pressed', 'false');
  for (const id of ['crowd-chain-l', 'crowd-centre-l', 'crowd-3pt-l', 'crowd-snap-l']) $(id).hidden = true;
  boundOpButtons(c?.op || null);
  queueMicrotask(placeToolset);
};
// Corner, Extend or Align clicked while a boundary is edited: used on its lines (occtools.js), the
// boundary tool kept on; clicked again, back to selecting its lines.
function boundOp(tool) {
  const c = tools.crowdLine, on = (tools.tool === 'crowd' || tools.boundaryOn()) && c?.editing != null;
  if (!on || !['corner', 'extend', 'align'].includes(tool)) return false;
  c.op = c.op === tool ? null : tool; c.first = null; c.select = !c.op; c.sel = []; c.pts = []; c.open = null;
  tools.onBoundSelect(c);
  if (tools.last) tools.preview(tools.last);
  return true;
}
// The seed the next crowd is scattered with: the one its preview used while it was drawn.
let occSeedNext = Math.floor(Math.random() * 1e6);
// A level's floors, kept while the model is as it was (the previews ask on every move)
let occFloorCache = null;
const occFloors = (z) => {
  const key = `${undoStack.length}|${redoStack.length}`;
  if (occFloorCache?.key !== key || occFloorCache.model !== model) occFloorCache = { key, model, by: new Map() };
  const k = z.toFixed(3);
  if (!occFloorCache.by.has(k)) { const floors = model ? floorsAt(model, z) : []; occFloorCache.by.set(k, { floors, polys: floors.map((f) => f.poly) }); }
  return occFloorCache.by.get(k).floors;
};
// every light and piece of furniture kept over its level's floors: none outside the building
setFloorsOf((z, zone) => {
  if (!model || !Number.isFinite(z)) return null;
  const fl = occFloors(z);
  if (zone) return fl.filter((f) => f.zone === zone).map((f) => f.poly); // a parent zone's (none: none of it kept)
  const p = occFloorCache.by.get(z.toFixed(3)).polys;
  return p.length ? p : null;
});
// The zone a crowd or piece of furniture is given as its parent when drawn or pasted: the one under its
// middle, else the one most of its members (a crowd: its boundary's corners) stand in.
function occParentZone(it) {
  const floors = occFloors(it.z), at = (q) => floors.find((f) => insidePoly(f.poly, q))?.zone ?? null;
  const c = 'shape' in it ? centreOf(it.shape) : it.box.c;
  if (at(c)) return at(c);
  const n = new Map();
  for (const q of 'shape' in it ? loopsOf(it.shape).flat() : fittings({ ...it, zone: null })) { const z = at(q); if (z) n.set(z, (n.get(z) || 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
// A crowd as it would be drawn in a boundary (model axes), not yet added
function occDraftCrowd(shape, level) {
  const z = occLevelZ(level), c = centreOf(shape), floors = occFloors(z);
  // as many people as the room's own density gives for the boundary's area (ASHRAE's office density, 5 per 100 m2, without one)
  const room = floors.find((f) => insidePoly(f.poly, c) && insideShape(shape, c)) || floors.find((f) => f.poly.some((q) => insideShape(shape, q)) || loopsOf(shape)[0].some((q) => insidePoly(f.poly, q)));
  // the library's settings for them (their spacing, buffer and activity)
  const set = occPeopleSet[occPeopleNext] || occPeopleSet.seated, dens = model.zones[room?.zone]?.people?.density.value || 0.05;
  const cr = { id: 0, level, z, shape, count: Math.max(2, Math.ceil(shapeArea(shape) * Math.max(dens, 0.05))), posture: occPeopleNext, activity: set.activity, seed: occSeedNext, buffer: set.buffer, spacing: set.spacing };
  cr.zone = room?.zone ?? occParentZone(cr); // its parent zone: kept within it, filled by its people
  return cr;
}
function occNewCrowd(shape, level) {
  const cr = occDraftCrowd(shape, level);
  cr.id = occ.next++;
  occSeedNext = Math.floor(Math.random() * 1e6);
  occCommit('people drawn', () => occ.crowds.push(cr));
  selectNames([`crowd:${cr.id}`]);
}
// The boundary's settings (the People bar): shown for People, Light and Furniture, and Draw zone (an
// imported model's), titled for which; One (a light or piece placed alone) only for Light and Furniture;
// Ellipse and Zone not for a zone (its walls straight; zones taken are Merge zones' work).
function occBoundaryBar(tool = tools.tool) {
  const on = tool === 'crowd' || tool === 'light' || tool === 'furniture' || tool === 'room';
  crowdGroup.hidden = !on;
  crowdGroup.querySelector('.ribttl').textContent = tool === 'crowd' ? 'People' : tool === 'room' ? 'Zone' : 'Boundary';
  $('crowd-draw').querySelector('[data-draw="one"]').hidden = tool !== 'light' && tool !== 'furniture';
  for (const k of ['ellipse', 'zone']) $('crowd-draw').querySelector(`[data-draw="${k}"]`).hidden = tool === 'room';
  queueMicrotask(placeToolset);
}
// Light and Furniture: 'one' (One pressed: a click places one alone), else 'boundary' (an array laid in
// the boundary drawn)
tools.arrayMode = () => ($('crowd-draw').querySelector('[aria-pressed="true"]')?.dataset.draw === 'one' && tools.crowdLine?.editing == null ? 'one' : 'boundary');
// Zone (boundary drawing): a zone's floor on a level, and the zones taken joined, in the tools' own axes
tools.zonePolys = (level, zn) => floorsAt(model, occLevelZ(level)).filter((f) => f.zone === zn).map((f) => f.poly.map(occPlanPt));
tools.zoneLoops = (level, zones) => {
  const P = zones.flatMap((zn) => tools.zonePolys(level, zn));
  if (!P.length) return null;
  // welded first: pieces meeting a hair apart (or at a corner on another's edge) joined, no seams drawn
  try { return pc.union(...weldPolys(P).map((poly) => [poly])).flat().map((r) => r.slice(0, -1)); } catch { return P; }
};
// An array laid in a drawn boundary (Light or Furniture, Boundary): along the boundary's main directions,
// its box the boundary's extent, kept within it (confine.shape), as Confine to zone(s) keeps one in zones.
function occNewBounded(cat, shape, level) {
  const sh = occModelShape(shape), b = boxIn(sh);
  if (!(b.bw > 0.3 && b.bh > 0.3)) { popMessage('A boundary at least 0.3 m each way.'); return; }
  occNewArray(cat, { c: occPlanPt(b.c), u: occPlanDir(b.u), bw: b.bw, bh: b.bh }, level, { shape: sh });
}
tools.onCrowd = ({ shape, level, edit }) => {
  if (typeof edit === 'string') { occSetArrayBoundary(edit, shape); return; }
  if (tools.tool === 'light' || tools.tool === 'furniture') { occNewBounded(tools.tool, shape, level); return; }
  const c = edit != null && occ.crowds.find((x) => x.id === edit);
  if (!c) { occNewCrowd(occModelShape(shape), level); return; }
  // Edit boundary: the crowd's boundary made again from its lines
  occCommit('boundary edited', () => { c.shape = occModelShape(shape); });
  occCache.delete(c.id);
  tools.stop();
  selectNames([`crowd:${c.id}`]);
};
// Edit boundary (a light's or piece's pop-up): its tool set to Boundary, with the lines of the boundary it
// has (a drawn one's own; zones' joined outline), else of its box, to take some off, draw or pick more,
// or take zones. Enter lays the array in it again (occSetArrayBoundary); Esc turns to selecting lines,
// Esc again leaves it as it was.
function occEditArrayBoundary(name) {
  const it = occFind(name);
  if (!it) return;
  const cat = occCatOf(occKind(it)), c = it.confine;
  let shape = c?.shape;
  if (!shape && c?.polys?.length) { let rings; try { rings = pc.union(...c.polys.map((P) => [P])).flat().map((r) => r.slice(0, -1)); } catch { rings = c.polys; } shape = { kind: 'region', loops: rings }; }
  if (!shape) shape = { kind: 'poly', pts: occLightBox(it) };
  selectNames([]); showInfo(null);
  tools.start(cat);
  // opened selecting its lines: no drawing shape on until one is clicked
  tools.crowdLine = { level: it.level, pts: [], segs: linesOf(shape).map((sg) => sg.map(occPlanPt)), open: null, editing: name, select: true, sel: [] };
  tools.boundHist(); // its undo starts here
  tools.onBoundSelect(tools.crowdLine);
  document.body.classList.add('bedit');
  popMessage('Editing the boundary: select its lines to push, pull or delete, or Lines, Pick walls or Zone to add more; Enter keeps it, Esc leaves it as it was.');
  occDraw();
}
// An array's boundary drawn again: kept within it, laid along it (its box the boundary's extent along
// its main directions), its set out kept; not if it would then overlap another array.
function occSetArrayBoundary(name, shape) {
  const it = occFind(name);
  tools.stop();
  if (!it) return;
  const sh = occModelShape(shape), b = boxIn(sh);
  occCommit('boundary edited', () => occCapped(it, () => { it.confine = { shape: sh }; it.box = { c: b.c, u: b.u, bw: b.bw, bh: b.bh }; }));
  selectNames([name]);
  showInfo(current());
}
// Edit boundary: the People tool with the crowd's own lines, to take some off and draw or pick more.
function occEditBoundary(id) {
  const c = occ.crowds.find((x) => x.id === id);
  if (!c) return;
  selectNames([]); showInfo(null);
  tools.start('crowd');
  // opened selecting its lines: no drawing shape on until one is clicked (Lines or Pick walls add more)
  tools.crowdLine = { level: c.level, pts: [], segs: linesOf(c.shape).map((s) => s.map(occPlanPt)), open: null, editing: id, select: true, sel: [] };
  tools.boundHist(); // its undo starts here
  tools.onBoundSelect(tools.crowdLine);
  document.body.classList.add('bedit');
  popMessage('Editing the boundary: select its lines to push, pull or delete, or Lines and Pick walls to add more; Enter makes it again, Esc leaves it as it was.');
  occDraw();
}
// A distance typed beside the pointer, in the plan it was pressed in (for the tools' typed figures).
tools.askAt = (e, text, fn) => { const pe = [...planEdits].find((p) => p.d.host.contains(e.target)); askNumber(pe?.d.host || document.body, e, text, fn); };
// The zone a plan point (the tools' own axes) is in, on a level.
tools.zoneAt = (level, q) => floorsAt(model, occLevelZ(level)).find((f) => insidePoly(f.poly, occModelPt(q)))?.zone ?? null;
// The rooms' walls on a level, for Pick walls: each wall surface standing on it (or rising through it)
// as the line it makes in plan, once (the two sides of an inside wall are one line), in the plan's own axes.
tools.wallEdges = (level) => {
  const key = `${level}|${undoStack.length}|${massing?.rot || 0}`;
  if (tools.wallCache?.key === key) return tools.wallCache.edges;
  const z = occLevelZ(level), back = occPlanPt, seen = new Map(), edges = [];
  for (const s of Object.values(model.surfaces)) {
    if (!/wall/i.test(String(s.surfaceType))) continue;
    const zs = s.vertices.map((p) => p[2]);
    if (Math.min(...zs) > z + 0.05 || Math.max(...zs) < z + 0.5) continue;
    // its two plan ends: the corners farthest apart
    let a = null, b = null, far = 0;
    for (const p of s.vertices) for (const q of s.vertices) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d > far) { far = d; a = p; b = q; } }
    if (far < 0.05) continue;
    const k = [a, b].map((q) => `${q[0].toFixed(2)},${q[1].toFixed(2)}`).sort().join('|');
    if (!seen.has(k)) { const ed = [back([a[0], a[1]]), back([b[0], b[1]])]; ed.zones = []; seen.set(k, ed); edges.push(ed); }
    if (s.zone && !seen.get(k).zones.includes(s.zone)) seen.get(k).zones.push(s.zone);
  }
  tools.wallCache = { key, edges };
  return edges;
};
// The Light and Furniture bars (at the top of the plan while the tool is on): the set out of the next
// array; the library (the sidebar) the preset placed.
for (const bar of ['light-by', 'furn-by']) for (const b of $(bar).querySelectorAll('[data-by]')) b.addEventListener('click', () => { for (const x of $(bar).querySelectorAll('[data-by]')) x.setAttribute('aria-pressed', String(x === b)); });
const occActive = { light: 'ceiling', furniture: 'desk' }; // the preset placed next, by category
const occCatOf = (kind) => (kind === 'furn' ? 'furniture' : 'light');
// A light or piece of furniture placed (one, or an array in a box), from the preset picked.
// An array as it would be placed (a box in the plan tools' axes), not yet added: at the preset's spacing.
function occDraftArray(cat, box, level, confine = null) {
  const p = presetOf(occ, occActive[cat]) || occ.lib.find((q) => q.cat === cat);
  const b = { c: occModelPt(box.c), u: occModelDir(box.u), bw: box.bw, bh: box.bh };
  const by = $(cat === 'light' ? 'light-by' : 'furn-by').querySelector('[aria-pressed="true"]')?.dataset.by || 'spacing';
  const ax = (len, sp) => ({ by, n: layoutAxis(len, { by: 'spacing', sp, just: 'centre' }).n, sp, just: 'centre' });
  const it = applyPreset({ id: 0, level, z: occLevelZ(level), box: b, arr: { x: ax(b.bw, cat === 'light' ? p.spacing : p.spX ?? p.w), y: ax(b.bh, cat === 'light' ? p.spacing : p.spY ?? p.d) } }, p);
  if (confine) it.confine = confine;
  it.zone = occParentZone(it); // its parent zone: kept within it (furniture: filled by its people; lights: lighting it)
  if (cat === 'furniture') it.seed = Math.floor(Math.random() * 1e6); // who sits where: its own, kept by its copies
  return it;
}
function occNewArray(cat, box, level, confine = null) {
  const kind = cat === 'furniture' ? 'furn' : 'light', it = occDraftArray(cat, box, level, confine), b = it.box;
  if (cat === 'light') it.ceiling = occCeiling(level, b.c);
  if (confine && !countOf(it)) { popMessage(`Nothing fits in that boundary at the preset's spacing.`); return; }
  it.id = occ.next++;
  if (occOverlaps(it)) { popMessage(`Not placed: it would overlap another ${cat === 'light' ? 'array of lights' : 'array'} on this level. Draw it clear of it.`); return; }
  occCommit(b.bw ? `array of ${cat === 'light' ? 'lights' : 'furniture'} drawn` : `${cat === 'light' ? 'light' : 'furniture'} placed`, () => occListOf(kind).push(it));
  selectNames([`${kind}:${it.id}`]);
}
// What a box or boundary being drawn would place (occtools.js draws it as it goes), in the tools' own
// axes: an array's members and its first direction ({ pts, u, spec, overlaps }), or a crowd's people
// ({ pts, count }); null where nothing would be.
// While a boundary is edited (Edit boundary), the array or crowd itself as the boundary would leave it:
// an array laid in it again with its own set out (as occSetArrayBoundary does), a crowd its own people.
function occEdited() {
  const e = tools.tool ? tools.crowdLine?.editing : null;
  return e == null ? null : typeof e === 'string' ? occFind(e) : occ.crowds.find((x) => x.id === e) || null;
}
// Furniture being drawn (or its boundary edited): the zone's seats with it, against its Typical people,
// to draw the boundary to the seats Typical expects ('' for lights, or a zone with no Typical)
function occSeatNote(it, ed = null) {
  if (occKind(it) !== 'furn' || !it.zone) return '';
  const t = occTargetPeople(it.zone);
  if (t == null) return '';
  const seats = (x) => fittings(x).length * seatsOf(x).length;
  const total = Math.max(0, (occPlacesBy()[it.zone] || 0) - (ed ? seats(ed) : 0)) + seats(it);
  return `${total} of ${Math.round(t)} seats (Typical)`;
}
tools.arrayPreview = (cat, { box, shape }, level) => {
  let it;
  const ed = shape && occEdited();
  if (ed && occKind(ed) !== 'crowd') {
    const sh = occModelShape(shape), b = boxIn(sh);
    if (!(b.bw > 0.3 && b.bh > 0.3)) return null;
    it = { ...occClone(ed), confine: { shape: sh }, box: { c: b.c, u: b.u, bw: b.bw, bh: b.bh } };
    const zoneLoops = it.zone ? tools.zoneLoops(level, [it.zone]) : null;
    // overlapping more of the others than it does now: not kept (occCapped), so shown red
    let n = 0;
    for (const o of [...occ.lights, ...occ.furniture]) if (o !== ed && o.level === it.level && layerOf(o) === layerOf(it)) n += overlapCount(it, o);
    return { pts: fittings(it).map(occPlanPt), u: occPlanDir(it.box.u), spec: presetOf(occ, it.preset) || it, overlaps: n > occOverlaps(ed), zone: it.zone, zoneLoops, seats: occSeatNote(it, ed) };
  }
  if (shape) {
    const sh = occModelShape(shape), b = boxIn(sh);
    if (!(b.bw > 0.3 && b.bh > 0.3)) return null;
    it = occDraftArray(cat, { c: occPlanPt(b.c), u: occPlanDir(b.u), bw: b.bw, bh: b.bh }, level, { shape: sh });
  } else it = occDraftArray(cat, box, level);
  return { pts: fittings(it).map(occPlanPt), u: occPlanDir(it.box.u), spec: presetOf(occ, it.preset), overlaps: occOverlaps(it) > 0, zone: it.zone, zoneLoops: it.zone ? tools.zoneLoops(level, [it.zone]) : null, seats: occSeatNote(it) };
};
tools.crowdPreview = (shape, level) => {
  const ed = occEdited(), cr = ed && occKind(ed) === 'crowd' ? { ...occClone(ed), shape: occModelShape(shape) } : occDraftCrowd(occModelShape(shape), level);
  cr.count = Math.min(cr.count, 400);
  return { pts: scatter(cr, occFloors(cr.z)).people.map((q) => occPlanPt([q.x, q.y])), count: cr.count, zone: cr.zone, zoneLoops: cr.zone ? tools.zoneLoops(level, [cr.zone]) : null };
};
tools.onLight = ({ box, level }) => occNewArray(tools.tool === 'furniture' ? 'furniture' : 'light', box, level);
tools.placeName = (cat) => presetOf(occ, occActive[cat])?.name || '';
tools.placeSpec = (cat) => presetOf(occ, occActive[cat]); // the preset placed next: its sizes, for the tool's preview
// the zone a piece of furniture placed at q (the tools' axes) would belong to, with its outline
tools.parentAt = (level, q) => { const zn = tools.zoneAt?.(level, q); return zn ? { zone: zn, loops: tools.zoneLoops(level, [zn]) } : null; };
function occListOf(kind) { return kind === 'crowd' ? occ.crowds : kind === 'furn' ? occ.furniture : occ.lights; }
const occFind = (name) => {
  const m = /^(crowd|light|furn):(\d+)$/.exec(String(name || ''));
  return m ? occListOf(m[1]).find((x) => x.id === Number(m[2])) : null;
};
const occKind = (it) => (it && 'shape' in it ? 'crowd' : it && 'seats' in it ? 'furn' : 'light');
const occNameOf = (it) => `${occKind(it)}:${it.id}`;

// ----- the library (objlib.js) -----
// The people the library offers to draw (their posture), and the one drawn next
const OCC_PEOPLE = [{ id: 'seated', name: 'Seated' }, { id: 'standing', name: 'Standing' }];
let occPeopleNext = 'seated';
// each one's settings for the people drawn next (the library's People pane): spacing (m, the least between them)
const occPeopleSet = { seated: { activity: 'seated', buffer: 0, spacing: SPACING.seated }, standing: { activity: 'standing', buffer: 0, spacing: SPACING.standing } };
// always there with a model (folded to the side or open: its own ‹ and ›, remembered in this browser)
const occLibOpen = true;
// opened at a tab: a tool with things in it started (Window, Door: Openings; People, Furniture, Lights:
// Populate; Wall: Assemblies), or the ribbon's Assemblies; that again folds it
function occLibReveal(tab) {
  if (!massing && !model) return;
  occLib.setFolded(false);
  if (occLib.tab !== tab) occLib.setTab(tab);
}
for (const b of document.querySelectorAll('[data-lib]')) b.addEventListener('click', () => {
  if (!occLib.folded && occLib.tab === b.dataset.lib) { occLib.setFolded(true); occLibShow(); return; }
  occLibReveal(b.dataset.lib);
  occLibShow();
});
// What is selected, for the library: each window, door, crowd, array or light, with its category and
// its type (a window or door without one: New, 'new-window' or 'new-door'); it: the crowd, array or light.
function libSel() {
  const names = principalOf(selection.size ? selection : new Set(selected ? [selected] : [])), out = [];
  for (const n of names) {
    const it = occFind(n);
    if (it) { const k = occKind(it); out.push({ name: n, it, cat: k === 'crowd' ? 'people' : occCatOf(k), id: k === 'crowd' ? (it.posture === 'standing' ? 'standing' : 'seated') : it.preset }); continue; }
    const l = net?.links.find((x) => x.name === n && (x.door || model?.windows[n]));
    if (l) { const cat = l.door ? 'door' : 'window'; out.push({ name: n, l, cat, id: typeSet.get(n) || `new-${cat}` }); }
  }
  return out;
}
const libSelKey = (cat) => libSel().filter((x) => x.cat === cat).map((x) => x.name).join('|');
// The library's New window and door: settings to save as a type, from the selected ones of its kind (the
// first: its size, sill, sash and maximum opening factor) or, with none, from the type placed next. Kept
// while the same ones are selected (newAsked: New clicked over ones that have a type).
let openDraft = { window: null, door: null }, newAsked = null;
function openNew(cat) {
  const key = libSelKey(cat), d = openDraft[cat];
  if (d && d.key === key) return d;
  const free = (word) => { let k = 1; while (OPEN_TYPES.some((t) => t.name === `${word} ${k}`)) k++; return `${word} ${k}`; };
  const x = libSel().find((s) => s.cat === cat), T = openTypeOf(openActive[cat]) || OPEN_TYPES.find((t) => t.cat === cat);
  const q = { id: `new-${cat}`, cat, isNew: true, key, from: x ? x.name : null, name: free(cat === 'door' ? 'Door' : 'Window'), w: T.w, h: T.h, maxFactor: T.maxFactor, asm: T.asm || null };
  if (cat === 'window') { q.sill = T.sill; q.sash = T.sash; }
  if (x) {
    const l = x.l, r = model?.windows[x.name] && windowRect(model, x.name), ext = r && wallExtent(model, model.windows[x.name].parent);
    q.w = +(r ? r.s1 - r.s0 : l.width).toFixed(3); q.h = +(r ? r.z1 - r.z0 : l.height).toFixed(3);
    if (cat === 'window') { if (r && ext) q.sill = +(r.z0 - ext.z0).toFixed(3); q.sash = sashOf(x.name).type; }
    q.maxFactor = +maxFactorOf(l).toFixed(2);
    const c = model?.windows[x.name]?.construction || model?.doors?.[x.name]?.construction;
    if (c && model.epjson.Construction?.[c]) q.asm = baseConstruction(c);
  }
  openDraft[cat] = q;
  return q;
}
// New saved: a type of its settings, given to the selected ones of its kind (their size made its), or,
// with none selected, picked to place next.
function openSaveNew(cat) {
  const d = openNew(cat), names = libSel().filter((x) => x.cat === cat).map((x) => x.name);
  const q = { id: `own-${cat}-${openNext++}`, cat, name: d.name, w: d.w, h: d.h, maxFactor: Math.max(0, Math.min(1, d.maxFactor)), own: true, asm: d.asm || null };
  if (cat === 'window') { q.sill = d.sill; q.sash = d.sash; }
  OPEN_TYPES.push(q);
  openDraft[cat] = null; newAsked = null; openActive[cat] = q.id; occLib.focus = { cat, id: q.id };
  if (names.length) openSetType(names, q.id); else occLibShow();
}
// Window and door types in the library (OPEN_TYPES): found, changed, copied, taken out
const openTypeOf = (id) => OPEN_TYPES.find((t) => t.id === id) || null;
const openUses = (id) => { const names = openingNames(); return [...typeSet].filter(([n, t]) => t === id && names.has(n)).length; };
function openTypeSet(t, key, v) {
  t[key] = key === 'asm' ? v || null : v;
  if (key === 'sash' || key === 'maxFactor') { solveAir(); if (model) showInfo(current()); }
  // a glazing or door assembly: given to those placed of this type
  if (key === 'asm' && typeAsm(t)) { const names = openingNames(); openGiveAsm([...typeSet].filter(([n, id]) => id === t.id && names.has(n)).map(([n]) => n), t.asm); }
  occLibShow();
}
// A type's glazing (a window's) or assembly (a door's), when the model has it
const typeAsm = (T) => (T?.asm && model?.epjson.Construction?.[T.asm] ? T.asm : null);
// Windows' glazing or doors' assembly (a construction) given, as one undo step: on a massing kept with
// what makes each (its array's side, the window or the door: massing.js setOpeningAsm), else written
// on each and its other side (a door between rooms).
function openGiveAsm(names, c) {
  if (!names.length || !model?.epjson.Construction?.[c]) return;
  const what = `${names.length === 1 ? names[0] : `${names.length} openings`} given ${c}`;
  if (massing) { massingChange((x) => { for (const n of names) setOpeningAsm(x, n, c); }, what); return; }
  applyEdit((tx) => {
    const F = tx.epjson['FenestrationSurface:Detailed'] || {};
    for (const n of names) {
      if (!F[n]) continue;
      tx.get('FenestrationSurface:Detailed', n).construction_name = c;
      const p = F[n].outside_boundary_condition_object;
      if (p && F[p]) tx.get('FenestrationSurface:Detailed', p).construction_name = c;
    }
  }, what);
}
// A type's Glazing (window) or Assembly (door): a search box as the library's own (tplSearch), listing
// "Zone's" (each as its zone gives), the model's ("In this model"), then the library's by set (lib|name: brought into the
// model when picked; a door's, the library's walls); it shows the one the type has
function openAsmSelect(q) {
  const now = q.asm && model?.epjson.Construction?.[q.asm] ? q.asm : null;
  const word = q.cat === 'window' ? 'glazing' : 'assembly';
  return tplSearch(`type-${q.cat}`, `The ${word} every ${q.cat} of this type takes: type any part of a name, its set${q.cat === 'window' ? ', its U' : ''}; the model's are listed first, the library's are brought in when picked. Zone's: each takes its zone's (Zone ▸ Assemblies), as it has now`, { placeholder: now || (q.cat === 'door' ? 'Zone’s door' : 'Zone’s glazing'), data: `data-type="${esc(q.id || `new-${q.cat}`)}"` });
}
// the list it searches (made each time: the model's change)
function typeAsmItems(cat) {
  const have = new Set(Object.keys(model?.epjson.Construction || {})), out = [{ v: '', name: cat === 'door' ? "Zone's door (its Doors class)" : "Zone's glazing (its Glazing class)", note: '', group: '' }];
  if (cat === 'window') {
    for (const x of asmItems().filter((y) => y.cat === 'asm-glazing')) out.push({ v: x.id, name: x.id, note: x.fig, group: 'In this model' });
    for (const [n, set, u] of CS_GLAZING) if (!have.has(n)) out.push({ v: `lib|${n}`, name: n, note: `U ${fmt(u, 2)}`, group: `Library | ${CS_SETS[set][0]}`, set });
  } else {
    for (const x of asmItems().filter((y) => y.cat !== 'asm-glazing')) out.push({ v: x.id, name: x.id, note: x.fig, group: 'In this model' });
    for (const [n, type, set] of CS_ASSEMBLIES) if ((type === 'Facade' || type === 'Partition') && !have.has(n)) out.push({ v: `lib|${n}`, name: n, note: ASM_TYPES[type] || '', group: `Library | ${CS_SETS[set][0]}`, set });
  }
  return out;
}
// a library glazing or assembly picked for a type: brought into the model; its name there
function libAsmIn(v, cat) {
  if (!v?.startsWith('lib|') || !model) return v;
  const name = v.slice(4);
  let made = null;
  applyEdit((tx) => { made = cat === 'window' ? addCsGlazing(tx, name) : addCsAssembly(tx, name); }, `${name} from the library`);
  return made;
}
// A library tile dragged onto a thing: what is under the pointer that it can be given to: a window type or
// a glazing, a window; a door type, a door; an opaque assembly, a wall, roof or floor (a drawn wall on a
// massing); a preset, an array or crowd of its kind. { pe, h } in a plan, { c } in 3D; null over nothing.
function dropOnto(x, y, cat) {
  const e = { clientX: x, clientY: y, button: 0, buttons: 0, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false };
  const fits = (kind, name) => {
    if (cat === 'space' || cat === 'zset') return kind === 'zone' && !!model?.zones[name];
    if (cat === 'window' || cat === 'asm-glazing') return kind === 'window' && !!model?.windows[name];
    if (cat === 'door' || cat === 'asm-door') return kind === 'door';
    if (cat.startsWith('asm-')) return (kind === 'surface' && !!model?.surfaces[name]?.zone) || (kind === 'wall' && !!massing);
    if (!['crowd', 'furn', 'light'].includes(kind)) return false;
    const it = occFind(name), k = it && occKind(it);
    return !!it && (k === 'crowd' ? 'people' : occCatOf(k)) === cat;
  };
  const pe = ws.editorAt?.(x, y);
  if (pe) {
    let hits = [];
    try { hits = [...(pe.api.occupancyAll?.(pe, e) || []), pe.pickBase(e)]; } catch { return null; }
    // a window in a plan stands for its wall too (an assembly let go on it goes to the wall)
    const w = hits.find((x1) => x1?.kind === 'window'), wall = w && model?.windows[w.name]?.parent;
    if (wall && model.surfaces[wall]) hits.push({ kind: 'surface', name: wall });
    const h = hits.find((x1) => x1 && fits(x1.kind, x1.name));
    return h ? { pe, h, kind: h.kind, name: h.name } : null;
  }
  if (document.elementFromPoint(x, y) === view.renderer.domElement) {
    const c = candidatesAt(e).find((x1) => fits(x1.kind, x1.name));
    return c ? { c, kind: c.kind, name: c.name } : null;
  }
  return null;
}
// the thing a tile would go onto, lit as a hover is (in its plan, or in 3D)
// (the window or door the Window or Door tool would put there instead: not shown)
let dropWas = null, libDrag = null;
function dropLit(t) {
  if (dropWas?.pe && dropWas.pe !== t?.pe) { dropWas.pe.dropHover = null; dropWas.pe.paint(); }
  if (dropWas?.c && !t?.c) hover.clear();
  if (t?.pe) { t.pe.dropHover = t.h; t.pe.offer = null; t.pe.paint(); }
  if (t?.c) { hover.list = [t.c]; hover.index = 0; hover.at = dropXY; hover.show(); if (offer3d) { offer3d = null; showOffer(null); } }
  dropWas = t;
}
let dropXY = [0, 0];
// given to it: a window or door its type, a window its glazing, a surface or drawn wall its assembly, an
// array or crowd the preset (as clicking the tile with it selected does)
function dropGive(t, cat, id) {
  const { kind, name } = t;
  if (cat === 'space' || cat === 'zset') { zoneTemplateGive(cat, id, name); occLibShow(); return; }
  if (cat === 'window' || cat === 'door') { openActive[cat] = id; occLib.focus = { cat, id }; openSetType([name], id); return; }
  if (cat === 'asm-glazing') { openGiveAsm([name], id); occLibShow(); return; }
  if (cat === 'asm-door') { applyEdit((tx) => ZT.setDoorConstruction(tx, name, id), `assembly of ${name}`); occLibShow(); return; }
  if (cat.startsWith('asm-')) {
    if (kind === 'wall') { const wid = Number(String(name).slice(5)); massingChange((m) => { const w = m.walls.find((y) => y.id === wid); if (w) w.asm = id; }, `wall given ${id}`); }
    else applyEdit((tx, m) => setSurfaceConstruction(tx, m, name, id), `assembly of ${name}`);
    occLibShow();
    return;
  }
  const it = occFind(name);
  if (!it) return;
  if (cat === 'people') {
    const set = occPeopleSet[id];
    if (it.posture !== id) occCommit(`people ${id}`, () => { it.posture = id; if (set) { it.activity = set.activity; it.spacing = set.spacing; } });
  } else {
    const p = presetOf(occ, id);
    occActive[cat] = id; occBarNames();
    if (p && it.preset !== id) occCommit(`${p.name} in the ${it.box?.bw || it.box?.bh ? 'array' : 'place'}`, () => occCapped(it, () => occSwap(it, p)));
  }
  occCache.delete(it.id);
  occDraw(); showInfo(current()); occLibShow();
}
// The wall tool's assembly (Draw wall's list) made this one
function wallAsmPick(id) { const s = $('wall-asm'); if (![...s.options].some((o) => o.value === id)) s.add(new Option(id, id)); s.value = id; occLibShow(); }
// A library item's command started, of it: walls of a wall assembly, a window or door type placed, a
// preset drawn (a tile dragged into a view; or clicked while its kind is being drawn)
function libStart(cat, id) {
  if (cat === 'asm-facade' || cat === 'asm-partition') {
    if (tools.tool !== 'wall') { setPlacing(null); tools.start('wall'); }
    wallAsmPick(id); queueMicrotask(() => wallAsmPick(id));
    return;
  }
  if (cat === 'window' || cat === 'door') {
    if (id === `new-${cat}`) return;
    newAsked = null; openActive[cat] = id; setPlacing(cat); occLibShow();
    return;
  }
  const tool = cat === 'people' ? 'crowd' : cat;
  if (cat === 'people') occPeopleNext = id; else { occActive[cat] = id; occBarNames(); }
  if (tools.tool !== tool || tools.crowdLine?.editing != null) { setPlacing(null); tools.start(tool); }
  else if (tools.last) tools.preview(tools.last);
  occLibShow();
}
// ----- zone configurations (occupancy.js: saveConfig, openConfig...; the library's Populate ▸ Configurations) -----
// the zone an item belongs to: its parent zone; a light array's, the zone it is mostly over
const cfgZoneOf = (it) => it.zone ?? (occKind(it) === 'light' ? occParentZone(it) : null);
// the zones the selection is in: zones selected, or the zones of the surfaces, people, furniture or lights selected
function cfgFocusZones() {
  const out = [];
  for (const n of selection.size ? selection : selected ? [selected] : []) {
    const it = occFind(n), z = model?.zones[n] ? n : it ? cfgZoneOf(it) : model?.surfaces[n]?.zone ?? null;
    if (z && !out.includes(z)) out.push(z);
  }
  return out;
}
// what a configuration holds, in a few words: its places (seats, and a crowd's people) and lights
function cfgFig(items) {
  const places = items.furniture.reduce((s, F) => s + fittings(F).length * seatsOf(F).length, 0) + items.crowds.reduce((s, c) => s + (c.count || 0), 0);
  const lights = items.lights.reduce((s, L) => s + fittings(L).length, 0);
  const parts = [places && `${places} place${places === 1 ? '' : 's'}`, lights && `${lights} light${lights === 1 ? '' : 's'}`].filter(Boolean);
  return parts.join(' | ') || 'empty';
}
// a configuration in plan, fitted to a tile: its zone's floor, the furniture's and lights' places, the crowds' boundaries
function cfgPic(c) {
  const W = 64, H = 44, zo = model?.zones[c.zone];
  const zs = (zo?.surfaces || []).flatMap((n) => model.surfaces[n]?.vertices.map((v) => v[2]) || []);
  const z = zs.length ? Math.min(...zs) : 0, polys = occFloors(z).filter((f) => f.zone === c.zone).map((f) => f.poly);
  const fur = c.items.furniture.flatMap((F) => fittings(F)), lit = c.items.lights.flatMap((L) => fittings(L)), cro = c.items.crowds.flatMap((cr) => loopsOf(cr.shape));
  const all = [...polys.flat(), ...fur, ...lit, ...cro.flat()];
  if (!all.length) return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"></svg>`;
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]), x0 = Math.min(...xs), y1 = Math.max(...ys);
  const k = Math.min((W - 8) / (Math.max(...xs) - x0 || 1), (H - 8) / (y1 - Math.min(...ys) || 1));
  const ox = (W - (Math.max(...xs) - x0) * k) / 2, oy = (H - (y1 - Math.min(...ys)) * k) / 2;
  const P = (p) => `${(ox + (p[0] - x0) * k).toFixed(1)},${(oy + (y1 - p[1]) * k).toFixed(1)}`;
  let g = polys.map((L) => `<polygon points="${L.map(P).join(' ')}" fill="none" stroke="var(--ink3)" stroke-width="1"/>`).join('');
  g += cro.map((L) => `<polygon points="${L.map(P).join(' ')}" fill="#1FA39C" fill-opacity="0.2" stroke="#1FA39C" stroke-width="0.8"/>`).join('');
  g += fur.map((p) => { const [x, y] = P(p).split(',').map(Number); return `<rect x="${(x - 1.3).toFixed(1)}" y="${(y - 1.3).toFixed(1)}" width="2.6" height="2.6" fill="#4A4A4A"/>`; }).join('');
  g += lit.map((p) => { const [x, y] = P(p).split(','); return `<circle cx="${x}" cy="${y}" r="1.3" fill="#B8860B"/>`; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${g}</svg>`;
}
function cfgItem(c, st) {
  const H = nowH(), k = keyAt(occ, c.zone, H);
  return { cat: 'config', id: String(c.id), name: c.name, zone: c.zone, fig: cfgFig(c.items), current: st.id === c.id, changed: st.id === c.id && st.changed,
    when: kfWhen(H), keyNow: !!(k && k.h === H && k.cfg === c.id), keys: keysOf(occ, c.zone).filter((x) => x.cfg === c.id).map((x) => kfWhen(x.h)) };
}
// a zone's New: what it holds now, with the name it would be saved under
const cfgNewItem = (zone) => ({ cat: 'config', id: `new:${zone}`, isNew: true, zone, name: `Configuration ${(occ.configs || []).filter((c) => c.zone === zone).length + 1}`, fig: cfgFig(zoneItems(occ, zone, cfgZoneOf)) });
// the zone selected alone (the library opens at its configuration)
const cfgZoneSel = () => { const n = principalOf(selection.size ? selection : new Set(selected ? [selected] : [])); return n.length === 1 && model?.zones[n[0]] ? n[0] : null; };
// The zones in the active view: a plan's, those on its level; the 3D view's (or any other), all
function cfgViewZones() {
  if (!model) return [];
  const el = ws.active(), c = [...tools.contexts].find((x) => el?.contains(x.el)), L = c?.level?.();
  if (Number.isInteger(L)) return [...new Set(occFloors(occLevelZ(L)).map((f) => f.zone))];
  return Object.keys(model.zones);
}
// of those, the ones not saved as they are: holding something, on no configuration or changed since
const cfgUnsaved = () => cfgViewZones().filter((z) => { const st = configStatus(occ, z, cfgZoneOf), it = zoneItems(occ, z, cfgZoneOf); return (st.id == null || st.changed) && (it.crowds.length || it.furniture.length || it.lights.length); });
// New: the zone saved as it is now (under the name given, else its next Configuration n), its name box ready
function cfgNew(zone, name = '') {
  let made = null;
  occCommit(`configuration of ${zone} saved`, () => { made = saveConfig(occ, zone, name, cfgZoneOf); });
  occLibShow();
  if (made != null) occLib.rename(made);
}
// a configuration's tile clicked: opened in its zone (unless it is open there as saved); New: the zone saved as one
function cfgPick(id) {
  if (String(id).startsWith('new:')) { cfgNew(String(id).slice(4)); return; }
  const c = occ.configs?.find((x) => x.id === Number(id));
  if (!c) return;
  occLib.focus = { cat: 'config', id: String(c.id) };
  const st = configStatus(occ, c.zone, cfgZoneOf);
  if (st.id !== c.id || st.changed) {
    occCommit(`${c.name} opened in ${c.zone}`, () => openConfig(occ, c.id, cfgZoneOf));
    // what was selected in the zone is gone (its copies have new ids): the zone selected instead
    if ((selected && !occFind(selected) && /^(crowd|light|furn):/.test(selected)) || [...selection].some((n) => /^(crowd|light|furn):/.test(n) && !occFind(n))) selectNames([c.zone]);
  }
  occLibShow();
}
const cfgFind = (id) => occ.configs?.find((x) => x.id === Number(id));
// ----- zone keyframes (occupancy.js keyAt...; PLAN.md, Zone configurations and keyframes) -----
// Each zone's own track: from a keyframe's hour it holds the keyframe's configuration (or what the zone
// held when it was keyframed, not saved) until its next. As the hour reaches another keyframe, the zone
// is put to it; what it held that is kept nowhere (no configuration, not the keyframe it was at) goes as
// one undo step, and a notice says so. kfShown: the keyframe each zone was last put to (or found at), so
// changes made since stay until the hour reaches another.
let kfShown = {};
const nowH = () => hourIndex(Number($('day').value), hourEnding());
const kfWhen = (h) => `${dateOf(Math.floor(h / 24) + 1).label} ${pad2(h % 24)}:00`;
// the zones keyframed (their objects; wins: their windows too)
const kfZones = (wins = false) => [...new Set((occ.keys || []).filter((k) => wins || !k.wins).map((k) => k.zone))].filter((z) => model?.zones[z]);
function kfHolds(zone) { const it = zoneItems(occ, zone, cfgZoneOf); return it.crowds.length + it.furniture.length + it.lights.length > 0; }
const kfNowKey = (zone) => itemsKey(zoneItems(occ, zone, cfgZoneOf));
const kfName = (k) => (k.wins ? `${k.doors ? 'doors' : 'windows'} (${Object.entries(k.wins).map(([n, a]) => `${n} ${Math.round(a * 100)}%`).join(', ')})` : k.cfg != null ? cfgFind(k.cfg)?.name ?? '?' : 'as keyframed');
// the keyframes each zone is at now taken as shown (after an undo, or one made here: nothing to open)
function kfSync(h = nowH()) { kfShown = {}; for (const z of kfZones()) kfShown[z] = keyAt(occ, z, h)?.id; }
// The zones put to the keyframes they are at, hour h. inCommit: within an undo step being made (put
// as part of it). Returns 'committed' when it made its own undo step (the air then solved), else whether
// any zone changed.
function followKeys(h, inCommit = false) {
  if (!model || !occ.keys?.length) return false;
  kfTie();
  const todo = [];
  for (const zone of kfZones()) {
    const k = keyAt(occ, zone, h);
    if (!k || kfShown[zone] === k.id) continue;
    const prev = occ.keys.find((x) => x.id === kfShown[zone]);
    kfShown[zone] = k.id;
    const items = keyItems(occ, k), now = kfNowKey(zone);
    if (!items || itemsKey(items) === now) continue;
    const pi = prev && keyItems(occ, prev);
    const kept = !kfHolds(zone) || (occ.configs || []).some((c) => c.zone === zone && itemsKey(c.items) === now) || (pi && itemsKey(pi) === now);
    todo.push({ zone, k, items, lost: !kept });
  }
  if (!todo.length) return false;
  const open = () => { for (const t of todo) { openItems(occ, t.zone, t.items, cfgZoneOf); if (t.k.cfg != null) occ.zoneCfg[t.zone] = t.k.cfg; else delete occ.zoneCfg[t.zone]; } };
  const gone = () => { if ((selected && /^(crowd|light|furn):/.test(selected) && !occFind(selected)) || [...selection].some((n) => /^(crowd|light|furn):/.test(n) && !occFind(n))) { selectNames([]); showInfo(null); } };
  if (inCommit) { open(); return true; }
  const lost = todo.filter((t) => t.lost);
  if (lost.length) {
    occCommit(`${lost.map((t) => t.zone).join(', ')} put to ${lost.length === 1 ? 'its keyframe' : 'their keyframes'}`, open);
    popMessage(`${lost.map((t) => t.zone).join(', ')} had changes kept nowhere (no configuration, no keyframe): put to ${lost.length === 1 ? 'its keyframe' : 'their keyframes'} here. Ctrl+Z puts the changes back.`, true);
    gone();
    return 'committed';
  }
  open(); occCache.clear(); gone(); occDraw(); occLib.refresh(); kcalRender();
  return true;
}
// A zone keyframed at hour H to what it holds: its configuration where it holds one as saved, else its
// items as they are (kept with the keyframe only)
function kfSetZone(zone, H) {
  const st = configStatus(occ, zone, cfgZoneOf);
  if (st.id != null && !st.changed) setKey(occ, zone, H, st.id);
  else setKey(occ, zone, H, null, zoneItems(occ, zone, cfgZoneOf));
}
// is a zone keyframed at H to what it holds?
const kfKeyedNow = (zone, H = nowH()) => { const k = keyAt(occ, zone, H), it = k && keyItems(occ, k); return !!(k && k.h === H && it && itemsKey(it) === kfNowKey(zone)); };
// Zones keyframed at the hour shown to what they hold: one undo step
function kfKeyZones(zones, what = '') {
  const H = nowH();
  const which = kfLay.win && kfLay.door ? 'both' : kfLay.win ? 'win' : kfLay.door ? 'door' : null;
  if (which) { const ns = [...(which !== 'door' ? wkLinks() : []), ...(which !== 'win' ? dkLinks() : [])].filter((l) => zones.includes(l.from)).map((l) => l.name); if (ns.length) wkKey(ns, `${zones.length === 1 ? zones[0] : `${zones.length} zones`}' ${which === 'both' ? 'windows and doors' : which === 'door' ? 'doors' : 'windows'}`, which); }
  if (!kfLay.obj) { if (!which) popMessage('Tick Objects, Windows or Doors under Keyframe first.', true); return; }
  zones = zones.filter((z) => !kfKeyedNow(z, H));
  if (!zones.length) { popMessage(what ? `${what} already keyframed at ${kfWhen(H)} to what ${what === 'Every zone in this view' ? 'each holds' : 'they hold'}.` : 'Nothing to keyframe here.'); return; }
  occCommit(`${zones.length === 1 ? zones[0] : `${zones.length} zones`} keyframed at ${kfWhen(H)}`, () => { for (const z of zones) kfSetZone(z, H); });
  kfSync(H);
  popMessage(`${zones.length === 1 ? zones[0] : `${zones.length} zones`} keyframed at ${kfWhen(H)}.`);
  kcalRender(); occLibShow();
}
// A configuration keyframed now in its zone: what the zone holds, where it holds this one; else this one,
// opened there (one undo step)
function kfMake(id) {
  const c = cfgFind(id), H = nowH();
  if (!c) return;
  if (configStatus(occ, c.zone, cfgZoneOf).id === c.id) { kfKeyZones([c.zone]); return; }
  occCommit(`${c.name} keyframed at ${kfWhen(H)}`, () => { setKey(occ, c.zone, H, c.id); followKeys(H, true); });
  kfSync(H);
  kcalRender(); occLibShow();
}
// the zones in the view to keyframe: those holding anything, or keyframed before, not keyframed here to what they hold
const kfKeyable = (H = nowH()) => cfgViewZones().filter((z) => (kfHolds(z) || keysOf(occ, z).length) && !kfKeyedNow(z, H));
const kfAll = () => kfKeyZones(kfLay.win || kfLay.door ? cfgViewZones() : kfKeyable(), 'Every zone in this view');
// the windows selected (the calendar's Keyframe keeps those alone)
const kfSelWindows = () => [...(selection.size ? selection : selected ? [selected] : [])].filter((n) => isDoor(n) || model?.windows[n]);
const kfSelected = () => { const w = kfSelWindows(); if (w.length) { wkKey(w, '', 'both'); return; } kfKeyZones(cfgFocusZones().filter((z) => model?.zones[z]), 'The zones selected are'); };
// to hour h of the year (its day and hour, as the sliders would)
function kfGo(h) {
  if (play) setPlaying(false);
  kcal.day = null;
  $('day').value = Math.floor(h / 24) + 1;
  $('hour').value = (h % 24) * 60;
  $('day').dispatchEvent(new Event('input', { bubbles: true }));
  $('hour').dispatchEvent(new Event('input', { bubbles: true }));
}
// the zones whose keyframes show (in the calendar, and for the jumps): those selected, else every one keyframed
const kfShownZones = () => { const f = cfgFocusZones(); return f.length ? f : kfZones(kcalOpt.windows || kcalOpt.doors); };
const kfShownKeys = () => { const zs = kfShownZones(); return (occ.keys || []).filter((k) => zs.includes(k.zone) && (!k.wins || (k.doors ? kcalOpt.doors : kcalOpt.windows))); };
function kfJump(dir) {
  const hs = [...new Set(kfShownKeys().map((k) => k.h))].sort((a, b) => a - b);
  if (!hs.length) return;
  const H = nowH(), to = dir > 0 ? hs.find((h) => h > H) ?? hs[0] : [...hs].reverse().find((h) => h < H) ?? hs[hs.length - 1];
  kfGo(to);
}
// ----- what EnergyPlus and the CO2 balance take from the keyframes (loads.js, through the year) -----
// A keyframed zone's spans through the year, each with what it holds: [{ from, to, items }] (the last on
// to the first, the year round), or null
function kfSpans(zone) {
  kfTie();
  const ks = keysOf(occ, zone).filter((k) => keyItems(occ, k));
  return ks.length ? ks.map((k, i) => ({ from: k.h, to: (ks[i + 1] ?? ks[0]).h, items: keyItems(occ, k), cfg: k.cfg ?? null })) : null;
}
const kfInSpan = (s, h, n) => n === 1 || (s.from <= s.to ? h >= s.from && h < s.to : h >= s.from || h < s.to);
// what items give a zone: its places, and its light fittings
function occMeasure(zone, items) {
  const S = { ...occ, crowds: items.crowds || [], furniture: items.furniture || [], lights: items.lights || [] }, fl = (z) => floorsAt(model, z);
  const list = placesOf(S, peopleOf, fl).filter((p) => p.zone === zone);
  return { places: list.length, list, fits: lightFittings(S, fl).filter((f) => f.zone === zone) };
}
// a zone's lights for EnergyPlus from its fittings: the watts at 1.0, and (switched) the fraction lit at each schedule value
function occLightsOf(zone, fits) {
  const r = occLightsRec(zone), L = occLightsFull(zone, fits.reduce((s, f) => s + f.watts, 0));
  if (!(L > 0)) return { watts: 0, map: null };
  const memo = new Map();
  return { watts: L, map: r.dim ? null : (v) => { if (!memo.has(v)) memo.set(v, (lightsAt(fits, () => ({ watts: L * v, dim: false })).zones[zone]?.on || 0) / L); return memo.get(v); } };
}
// each keyframed zone's places through the year: { zone: [{ from, to, places }] }
const kfPlaces = () => Object.fromEntries(kfZones().map((z) => [z, kfSpans(z).map((s) => ({ from: s.from, to: s.to, places: occMeasure(z, s.items).places }))]));
// ----- beside the keyframes in the calendar: the occupancy schedules' events and the people expected
// against the places (each a toggle in its header) -----
const kcalOpt = { events: localStorage.getItem('nvv.kcal.events') !== '0', people: localStorage.getItem('nvv.kcal.people') === '1', windows: localStorage.getItem('nvv.kcal.windows') !== '0', doors: localStorage.getItem('nvv.kcal.doors') !== '0' };
// what ◆ Keyframe keeps: the zones' objects (their people, furniture and lights) and their windows
const kfLay = { obj: localStorage.getItem('nvv.kcal.keyobj') !== '0', win: localStorage.getItem('nvv.kcal.keywin') === '1', door: localStorage.getItem('nvv.kcal.keydoor') === '1' };
// the zones they are shown for: those selected, else every zone
const kcalZones = () => { const f = cfgFocusZones().filter((z) => model?.zones[z]); return f.length ? f : Object.keys(model?.zones || {}); };
// an event's runs of days now (schedrules.js), or null when it is gone
const eventRuns = (s, r) => rulesOf(model.epjson, s)?.rules.find((x) => x.id === r && !x.repeats)?.dates || null;
// keyframes tied to an event moved to its dates now (an edit to the schedule, or its undo)
function kfTie() { if (model && occ.keys?.some((k) => k.tie)) followTies(occ, (t) => eventRuns(t.s, t.r)); }
const kcalRunWords = ([a, b]) => (a === b ? dateOf(a + 1).label : `${dateOf(a + 1).label} – ${dateOf(b + 1).label}`);
// The events of the zones' occupancy schedules: [{ s, r, name, runs, zones, col }], each its own colour
// spread along a gradient (categories)
function kcalEvents(zones) {
  const by = new Map();
  for (const z of zones) {
    const s = model.zones[z]?.people?.schedule, rs = s && rulesOf(model.epjson, s);
    if (!rs) continue;
    for (const r of rs.rules) {
      if (r.repeats || !r.dates?.length) continue;
      const key = `${s}|${r.id}`;
      if (!by.has(key)) by.set(key, { s, r: r.id, name: r.name || 'Event', runs: r.dates, zones: [] });
      by.get(key).zones.push(z);
    }
  }
  const out = [...by.values()];
  out.forEach((e, i) => { e.col = `#${rampAt('spectral', out.length > 1 ? i / (out.length - 1) : 0.15).getHexString()}`; });
  return out;
}
// Each hour's people expected (schedule × Typical, to Max) against the places then (its keyframes'), the
// zones' worst: above 1 more people than places (the most short), below 1 places spare (the emptiest);
// null where no zone expects a person and has places drawn
function kcalRatio(zones) {
  const kp = kfPlaces(), by = occPlacesBy();
  return (h) => {
    let w = null;
    for (const z of zones) {
      const p = model.zones[z]?.people, t = occTargetPeople(z);
      if (!p || t == null) continue;
      const want = peopleAt(t, occMaxPeople(z), p.schedule ? scheduleValues(p.schedule)?.[h] ?? 1 : 1, 0);
      const sp = kp[z], places = sp ? sp.find((s) => kfInSpan(s, h, sp.length))?.places ?? 0 : by[z] || 0;
      if (want < 1 || !places) continue;
      w = kcalWorse(w, want / places);
    }
    return w;
  };
}
const kcalWorse = (w, r) => (r == null ? w : w == null ? r : r > 1 ? (w <= 1 || r > w ? r : w) : w < 1 && r < w ? r : w);
// half the places filled: the gradient's cool end; twice as many people as places: its warm end
const kcalRatioCol = (r) => `#${rampAt('coolwarm', Math.max(0, Math.min(1, 0.5 + Math.log2(r) / 2))).getHexString()}`;
// ----- the calendar (Time and Weather, beside the date): week, month and year -----
// The zones shown keyframed at the same hour are one mark: moved, copied (Alt) and deleted together; a
// zone's alone, with it selected. Marks picked: click (Shift adds, Ctrl takes out), or a box dragged
// over them (Shift adds, Ctrl takes out). kcal.sel: the hours picked.
const kcal = { mode: 'week', day: null, sel: new Set(), drag: null, box: null, lay: null, marks: [] };
var kcalReady = false; // eslint-disable-line no-var -- (the hour is set before these lines run)
const MDAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], MSTART = MDAYS.map((_, m) => MDAYS.slice(0, m).reduce((s, n) => s + n, 1));
const MNAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const kfDow = (d) => { const w = model ? weekdayOn(model.epjson, d - 1) : null; return w ? ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].indexOf(w) : (d - 1) % 7; }; // 0: Monday
function kcalRender() {
  const box = $('kcal');
  kfTie();
  kfNavButtons();
  if (!box || !$('kcal-dd').open) return;
  if (!model) { box.innerHTML = '<span class="muted">Open a model first.</span>'; return; }
  const H = nowH(), nowD = Math.floor(H / 24) + 1, anchor = kcal.day ?? nowD, zones = kfShownZones(), focus = cfgFocusZones().length > 0;
  const keys = kfShownKeys(), byH = new Map();
  for (const k of keys) (byH.get(k.h) || byH.set(k.h, []).get(k.h)).push(k);
  const hours = [...byH.keys()].sort((a, b) => a - b), shade = 'var(--ink3)';
  // the spans between the marks shaded in turn
  const parity = (h) => { let i = -1; for (let j = 0; j < hours.length; j++) if (hours[j] <= h) i = j; return (i < 0 ? hours.length - 1 : i) % 2; };
  kcal.marks = [];
  const zs = kcalZones(), evs = kcalOpt.events ? kcalEvents(zs) : [], ratio = kcalOpt.people ? kcalRatio(zs) : null;
  kcal.evs = evs;
  const dayRatio = (d) => { let w = null; for (let hr = 0; hr < 24; hr++) w = kcalWorse(w, ratio((d - 1) * 24 + hr)); return w; };
  const dayEvs = (d) => evs.map((e, n) => ({ e, n, i: e.runs.findIndex(([a, b]) => d - 1 >= a && d - 1 <= b) })).filter((x) => x.i >= 0);
  // an event's bar (its name in it where there is room); clicked: keyframe the zones over it
  const evBar = (n, i, x, y, w, h, named) => {
    const e = evs[n], tip = `${e.name}: ${e.runs.map(kcalRunWords).join(', ')} (the occupancy schedule of ${e.zones.join(', ')}). Click to keyframe over it`;
    return `<g class="kev" data-ev="${n}.${i}"><rect x="${x}" y="${y}" width="${Math.max(2, w)}" height="${h}" rx="1.5" fill="${e.col}"/>${named && w > 24 ? `<text x="${x + 3}" y="${y + h - 1.6}" class="kevt">${esc(e.name.slice(0, Math.floor((w - 6) / 5)))}</text>` : ''}<title>${esc(tip)}</title></g>`;
  };
  const tint = (x, y, w, h, col, op) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${col}" fill-opacity="${op}" pointer-events="none"/>`;
  // a mark: one diamond for the zones' keyframes at those hours (their names: below, and in its tip)
  const mark = (hs, x, y, r = 4.5) => {
    kcal.marks.push({ hs, x, y });
    const tip = hs.map((h) => `${kfWhen(h)}: ${byH.get(h).map((k) => `${k.zone} ${kfName(k)}${k.tie ? ` (${k.tie.end ? 'after' : 'for'} an event: follows its dates)` : ''}`).join(', ')}`).join('\n');
    const sel = hs.some((h) => kcal.sel.has(h)), win = hs.every((h) => byH.get(h).every((k) => k.wins)), door = win && hs.every((h) => byH.get(h).every((k) => k.doors));
    return `<g class="kmark${sel ? ' sel' : ''}${door ? ' kdoor' : win ? ' kwin' : ''}" data-hs="${hs.join(',')}"><path class="kdia" d="M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z"/><rect x="${x - r - 3}" y="${y - r - 9}" width="${2 * r + 14}" height="${2 * r + 12}" fill="transparent"/><title>${esc(`${tip}\nDrag to move (Alt: copy); double-click to go there`)}</title></g>`;
  };
  let g = '', W = 0, Ht = 0, title = '';
  if (kcal.mode === 'week') {
    const start = anchor - kfDow(anchor), wev = evs.map((e, n) => n).filter((n) => evs[n].runs.some(([a, b]) => a + 1 <= start + 6 && b + 1 >= start)).slice(0, 3);
    const x0 = 30, y0 = 26 + wev.length * 9, cw = 52, ch = 7;
    W = x0 + 7 * cw + 2; Ht = y0 + 24 * ch + 2;
    kcal.lay = { mode: 'week', x0, y0, cw, ch, start };
    title = `${dateOf(Math.max(1, start)).label} – ${dateOf(Math.min(365, start + 6)).label}`;
    for (let i = 0; i < 7; i++) {
      const d = start + i, x = x0 + i * cw, ok = d >= 1 && d <= 365;
      g += `<text x="${x + cw / 2}" y="9" class="kax" text-anchor="middle">${['M', 'T', 'W', 'T', 'F', 'S', 'S'][i]}</text><text x="${x + cw / 2}" y="20" class="kax kdn${d === nowD ? ' now' : ''}" text-anchor="middle">${ok ? dateOf(d).day : ''}</text>`;
      if (ok && hours.length > 1) {
        let from = 0, p = parity((d - 1) * 24);
        for (let hr = 1; hr <= 24; hr++) {
          const q = hr < 24 ? parity((d - 1) * 24 + hr) : null;
          if (q !== p) { g += `<rect x="${x}" y="${y0 + from * ch}" width="${cw}" height="${(hr - from) * ch}" fill="${shade}" fill-opacity="${p ? 0.22 : 0.08}"/>`; from = hr; p = q; }
        }
      }
      g += `<rect x="${x}" y="${y0}" width="${cw}" height="${24 * ch}" class="kday${d === nowD ? ' now' : ''}${ok ? '' : ' off'}"/>`;
    }
    wev.forEach((n, li) => evs[n].runs.forEach(([a, b], i) => {
      const d0 = Math.max(a + 1, start), d1 = Math.min(b + 1, start + 6);
      if (d0 > d1) return;
      const x = x0 + (d0 - start) * cw, w = (d1 - d0 + 1) * cw;
      g += tint(x, y0, w, 24 * ch, evs[n].col, 0.12) + evBar(n, i, x + 1, 27 + li * 9, w - 2, 8, true);
    }));
    if (ratio) for (let i = 0; i < 7; i++) { const d = start + i; if (d >= 1 && d <= 365) for (let hr = 0; hr < 24; hr++) { const r = ratio((d - 1) * 24 + hr); if (r != null) g += tint(x0 + i * cw + 1, y0 + hr * ch, 6, ch, kcalRatioCol(r), 1); } }
    for (const hr of [0, 6, 12, 18]) g += `<text x="${x0 - 4}" y="${y0 + hr * ch + 4}" class="kax" text-anchor="end">${pad2(hr)}</text><line x1="${x0}" x2="${x0 + 7 * cw}" y1="${y0 + hr * ch}" y2="${y0 + hr * ch}" class="kgrid"/>`;
    if (nowD >= start && nowD < start + 7) g += `<rect x="${x0 + (nowD - start) * cw}" y="${y0 + (H % 24) * ch}" width="${cw}" height="${ch}" class="know"/>`;
    for (const h of hours) { const d = Math.floor(h / 24) + 1; if (d >= start && d < start + 7) g += mark([h], x0 + (d - start) * cw + cw / 2, y0 + ((h % 24) + 0.5) * ch); }
  } else if (kcal.mode === 'month') {
    const m = dateOf(anchor).month - 1, first = MSTART[m], lead = kfDow(first), rows = Math.ceil((lead + MDAYS[m]) / 7), x0 = 2, y0 = 16, cw = 54, ch = 30;
    W = x0 + 7 * cw + 2; Ht = y0 + rows * ch + 2;
    kcal.lay = { mode: 'month', x0, y0, cw, ch, first, lead, n: MDAYS[m] };
    title = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m];
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((w, i) => { g += `<text x="${x0 + i * cw + cw / 2}" y="11" class="kax" text-anchor="middle">${w}</text>`; });
    for (let i = 0; i < MDAYS[m]; i++) {
      const d = first + i, c = lead + i, x = x0 + (c % 7) * cw, y = y0 + Math.floor(c / 7) * ch, hs = hours.filter((h) => Math.floor(h / 24) + 1 === d);
      g += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" class="kday${d === nowD ? ' now' : ''}"/><text x="${x + 3}" y="${y + 10}" class="kax">${i + 1}</text>`;
      const dr = ratio && dayRatio(d);
      if (dr) g += tint(x, y, cw, ch, kcalRatioCol(dr), 0.45);
      dayEvs(d).slice(0, 3).forEach(({ n, i: ri }, li) => { g += evBar(n, ri, x + 2, y + ch - 4 - li * 4, cw - 4, 3, false); });
      if (hs.length) g += mark(hs, x + cw / 2, y + 19, 4);
    }
  } else {
    const x0 = 28, y0 = 14, cw = 11.6, ch = 13;
    W = x0 + 31 * cw + 2; Ht = y0 + 12 * ch + 2;
    kcal.lay = { mode: 'year', x0, y0, cw, ch };
    title = 'The year';
    for (const dd of [1, 10, 20, 31]) g += `<text x="${x0 + (dd - 0.5) * cw}" y="10" class="kax" text-anchor="middle">${dd}</text>`;
    for (let m = 0; m < 12; m++) {
      const y = y0 + m * ch;
      g += `<text x="${x0 - 4}" y="${y + 9}" class="kax" text-anchor="end">${MNAMES[m]}</text>`;
      for (let i = 0; i < MDAYS[m]; i++) {
        const d = MSTART[m] + i, x = x0 + i * cw, hs = hours.filter((h) => Math.floor(h / 24) + 1 === d);
        g += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" class="kday${d === nowD ? ' now' : ''}"/>`;
        const dr = ratio && dayRatio(d);
        if (dr) g += tint(x, y, cw, ch, kcalRatioCol(dr), 0.55);
        const de = dayEvs(d)[0];
        if (de) g += evBar(de.n, de.i, x + 1, y + ch - 3, cw - 2, 2.5, false);
        if (hs.length) g += mark(hs, x + cw / 2, y + ch / 2, 3.6);
      }
    }
  }
  const mode = (m, w, tip) => `<button type="button" class="seg" data-kc="mode" data-m="${m}" aria-pressed="${kcal.mode === m}" title="${tip}">${w}</button>`;
  // the zones keyframed now (a week: at this hour; a month or the year: on this day)
  const nowZs = [...new Set(keys.filter((k) => (kcal.mode === 'week' ? k.h === H : Math.floor(k.h / 24) + 1 === nowD)).map((k) => k.zone))];
  const legend = nowZs.length ? `<span title="${esc(`Keyframed ${kcal.mode === 'week' ? `at ${kfWhen(H)}` : `on ${dateOf(nowD).label}`}`)}">${nowZs.map(esc).join(', ')}</span>` : '';
  box.innerHTML = `<div class="kchead"><span class="segs">${mode('week', 'Week', 'Each day a column, the hours down it')}${mode('month', 'Month', 'The month\'s days, their keyframes in each')}${mode('year', 'Year', 'Every day of the year, by month')}</span>`
    + `<span class="segs ktog"><button type="button" class="seg" data-kc="tog" data-t="events" aria-pressed="${kcalOpt.events}" title="The events of the zones' occupancy schedules (the zones selected, else every zone), as bars over their days. Click one to keyframe the zones over it: its layout from its first day, and back at its end">Events</button><button type="button" class="seg" data-kc="tog" data-t="people" aria-pressed="${kcalOpt.people}" title="The people expected (schedule × Typical, to Max) against the places drawn then, the zones' worst: warm where more people are expected than there are places, cool where places are spare (hours with nobody expected left blank)">People</button><button type="button" class="seg" data-kc="tog" data-t="windows" aria-pressed="${kcalOpt.windows}" title="The windows' keyframes (of the zones selected, else of every zone): each window's opening from that hour until its next. Marks of windows alone are blue">Windows</button><button type="button" class="seg" data-kc="tog" data-t="doors" aria-pressed="${kcalOpt.doors}" title="The doors' keyframes (of the zones selected, else of every zone), a layer of their own: each door's opening from that hour until its next. Marks of doors alone are green">Doors</button></span>`
    + `<button type="button" class="pbtnx" data-kc="page" data-dir="-1" title="Back a ${kcal.mode}">‹</button><span class="kctitle">${esc(title)}</span><button type="button" class="pbtnx" data-kc="page" data-dir="1" title="On a ${kcal.mode}">›</button></div>`
    + `<svg class="kcsvg" width="${W}" height="${Ht}" viewBox="0 0 ${W} ${Ht}"><title>Keyframes of ${focus ? 'the zones selected' : 'every zone'} (select one zone to change its own alone). Drag a keyframe to another ${kcal.mode === 'week' ? 'day or hour' : 'day (it keeps its hour)'}, Alt to copy it; click to pick, Shift to add, Ctrl to take out, or drag a box; Delete takes them out; double-click to go there</title>${g}<rect id="kc-hl" class="khl" x="-99" y="-99" width="0" height="0"/><rect id="kc-box" class="kbox" x="-99" y="-99" width="0" height="0"/></svg>`
    + `<div class="kclegend">${legend}${ratio ? `<span class="kcratio" title="People expected against the places drawn (seats and crowds' places): a surplus of places at the cool end (half of them filled), as many people as places in the middle, a deficit at the warm end (twice as many people as places)">Places: surplus <i style="background:${rampCss('coolwarm')}"></i> deficit</span>` : ''}</div><div id="kc-foot"></div>`;
  kcalFoot();
}
// under the calendar: Keyframe (the zones selected; all in view), and the keyframes picked (Delete)
function kcalFoot() {
  const el = $('kc-foot');
  if (!el) return;
  for (const m of $('kcal').querySelectorAll('.kmark')) m.classList.toggle('sel', m.dataset.hs.split(',').some((h) => kcal.sel.has(Number(h))));
  const keys = kfShownKeys(), picked = keys.filter((k) => kcal.sel.has(k.h)), hs = [...new Set(picked.map((k) => k.h))].sort((a, b) => a - b);
  const fz = cfgFocusZones().filter((z) => model?.zones[z]), nAll = kfKeyable().length, H = nowH();
  const kb = (act, word, n, tip) => `<button type="button" class="pbtn" data-kc="${act}"${n ? '' : ' disabled'} title="${esc(tip)}">${word}</button>`;
  const lay = `<details class="kflay"><summary class="pbtn" title="What ◆ Keyframe keeps: the zones' objects (people, furniture and lights), their windows (each one's opening now), or both">${[kfLay.obj ? 'Objects' : '', kfLay.win ? 'Windows' : '', kfLay.door ? 'Doors' : ''].filter(Boolean).join(' + ') || 'Nothing'} ▾</summary><div class="kflaybox"><label class="chk"><input type="checkbox" data-kf-lay="obj"${kfLay.obj ? ' checked' : ''}> Objects</label><label class="chk"><input type="checkbox" data-kf-lay="win"${kfLay.win ? ' checked' : ''}> Windows</label><label class="chk"><input type="checkbox" data-kf-lay="door"${kfLay.door ? ' checked' : ''}> Doors</label></div></details>`;
  const wsel = kfSelWindows();
  el.innerHTML = `<div class="poprow kfbtns">${wsel.length ? kb('key-sel', `◆ Keyframe ${wsel.length === 1 ? esc(wsel[0]) : `${wsel.length} openings`}`, 1, `The window${wsel.length === 1 ? '' : 's'} selected keyframed at ${kfWhen(H)} to ${wsel.length === 1 ? 'its opening' : 'their openings'} now`) : kb('key-sel', `◆ Keyframe ${fz.length === 1 ? esc(fz[0]) : 'selected'}`, fz.length && (kfLay.win || kfLay.door || fz.some((z) => !kfKeyedNow(z, H))), fz.length ? `${fz.join(', ')} keyframed at ${kfWhen(H)} to what ${fz.length === 1 ? 'it holds' : 'they hold'} (saved or not)` : 'Select a zone (or what is in it) to keyframe it')}${kb('key-all', `◆ Keyframe all in view${nAll ? ` (${nAll})` : ''}`, nAll, nAll ? `Every zone in the active view that holds anything, keyframed at ${kfWhen(H)} to what it holds (saved or not): ${nAll}` : 'Every zone in the active view is keyframed here to what it holds')}${lay}</div>`
    + (hs.length ? `<div class="poprow kfsel"><span>◆ ${picked.length} keyframe${picked.length === 1 ? '' : 's'}: ${esc(hs.slice(0, 3).map(kfWhen).join(', '))}${hs.length > 3 ? '…' : ''}</span><button type="button" class="pbtn danger" data-kc="del" title="Take the keyframes picked out (Delete): each zone holds the one before until its next">Delete</button></div>`
      : `<div class="muted kfhint">${keys.length ? `${keys.length} keyframe${keys.length === 1 ? '' : 's'}${fz.length ? ' of the zones selected' : ''}` : 'No keyframes yet'}</div>`);
}
// the day (and hour, in a week) under the pointer, or null
function kcalCell(svg, ev) {
  const L = kcal.lay, r = svg.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
  if (!L) return null;
  if (L.mode === 'week') { const i = Math.floor((x - L.x0) / L.cw), hr = Math.floor((y - L.y0) / L.ch), d = L.start + i; return i >= 0 && i < 7 && hr >= 0 && hr < 24 && d >= 1 && d <= 365 ? { d, hr, rect: [L.x0 + i * L.cw, L.y0 + hr * L.ch, L.cw, L.ch] } : null; }
  if (L.mode === 'month') { const ci = Math.floor((x - L.x0) / L.cw), ri = Math.floor((y - L.y0) / L.ch), i = ri * 7 + ci - L.lead; return ci >= 0 && ci < 7 && ri >= 0 && i >= 0 && i < L.n ? { d: L.first + i, rect: [L.x0 + ci * L.cw, L.y0 + ri * L.ch, L.cw, L.ch] } : null; }
  const i = Math.floor((x - L.x0) / L.cw), m = Math.floor((y - L.y0) / L.ch);
  return m >= 0 && m < 12 && i >= 0 && i < MDAYS[m] ? { d: MSTART[m] + i, rect: [L.x0 + i * L.cw, L.y0 + m * L.ch, L.cw, L.ch] } : null;
}
kcalReady = true;
function kfNavButtons() {
  const n = kfShownKeys().length;
  for (const id of ['kf-prev', 'kf-next']) { const b = $(id); if (b) b.disabled = !model || !n; }
}
const occLib = new ObjLibrary($('objlib'), {
  configs: () => {
    if (!model) return null;
    const focus = cfgFocusZones(), all = occ.configs || [];
    const zones = focus.length ? focus : [...new Set(all.map((c) => c.zone))];
    const groups = zones.map((zone) => {
      const st = configStatus(occ, zone, cfgZoneOf);
      const tiles = all.filter((c) => c.zone === zone).map((c) => ({ ...cfgItem(c, st), id: c.id, pic: cfgPic(c) }));
      if (focus.length === 1) tiles.push({ id: `new:${zone}`, isNew: true, zone });
      return { zone, tiles };
    }).filter((g) => g.tiles.length);
    return { groups, empty: focus.length > 1 ? 'None saved for these zones yet: select one zone to save what it holds.' : 'Select a zone to save what it holds (its people, furniture and lights) as a configuration.' };
  },
  configItem: (id) => { if (String(id).startsWith('new:')) return cfgNewItem(String(id).slice(4)); const c = cfgFind(id); return c ? cfgItem(c, configStatus(occ, c.zone, cfgZoneOf)) : null; },
  onConfigNew: (zone, name = '') => cfgNew(zone, name),
  onConfigKey: (id) => kfMake(id),
  viewKeyable: () => kfKeyable().length,
  onKeyAll: () => kfAll(),
  onConfigFocus: () => {},
  viewZones: () => cfgUnsaved().length,
  // every zone in the view not saved as it is: each a new configuration, one undo step
  onConfigSaveAll: (name) => {
    const zones = cfgUnsaved();
    if (!zones.length) { occLibShow(); return; }
    occCommit(`${zones.length} configuration${zones.length === 1 ? '' : 's'} saved`, () => { for (const z of zones) { const taken = new Set((occ.configs || []).filter((c) => c.zone === z).map((c) => c.name)); let nm = name; for (let k = 2; nm && taken.has(nm); k++) nm = `${name} ${k}`; saveConfig(occ, z, nm, cfgZoneOf); } });
    popMessage(`${zones.length === 1 ? `${zones[0]} saved as a configuration` : `${zones.length} zones saved as configurations`}${name ? ` (${name})` : ''}.`);
    occLibShow();
  },
  onConfigSet: (id, key, v) => {
    const c = cfgFind(id);
    if (c && key === 'name' && v !== c.name) occCommit('configuration renamed', () => { c.name = v; });
    if (c && key === 'activity' && (v || null) !== (c.activity || null)) occCommit(`${c.name} activity: ${v ? ACTIVITIES[v]?.label : "the zone's"}`, () => { if (ACTIVITIES[v]) c.activity = v; else delete c.activity; });
    occLibShow(); if (key === 'activity') showInfo(current());
  },
  activities: () => Object.entries(ACTIVITIES).map(([key, a]) => ({ key, label: a.label, group: a.group, met: a.met })),
  onConfigSave: (id) => { const c = cfgFind(id); if (c) occCommit(`${c.name} saved`, () => overwriteConfig(occ, c.id, cfgZoneOf)); occLibShow(); },
  onConfigDelete: (id) => { const c = cfgFind(id); if (c) occCommit(`${c.name} deleted`, () => deleteConfig(occ, c.id)); occLib.focus = null; occLibShow(); },
  lib: () => [...occ.lib, ...OPEN_TYPES.filter((t) => t.cat === 'window'), openNew('window'), ...OPEN_TYPES.filter((t) => t.cat === 'door'), openNew('door'), ...asmItems()],
  asmPane: (id) => asmPane(id),
  openAsm: (q) => (model ? openAsmSelect(q) : ''),
  // the Materials tab: each kind's table (its columns: the figures that define it), and one opened below
  materials: () => {
    if (!model) return null;
    const ep = model.epjson, COLS = {
      Material: [{ key: 'conductivity', word: 'k', tip: 'Conductivity, W/m·K' }, { key: 'density', word: 'ρ', tip: 'Density, kg/m³', dp: 0 }, { key: 'specific_heat', word: 'c', tip: 'Specific heat, J/kg·K', dp: 0 }],
      'Material:NoMass': [{ key: 'thermal_resistance', word: 'R', tip: 'Resistance, m²·K/W' }],
      'Material:AirGap': [{ key: 'thermal_resistance', word: 'R', tip: 'Resistance, m²·K/W' }],
      'WindowMaterial:SimpleGlazingSystem': [{ key: 'u_factor', word: 'U', tip: 'U-factor, W/m²·K', dp: 2 }, { key: 'solar_heat_gain_coefficient', word: 'SHGC', tip: 'Solar heat gain coefficient', dp: 2 }],
    };
    const kinds = Object.keys(MATERIAL_FIELDS).map((type) => ({ label: MATERIAL_KINDS[type], cols: COLS[type], rows: Object.entries(ep[type] || {}).map(([name, m]) => ({ name, uses: materialUses(ep, name), ...Object.fromEntries(COLS[type].map((c) => [c.key, m[c.key]])) })) })).filter((g) => g.rows.length);
    return { kinds, empty: 'The model has no materials yet: add one below' };
  },
  tabFoot: (tab) => (tab === 'materials' && model ? `<div class="poprow"><select id="lib-kind" class="popsel" title="The kind of material New makes">${Object.entries(MATERIAL_KINDS).filter(([t]) => t !== 'WindowMaterial:SimpleGlazingSystem').map(([t, l]) => `<option value="${t}">${l}</option>`).join('')}</select><button type="button" class="pbtn" data-act="mat-new" title="A new material of this kind, to set below">New material</button></div><div class="poprow">${tplSearch('mat-tpl', "A material from the library's templates (the ASHRAE 90.1, NECB and DOE reference buildings' assemblies' materials), brought in 100 mm thick (set its thickness in each assembly). Type any part of a name, or a property and a figure (k 0.89, p 800 or ρ 800 for density, c 1000): the model's own materials above narrow to it too", { placeholder: 'Search: a name, or k 0.89, p 800' })}</div>` : tab === 'assemblies' && model ? `<div class="poprow"><button type="button" class="pbtn" data-act="asm-new" title="A new assembly of one layer, to build up below and give to surfaces">New assembly</button></div><div class="poprow">${tplSearch('asm-tpl', "An assembly or glazing from the library's templates, brought into the model with its materials and type: ASHRAE 90.1-2019 and NECB 2020 by climate zone, and the US DOE reference buildings' by climate zone. Type any part of a name, its set or its type")}</div>` : ''),
  people: () => OCC_PEOPLE.map((q) => ({ ...q, note: `${fmt(occPeopleSet[q.id].spacing, 2)} m apart` })),
  peopleSet: (id) => { const q = OCC_PEOPLE.find((x) => x.id === id); return q && occPeopleSet[id] ? { ...q, cat: 'people', ...occPeopleSet[id] } : null; },
  onPeopleSet: (id, key, v) => { if (!occPeopleSet[id]) return; occPeopleSet[id][key] = v; occLib.refresh(); if (tools.last) tools.preview(tools.last); },
  uses: (id) => (openTypeOf(id) ? openUses(id) : asmItems().find((x) => x.id === id)?.uses ?? [...occ.lights, ...occ.furniture].filter((x) => x.preset === id).length),
  state: () => {
    const t = tools.tool, sel = occFind(selected);
    const drawing = placing ? { cat: placing, id: openActive[placing] } : t === 'wall' || (t === 'cut' && tools.asked === 'wall') ? { cat: asmItems().find((q) => q.id === $('wall-asm').value)?.cat || 'asm-facade', id: $('wall-asm').value } : t === 'crowd' && tools.crowdLine?.editing == null ? { cat: 'people', id: occPeopleNext } : t === 'light' || t === 'furniture' ? { cat: t, id: occActive[t] } : null;
    // what is selected, by the library's categories: one ({ cat, id }), or many (their number, and each
    // category's count and types; same: the one type they all are)
    const sels = libSel(), principal = principalOf(selection.size ? selection : new Set(selected ? [selected] : [])), byCat = {};
    for (const x of sels) { const c = byCat[x.cat] || (byCat[x.cat] = { n: 0, ids: [] }); c.n++; if (!c.ids.includes(x.id)) c.ids.push(x.id); }
    if (newAsked && newAsked.key === libSelKey(newAsked.cat) && byCat[newAsked.cat]) byCat[newAsked.cat].ids = [`new-${newAsked.cat}`];
    const one = Object.keys(byCat).length === 1 && Object.values(byCat)[0].ids.length === 1 ? { cat: Object.keys(byCat)[0], id: Object.values(byCat)[0].ids[0] } : null;
    if (principal.length > 1) return { drawing, selected: null, many: { n: principal.length, byCat, same: one } };
    const zsel = occLib.tab === 'populate' && !t && cfgZoneSel();
    if (zsel) {
      const f = occLib.focus, mine = f?.cat === 'config' && (cfgFind(f.id)?.zone === zsel || f.id === `new:${zsel}`), cur = configStatus(occ, zsel, cfgZoneOf).id;
      return { drawing, selected: mine ? f : { cat: 'config', id: cur != null ? String(cur) : `new:${zsel}` } };
    }
    const selItem = sels.length ? one : !sel && !t ? asmSelected() : null;
    return { drawing, selected: selItem };
  },
  onTab: () => occLibShow(),
  // the Templates tab: the space uses and assembly sets (zonetemplates.js), the selected zones' outlined
  templates: (cat) => {
    if (!model) return null;
    const zs = tplSelZones(), ep = model.epjson;
    const items = (cat === 'space' ? ZT.spaceUses(ep) : ZT.zoneSets(ep)).map((t) => ({ key: t.key, name: t.name, group: t.group }));
    const current = zs.map((z) => { const st = cat === 'space' ? ZT.spaceUseState(ep, z, tplDensity(z)) : ZT.zoneSetState(ep, model, z); return st.matches ? st.key : null; }).filter(Boolean);
    return { items, current, n: zs.length };
  },
  // a tile clicked: its draw command started (or the item it draws switched); on the one being drawn, stopped
  onPick: (cat, id) => {
    if (!massing && !model) return;
    if (cat === 'config') { cfgPick(id); return; }
    if (cat === 'space' || cat === 'zset') {
      const zs = tplSelZones();
      if (!zs.length) { popMessage('Select zones to give it to, or drag it onto a zone.', true); return; }
      zoneTemplateGive(cat, id, zs[0], zs);
      occLibShow();
      return;
    }
    const idle = !tools.tool && !placing;
    if (cat.startsWith('asm-')) {
      // an assembly clicked: opened below; walls being drawn are drawn of it (any opaque one); else given
      // to the selection
      occLib.focus = { cat, id };
      const walling = tools.tool === 'wall' || (tools.tool === 'cut' && tools.asked === 'wall');
      if (walling && cat !== 'asm-glazing') { wallAsmPick(id); return; }
      if (idle && selected && asmGive(id)) { occLibShow(); return; }
      occLibShow();
      return;
    }
    if (cat === 'window' || cat === 'door') {
      const mine = idle ? libSel().filter((x) => x.cat === cat).map((x) => x.name) : [];
      // New: its settings below, from the selected ones of its kind (else from scratch), to save as a type
      if (id === `new-${cat}`) {
        if (placing) setPlacing(null);
        newAsked = { cat, key: libSelKey(cat) };
        occLibShow();
        return;
      }
      newAsked = null;
      // a type clicked with windows or doors of its kind selected: they all take it
      if (mine.length) { openActive[cat] = id; openSetType(mine, id); return; }
      // else opened below (and placed next: while placing, at once)
      openActive[cat] = id;
      occLib.focus = { cat, id };
      if (placing) setPlacing(cat); // (placing either: the one clicked placed instead)
      occLibShow();
      return;
    }
    // a preset clicked with one of its kind selected: the selection takes it (an array keeps its
    // boundary and set-out and takes the preset's spacing; a crowd its posture and activity)
    // (all the selected of its kind at once)
    const its = idle ? libSel().filter((x) => x.it && x.cat === cat).map((x) => x.it) : [];
    if (its.length && cat === 'people') {
      const set = occPeopleSet[id], to = its.filter((x) => x.posture !== id);
      occPeopleNext = id;
      if (to.length) occCommit(`people ${id}`, () => { for (const x of to) { x.posture = id; if (set) { x.activity = set.activity; x.spacing = set.spacing; } } });
      for (const x of its) occCache.delete(x.id);
      occDraw(); showInfo(current()); occLibShow();
      return;
    }
    if (its.length) {
      const p = presetOf(occ, id), to = its.filter((x) => x.preset !== id);
      occActive[cat] = id; occBarNames();
      if (p && to.length) occCommit(`${p.name} in ${to.length === 1 ? `the ${to[0].box.bw || to[0].box.bh ? 'array' : 'place'}` : `${to.length} arrays`}`, () => { for (const x of to) occCapped(x, () => occSwap(x, p)); });
      for (const x of its) occCache.delete(x.id);
      occDraw(); showInfo(current()); occLibShow();
      return;
    }
    // else opened below; while its kind is being drawn, drawn of it instead
    const tool = cat === 'people' ? 'crowd' : cat;
    occLib.focus = { cat, id };
    if (tools.tool === tool || POP_TOOLS.includes(tools.tool)) libStart(cat, id); // (drawing any of them: this drawn instead, its bar shown)
    occLibShow();
  },
  // a tile dragged over a view: onto a thing it can be given to (lit, as a hover), else, where its
  // command can start, there (the next click places it; Esc stops)
  dropAt: (x, y, cat) => {
    if (!massing && !model) return false;
    const el = document.elementFromPoint(x, y);
    if (!el?.closest('main#results > .views') || el.closest('.pick-info, .popover, .lvpop, .zset')) { dropLit(null); return false; }
    const t = dropOnto(x, y, cat);
    dropXY = [x, y]; dropLit(t);
    return t ? 'onto' : !(cat === 'space' || cat === 'zset' || cat === 'asm-glazing' || /^new-/.test(String(cat)) || (cat.startsWith('asm-') && cat !== 'asm-facade' && cat !== 'asm-partition'));
  },
  // the drag begun: its command started (a wall assembly's walls, a type placed, a preset drawn), its
  // preview following the pointer
  dragStart: (cat, id) => {
    const can = !(cat === 'space' || cat === 'zset' || cat === 'asm-glazing' || /^new-/.test(String(cat)) || (cat.startsWith('asm-') && cat !== 'asm-facade' && cat !== 'asm-partition'));
    libDrag = { cat, id, started: can && (!!massing || !!model) };
    if (libDrag.started) libStart(cat, id);
  },
  // let go away from the views: what the drag started stops
  dropEnd: () => { dropLit(null); if (libDrag?.started) { setPlacing(null); tools.stop?.(); } libDrag = null; },
  // let go over a view: onto a thing it fits, given to it (what the drag started stops); else placed
  // there: the command's first click (a window or door put, a wall or boundary begun), the command left
  // on for more (Esc stops)
  onDrop: (cat, id, x, y) => {
    const t = x === undefined ? null : dropOnto(x, y, cat), was = libDrag;
    dropLit(null);
    libDrag = null;
    if (t) { if (was?.started) { setPlacing(null); tools.stop?.(); } dropGive(t, cat, id); return; }
    if (!was?.started) libStart(cat, id);
    if (x === undefined || !(placing || tools.tool)) return;
    const el = document.elementFromPoint(x, y);
    if (!el) return;
    const ev = (type) => new PointerEvent(type, { clientX: x, clientY: y, button: 0, buttons: type === 'pointerup' ? 0 : 1, bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true });
    el.dispatchEvent(ev('pointermove'));
    el.dispatchEvent(ev('pointerdown'));
    el.dispatchEvent(ev('pointerup'));
  },
  onFold: () => occLibShow(),
  onSet: (id, key, v) => {
    if (key === 'asm') v = libAsmIn(v, /^new-/.test(id) ? id.slice(4) : openTypeOf(id)?.cat);
    if (/^new-(window|door)$/.test(id)) { const d = openNew(id.slice(4)); d[key] = v; occLibShow(); return; }
    if (openTypeOf(id)) { openTypeSet(openTypeOf(id), key, v); return; }
    const a = asmItems().find((x) => x.id === id);
    if (a) { if (key === 'name' && v !== id) { let to = null; applyEdit((tx) => { to = rename(tx, 'construction', id, v); }, `assembly ${id} renamed`); if (to) { occLib.focus = { cat: a.cat, id: to }; occLibShow(); } } return; } const p = presetOf(occ, id); if (!p) return; occCommit(`${p.name} changed`, () => { if (key === 'name') p.name = v; else setPreset(occ, p, key, v); }); showInfo(current()); },
  onDuplicate: (id) => {
    const idle = !tools.tool && !placing;
    const a = asmItems().find((x) => x.id === id);
    if (a) {
      // a copy with materials of its own; given to the selection when it has this one
      const mine = idle && asmSelected()?.id === id, name = freeEpName(model.epjson, ['Construction'], `${id} copy`);
      applyEdit((tx) => { if (GZ.isLayeredGlazing(tx.epjson, id)) GZ.copyGlazing(tx, id, name); else copyConstruction(tx, id, name); }, `assembly ${id} duplicated`);
      if (mine) asmGive(name);
      occLib.focus = { cat: a.cat, id: name }; occLibShow();
      return;
    }
    const o = openTypeOf(id);
    if (o) {
      // Save as new, with a window or door of this type selected: the copy has its size and is its type
      const lk = idle && selected && typeSet.get(selected) === id && net?.links.find((l) => l.name === selected);
      const q = { ...o, id: `own-${o.cat}-${openNext++}`, name: `${o.name} copy`, own: true };
      const w = lk && model.windows[selected], r = w && windowRect(model, selected), ext = w && wallExtent(model, w.parent);
      if (r) { q.w = +(r.s1 - r.s0).toFixed(3); q.h = +(r.z1 - r.z0).toFixed(3); if (o.cat === 'window' && ext) q.sill = +(r.z0 - ext.z0).toFixed(3); }
      if (lk && o.cat === 'window') q.sash = sashOf(selected).type; // (its own sash too)
      OPEN_TYPES.push(q); openActive[o.cat] = q.id; occLib.focus = { cat: o.cat, id: q.id };
      if (lk) for (const n of lk.door ? [selected] : scopeOf(selected)) { typeSet.set(n, q.id); const x = sashSet.get(n); if (x) delete x.type; }
      occLibShow(); if (lk) showInfo(current());
      return;
    }
    const p = presetOf(occ, id);
    if (!p) return;
    // with a light or piece made from it selected (no tool on): the copy is its, to change it alone
    const it = !tools.tool && occFind(selected), mine = it && occKind(it) !== 'crowd' && it.preset === id;
    let q;
    occCommit(`${p.name} ${mine ? 'saved as new' : 'duplicated'}`, () => {
      q = duplicatePreset(occ, p);
      if (!mine) return;
      // Save as new: the copy keeps the array's spacing (its pitch as laid out), and is its alone
      const pitch = (ax) => { const len = ax === 'x' ? it.box.bw : it.box.bh; return len > 0 ? layoutAxis(len, it.arr[ax]).pitch : it.arr[ax].sp; };
      if (p.cat === 'light') q.spacing = +pitch('x').toFixed(3); else { q.spX = +pitch('x').toFixed(3); q.spY = +pitch('y').toFixed(3); }
      applyPreset(it, q);
    });
    occActive[p.cat] = q.id; occBarNames(); occLib.focus = { cat: p.cat, id: q.id }; occLibShow();
    if (mine) showInfo(current());
  },
  onSave: (id) => { const m = /^new-(window|door)$/.exec(id); if (m) openSaveNew(m[1]); },
  // the selected window's own sash, where it differs from its type's (picked in its pop-up): null if not
  openDiff: (q) => {
    if (q.cat !== 'window' || tools.tool || placing || !selected || typeSet.get(selected) !== q.id) return null;
    const own = sashSet.get(selected)?.type;
    return own && own !== q.sash ? { sash: own } : null;
  },
  // ...saved over the type (every window of it follows), or the window back to the type's
  onOpenSync: (id, how) => {
    const T = openTypeOf(id), own = selected && sashSet.get(selected)?.type;
    if (!T || !own) return;
    for (const n of scopeOf(selected)) { const x = sashSet.get(n); if (x) delete x.type; amountSet.delete(n); }
    if (how === 'over') { openTypeSet(T, 'sash', own); return; }
    solveAir(); showInfo(current()); occLibShow();
  },
  onDelete: (id) => {
    if (asmItems().some((x) => x.id === id)) { applyEdit((tx) => removeConstruction(tx, id), `assembly ${id} removed`); occLib.focus = null; occLibShow(); return; }
    const o = openTypeOf(id);
    if (o) { if (!o.own || openUses(id)) return; OPEN_TYPES.splice(OPEN_TYPES.indexOf(o), 1); if (openActive[o.cat] === id) openActive[o.cat] = OPEN_TYPES.find((t) => t.cat === o.cat).id; occLibShow(); return; }
    const p = presetOf(occ, id); if (!p?.own) return; occCommit(`${p.name} deleted`, () => { occ.lib = occ.lib.filter((x) => x !== p); }); if (occActive[p.cat] === id) occActive[p.cat] = occ.lib.find((x) => x.cat === p.cat).id; occBarNames(); occLibShow(); },
});
// on a phone (viewonly.js) the library starts folded to the side, the views taking the screen
if (PHONE) occLib.setFolded(true);
// the bars name the preset placed next
function occBarNames() { $('light-pick').textContent = presetOf(occ, occActive.light)?.name || ''; $('furn-pick').textContent = presetOf(occ, occActive.furniture)?.name || ''; }
// The library shown while it is open (the item being drawn lit, the selection's outlined); the ribbon's
// Library pressed with it.
function occLibShow() {
  for (const b of document.querySelectorAll('[data-lib]')) b.setAttribute('aria-pressed', String(!occLib.folded && occLib.tab === b.dataset.lib));
  if (!occLibOpen || (!massing && !model)) { occLib.hide(); return; }
  occLib.show();
}

// ----- in a plan -----
const occPx = (pe, q) => { const o3 = view.origin || [0, 0, 0]; return pe.d.toPx(q[0] - o3[0], q[1] - o3[1]); };
const occAtPx = (pe, x, y) => { const o3 = view.origin || [0, 0, 0], [u, v] = pe.d.fromPx(x, y); return [u + o3[0], v + o3[1]]; };
const occPxPerM = (pe) => { const a = pe.d.toPx(0, 0), b = pe.d.toPx(1, 0); return Math.hypot(b[0] - a[0], b[1] - a[1]); };
// the plan's right and up as model directions
const occAxes = (pe) => { const o = occAtPx(pe, 0, 0), r = occAtPx(pe, 100, 0), up = occAtPx(pe, 0, -100), n = (a) => { const L = Math.hypot(a[0], a[1]) || 1; return [a[0] / L, a[1] / L]; }; return [n([r[0] - o[0], r[1] - o[1]]), n([up[0] - o[0], up[1] - o[1]])]; };
const PEOPLE_COLOR = '#C65D3B', LIGHT_COLOR = '#B8860B', FURN_COLOR = '#4A4A4A'; // furniture: outlines only
// people themselves in plans (a crowd's boundary, and a zone with nothing showing, stay PEOPLE_COLOR)
const FIGURE_COLOR = '#1FA39C', FIGURE_EDGE = '#10302D';
// A person seen from above in a plan: torso and shoulders as a pill across the way they face, the head
// a circle on it. at: the model point; yaw as in 3D (they face (-sin yaw, cos yaw)); seated: lighter.
// The comfort sign (comfortSign) over a person in a plan, by the plan's own comfort settings: its face
// standing just above them, its size in metres as the plan's Sign size (so it grows as the plan is
// zoomed in), at least 6 px.
function planSign(pe, key, at, hex) {
  const cf = planCf(pe.d.item), sign = cf?.signs && comfortSign(key, cf.model, cf.g[cf.model], hex);
  if (!sign) return '';
  const k = occPxPerM(pe), [x, y] = occPx(pe, at), z = Math.max(6, (cf.size ?? 0.4) * k);
  return thermoSvg(sign.kind, sign.level, sign.hex, x, y - Math.max(3, 0.3 * k), z);
}
function occPersonSvg(pe, at, yaw, c, seated, solid = false) {
  const k = occPxPerM(pe), [x, y] = occPx(pe, at), f = occPx(pe, [at[0] - Math.sin(yaw), at[1] + Math.cos(yaw)]);
  const deg = (Math.atan2(f[1] - y, f[0] - x) * 180) / Math.PI - 90, w = Math.max(6, 0.46 * k), d = Math.max(3, 0.24 * k), r = Math.max(1.8, 0.1 * k);
  return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${deg.toFixed(0)})"><rect x="${(-w / 2).toFixed(1)}" y="${(-d / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${d.toFixed(1)}" rx="${(d / 2).toFixed(1)}" fill="${c}" fill-opacity="${solid ? 1 : seated ? 0.45 : 0.7}" stroke="${FIGURE_EDGE}" stroke-width="1"/><circle cx="0" cy="${(0.03 * k).toFixed(1)}" r="${r.toFixed(1)}" fill="${c}" stroke="${FIGURE_EDGE}" stroke-width="1"/></g>`;
}
const planEdits = new Set();
let occLastPe = null, occPaste = null, occDrag = null;
let occDims = null; // Edit dimensions: the name of the light or piece whose dimensions are being edited
// A light's box outline (its fittings' box, or nothing for a single fitting).
const occLightBox = (L) => outline({ kind: 'rect', c: L.box.c, u: L.box.u, hw: L.box.bw / 2, hh: L.box.bh / 2 });
// Drawn in a plan: a crowd's boundary dashed and each person a circle (seated: with the chair behind);
// a light the usual luminaire cross in its outline, an array's box dashed. look: 'sel', 'ghost' or null.
// A buffer drawn: a grey dotted line inside the boundary (a crowd's) or the zones confined to (an array's).
function occBufferLine(pe, loops) {
  return `<path d="${loops.map((L) => `M${L.map((q) => occPx(pe, q).map((v) => v.toFixed(1)).join(',')).join('L')}Z`).join('')}" fill="none" stroke="var(--ink3)" stroke-width="1.1" stroke-dasharray="2 3"/>`;
}
// an array's zones as one floor (their pieces joined) and its buffer inside them
function occArrayBuffer(pe, it) {
  const S = it.confine?.shape;
  if (S) {
    let g = `<path d="${loopsOf(S).map((L) => `M${L.map((q) => occPx(pe, q).map((v) => v.toFixed(1)).join(',')).join('L')}Z`).join('')}" fill="none" stroke="var(--glass)" stroke-width="1.2" stroke-dasharray="6 4" opacity="0.8"/>`;
    if (it.buffer > 0) g += occBufferLine(pe, insetLoops(loopsOf(S), it.buffer, (p) => insideShape(S, p)));
    return g;
  }
  const P = it.confine?.polys;
  if (!(it.buffer > 0) || !P?.length) return '';
  let rings;
  try { rings = pc.union(...P.map((poly) => [poly])).flat().map((r) => r.slice(0, -1)); } catch { rings = P; }
  return occBufferLine(pe, insetLoops(rings, it.buffer, (p) => P.some((poly) => insidePoly(poly, p))));
}
// An array's boundary (one alone: its box): dotted while selected, with its buffer; orange while none
// of it shows (moved out of its zone, or nothing fits), so it can be found and picked.
function occBoundDrawn(pe, it, look, c) {
  const S = it.confine?.shape, d = S ? loopsOf(S).map((L) => `M${L.map((q) => occPx(pe, q).map((v) => v.toFixed(1)).join(',')).join('L')}Z`).join('') : `M${occLightBox(it).map((q) => occPx(pe, q).map((v) => v.toFixed(1)).join(',')).join('L')}Z`;
  if (look === 'sel') return `<path d="${d}" fill="none" stroke="var(--glass)" stroke-width="1.3" stroke-dasharray="2 3"/>` + (it.buffer > 0 && S ? occBufferLine(pe, insetLoops(loopsOf(S), it.buffer, (p) => insideShape(S, p))) : occArrayBuffer(pe, { ...it, confine: S ? null : it.confine }));
  if (look !== 'ghost' && look !== 'hover' && !fittings(it).length) return `<path d="${d}" fill="none" stroke="${PEOPLE_COLOR}" stroke-width="1.4" stroke-dasharray="6 4" opacity="0.8"/>`;
  return '';
}
function occItemDrawn(pe, it, look) {
  // look: 'sel' (selected), 'hover' (what a click would take: Tab steps through what is under the pointer), 'ghost' (a paste) or null
  const k = occPxPerM(pe), col = look === 'sel' || look === 'hover' ? 'var(--glass)' : look === 'ghost' ? '#7FA6A0' : null;
  let g = '';
  const pts = (P) => P.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ');
  if (occKind(it) === 'crowd') {
    // its boundary while it is selected (or carried to a paste), and while nobody is in it at the hour
    // shown, so it can still be found (in its own colour, not filled)
    const c = col || PEOPLE_COLOR, loops = loopsOf(it.shape).map((L) => L.map((q) => occPx(pe, q))), P = loops.flat();
    const r = peopleOf(it), rad = Math.max(2.5, 0.22 * k);
    const here = occPresent ? r.people.filter((_, i) => occPresent.has(`c${it.id}.${i}`)).length : r.fitted;
    const d = loops.map((L) => `M${L.map((q) => q.map((v) => v.toFixed(1)).join(',')).join('L')}Z`).join('');
    if (look) g += `<path d="${d}" fill="${c}" fill-opacity="0.08" fill-rule="evenodd" stroke="${c}" stroke-width="${look === 'sel' ? 1.8 : 1}" stroke-dasharray="6 4"/>`;
    else if (!here) g += `<path d="${d}" fill="none" stroke="${c}" stroke-width="1.4" stroke-dasharray="6 4" opacity="0.8"/>`;
    if (look === 'sel' && it.buffer > 0) g += occBufferLine(pe, insetLoops(loopsOf(it.shape), it.buffer, (p) => insideShape(it.shape, p)));
    let signs = ''; // (over the people, so none hides under another)
    for (const [i, p] of r.people.entries()) {
      if (look !== 'ghost' && occPresent && !occPresent.has(`c${it.id}.${i}`)) continue;
      const [x, y] = occPx(pe, [p.x, p.y]);
      if (p.seated) {
        const bx = x - Math.cos(p.yaw + Math.PI / 2) * rad * 1.1, by = y + Math.sin(p.yaw + Math.PI / 2) * rad * 1.1;
        g += `<rect x="${(bx - rad * 0.9).toFixed(1)}" y="${(by - rad * 0.9).toFixed(1)}" width="${(rad * 1.8).toFixed(1)}" height="${(rad * 1.8).toFixed(1)}" fill="none" stroke="${c}" stroke-width="0.8" opacity="0.6"/>`;
      }
      const hex = !look && planComfortHex(pe.d.item)?.get(`c${it.id}.${i}`), feel = planCf(pe.d.item)?.on && hex; // (their comfort, the plan's Display settings ▸ People ▸ Comfort)
      g += occPersonSvg(pe, [p.x, p.y], p.yaw, col || feel || FIGURE_COLOR, p.seated, !!feel);
      if (hex) signs += planSign(pe, `c${it.id}.${i}`, [p.x, p.y], hex);
    }
    g += signs;
    const top = P.reduce((m, q) => (q[1] < m[1] ? q : m), P[0]);
    if (look === 'sel') g += svgLabel(top[0] + 4, top[1] - 6, occPresent ? `${here} of ${r.fitted} here now` : `${r.fitted}${r.fitted < it.count ? ` of ${it.count}` : ''} people`, { size: 9, fill: c, anchor: 'start' });
    return g;
  }
  if (occKind(it) === 'furn') {
    // a table's top, and a chair at each seat (a chair is its own seat)
    const c = col || FURN_COLOR, [ux, uy] = it.box.u, seats = seatsOf(it);
    let signs = ''; // (over everything of it)
    g += occBoundDrawn(pe, it, look, c);
    for (const [fi, q] of fittings(it).entries()) {
      const at = (a, b) => occPx(pe, [q[0] + a * ux - b * uy, q[1] + a * uy + b * ux]), o = at(0, 0), ex = at(1, 0), ey = at(0, 1);
      if (it.kind === 'table') g += `<polygon points="${pts([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at((a * it.w) / 2, (b * it.d) / 2)))}" fill="none" stroke="${c}" stroke-width="1.2"/>`;
      for (const s of seats) {
        const P = (x, y) => [o[0] + (ex[0] - o[0]) * x + (ey[0] - o[0]) * y, o[1] + (ex[1] - o[1]) * x + (ey[1] - o[1]) * y];
        const h = (it.kind === 'chair' ? it.w : 0.45) / 2, f = [Math.cos(s.a), Math.sin(s.a)], n = [-f[1], f[0]], B = (t, m) => P(s.x - f[0] * t + n[0] * m, s.y - f[1] * t + n[1] * m);
        g += `<polygon points="${pts([[-h, -h], [-h, h], [h, h], [h, -h]].map(([t, m]) => B(t, m)))}" fill="none" stroke="${c}" stroke-width="1"/>`;
        const b0 = B(h, -h), b1 = B(h, h);
        g += `<line x1="${b0[0].toFixed(1)}" y1="${b0[1].toFixed(1)}" x2="${b1[0].toFixed(1)}" y2="${b1[1].toFixed(1)}" stroke="${c}" stroke-width="${Math.max(1.6, 0.06 * k).toFixed(1)}"/>`;
      }
      // the people seated: everyone (Full), or those present by the schedule
      if (look !== 'ghost') seats.forEach((s, j) => {
        if (occPresent && !occPresent.has(`f${it.id}.${fi}.${j}`)) return;
        const key = `f${it.id}.${fi}.${j}`, hex = !look && planComfortHex(pe.d.item)?.get(key), feel = planCf(pe.d.item)?.on && hex, at = [q[0] + s.x * ux - s.y * uy, q[1] + s.x * uy + s.y * ux];
        g += occPersonSvg(pe, at, Math.atan2(uy, ux) + s.a - Math.PI / 2, feel || FIGURE_COLOR, true, !!feel);
        if (hex) signs += planSign(pe, key, at, hex);
      });
    }
    return g + signs;
  }
  const c = col || LIGHT_COLOR, [ux, uy] = it.box.u;
  g += occBoundDrawn(pe, it, look, c);
  // how lit each is now (occLit): its fill; off, none
  const lit = (i) => { const v = look === 'ghost' ? null : occLit?.get(`l${it.id}.${i}`); return v == null ? 0.12 : 0.02 + 0.3 * v; };
  for (const [i, q] of fittings(it).entries()) {
    if (it.type === 'floor') {
      const [x, y] = occPx(pe, q), r = Math.max(4, (it.w / 2) * k);
      g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${c}" fill-opacity="${lit(i).toFixed(2)}" stroke="${c}" stroke-width="1.4"/><line x1="${x - r}" y1="${y}" x2="${x + r}" y2="${y}" stroke="${c}"/><line x1="${x}" y1="${y - r}" x2="${x}" y2="${y + r}" stroke="${c}"/>`;
      continue;
    }
    const hw = it.w / 2, hd = it.d / 2, C = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([a, b]) => occPx(pe, [q[0] + a * ux - b * uy, q[1] + a * uy + b * ux]));
    g += `<polygon points="${pts(C)}" fill="${c}" fill-opacity="${lit(i).toFixed(2)}" stroke="${c}" stroke-width="1.4"${it.type === 'suspended' ? ' stroke-dasharray="4 2"' : ''}/>`;
    if (it.type === 'ceiling') g += `<line x1="${C[0][0]}" y1="${C[0][1]}" x2="${C[2][0]}" y2="${C[2][1]}" stroke="${c}" stroke-width="0.9"/><line x1="${C[1][0]}" y1="${C[1][1]}" x2="${C[3][0]}" y2="${C[3][1]}" stroke="${c}" stroke-width="0.9"/>`;
  }
  return g;
}
// The selected one's grips, with their drawing. Each grip is { key } and one of: p (a point, px), box
// (a figure's box), arc (a turning arc's points) or plane (the gumball's square). A light array is
// bracketed each way as a window array is (the facade-windows skill): a dotted line through its
// fittings, a tick at each, `5 lights` and `@ 1800 mm` beside it, each dragged along it (the number:
// fittings added or taken away at the same spacing; the spacing: wider or closer) or clicked and typed
// (a number sets the array out by number, a spacing by spacing), and a grip at each end of its length
// (the other end held). Its gumball is the floor gumball (handles.js floorGumball, as a storey's) at its
// justification point, along its own axes; a crowd's at its middle, along its boundary's axes.
function occGrips(pe, it) {
  const grips = [];
  let g = '';
  const mark = (p, key) => { grips.push({ key, p }); g += gripMark(p[0], p[1]); };
  const crowd = occKind(it) === 'crowd', S = crowd ? it.shape : it.confine?.shape;
  if (!crowd && occDims === occNameOf(it)) { const dm = occDimGrips(pe, it, grips, mark); g += dm; return { grips, g }; }
  // the boundary's own grips (an array's members follow it); then an array's brackets, its number and
  // spacing on them (their ends are the boundary's: no grips of their own where it has one)
  if (S) occShapeGrips(pe, S, grips, mark);
  if (!crowd) g += occBrackets(pe, it, grips, mark, !!S) + occTotals(pe, it);
  g += occGumball(pe, it, grips).g;
  return { grips, g };
}
// A boundary's grips: a rectangle's corners and edges, an ellipse's four (its width and height), an
// outline's corners and the middle of each edge (dragged: the edge pushed or pulled square to itself).
function occShapeGrips(pe, sh, grips, mark) {
  if (sh.kind === 'poly') {
    sh.pts.forEach((q, i) => mark(occPx(pe, q), `v${i}`));
    sh.pts.forEach((q, i) => { const b = sh.pts[(i + 1) % sh.pts.length]; mark(occPx(pe, [(q[0] + b[0]) / 2, (q[1] + b[1]) / 2]), `s${i}`); });
  } else if (sh.kind === 'region') sh.loops.forEach((L, l) => L.forEach((q, i) => mark(occPx(pe, q), `r${l}.${i}`)));
  else {
    const [ux, uy] = sh.u, at = (a, b) => occPx(pe, [sh.c[0] + a * ux - b * uy, sh.c[1] + a * uy + b * ux]);
    for (const [a, b, key] of [[1, 0, 'e+u'], [-1, 0, 'e-u'], [0, 1, 'e+v'], [0, -1, 'e-v']]) mark(at(a * sh.hw, b * sh.hh), key);
    if (sh.kind === 'rect') for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) mark(at(a * sh.hw, b * sh.hh), `c${a}${b}`);
  }
}
// Edit dimensions (a light's or piece's pop-up): its first member outlined, a grip at the middle of each
// edge (dragged: that size, the member kept centred) and its width and depth beside it to click and type.
// They are the preset's sizes, so every light or piece made from it follows.
function occDimGrips(pe, it, grips, mark) {
  const q = fittings(it)[0];
  if (!q) return '';
  const [ux, uy] = it.box.u, at = (a, b) => occPx(pe, [q[0] + a * ux - b * uy, q[1] + a * uy + b * ux]), w = it.w / 2, d = it.d / 2, col = 'var(--glass)';
  const P = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => at(a, b));
  let g = `<polygon points="${P.map((x) => x.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${col}" stroke-width="1.6"/>`;
  mark(at(w, 0), 'dim:w:1'); mark(at(-w, 0), 'dim:w:-1'); mark(at(0, d), 'dim:d:1'); mark(at(0, -d), 'dim:d:-1');
  const fig = (text, p, key) => { g += svgLabel(p[0], p[1], text, { size: 9, bg: 0.94, edit: key }); const tw = text.length * 5.6 + 6; grips.push({ key, box: [p[0] - tw / 2 - 3, p[1] - 12, p[0] + tw / 2 + 3, p[1] + 5] }); };
  const below = at(0, -d - Math.max(0.35, 18 / occPxPerM(pe))), side = at(w + Math.max(0.5, 30 / occPxPerM(pe)), 0);
  fig(`${Math.round(it.w * 1000)}`, [below[0], below[1] + 3], 'dimfig.w');
  fig(`${Math.round(it.d * 1000)}`, [side[0], side[1] + 3], 'dimfig.d');
  return g;
}
// A dimension grip dragged (or a figure clicked and typed): the preset's size, one undo step.
function occDimDrag(pe, e, it, key) {
  const p = presetOf(occ, it.preset);
  if (!p) return;
  const before = occClone(occ), [, k, sg] = key.split(/[:.]/), u = it.box.u, dir = k === 'w' ? u : [-u[1], u[0]], v0 = p[k], q0 = occAtPx(pe, ...pe.px(e)), x0 = e.clientX, y0 = e.clientY;
  let moved = false;
  const move = (ev) => {
    if (key.startsWith('dimfig') || (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4)) return;
    moved = true;
    const q = occAtPx(pe, ...pe.px(ev)), t = dot([q[0] - q0[0], q[1] - q0[1]], dir) * Number(sg);
    setPreset(occ, p, k, Math.max(0.1, snap(v0 + 2 * t)));
    occDraw();
  };
  const up = () => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up);
    if (moved) { occCommit(`${p.name} resized`, () => {}, before); showInfo(current()); return; }
    if (key.startsWith('dimfig')) askNumber(pe.d.host, e, `${k === 'w' ? 'Width' : 'Depth'} (mm), now ${Math.round(v0 * 1000)}`, (x) => { occCommit(`${p.name} resized`, () => setPreset(occ, p, k, Math.max(0.1, x / 1000))); showInfo(current()); });
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up);
}
// The gumball's axes and point: a light array's own, at its justification point; a crowd's boundary's
// (a drawn outline's: the plan's right and up), at its middle.
function occGumAxes(pe, it) {
  if (occKind(it) !== 'crowd') return { C: anchorOf(it), u: it.box.u };
  const sh = it.shape;
  return { C: centreOf(sh), u: sh.kind === 'poly' || sh.kind === 'region' ? occAxes(pe)[0] : sh.u };
}
function occGumball(pe, it, grips) {
  const { C, u } = occGumAxes(pe, it), v = [-u[1], u[0]], GL = 46 / occPxPerM(pe), tmp = [];
  const g = floorGumball(tmp, (q) => occPx(pe, q), [C[0], C[1], 0], u, v, GL, { x: 'gx', y: 'gy', rot: 'turn' });
  for (const t of tmp) {
    if (t.rot) grips.push({ key: 'turn', arc: t.arc });
    else if (t.arrow) grips.push({ key: t.key, p: t.p });
    else if (t.move) grips.push({ key: 'move', plane: t.plane });
  }
  return { g, C, u, v };
}
// A light array's brackets, one each way, outside its box, with a length grip at each end and, where
// the two meet beyond the box's corner, a grip for both lengths at once.
function occBrackets(pe, it, grips, mark, bounded = false) {
  const { c, u, bw, bh } = it.box, v = [-u[1], u[0]], col = 'var(--glass)', outs = {}, ends = {};
  let g = '';
  for (const [ax, along, across, len, wide] of [['x', u, v, bw, bh], ['y', v, u, bh, bw]]) {
    const a = it.arr[ax], L = layoutAxis(len, a);
    if (!(len > 0) && ax === 'y' && !(bw > 0)) continue; // a lone fitting: its number once
    // the bracket's line: across the box's far side, then 18 px further out on the sheet
    const pt = (s) => occPx(pe, [c[0] + s * along[0] + (wide / 2) * across[0], c[1] + s * along[1] + (wide / 2) * across[1]]);
    const o = occPx(pe, c), f = pt(0), side = [f[0] - o[0], f[1] - o[1]], sl = Math.hypot(...side);
    let out;
    if (sl > 1) out = [side[0] / sl, side[1] / sl];
    else { const q = occPx(pe, [c[0] + across[0], c[1] + across[1]]); const m = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1; out = [(q[0] - o[0]) / m, (q[1] - o[1]) / m]; }
    const off = (p, k) => [p[0] + out[0] * k, p[1] + out[1] * k];
    const B = Array.from({ length: L.n }, (_, i) => off(pt(L.first + i * L.pitch), 18));
    const e0 = off(pt(-len / 2), 18), e1 = off(pt(len / 2), 18);
    outs[ax] = out; ends[ax] = e1;
    if (len > 0) g += svgLine(e0[0], e0[1], e1[0], e1[1], { stroke: col, w: 1.2, dash: '2 3' });
    B.forEach((p, i) => { const t = i === 0 || i === B.length - 1 ? 6 : 3.5; g += svgLine(p[0] - out[0] * t, p[1] - out[1] * t, p[0] + out[0] * t, p[1] + out[1] * t, { stroke: col }); });
    if (len > 0 && !bounded) { mark(e0, `end:${ax}:-1`); mark(e1, `end:${ax}:1`); }
    // its number and spacing, beyond the line's middle
    const m = off([(e0[0] + e1[0]) / 2, (e0[1] + e1[1]) / 2], 12), many = `${L.n} ${occWord(it, L.n)}`, at = `@ ${Math.round(L.pitch * 1000)} mm`;
    const fig = (text, x, y, anchor, key) => {
      g += svgLabel(x, y, text, { size: 9, bg: 0.94, anchor, edit: key });
      const w = text.length * 5.6 + 6, x0 = anchor === 'end' ? x - w : anchor === 'start' ? x - 3 : x - w / 2;
      grips.push({ key, box: [x0 - 3, y - 12, x0 + w + 3, y + 5] });
    };
    if (Math.abs(out[0]) > Math.abs(out[1])) {
      // a bracket running up the sheet: its figures beyond it, one over the other, clear of the edge's grip
      const anchor = out[0] > 0 ? 'start' : 'end';
      fig(many, m[0], m[1] + (L.n > 1 ? -2 : 3), anchor, `${ax}.n`);
      if (L.n > 1) fig(at, m[0], m[1] + 10, anchor, `${ax}.sp`);
    } else {
      fig(many, m[0] - 3, m[1] + 3, len > 0 && L.n > 1 ? 'end' : 'middle', `${ax}.n`);
      if (L.n > 1) fig(at, m[0] + 3, m[1] + 3, 'start', `${ax}.sp`);
    }
  }
  if (bw > 0 && bh > 0 && !bounded) {
    // the corner the brackets meet at: each bracket's line carried on to it
    const k = occPx(pe, [c[0] + (bw / 2) * u[0] + (bh / 2) * v[0], c[1] + (bw / 2) * u[1] + (bh / 2) * v[1]]);
    const C = [k[0] + (outs.x[0] + outs.y[0]) * 18, k[1] + (outs.x[1] + outs.y[1]) * 18];
    for (const e of [ends.x, ends.y]) g += svgLine(e[0], e[1], C[0], C[1], { stroke: col, w: 1.2, dash: '2 3' });
    mark(C, 'corner');
  }
  return g;
}
// Above a selected array, redrawn as it is dragged: its total, and the zone it mostly stands in, measured
// (all drawn in it) over its target (the zone settings): people for furniture, watts for lights.
function occTotals(pe, it) {
  const F = fittings(it).filter((q) => kept(it, q));
  if (!F.length) return '';
  const furn = occKind(it) === 'furn', n = F.length, r = Math.hypot(it.w || 0, it.d || 0) / 2;
  const ys = [], xs = [];
  for (const q of F) for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const P = occPx(pe, [q[0] + a, q[1] + b]); xs.push(P[0]); ys.push(P[1]); }
  const x = (Math.min(...xs) + Math.max(...xs)) / 2, y = Math.min(...ys) - 40;
  const seats = n * seatsOf(it).length;
  const lead = it.box.bw || it.box.bh ? 'Array total: ' : '';
  const total = furn ? `${lead}${n} ${occWord(it, n)}${seats ? ` | ${seats} seat${seats === 1 ? '' : 's'}` : ''}` : `${lead}${n} ${occWord(it, n)} | ${fmt(it.watts * n, 0)} W`;
  // the zone holding most of its members
  const fl = floorsAt(model, it.z), count = {};
  for (const q of F) { const z = fl.find((f) => insidePoly(f.poly, q))?.zone; if (z) count[z] = (count[z] || 0) + 1; }
  const zone = (furn && it.zone) || Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0];
  let tgt = '';
  if (zone) {
    // furniture: its parent zone's places drawn against its Max (Typical where none is set)
    const m = occMeasuredNow()[zone] || {}, t = furn ? occMaxPeople(zone) ?? occTargetPeople(zone) : occTargetLights(zone);
    if (t != null) tgt = furn ? `${zone}: ${m.people || 0} places | max ${fmt(t, 0)}` : `${zone}: ${fmt(m.lights || 0, 0)} of ${fmt(t, 0)} W typical`;
  }
  return svgLabel(x, y - (tgt ? 14 : 0), total, { size: 9, fill: 'var(--ink)', bg: 0.94 }) + (tgt ? svgLabel(x, y, tgt, { size: 9, fill: 'var(--ink2)', bg: 0.94 }) : '');
}
// an array's word for its members: "lights", or its preset's name ("desks", "meeting tables")
function occWord(it, n) {
  const w = occKind(it) === 'light' ? 'light' : (presetOf(occ, it.preset)?.name || 'piece').toLowerCase();
  return n === 1 ? w : w.endsWith('s') ? w : `${w}s`;
}
// What a plan shows: a reflected ceiling plan its ceiling and suspended lights; a plan its people,
// furniture and floor lamps, and a ceiling or suspended light only while it is selected.
const occOverhead = (it) => occKind(it) === 'light' && it.type !== 'floor';
function occShownIn(pe, it) {
  if (pe.d.rcp) return occOverhead(it);
  return !occOverhead(it) || occNameOf(it) === selected;
}
function occDrawnIn(pe, sel) {
  planEdits.add(pe);
  const L = pe.ctx.level();
  if (!Number.isInteger(L)) return '';
  let g = '';
  const selIt = occFind(sel), ed = occEdited();
  for (const it of [...occ.crowds, ...occ.furniture, ...occ.lights]) {
    if (it.level !== L || !occShownIn(pe, it)) continue;
    // Alt held, moving it by its gumball: it stays, a copy (ghosted) goes with the pointer
    if (occDrag?.copy && occDrag.it === it) { g += occItemDrawn(pe, occDrag.start, 'sel') + occItemDrawn(pe, { ...it, id: -1 }, 'ghost'); continue; }
    const d = occItemDrawn(pe, it, it === selIt ? 'sel' : null);
    g += it === ed ? `<g opacity="0.25">${d}</g>` : d; // its boundary being edited: faint, the preview over it
  }
  if (occPaste?.pe === pe && occPaste.at) for (const it of occPasteItems(pe)) if (it.level === L) g += occItemDrawn(pe, it, 'ghost');
  // a drag over another array: its members that would overlap lit red
  if (occDrag?.clash && occDrag.it.level === L) for (const P of occClashRects(occDrag.it, occDrag.copy ? [occDrag.start] : [])) g += `<path d="M${P.map((q) => occPx(pe, q).map((v) => v.toFixed(1)).join(',')).join('L')}Z" fill="${PEOPLE_COLOR}" fill-opacity="0.35" stroke="${PEOPLE_COLOR}" stroke-width="1.4"/>`;
  pe.occGrips = null;
  if (occDims && occDims !== sel) occDims = null;
  if (selIt && selIt.level === L && occShownIn(pe, selIt) && !tools.tool && !occPaste && (handlesOn() || VIEW_ONLY)) { const r = occGrips(pe, selIt); pe.occGrips = r.grips; g += r.g; }
  return g;
}
// A light, piece of furniture or crowd as the plan draws it: its outline's corners on the sheet (an
// array's box widened by a member and its chairs), for its pop-up to keep clear of.
function occScreenBox(pe, it) {
  if (occKind(it) === 'crowd') return loopsOf(it.shape).flat().map((q) => occPx(pe, q));
  const { c, u, bw, bh } = it.box, v = [-u[1], u[0]], ex = bw / 2 + (it.w || 1) / 2 + 0.8, ey = bh / 2 + (it.d || 1) / 2 + 0.8;
  return [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b2]) => occPx(pe, [c[0] + a * ex * u[0] + b2 * ey * v[0], c[1] + a * ex * u[1] + b2 * ey * v[1]]));
}
// A light's fitting under a point (model), with its place in the array: { it, i, j }.
function occMemberAt(L, q, pe = null) { return occMembersAt(L, q, pe)[0] || null; }
// Every light's or piece's member under a point (model), each array once: [{ it, i, j }].
function occMembersAt(L, q, pe = null) {
  const out = [];
  for (const Lt of [...occ.lights, ...occ.furniture]) {
    if (Lt.level !== L || (pe && !occShownIn(pe, Lt))) continue;
    // the member whose footprint (with its chairs, 100 mm round it) the pointer is over: the nearest cell
    // and those beside it, as a footprint may reach past half a pitch
    const X = layoutAxis(Lt.box.bw, Lt.arr.x), Y = layoutAxis(Lt.box.bh, Lt.arr.y), f = footprintOf(Lt), m = 0.1;
    const { c, u } = Lt.box, d = [q[0] - c[0], q[1] - c[1]], a = dot(d, u), b = dot(d, [-u[1], u[0]]);
    const i0 = Math.round((a - X.first) / X.pitch), j0 = Math.round((b - Y.first) / Y.pitch);
    let hit = null;
    for (let i = i0 - 1; i <= i0 + 1 && !hit; i++) for (let j = j0 - 1; j <= j0 + 1 && !hit; j++) {
      if (i < 0 || j < 0 || i >= X.n || j >= Y.n) continue;
      const fa = X.first + i * X.pitch, fb = Y.first + j * Y.pitch, x = a - fa, y = b - fb;
      if (x < f.x0 - m || x > f.x1 + m || y < f.y0 - m || y > f.y1 + m) continue;
      if (!kept(Lt, [c[0] + fa * u[0] - fb * u[1], c[1] + fa * u[1] + fb * u[0]])) continue; // left out (its boundary, zones or the building)
      hit = { it: Lt, i, j };
    }
    if (hit) out.push(hit);
  }
  return out;
}
// Everything populated under the pointer in a plan, for the plan's stack of picks (Tab steps through
// them): the lights' and pieces' members there, the crowds with a person there, and the one selected
// anywhere within its box or boundary.
function occAllAt(pe, e) {
  const L = pe.ctx.level();
  if (!Number.isInteger(L) || occZonePick) return [];
  const q = occAtPx(pe, ...pe.px(e)), out = [], seen = new Set();
  const pick = (it) => { const name = occNameOf(it); if (!seen.has(name)) { seen.add(name); out.push({ kind: occKind(it), name, item: { name } }); } };
  for (const m of occMembersAt(L, q, pe)) pick(m.it);
  if (!pe.d.rcp) { const r = Math.max(0.3, 9 / occPxPerM(pe)); for (const c of occ.crowds) if (c.level === L && peopleOf(c).people.some((p) => Math.hypot(p.x - q[0], p.y - q[1]) < r)) pick(c); }
  const sel = occFind(selected);
  if (sel && sel.level === L && occShownIn(pe, sel)) {
    if (occKind(sel) === 'crowd' ? insideShape(sel.shape, q) : (sel.box.bw || sel.box.bh) && insidePoly(occLightBox(sel), q)) pick(sel);
  }
  // one with nothing showing (its outline drawn instead): inside it
  if (!pe.d.rcp) {
    for (const c of occ.crowds) if (c.level === L && occShownIn(pe, c) && !occShowing(c) && insideShape(c.shape, q)) pick(c);
    for (const F of [...occ.furniture, ...occ.lights]) if (F.level === L && occShownIn(pe, F) && !fittings(F).length && (F.confine?.shape ? insideShape(F.confine.shape, q) : insidePoly(occLightBox(F), q))) pick(F);
  }
  return out;
}
// The crowd or light under the pointer in a plan: a light's fitting (or, the one selected, anywhere in
// its box), or inside a boundary.
function occAt(pe, e) {
  const L = pe.ctx.level();
  if (!Number.isInteger(L)) return null;
  const q = occAtPx(pe, ...pe.px(e));
  const pick = (it) => ({ kind: occKind(it), name: `${occKind(it)}:${it.id}`, item: { name: `${occKind(it)}:${it.id}` } });
  const m = occMemberAt(L, q, pe);
  if (m) return pick(m.it);
  const sel = occFind(selected);
  if (sel && !occShownIn(pe, sel)) return null;
  if (pe.d.rcp) return sel && occKind(sel) !== 'crowd' && sel.level === L && (sel.box.bw || sel.box.bh) && insidePoly(occLightBox(sel), q) ? pick(sel) : null;
  if (sel && occKind(sel) !== 'crowd' && sel.level === L && (sel.box.bw || sel.box.bh) && insidePoly(occLightBox(sel), q)) return pick(sel);
  if (sel && occKind(sel) === 'crowd' && sel.level === L && insideShape(sel.shape, q)) return pick(sel);
  const r = Math.max(0.3, 9 / occPxPerM(pe));
  for (const c of occ.crowds) if (c.level === L && peopleOf(c).people.some((p) => Math.hypot(p.x - q[0], p.y - q[1]) < r)) return pick(c);
  return null;
}
// Choosing an array's or crowd's parent zone in a view: Pick in its pop-up, then the zone clicked in a
// plan or in 3D (a zone, or a surface or opening of one) becomes it, one undo step; Esc, or a click on
// nothing, stops. While choosing, a plan picks zones under arrays, not the arrays.
function occZonePickStart(name) {
  occZonePick = name ? { name } : null;
  document.body.classList.toggle('zonepick', !!occZonePick);
  showInfo(current());
}
// a pick while choosing: true when taken (showInfo goes no further)
function occZonePicked(found) {
  if (!occZonePick) return false;
  const name = occZonePick.name, it = occFind(name), m = model;
  const z = !found ? null : found.kind === 'zone' ? found.item.name : found.item?.zone ?? m?.surfaces[found.item?.surface || found.item?.parent]?.zone ?? null;
  if (found && !z) return false;
  occZonePickStart(null);
  if (it && z) {
    if (!occFloors(it.z).some((f) => f.zone === z)) popMessage(`${z} has no floor on this one's level`);
    else if (it.zone !== z) occCommit(`${{ crowd: 'people', light: 'light', furn: 'furniture' }[occKind(it)]} moved to zone ${z}`, () => { it.zone = z; });
  }
  queueMicrotask(() => selectNames([name]));
  return true;
}
addEventListener('keydown', (e) => { if (occZonePick && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); occZonePickStart(null); } }, true);
// a crowd's people shown now (by the schedule, or all of them)
const occShowing = (c) => (occPresent ? peopleOf(c).people.some((_, i) => occPresent.has(`c${c.id}.${i}`)) : peopleOf(c).fitted > 0);
// A press in a plan: placing a paste, a grip of the one selected, or a light's fitting (selected, and
// dragged: the array's spacing, as a window of an array sets its pitch). True when taken, so the plan
// does not begin a box selection.
// selectedOnly (a touch device's press, viewonly.js): a grip, or a member of what is selected, and
// nothing else (a press elsewhere pans the plan)
function occDown(pe, e, selectedOnly = false) {
  if (occPaste) { if (Number.isInteger(pe.ctx.level())) occPasteAt(pe, e); return true; }
  if (tools.tool) return false;
  const [x, y] = pe.px(e), L = pe.ctx.level();
  let it = occFind(selected), gp = null, member = null;
  if (it && pe.occGrips) {
    const reach = (g) => {
      if (g.box) return x >= g.box[0] && x <= g.box[2] && y >= g.box[1] && y <= g.box[3] ? 0 : Infinity;
      if (g.plane) return insidePoly(g.plane, [x, y]) ? 0 : Infinity;
      if (g.arc) { let d = Infinity; for (let k = 1; k < g.arc.length; k++) d = Math.min(d, segDist([x, y], g.arc[k - 1], g.arc[k])); return d < 7 ? d : Infinity; }
      const d = Math.hypot(g.p[0] - x, g.p[1] - y);
      return d < 9 ? d : Infinity;
    };
    gp = pe.occGrips.map((g) => ({ g, d: reach(g) })).filter(({ d }) => d < Infinity).sort((a, b) => a.d - b.d)[0]?.g || null;
  }
  if (!gp && Number.isInteger(L)) {
    member = occMemberAt(L, occAtPx(pe, x, y), pe);
    if (member && selectedOnly && occNameOf(member.it) !== selected) member = null;
    if (member) { it = member.it; if (selected !== occNameOf(it)) selectNames([occNameOf(it)]); }
  }
  if (!gp && !member) return false;
  e.preventDefault(); e.stopPropagation();
  if (gp && /^dim/.test(gp.key)) { occDimDrag(pe, e, it, gp.key); return true; }
  const { C, u } = occGumAxes(pe, it);
  const key = gp ? gp.key : 'member';
  occDrag = { pe, it, start: occClone(it), key, moves: ['move', 'gx', 'gy'].includes(key), member, q0: occAtPx(pe, x, y), gu: u, gv: [-u[1], u[0]], O: C, moved: false, ev0: e, over0: occKind(it) === 'crowd' ? 0 : occOverlaps(it) };
  pe.d.host.setPointerCapture?.(e.pointerId);
  const move = (ev) => {
    const q = occAtPx(pe, ...pe.px(ev)), d = [q[0] - occDrag.q0[0], q[1] - occDrag.q0[1]];
    if (!occDrag.moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return;
    occDrag.moved = true;
    occDrag.copy = ev.altKey && occDrag.moves;
    occDragTo(occDrag, q, d, ev);
    if (occKind(it) !== 'crowd' && occDrag.moves) {
      // moved or copied (Alt): it goes where the pointer does, over other arrays; its members that would
      // overlap another's lit red; let go there, it settles where it was last clear (a copy: on the one
      // it was copied from too)
      const n = occOverlaps(it), nc = n + overlapCount(it, occDrag.start);
      if (n <= occDrag.over0) occDrag.okMove = occClone(it);
      if (!nc) occDrag.okCopy = occClone(it);
      occDrag.clash = occDrag.copy ? nc > 0 : n > occDrag.over0;
    } else if (occKind(it) !== 'crowd') {
      // resized or turned: it stops where it would overlap another on its layer, held as it last was clear
      // overlapping no more than the least so far in this drag (none, unless it began overlapping: then
      // it may only come clear)
      const n = occOverlaps(it);
      if (n > (occDrag.okOver ?? occDrag.over0)) { Object.assign(it, occClone(occDrag.ok || occDrag.start)); if (!occDrag.capped) popMessage(ownOverlap(it) ? 'Stopped where its members would meet.' : 'Stopped where it would overlap another array.'); occDrag.capped = true; }
      else { occDrag.ok = occClone(it); occDrag.okOver = n; }
    }
    occCache.delete(it.id);
    occDraw();
    // its pop-up's count and budget follow the drag
    if (!occDrag.info) occDrag.info = setTimeout(() => { if (occDrag) occDrag.info = null; showInfo(current()); }, 120);
  };
  const up = () => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up);
    clearTimeout(occDrag?.info);
    const dr = occDrag;
    occDrag = null;
    if (!dr.moved) {
      occRestore(it, dr.start); occDraw();
      // clicked: a figure, an arrow or the turning arc typed over
      if (/^[xy]\.(n|sp)$/.test(dr.key)) occTypeFigure(pe, dr.ev0, it, dr.key);
      else if (dr.key === 'gx' || dr.key === 'gy') occTypeMove(pe, dr.ev0, it, dr.key === 'gx' ? dr.gu : dr.gv);
      else if (dr.key === 'turn') occTypeTurn(pe, dr.ev0, it, dr.O);
      return;
    }
    const after = occClone(it);
    occRestore(it, dr.start);
    if (dr.copy) {
      // Alt: a copy where it was let go (or last clear), the one moved left as it was
      occCache.delete(-1);
      const at = dr.clash ? dr.okCopy : after;
      if (!at) { occDraw(); popMessage('Not copied: wherever it went, it overlapped another array.'); return; }
      if (dr.clash) popMessage('Let go over another array: copied where it was last clear.');
      const cp = { ...at, id: occ.next };
      cp.zone ??= occParentZone(cp);
      occ.next++;
      occCommit(`${occWhat([cp]).toLowerCase()} copied`, () => occListOf(occKind(cp)).push(cp));
      selectNames([occNameOf(cp)]);
      showInfo(current());
      return;
    }
    if (dr.clash) {
      if (!dr.okMove) { occDraw(); showInfo(current()); popMessage('Not moved: wherever it went, it overlapped another array.'); return; }
      Object.keys(after).forEach((k) => delete after[k]); Object.assign(after, occClone(dr.okMove));
      popMessage('Let go over another array: left where it was last clear.');
    }
    occCommit({ move: 'moved', gx: 'moved', gy: 'moved', turn: 'turned', member: 'array spacing changed', corner: 'resized' }[dr.key] || (dr.key.endsWith('.n') ? 'array renumbered' : dr.key.endsWith('.sp') ? 'array spacing changed' : 'resized'), () => Object.assign(it, after));
    showInfo(current());
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up);
  return true;
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const snap = (v, s = 0.05) => Math.round(v / s) * s;
// An array laid in a boundary: its box the boundary's extent along its main directions (occupancy.js
// boxIn), worked out again whenever the boundary changes, so its members fill it. One alone (no
// boundary) keeps its own.
function occFit(it) {
  const S = it.confine?.shape;
  if (!S) return;
  const b = boxIn(S);
  it.box = { c: b.c, u: b.u, bw: b.bw, bh: b.bh };
}
// An array (or one alone) given another preset of its kind: its figures the preset's, its spacing the
// preset's (both ways; a light's one spacing), laid in its boundary again. Set out by number, it keeps
// its number.
function occSwap(it, p) {
  applyPreset(it, p);
  const sx = p.cat === 'light' ? p.spacing ?? 1.8 : p.spX ?? p.w, sy = p.cat === 'light' ? p.spacing ?? 1.8 : p.spY ?? p.d;
  it.arr = { x: { ...it.arr.x, sp: sx }, y: { ...it.arr.y, sp: sy } };
  if (p.cat === 'light') it.ceiling = occCeiling(it.level, it.box.c);
  occFit(it);
}
// One alone made an array of n along: a rectangle round them (n cells of its spacing along, one of its
// spacing across), held at its middle, the array laid in it.
function occMakeArray(it, n) {
  const sp = it.arr.x.sp, spy = it.arr.y.sp, u = it.box.u;
  it.confine = { shape: { kind: 'rect', c: [...it.box.c], u: [...u], hw: (n * sp) / 2, hh: spy / 2 } };
  it.arr = { x: { ...it.arr.x, by: 'spacing', n, sp, just: 'centre' }, y: { ...it.arr.y, by: 'spacing', n: 1, sp: spy, just: 'centre' } };
  occFit(it);
}
// Moved or turned: a crowd's boundary; an array's boundary and the array in it (one alone: its box).
const occMoved = (it, m) => {
  if (occKind(it) === 'crowd') { it.shape = moveShape(it.shape, m); return; }
  if (it.confine?.shape) { it.confine = { ...it.confine, shape: moveShape(it.confine.shape, m) }; occFit(it); return; }
  it.box = { ...it.box, c: [it.box.c[0] + m[0], it.box.c[1] + m[1]] };
};
function occTurned(it, a, O) {
  if (occKind(it) === 'crowd') { it.shape = turnShape(it.shape, a, O); return; }
  if (it.confine?.shape) { it.confine = { ...it.confine, shape: turnShape(it.confine.shape, a, O) }; occFit(it); return; }
  const c = Math.cos(a), s = Math.sin(a), b = it.box, T = (p) => [O[0] + (p[0] - O[0]) * c - (p[1] - O[1]) * s, O[1] + (p[0] - O[0]) * s + (p[1] - O[1]) * c];
  it.box = { ...b, c: T(b.c), u: [b.u[0] * c - b.u[1] * s, b.u[0] * s + b.u[1] * c] };
}
// an item put back as it was at a press (keys it gained since taken away)
const occRestore = (it, was) => { for (const k of Object.keys(it)) if (!(k in was)) delete it[k]; Object.assign(it, occClone(was)); };
// A gumball's arrow clicked: a move along it typed; its arc clicked: a turn typed (degrees, anticlockwise).
function occTypeMove(pe, e, it, axis) {
  askNumber(pe.d.host, e, 'Move along this arrow (mm), now 0', (x) => { occCommit('moved', () => occCapped(it, () => { occMoved(it, [(axis[0] * x) / 1000, (axis[1] * x) / 1000]); })); showInfo(current()); });
}
function occTypeTurn(pe, e, it, O) {
  askNumber(pe.d.host, e, 'Turn (degrees, anticlockwise), now 0', (x) => { occCommit('turned', () => occCapped(it, () => occTurned(it, (x * Math.PI) / 180, O))); showInfo(current()); });
}
// Arrays may not overlap another on their layer (occupancy.js layerOf: overhead lights; furniture and
// floor lamps): the members of it that overlap others now.
function occOverlaps(it) {
  let n = ownOverlap(it); // (and its own members may not run into each other)
  for (const o of [...occ.lights, ...occ.furniture]) if (o !== it && o.level === it.level && layerOf(o) === layerOf(it)) n += overlapCount(it, o);
  return n;
}
// A change to an array kept only if it overlaps no more than before; a number asked for that would,
// lowered until it does not (nAx: the way it is numbered); else left as it was.
function occCapped(it, fn, nAx = null) {
  if (occKind(it) === 'crowd') { fn(); return; }
  const before = occClone(it), n0 = occOverlaps(it);
  fn();
  if (occOverlaps(it) <= n0) return;
  if (nAx) {
    for (let n = layoutAxis(nAx === 'x' ? it.box.bw : it.box.bh, it.arr[nAx]).n - 1; n >= 1 && occOverlaps(it) > n0; n--) occSetFigure(it, nAx, 'n', n);
    if (occOverlaps(it) <= n0) { popMessage('Fewer than asked: more would run into each other or another array.'); return; }
  }
  const own = ownOverlap(it);
  Object.assign(it, before);
  popMessage(own ? 'Not changed: its members would run into each other.' : 'Not changed: it would overlap another array.');
}
// A grip dragged: the item as the drag makes it (from its state at the press).
// Moved: its parent zone the one its middle is now over, once that is another (members are kept over
// their parent's floor, so it is not emptied crossing a wall); one with none keeps none.
function occFollowZone({ it, start }) {
  if (!start.zone) return;
  const c = occKind(it) === 'crowd' ? centreOf(it.shape) : it.box.c, z = occFloors(it.z).find((f) => insidePoly(f.poly, c))?.zone;
  it.zone = z || start.zone;
}
// The members of an array that overlap another's on its layer (also: more to test against), as outlines
function occClashRects(it, also = []) {
  const RB = [...occ.lights, ...occ.furniture, ...also].filter((o) => o !== it && o.level === it.level && layerOf(o) === layerOf(it)).flatMap(memberRects);
  return memberRects(it).filter((P) => RB.some((Q) => convexOverlap(P, Q)));
}
function occDragTo(dr, q, d, ev) {
  const { it, start, key } = dr;
  const crowd = occKind(it) === 'crowd';
  occRestore(it, start);
  if (key === 'move') { occMoved(it, [snap(d[0]), snap(d[1])]); occFollowZone(dr); return; }
  if (key === 'gx' || key === 'gy') { const ax = key === 'gx' ? dr.gu : dr.gv, s = snap(dot(d, ax)); occMoved(it, [s * ax[0], s * ax[1]]); occFollowZone(dr); return; }
  if (key === 'turn') {
    const a0 = Math.atan2(dr.q0[1] - dr.O[1], dr.q0[0] - dr.O[0]), a1 = Math.atan2(q[1] - dr.O[1], q[0] - dr.O[0]);
    const step = (ev.shiftKey ? 15 : 5) * (Math.PI / 180);
    occTurned(it, Math.round((a1 - a0) / step) * step, dr.O);
    return;
  }
  const sh0 = crowd ? start.shape : start.confine?.shape;
  if (!crowd && !(sh0 && OCC_SHAPE_KEY.test(key))) { occDragLight(dr, d, ev); return; }
  const sn = occGripSnap(dr, sh0, key, d);
  const sh = occShapeDragged(sh0, key, sn.d, sn.ex);
  if (!sh) return;
  if (crowd) it.shape = sh;
  else { it.confine = { ...start.confine, shape: sh }; occFit(it); }
}
const OCC_SHAPE_KEY = /^(v\d+|s\d+|r\d+\.\d+|e[+-][uv]|c-?1-?1)$/;
// A boundary's grip dragged near a wall of its level (a face as the plan draws it, within 8 px on the
// sheet): the side it moves put on that wall's line (walls parallel to it, along its length or within
// 1 m of it), a corner on a wall's line each way, an outline's corner as Draw wall's ends snap (snap.js).
// { d: the drag with the snapped parts exact, ex: { u, v, s, p }: which are (the others go in 50 mm steps) }.
function occGripSnap(dr, sh0, key, d) {
  const L = dr.it.level, edges = Number.isInteger(L) ? tools.wallEdges?.(L) || [] : [];
  if (!edges.length) return { d, ex: {} };
  const tol = 8 / (occPxPerM(dr.pe) || 1);
  // the offset along n (unit) of the wall face nearest t, of those parallel to a line through p0 along
  // a, overlapping its span [s0, s1] along a (or within 1 m)
  const onWall = (p0, a, n, t, s0, s1) => {
    let best = null;
    for (const [p, q] of edges) {
      const e = [q[0] - p[0], q[1] - p[1]], le = Math.hypot(e[0], e[1]);
      if (le < 1e-6 || Math.abs(dot(e, n)) / le > 0.02) continue;
      const o = dot([p[0] - p0[0], p[1] - p0[1]], n), ea = dot([p[0] - p0[0], p[1] - p0[1]], a), eb = dot([q[0] - p0[0], q[1] - p0[1]], a);
      if (Math.max(ea, eb) < s0 - 1 || Math.min(ea, eb) > s1 + 1) continue;
      if (Math.abs(o - t) < tol && (best === null || Math.abs(o - t) < Math.abs(best - t))) best = o;
    }
    return best;
  };
  const vtx = /^v(\d+)$/.exec(key), rc = /^r(\d+)\.(\d+)$/.exec(key);
  if (vtx || rc) {
    const p0 = vtx ? sh0.pts[Number(vtx[1])] : sh0.loops[Number(rc[1])][Number(rc[2])];
    const px = (p) => occPx(dr.pe, p), dist = (p, q) => { const A = px(p), B = px(q); return Math.hypot(A[0] - B[0], A[1] - B[1]); };
    const r = snapTo(edges, [p0[0] + d[0], p0[1] + d[1]], false, null, dist, { axes: occAxes(dr.pe), alignTo: [] });
    return r.kind ? { d: [r.p[0] - p0[0], r.p[1] - p0[1]], ex: { p: true } } : { d, ex: {} };
  }
  const sv = /^s(\d+)$/.exec(key);
  if (sv) {
    const i = Number(sv[1]), n = sh0.pts.length, a = sh0.pts[i], b = sh0.pts[(i + 1) % n], Lb = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!(Lb > 1e-9)) return { d, ex: {} };
    const al = [(b[0] - a[0]) / Lb, (b[1] - a[1]) / Lb], nv = [-al[1], al[0]], o = onWall(a, al, nv, dot(d, nv), 0, Lb);
    return o === null ? { d, ex: {} } : { d: [o * nv[0], o * nv[1]], ex: { s: true } };
  }
  if (!sh0.u) return { d, ex: {} };
  const u = sh0.u, v = [-u[1], u[0]], corner = /^c(-?1)(-?1)$/.exec(key);
  let sx = 0, sy = 0;
  if (corner) { sx = Number(corner[1]); sy = Number(corner[2]); }
  else if (key[0] === 'e') { if (key.endsWith('u')) sx = key[1] === '+' ? 1 : -1; else sy = key[1] === '+' ? 1 : -1; }
  let du = dot(d, u), dv = dot(d, v);
  const ex = {};
  if (sx) { const p0 = [sh0.c[0] + sx * sh0.hw * u[0], sh0.c[1] + sx * sh0.hw * u[1]], o = onWall(p0, v, u, du, -sh0.hh, sh0.hh); if (o !== null) { du = o; ex.u = true; } }
  if (sy) { const p0 = [sh0.c[0] + sy * sh0.hh * v[0], sh0.c[1] + sy * sh0.hh * v[1]], o = onWall(p0, u, v, dv, -sh0.hw, sh0.hw); if (o !== null) { dv = o; ex.v = true; } }
  return { d: [du * u[0] + dv * v[0], du * u[1] + dv * v[1]], ex };
}
// A boundary as one of its grips dragged by d (model) makes it: a corner moved, an outline's edge
// pushed or pulled square to itself, a rectangle's or ellipse's side or corner (the other side held).
// ex: the parts of d put on a wall (occGripSnap), kept as they are; the rest in 50 mm steps.
function occShapeDragged(sh0, key, d, ex = {}) {
  const sp = (x) => (ex.p ? x : snap(x));
  if (key[0] === 'v') { const i = Number(key.slice(1)); return { ...sh0, pts: sh0.pts.map((p, k) => (k === i ? [p[0] + sp(d[0]), p[1] + sp(d[1])] : p)) }; }
  if (key[0] === 's') {
    const i = Number(key.slice(1)), n = sh0.pts.length, a = sh0.pts[i], b = sh0.pts[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!(L > 1e-9)) return null;
    const nv = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], t = ex.s ? dot(d, nv) : snap(dot(d, nv));
    return { ...sh0, pts: sh0.pts.map((p, k) => (k === i || k === (i + 1) % n ? [p[0] + t * nv[0], p[1] + t * nv[1]] : p)) };
  }
  const rc = /^r(\d+)\.(\d+)$/.exec(key);
  if (rc) {
    // a corner of a region: it and any corner of another loop at the same place
    const at = sh0.loops[Number(rc[1])][Number(rc[2])];
    const mv = (p) => (Math.hypot(p[0] - at[0], p[1] - at[1]) < 1e-6 ? [p[0] + sp(d[0]), p[1] + sp(d[1])] : p);
    return { ...sh0, loops: sh0.loops.map((L) => L.map(mv)), ...(sh0.segs && { segs: sh0.segs.map((s) => s.map(mv)) }) };
  }
  const u = sh0.u, v = [-u[1], u[0]], du = ex.u ? dot(d, u) : snap(dot(d, u)), dv = ex.v ? dot(d, v) : snap(dot(d, v));
  // an edge or a corner: that side moves, the other stays
  let sx = 0, sy = 0;
  const corner = /^c(-?1)(-?1)$/.exec(key);
  if (corner) { sx = Number(corner[1]); sy = Number(corner[2]); }
  else if (key[0] === 'e') { if (key.endsWith('u')) sx = key[1] === '+' ? 1 : -1; else sy = key[1] === '+' ? 1 : -1; }
  if (sx || sy) {
    const n = { ...sh0, c: [...sh0.c] };
    const grow = (k, s, amt, dir) => {
      const was = sh0[k], now = Math.max(0.3, was + (s * amt) / 2);
      n[k] = now;
      const shift = (now - was) * s;
      n.c = [n.c[0] + shift * dir[0], n.c[1] + shift * dir[1]];
    };
    if (sx) grow('hw', sx, du, u);
    if (sy) grow('hh', sy, dv, v);
    return n;
  }
  return null;
}

// A light array's box made a length along one way, held at a side: start (-1, its start kept), end (1)
// or middle (0).
function occSetLen(box, ax, len, keep) {
  const u = box.u, along = ax === 'x' ? u : [-u[1], u[0]], k = ax === 'x' ? 'bw' : 'bh', shift = (-keep * (len - box[k])) / 2;
  return { ...box, [k]: Math.max(0, len), c: [box.c[0] + shift * along[0], box.c[1] + shift * along[1]] };
}
// Both ways set out alike, by number or by spacing; switching keeps the layout (the count becomes the
// number, the pitch the spacing).
function occSetBy(it, by) {
  for (const ax of ['x', 'y']) { const L = layoutAxis(ax === 'x' ? it.box.bw : it.box.bh, it.arr[ax]); it.arr[ax] = { ...it.arr[ax], by, n: L.n, sp: L.pitch }; }
}
// A light array dragged: an end of its length (the other end held; by spacing the fittings that fit, by
// number the same fittings spread), its number or spacing along its bracket (held at its justification),
// or one of its fittings (the spacing that puts that fitting at the pointer, the length kept, as a window
// of an array sets its pitch: measured from the first fitting, or from the last when the first is dragged).
function occDragLight(dr, d, ev) {
  const { it, start, key } = dr, b0 = start.box, u = b0.u, v = [-u[1], u[0]];
  const du = dot(d, u), dv = dot(d, v), only = ev?.shiftKey ? (Math.abs(du) >= Math.abs(dv) ? 'x' : 'y') : null;
  const end = /^end:([xy]):(-?1)$/.exec(key);
  if (end) {
    const ax = end[1], s = Number(end[2]), along = ax === 'x' ? u : v, len0 = ax === 'x' ? b0.bw : b0.bh;
    it.box = occSetLen(b0, ax, Math.max(0.3, len0 + s * snap(dot(d, along))), -s);
    return;
  }
  if (key === 'corner') {
    let b = b0;
    if (only !== 'y') b = occSetLen(b, 'x', Math.max(0.3, b0.bw + snap(du)), -1);
    if (only !== 'x') b = occSetLen(b, 'y', Math.max(0.3, b0.bh + snap(dv)), -1);
    it.box = b;
    return;
  }
  if (key === 'member') {
    // each way the pointer moved sets that way's spacing (the fitting under it: at the pointer)
    const m = dr.member;
    it.arr = occClone(start.arr);
    for (const [ax, t, i] of [['x', du, m.i], ['y', dv, m.j]]) {
      if (only && only !== ax) continue;
      const a0 = start.arr[ax], len = ax === 'x' ? b0.bw : b0.bh, L0 = layoutAxis(len, a0);
      if (!(len > 0) || L0.n < 2) continue;
      const pos = L0.first + i * L0.pitch + t, last = L0.first + (L0.n - 1) * L0.pitch;
      // no closer than the members' own size that way (dragged past the next one, or past the far end:
      // as close as they go, not back to where they began)
      const f = footprintOf(start), w = Math.max(0.1, ax === 'x' ? f.x1 - f.x0 : f.y1 - f.y0);
      const pitch = Math.max(w, i > 0 ? (pos - L0.first) / i : (last - pos) / (L0.n - 1));
      it.arr[ax] = a0.by === 'number' ? { ...a0, n: Math.max(1, Math.min(Math.floor(len / w + 1e-9), Math.round(len / pitch))) } : { ...a0, sp: Math.max(0.3, Math.ceil(w / 0.05 - 1e-9) * 0.05, snap(pitch)) };
    }
    return;
  }
  const fig = /^([xy])\.(n|sp)$/.exec(key);
  if (!fig) return;
  const ax = fig[1], a0 = start.arr[ax], len0 = ax === 'x' ? b0.bw : b0.bh, L0 = layoutAxis(len0, a0), along = ax === 'x' ? u : v, t = dot(d, along);
  if (start.confine?.shape || !(b0.bw || b0.bh)) {
    // laid in a boundary (or one alone, made an array round it): the number or the spacing set, the
    // boundary as it is
    if (fig[2] === 'n') occSetFigure(it, ax, 'n', Math.max(1, Math.round(L0.n + t / L0.pitch)));
    else occSetFigure(it, ax, 'sp', Math.max(300, snap(L0.pitch + t / Math.max(1, L0.n - 1)) * 1000));
    return;
  }
  if (fig[2] === 'n') {
    const n = Math.max(1, Math.round(L0.n + t / L0.pitch));
    it.arr = { ...start.arr, [ax]: { ...a0, n, sp: a0.by === 'spacing' ? a0.sp : L0.pitch } };
    it.box = occSetLen(b0, ax, n > 1 || len0 > 0 ? n * L0.pitch : 0, justSign(a0.just));
  } else {
    const sp = Math.max(0.3, snap(L0.pitch + t / Math.max(1, L0.n - 1)));
    occSetBy(it, 'spacing');
    it.arr[ax] = { ...it.arr[ax], sp, n: L0.n };
    it.box = occSetLen(b0, ax, L0.n * sp, justSign(a0.just));
  }
}
// A light array's number or spacing clicked: typed over (a number sets it out by number, a spacing by spacing).
function occTypeFigure(pe, e, it, key) {
  const [ax, what] = key.split('.'), len = ax === 'x' ? it.box.bw : it.box.bh, L = layoutAxis(len, it.arr[ax]);
  askNumber(pe.d.host, e, what === 'n' ? `Fittings this way, now ${L.n}` : `Spacing (mm), now ${Math.round(L.pitch * 1000)}`, (x) => {
    occCommit(what === 'n' ? 'array renumbered' : 'array spacing changed', () => occCapped(it, () => occSetFigure(it, ax, what, x), what === 'n' ? ax : null));
    showInfo(current());
  });
}
function occSetFigure(it, ax, what, x) {
  // one alone given a number: an array of that many along, in a rectangle round them
  if (!(it.box.bw || it.box.bh) && !it.confine?.shape) { if (what === 'n' && Math.round(x) > 1) occMakeArray(it, Math.min(60, Math.round(x))); return; }
  if (it.confine?.shape) {
    // in a boundary: the number spread over it, or as many as fit at the spacing
    occSetBy(it, what === 'n' ? 'number' : 'spacing');
    it.arr[ax] = what === 'n' ? { ...it.arr[ax], n: Math.max(1, Math.min(60, Math.round(x))) } : { ...it.arr[ax], sp: Math.max(0.3, x / 1000) };
    return;
  }
  const len = ax === 'x' ? it.box.bw : it.box.bh, L = layoutAxis(len, it.arr[ax]);
  occSetBy(it, what === 'n' ? 'number' : 'spacing');
  const a = it.arr[ax];
  if (what === 'n') {
    const n = Math.max(1, Math.min(60, Math.round(x)));
    it.arr[ax] = { ...a, n };
    it.box = occSetLen(it.box, ax, n > 1 || len > 0 ? n * L.pitch : 0, justSign(a.just));
  } else {
    const sp = Math.max(0.3, x / 1000);
    it.arr[ax] = { ...a, sp };
    it.box = occSetLen(it.box, ax, L.n * sp, justSign(a.just));
  }
}

// ----- copy and paste -----
let occClip = null;
// what of Populate is selected (people, furniture, lights): copied together, as they lie to each other
const occSelected = () => [...new Set([selected, ...selection])].map(occFind).filter(Boolean);
const occWhat = (its) => { const k = new Set(its.map(occKind)); return k.size > 1 ? `${its.length} things` : its.length > 1 ? `${its.length} ${{ crowd: 'crowds', furn: 'furniture arrays', light: 'light arrays' }[[...k][0]]}` : { crowd: 'People', furn: 'Furniture', light: 'Lights' }[[...k][0]]; };
function occCopy() {
  const its = occSelected();
  if (!its.length) return false;
  occClip = { items: its.map(occClone) };
  popMessage(`${occWhat(its)} copied: Ctrl+V to place ${its.length > 1 ? 'them' : 'it'}.`);
  return true;
}
// the middle of what is copied (their middles' box), carried by the pointer
const occMid = (it) => ('shape' in it ? centreOf(it.shape) : it.box.c);
function occClipMid() { const C = occClip.items.map(occMid), xs = C.map((c) => c[0]), ys = C.map((c) => c[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; }
function occPasteStart() {
  if (!occClip) return false;
  tools.stop();
  occPaste = { pe: null, at: null };
  popMessage(`Click in a plan to place ${occClip.items.length > 1 ? 'them' : 'it'} (any level); Enter or a right click pastes in place; Esc stops.`);
  addEventListener('contextmenu', occPasteRight, true);
  return true;
}
function occPasteStop() { occPaste = null; removeEventListener('contextmenu', occPasteRight, true); occDraw(); }
function occPasteRight(e) { if (!occPaste) return; e.preventDefault(); e.stopPropagation(); occPasteInPlace(); }
// the copy as it would land: carried by the pointer's offset from its middle, onto the plan's level
function occShifted(src, d, level) {
  const it = occClone(src);
  it.id = occ.next++;
  it.level = level; it.z = occLevelZ(level);
  if ('shape' in it) it.shape = moveShape(it.shape, d);
  else {
    it.box.c = [it.box.c[0] + d[0], it.box.c[1] + d[1]]; it.ceiling = occCeiling(level, it.box.c);
    // a drawn boundary goes with it; zones do not (they are where they are): the copy is let free of them
    if (it.confine?.shape) it.confine.shape = moveShape(it.confine.shape, d);
    else if (it.confine && (d[0] || d[1] || level !== src.level)) delete it.confine;
  }
  // its parent zone: where it lands (a crowd or furniture)
  if (d[0] || d[1] || level !== src.level) it.zone = occParentZone(it);
  return it;
}
// the copies as they would land: d from where they were, on a level (the first copied's level the one
// given, the others as far above or below it as they were)
function occPasteSet(d, level) {
  const L0 = occClip.items[0].level;
  return occClip.items.map((src) => occShifted(src, d, level + src.level - L0));
}
// an array among them overlapping another on its layer (those already drawn, or another of them)
const occSetOverlaps = (its) => its.some((it, i) => occKind(it) !== 'crowd' && (occOverlaps(it) || its.some((o, j) => j > i && o.level === it.level && occKind(o) !== 'crowd' && layerOf(o) === layerOf(it) && overlapCount(it, o))));
function occPasteItems(pe) {
  const c = occClipMid(), at = occPaste.at, next = occ.next;
  const its = occPasteSet([snap(at[0] - c[0]), snap(at[1] - c[1])], pe.ctx.level());
  occ.next = next;
  return its;
}
function occPasteDone(its, what) {
  occCommit(`${occWhat(its).toLowerCase()} ${what}`, () => { for (const it of its) occListOf(occKind(it)).push(it); });
  selectNames(its.map(occNameOf));
}
function occPasteAt(pe, e) {
  const at = occAtPx(pe, ...pe.px(e)), c = occClipMid(), next = occ.next;
  const its = occPasteSet([snap(at[0] - c[0]), snap(at[1] - c[1])], pe.ctx.level());
  if (occSetOverlaps(its)) { occ.next = next; popMessage('Not here: it would overlap another array. Click somewhere clear, or Esc.'); return; }
  occPasteStop();
  occPasteDone(its, 'pasted');
}
function occPasteInPlace() {
  const level = Number.isInteger(occLastPe?.ctx.level()) ? occLastPe.ctx.level() : occClip.items[0].level, next = occ.next;
  const its = occPasteSet([0, 0], level);
  occPasteStop();
  if (occSetOverlaps(its)) { occ.next = next; popMessage('Not pasted: in place it would overlap another array (paste it on another level, or click somewhere clear).'); return; }
  occPasteDone(its, 'pasted in place');
}
addEventListener('pointermove', (e) => {
  let over = null;
  for (const pe of planEdits) if (pe.d.host.isConnected && pe.d.host.contains(e.target)) over = pe;
  if (over) occLastPe = over;
  if (!occPaste) return;
  if (occPaste.pe && occPaste.pe !== over) { const was = occPaste.pe; occPaste.pe = null; was.paint(); }
  if (over && Number.isInteger(over.ctx.level())) { occPaste.pe = over; occPaste.at = occAtPx(over, ...over.px(e)); over.paint(); }
});

// ----- the pop-up -----
// The arrays (furniture and crowds) a zone's people fill, on a level
const occFillArrays = (zone, level) => [...occ.crowds, ...occ.furniture].filter((x) => x.zone === zone && x.level === level);
const occPriorityOf = (it) => it.priority ?? (occKind(it) === 'crowd' ? 2 : 1);
// Its parent zone (the zones on its level to choose from) and its fill priority there (1 to the number
// of arrays in that zone): rows for a crowd's or a piece of furniture's pop-up.
// People, furniture or lights selected in 3D (not picked in a plan): their pop-up without what is only
// set in a plan (array, set out, boundary, zone, sizes), Open plan view in its place.
const occIn3d = (kind) => /^(crowd|light|furn)$/.test(kind) && !popInPlan;
const occOpenPlanRow = (name) => `<div class="poprow"><button type="button" class="pbtn" data-occ-act="openplan" data-name="${esc(name)}" title="Its level's plan, beside the 3D view (made where there is none), with it selected there: its array, set out, boundary and zone are set in a plan">Open plan view</button></div>`;
// Open plan view: its level's plan shown, it selected there, its pop-up over that plan.
async function occOpenPlan(name) {
  const it = occFind(name);
  if (!it) return;
  const at = occKind(it) === 'crowd' ? (() => { const P = loopsOf(it.shape).flat(); return [0, 1].map((k) => P.reduce((s, q) => s + q[k], 0) / P.length); })() : it.box.c;
  await popOverView(levelPlan(it.level), at);
  selectNames([name]);
}
function occZoneRows(it, in3d = false) {
  const pr = occPriorityOf(it), picking = occZonePick?.name === occNameOf(it);
  const n = Math.max(1, it.zone ? occFillArrays(it.zone, it.level).length : 1, pr);
  const zTip = `The zone it belongs to: it is kept within that zone's floor (any ${occKind(it) === 'crowd' ? 'people' : occKind(it) === 'light' ? 'fittings' : 'pieces'} over its edge are left out), and ${occKind(it) === 'light' ? 'it lights that zone' : "that zone's people fill it"}. Drawn, it takes the zone under it; Pick, then click a zone in a plan or in 3D to change it.`;
  const pTip = "Fill priority among the arrays in its zone: 1 fills first. Arrays at the same priority fill together, each equally full; the next priority takes people only once they are full.";
  return [
    ...(in3d ? [] : [`<span class="popkv"><span class="tipped" title="${esc(zTip)}">Zone</span><span class="popv"><span>${esc(it.zone || 'none')}</span> <button type="button" class="pbtn" data-occ-act="pickzone" data-name="${esc(occNameOf(it))}" aria-pressed="${picking}" title="${picking ? 'Click a zone in a plan or in 3D (Esc to stop)' : 'Choose its zone by clicking one in a plan or in 3D'}">${picking ? 'Picking…' : 'Pick'}</button></span></span>`]),
    `<span class="popkv"><span class="tipped" title="${esc(pTip)}">Priority</span><span class="popv"><select class="popsel" data-occ="priority" data-id="${it.id}">${Array.from({ length: n }, (_, i) => `<option value="${i + 1}"${i + 1 === pr ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></span></span>`,
  ];
}
// the activities as options, grouped (ASHRAE 55's list), now selected
const actOpts = (now) => [...new Set(Object.values(ACTIVITIES).map((a) => a.group))].map((g) => `<optgroup label="${esc(g)}">${Object.entries(ACTIVITIES).filter(([, a]) => a.group === g).map(([k, a]) => `<option value="${k}"${k === now ? ' selected' : ''}>${esc(`${a.label} | ${a.met} met`)}</option>`).join('')}</optgroup>`).join('');
function occRows(kind, name) {
  const it = occFind(name);
  if (!it) return { title: kind === 'crowd' ? 'People' : kind === 'furn' ? 'Furniture' : 'Light', rows: [] };
  const in3d = occIn3d(kind);
  const opt = (list, now) => list.map(([v, l]) => `<option value="${v}"${v === now ? ' selected' : ''}>${l}</option>`).join('');
  const num = (key, v, unit, tip, step = 1) => `<input class="popnum short" type="number" data-occ="${key}" data-id="${it.id}" value="${v}" step="${step}" min="0" title="${esc(tip)}"> ${unit}`;
  const draft = '<span class="muted" title="What is drawn caps its zone: a rerun or an export gives EnergyPlus each zone’s people and lights as averages, no more than the places and fittings drawn. In the room air, the people present and the lights on give their heat and CO₂ where they are.">Counted for EnergyPlus; placed in the room air</span>';
  const del = `<button type="button" class="pbtn danger" data-occ-act="del" data-kind="${kind}" data-id="${it.id}" title="Take ${kind === 'crowd' ? 'these people' : kind === 'furn' ? 'this furniture' : 'this light'} out (Delete); Ctrl+Z puts ${kind === 'crowd' ? 'them' : 'it'} back">Delete</button>`;
  if (kind === 'crowd') {
    const r = peopleOf(it), w = wattsOf(actOf(it)), fl = it.fill ? occFillCount(it) : null;
    return {
      title: `People | ${r.fitted}`,
      rows: [
        `<span class="popkv"><span class="tipped" title="How many people within the boundary: drag the number left or right, or type it. They are spread as evenly as the boundary allows, 600 mm from walls and at least their spacing apart; those that do not fit are left out.">People</span><span class="popv"><input class="popnum short scrubnum" data-occ="count" data-id="${it.id}" data-min="1" data-max="500" data-per="0.25" value="${it.count}" title="Drag left or right, or type"${it.fill ? ' disabled' : ''}> <label class="chk" title="${esc(fl ? (fl.want == null ? 'Fill: its zone has no people set' : `Fill: as many as ${fl.zone}'s ${occMaxPeople(fl.zone) != null ? 'Max' : 'Typical'} (${fmt(fl.want, 1)}) less its other places (${fl.others}), kept so as the zone changes`) : "Fill: as many as its zone's Max (not set: Typical) less the zone's other places, kept so as they change")}"><input type="checkbox" data-occ="fill" data-id="${it.id}"${it.fill ? ' checked' : ''}> Fill</label>${r.fitted < it.count ? ` <span class="warn" title="The boundary holds no more at this spacing">${r.fitted} fit</span>` : ''}</span></span>`,
        `<span class="popkv"><span class="tipped" title="The least distance between two people's centres: drag the figure left or right, or type it. Fewer than fit are spread further apart, as evenly as the boundary allows.">Spacing</span><span class="popv"><input class="popnum short scrubnum" data-occ="spacing" data-id="${it.id}" data-min="300" data-max="5000" data-per="10" value="${Math.round(spacingOf(it) * 1000)}" title="Drag left or right, or type (mm)"> mm min</span></span>`,
        `<span class="popkv"><span class="tipped" title="Seated on chairs, standing, or about half of each">Posture</span><span class="popv"><select class="popsel" data-occ="posture" data-id="${it.id}">${opt([['seated', 'Seated'], ['standing', 'Standing'], ['mixed', 'Mixed']], it.posture)}</select></span></span>`,
        `<span class="popkv"><span class="tipped" title="What they are doing, for the heat and CO2 each gives (metabolic rates from ASHRAE 55; 1 met = 58.2 W/m² of skin, an adult 1.8 m²); how many are there at an hour is their zone's occupancy schedule's">Activity</span><span class="popv"><select class="popsel" data-occ="activity" data-id="${it.id}">${actOpts(actOf(it))}</select></span></span>`,
        `<span class="popkv"><span class="tipped" title="How far in from the boundary they are kept (beyond the 600 mm they keep from walls): drag the figure left or right, or type it. It holds them in; none are taken away while they fit.">Buffer</span><span class="popv"><input class="popnum short scrubnum" data-occ="buffer" data-id="${it.id}" data-min="0" data-max="5000" data-per="10" value="${Math.round((it.buffer || 0) * 1000)}" title="Drag left or right, or type (mm)"> mm</span></span>`,
        ...occZoneRows(it, in3d),
        `<span class="popkv"><span class="tipped" title="The scatter's variation: another number, another arrangement of the same people (the same number always gives the same one)">Seed</span><span class="popv">${num('seed', it.seed, '', 'Seed')} <button type="button" class="pbtn" data-occ-act="reshuffle" data-id="${it.id}" title="Another seed, at random">Shuffle</button></span></span>`,
        `<span title="Each person's heat at this activity, and the crowd's">${fmt(w, 0)} W each | ${fmt((w * r.fitted) / 1000, 2)} kW in all</span>`,
        ...occItemZones(it),
        in3d ? occOpenPlanRow(name) : `<div class="poprow"><button type="button" class="pbtn" data-occ-act="editb" data-id="${it.id}" title="Draw the boundary again from its lines: take lines off (Delete, with the pointer on one), draw or pick more, and Enter">Edit boundary</button> ${del}</div>`,
        ...(in3d ? [`<div class="poprow">${del}</div>`] : []), draft,
      ],
    };
  }
  const n = countOf(it), p = presetOf(occ, it.preset), furn = kind === 'furn', word = occWord(it, 2);
  // the array each way: held at its start, centre or end (buttons); its number and spacing are on its
  // brackets in the view, to drag or click and type
  const segBtns = (key, list, now, tip) => `<span class="seg mini">${list.map(([v, l, t]) => `<button type="button" data-occ-set="${key}" data-v="${v}" data-id="${it.id}" aria-pressed="${v === now}" title="${esc(t || tip)}">${l}</button>`).join('')}</span>`;
  const arrRow = (ax, w) => {
    const a = it.arr[ax];
    return `<span class="popkv"><span class="tipped" title="Where the array is held ${w} as it changes: its number and spacing are on its bracket in the view (drag them, or click and type).">${w[0].toUpperCase() + w.slice(1)}</span><span class="popv">${segBtns(`${ax}.just`, [['start', 'Start', `Held at its start ${w}`], ['centre', 'Centre', `Held at its middle ${w}`], ['end', 'End', `Held at its end ${w}`]], a.just)}</span></span>`;
  };

  // its preset, sizes, wattage and seats are the library's (the sidebar beside it); here only the
  // array's own: its set out, justification, boundary and buffer
  const bound = { rect: 'Rectangle', ellipse: 'Ellipse', poly: 'Outline', region: 'Outline' }[it.confine?.shape?.kind] || (it.confine?.zones?.length ? esc(it.confine.zones.join(', ')) : 'Its box');
  // one placed alone: an Array switch; its set out, justification and boundary once it is an array
  const single = !(it.box.bw || it.box.bh);
  const rows = in3d ? [occOpenPlanRow(name)] : [
    `<span class="popkv"><span class="tipped" title="Make it an array of ${word} (three along at the preset's spacing to start, to drag out or renumber on its brackets), or one alone again">Array</span><span class="popv"><button type="button" class="pbtn" data-occ-act="array" data-name="${kind}:${it.id}" aria-pressed="${!single}">${single ? 'Off' : 'On'}</button></span></span>`,
  ];
  if (!single && !in3d) rows.push(
    `<span class="popkv"><span class="tipped" title="Set out both ways by Number (the count kept, spread over the boundary as it changes) or by Spacing (the spacing kept: as many as fit). Switching keeps the layout: the count becomes the number, the spacing the spacing.">Set out</span><span class="popv">${segBtns('by', [['number', 'Number'], ['spacing', 'Spacing']], it.arr.x.by, 'Set out both ways by this')}</span></span>`,
    arrRow('x', 'along'), arrRow('y', 'across'),
    `<span class="popkv"><span class="tipped" title="The boundary the array fills: laid along its main direction, as many ${word} as fit both ways at its spacing or number, those over its edge or within the buffer of it left out. Selected, its grips change it in the view; Edit boundary draws it again from its lines (delete some, draw or pick more).">Boundary</span><span class="popv">${bound} <button type="button" class="pbtn" data-occ-act="editab" data-name="${kind}:${it.id}" title="Draw its boundary, or again from its lines: Delete takes off the line under the pointer, draw or pick more, or take zones; Enter keeps it (the array laid along it again), Esc turns to selecting lines, Esc again leaves it as it was">Edit boundary</button></span></span>`,
    ...(it.confine ? [`<span class="popkv"><span class="tipped" title="How far in from the boundary each ${furn ? 'piece (with its chairs)' : 'fitting'} must lie to be kept: drag the figure left or right, or type it.">Buffer</span><span class="popv"><input class="popnum short scrubnum" data-occ="buffer" data-id="${it.id}" data-min="0" data-max="3000" data-per="10" value="${Math.round((it.buffer || 0) * 1000)}" title="Drag left or right, or type (mm)"> mm</span></span>`] : []),
  );
  if (furn && p) rows.push(`<span class="popkv"><span class="tipped" title="${esc(`What those at it are doing, for the heat and CO2 each gives (metabolic rates from ASHRAE 55): its library item's, ${p.name}, so every array of it follows. For another activity, Save as new in the library (a copy for this one alone)`)}">Activity</span><span class="popv"><select class="popsel" data-occ="p.activity" data-id="${it.id}">${actOpts(actOf(it))}</select> <span class="tipped" title="Each person's heat at this activity (EnergyPlus's activity level)">${fmt(wattsOf(actOf(it)), 0)} W each</span></span></span>`);
  if (furn) rows.push(...occZoneRows(it, in3d), ...(in3d ? [] : [`<span class="popkv"><span class="tipped" title="Who sits where: the order its places fill in. Another number, another order (the same number always gives the same one); its copies (a configuration opened again) keep it">Seed</span><span class="popv">${num('seed', it.seed ?? it.id, '', 'Seed')} <button type="button" class="pbtn" data-occ-act="reshuffle" data-id="${it.id}" title="Another seed, at random">Shuffle</button></span></span>`]));
  else {
    if (!in3d) rows.push(occZoneRows(it, in3d)[0]); // its zone (its On order below)
    const pr = it.priority ?? 1, n = Math.max(3, occ.lights.filter((L) => L.z === it.z).length, pr);
    const oTip = "On order among the lights in its zone: 1 comes on first, the next order only once it is fully on. With the zone's Dimming on, an order's arrays dim together; off, their fittings switch on one by one.";
    rows.push(`<span class="popkv"><span class="tipped" title="${esc(oTip)}">On order</span><span class="popv"><select class="popsel" data-occ="priority" data-id="${it.id}" title="${esc(oTip)}">${Array.from({ length: n }, (_, i) => `<option value="${i + 1}"${i + 1 === pr ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></span></span>`);
  }
  rows.push(
    furn ? `<span>${n} ${occWord(it, n)} | ${n * seatsOf(it).length} seat${n * seatsOf(it).length === 1 ? '' : 's'}</span>` : `<span>${n} fitting${n === 1 ? '' : 's'} | ${fmt(it.watts * n, 0)} W in all</span>`,
    ...occItemZones(it),
    in3d ? `<div class="poprow">${del}</div>` : `<div class="poprow"><button type="button" class="pbtn" data-occ-act="dims" data-name="${kind}:${it.id}" aria-pressed="${occDims === `${kind}:${it.id}`}" title="Its sizes in the plan: grips on one ${furn ? 'piece' : 'fitting'}'s edges to drag, its figures to click and type (the preset's sizes, so every ${furn ? 'piece' : 'light'} made from it follows). Esc ends it.">Edit in view</button> ${del}</div>`, draft,
  );
  return { title: `${furn ? 'Furniture' : 'Light'} | ${esc(p?.name || it.type)}${n > 1 ? ` × ${n}` : ''}`, rows };
}
// A zone's people and lights as drawn, in its info.
// Each zone's measured loads: what is drawn within its floor (occupancy.js measuredOf).
const occMeasuredNow = () => measuredOf(occ, occPlacesNow(), (z) => floorsAt(model, z));
// A zone's people and lights, each a figure in a box. People: those expected now (the schedule's
// fraction times Typical, towards Max above 1) and the places drawn (seats and crowds' places), coloured
// by the one against the other as the calendar's places. Lights: those expected now, the fittings drawn
// (coloured alike) and what EnergyPlus is given. One block per load, for a pop-up.
// the most a schedule gives on the day of the hour shown (its profile's peak), or v without one
function dayPeak(sched, v) {
  const vals = sched ? scheduleValues(sched) : null, d0 = occHour - (occHour % 24);
  if (!vals) return v;
  let m = 0;
  for (let h = d0; h < d0 + 24; h++) m = Math.max(m, vals[h] ?? 0);
  return m;
}
function occBudget(zone, m = occMeasuredNow()[zone]) {
  const out = [], tp = occTargetPeople(zone), tl = occTargetLights(zone);
  const box = (cap, fig, unit = '', sub = '', cls = '', tip = '') => `<span class="bbox${cls}"${tip ? ` title="${esc(tip)}"` : ''}><span class="bcap">${cap}</span><span class="bfig">${fig}${unit ? `<small> ${unit}</small>` : ''}</span>${sub ? `<span class="bsub">${sub}</span>` : ''}</span>`;
  // a box coloured by expected against drawn (r: their ratio), as the calendar's places
  const ratioBox = (cap, fig, unit, sub, r, tip) => {
    const b = box(cap, fig, unit, sub, r == null ? ' bmuted' : ' bratio', tip);
    return r == null || !(r > 0) ? b : b.replace('<span class="bbox bratio"', `<span class="bbox bratio" style="--bcol:${kcalRatioCol(r)}"`);
  };
  const line = (word, boxes, tip = '') => `<div class="budget"${tip ? ` title="${esc(tip)}"` : ''}><span class="bword">${word}</span>${boxes}</div>`;
  if (tp != null) {
    const places = m?.people || 0, mx = occMaxPeople(zone), v = occFraction(zone), now = occPeopleAt(zone, v, places) ?? 0;
    const pr = occPresentNow().zones[zone], unplaced = pr?.unplaced || 0, stand = places - (m?.seats || 0), short = places ? Math.max(0, (occPeopleWanted(zone, v) ?? 0) - now) : 0;
    const chosen = mx ?? tp, over = places - chosen >= 0.5;
    const want = occPeopleWanted(zone, v) ?? now, typ = Math.min(tp, chosen);
    // places are drawn for the most the day's calendar (or event) expects, not the hour's: steady through the day
    const peakV = dayPeak(model.zones[zone]?.people?.schedule, v), peak = occPeopleWanted(zone, peakV) ?? want, empty = Math.max(0, places - now);
    const warn = short > 0.05 ? `<br><span class="warn">${fmt(short, 1)} more than places</span>` : unplaced ? `<br><span class="warn">${unplaced} not placed</span>` : '';
    out.push(line('People',
      box('Expected now', fmt(want, 1), '', `${fmt(v, 2)} (now) × ${fmt(typ, 1)} (typical)${v > 1 && mx != null ? `, max ${fmt(chosen, 0)}` : ''}${warn}`, short > 0.05 || unplaced ? ' bwarn' : '', `The people expected at the hour shown: the schedule's fraction now times Typical (${fmt(typ, 1)}, 1.0 on the schedule), towards Max (${fmt(chosen, 0)}, 2.0) above 1; ${fmt(now, 1)} of them placed in the places drawn`)
      + ratioBox('Places', String(places), '', places ? `${m.seats} seated${stand ? `, ${stand} standing` : ''} | ${fmt(peak, 1)} most today${empty >= 0.5 ? ` | ${fmt(empty, 0)} empty now` : ''}${over ? ` | <span class="warn">${fmt(places - chosen, 0)} over Max: never filled</span>` : ''}` : 'none drawn', places ? peak / places : null, 'Seats and crowds\' places drawn in the zone, coloured by the most people the day’s calendar or event expects (its profile’s peak × Typical, towards Max) against them: a surplus of places cool, as many people as places in the middle, a deficit warm')));
  }
  if (tl != null) {
    const r = occLightsRec(zone), drawn = m?.lights || 0, full = occLightsFull(zone, drawn), v = occLightsFraction(zone), over = drawn - tl, mine = r.asDrawn && drawn > 0;
    const now = mine && !r.dim ? occLightsNow().zones[zone]?.on ?? full * v : full * v, peakL = tl * dayPeak(model.zones[zone]?.lights?.schedule, v);
    out.push(line('Lights',
      box('Expected now', fmt(now, 0), 'W', `${fmt(v, 2)} (now) × ${fmt(mine ? full : tl, 0)} W (typical)`, '', `The lighting at the hour shown: the schedule's fraction now times Typical (${fmt(tl, 0)} W: the space use's lighting power per m² × the floor area${mine ? `; as drawn, ${fmt(full, 0)} W` : ''}), what EnergyPlus is given then; the fittings drawn come on in on order`)
      + ratioBox('Drawn', fmt(drawn, 0), 'W', drawn ? `${m.fittings} fitting${m.fittings === 1 ? '' : 's'}${over > 0.5 ? ` | <span class="warn">${fmt(over, 0)} W over Typical: stays off</span>` : ''} | ${fmt(peakL, 0)} W most today` : 'none drawn', drawn ? peakL / drawn : null, 'The fittings drawn within the zone, coloured by the most lighting the day\'s calendar expects (its profile\'s peak × Typical) against them (as Places): more fittings than needed cool, as much as they give in the middle, short of it warm. Over Typical: the last in on order stay off')
      + box('EnergyPlus', mine ? fmt(full, 0) : fmt(tl, 0), 'W', mine ? `as drawn | ${r.dim ? 'dimming' : 'whole fittings'}` : 'typical (As drawn off)', mine ? '' : ' bmuted', 'What EnergyPlus is given as 1.0 on the schedule: Typical, or with As drawn the fittings drawn (no more than Typical)')));
  }
  // one legend for the boxes coloured
  if (out.some((x) => x.includes('bratio'))) out.push(`<div class="blegend" title="Places and fittings drawn against the most the day's calendar or event expects: more than needed at the cool end (half of them used), as many as needed in the middle, short at the warm end (twice as many needed)">Drawn against today's most: surplus <i style="background:${rampCss('coolwarm')}"></i> deficit</div>`);
  return out;
}
// The zones a light, piece or crowd stands in, with each one's budget (its pop-up).
function occItemZones(it) {
  const zones = new Set();
  if (occKind(it) === 'crowd') for (const p of peopleOf(it).people) zones.add(p.zone);
  else { const fl = floorsAt(model, it.z); for (const q of fittings(it)) { const z = fl.find((f) => insidePoly(f.poly, q))?.zone; if (z) zones.add(z); } }
  const m = occMeasuredNow();
  return [...zones].filter(Boolean).flatMap((z) => [`<b class="popsub" title="The zone it stands in: its target, what is drawn in it, and what remains">${esc(z)}</b>`, ...occBudget(z, m[z])]);
}
let occLive = null; // the state when a slide (a scrubbed number, the spread) began: its undo step's start
function occSetting(e) {
  const t = e.target, key = t.dataset?.occ;
  if (!key) return;
  const id = Number(t.dataset.id), it = [...occ.crowds, ...occ.lights, ...occ.furniture].find((x) => x.id === id);
  if (!it) return;
  const v = t.tagName === 'SELECT' ? t.value : t.type === 'checkbox' ? t.checked : Number(String(t.value).replace(',', '.'));
  if (t.tagName !== 'SELECT' && t.type !== 'checkbox' && !Number.isFinite(v)) return;
  const apply = () => {
    if (key === 'count') it.count = Math.max(1, Math.min(500, Math.round(v)));
    else if (key === 'fill') { if (v) { it.fill = true; it.count = occFillCount(it).n; } else { delete it.fill; it.count = Math.max(1, it.count); } }
    else if (key === 'seed') it.seed = Math.max(0, Math.round(v));
    else if (key === 'buffer') it.buffer = Math.max(0, v / 1000);
    else if (key === 'spacing') it.spacing = Math.max(0.3, v / 1000);
    else if (key === 'posture' || key === 'activity') it[key] = v;
    else if (key === 'zone') { if (v) it.zone = v; else delete it.zone; }
    else if (key === 'priority') it.priority = Math.max(1, Math.round(Number(v)));
    else if (key === 'preset') { const p = presetOf(occ, v); if (p) applyPreset(it, p); }
    else if (key.startsWith('p.')) {
      // the preset's own figure: everything made from it follows
      const p = presetOf(occ, it.preset), k = key.slice(2);
      if (p && k === 'activity') { if (ACTIVITIES[v]) setPreset(occ, p, k, v); }
      else if (p) setPreset(occ, p, k, ['w', 'd', 'h'].includes(k) ? Math.max(0.05, Number(v) / 1000) : k === 'seats' || k === 'sides' ? Math.max(0, Math.round(Number(v))) : Math.max(0, Number(v)));
    }
    else if (/^[xy]\.(n|sp)$/.test(key)) occSetFigure(it, key[0], key.slice(2), v);
    else if (key === 'by') occSetBy(it, v); else if (/^[xy]\.just$/.test(key)) it.arr[key[0]] = { ...it.arr[key[0]], just: v };
  };
  const what = key === 'zone' ? `${{ crowd: 'people', light: 'light', furn: 'furniture' }[occKind(it)]} moved to zone ${v || 'none'}` : key === 'priority' ? `${occKind(it) === 'light' ? 'on order' : 'fill priority'} ${v}` : `${{ crowd: 'people', light: 'light', furn: 'furniture' }[occKind(it)]} changed`;
  // an array's own figures may not make it overlap another (a preset's figures change many: not held)
  const held = () => (key.startsWith('p.') || key === 'preset' ? apply() : occCapped(it, apply, /^[xy]\.n$/.test(key) ? key[0] : null));
  if (e.type === 'input' && (t.dataset.scrubbing || t.type === 'range')) { occLive ||= occClone(occ); held(); occCache.delete(it.id); occDraw(); return; }
  if (e.type !== 'change') return;
  const from = occLive;
  occLive = null;
  occCommit(what, held, from);
  showInfo(current());
}
$('info').addEventListener('change', occSetting);
$('info').addEventListener('input', occSetting);
// A zone's occupancy schedule edited in its pop-up (schededit.js), under its picker: edits are undo
// steps of the model.
for (const host of [$('info'), $('massing')]) host.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act="sched-open"]');
  if (!b) return;
  schedOpen = b.dataset.kind;
  showInfo(current()); massingUI.render();
});
function occScheduleMount(box) {
  const el = box.querySelector('.schedinline'), zone = el?.dataset.schedZone, kind = el?.dataset.kind || 'occ';
  if (!el || !model?.zones[zone]) return;
  const s = zoneSettings(model.epjson, zone), key = { occ: 'peopleSchedule', lights: 'lightsSchedule', equip: 'equipmentSchedule' }[kind], name = kind === 'act' ? occActRec(zone)?.schedule || (model.epjson['Schedule:Year']?.[ACT_ALLDAY] ? ACT_ALLDAY : null) : s[key];
  if (!name) return;
  // what each hour's fraction gives: people, or watts of lighting or equipment (at the target, and as drawn)
  const counts = {
    occ: () => ({ typical: occTargetPeople(zone), max: occMaxPeople(zone), people: (v) => occPeopleAt(zone, v), top: SCHED_TOP }),
    lights: () => ({ target: occLightsFull(zone, occMeasuredNow()[zone]?.lights || 0), measured: 0, unit: 'W' }),
    act: () => { const r = occActRec(zone), w = r ? [r.min, r.typ, r.max].map((k) => wattsOf(ACTIVITIES[k] ? k : r.typ)) : [0, 0, 0]; return { top: SCHED_TOP, head: 'W/person', at: (v, axis) => `${Math.round(activityAt(w, v))} W${axis ? (v === 0 ? ' min' : v === 1 ? ' typical' : v === SCHED_TOP ? ' max' : '') : ' per person'}` }; },
    equip: () => { const e = zoneSettings(model.epjson, zone).equipmentPerArea; return { target: e == null ? null : e * model.zones[zone].floorArea.value, measured: 0, unit: 'W' }; },
  }[kind];
  mountScheduleEditor(el, {
    epjson: () => model.epjson, zone, name, now: Number(el.dataset.now), day: Number(el.dataset.day), bar: box.querySelector('.schedtop .schedbtns'),
    label: { occ: 'occupancy', lights: 'lighting', equip: 'equipment', act: 'activity' }[kind],
    counts,
    commit: (fn, what) => { if (applyEdit((tx) => fn(tx), what)) { showInfo(current()); occDraw(); } },
    freeName: (types, n) => freeEpName(model.epjson, types, n),
    setZoneSchedule: (tx, n) => (kind === 'act' ? void (tx.get(ACTIVITY_TYPE, zone, true).schedule = n) : setZoneSetting(tx, zone, key, n)),
  });
}
$('info').addEventListener('click', (e) => {
  // a set out or justification button: as a choice made in a list
  const sb = e.target.closest('[data-occ-set]');
  if (sb) { occSetting({ type: 'change', target: { dataset: { occ: sb.dataset.occSet, id: sb.dataset.id }, tagName: 'SELECT', value: sb.dataset.v } }); return; }
  const b = e.target.closest('[data-occ-act]');
  if (!b) return;
  const id = Number(b.dataset.id);
  if (b.dataset.occAct === 'reshuffle') { const c = [...occ.crowds, ...occ.furniture].find((x) => x.id === id); if (c) occCommit(occKind(c) === 'crowd' ? 'people shuffled' : 'seats shuffled', () => { c.seed = Math.floor(Math.random() * 1e6); }); showInfo(current()); }
  if (b.dataset.occAct === 'del') occDelete(`${b.dataset.kind}:${id}`);
  if (b.dataset.occAct === 'editab') occEditArrayBoundary(b.dataset.name);
  if (b.dataset.occAct === 'pickzone') occZonePickStart(occZonePick?.name === b.dataset.name ? null : b.dataset.name);
  if (b.dataset.occAct === 'array') {
    // one alone made an array (three along at its spacing, held at its middle), or an array one alone again
    const it = occFind(b.dataset.name);
    if (!it) return;
    const on = !(it.box.bw || it.box.bh);
    occCommit(on ? 'made an array' : 'made one alone', () => occCapped(it, () => {
      if (on) occMakeArray(it, 3);
      else { it.box = { ...it.box, bw: 0, bh: 0 }; delete it.confine; }
    }));
    showInfo(current());
  }
  if (b.dataset.occAct === 'editb') occEditBoundary(id);
  if (b.dataset.occAct === 'openplan') occOpenPlan(b.dataset.name);
  if (b.dataset.occAct === 'dims') { occDims = occDims === b.dataset.name ? null : b.dataset.name; occDraw(); showInfo(current()); }
});
function occDelete(name) {
  const [k, i] = name.split(':'), id = Number(i);
  occCommit({ crowd: 'people deleted', light: 'light deleted', furn: 'furniture deleted' }[k], () => {
    if (k === 'crowd') occ.crowds = occ.crowds.filter((x) => x.id !== id);
    else if (k === 'furn') occ.furniture = occ.furniture.filter((x) => x.id !== id);
    else occ.lights = occ.lights.filter((x) => x.id !== id);
  });
  occCache.delete(id);
  selectNames([]);
  showInfo(null);
  occDraw();
}
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, select, textarea')) return;
  if (occDims && e.key === 'Escape' && !tools.tool) { e.preventDefault(); e.stopImmediatePropagation(); occDims = null; occDraw(); showInfo(current()); return; }
  if (occPaste && (e.key === 'Escape' || e.key === 'Enter')) { e.preventDefault(); e.stopImmediatePropagation(); if (e.key === 'Enter') occPasteInPlace(); else occPasteStop(); return; }
  const ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && e.key.toLowerCase() === 'c' && occSelected().length) { if (occCopy()) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
  if (ctrl && e.key.toLowerCase() === 'v' && occClip) { if (occPasteStart()) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
  if (e.key === 'Delete' && occFind(selected) && !tools.tool) { e.preventDefault(); e.stopImmediatePropagation(); occDelete(selected); }
}, true);

// Test hooks (window.__seep), on this computer's server only: see devhooks.js
installDevHooks({ tools, view, ws, undoStack, undo, redo, get model() { return model; }, get massing() { return massing; }, get occ() { return occ; }, occLib, occView, openings: { types: OPEN_TYPES, typeSet, amountSet, get net() { return net; }, get open() { return airflow?.conditions?.open; } }, selected: () => selected, selection: () => selection, select: (names) => selectNames(names) });

// ----- the calendar's events -----
$('kf-prev').addEventListener('click', () => kfJump(-1));
$('kf-next').addEventListener('click', () => kfJump(1));
$('kcal-dd').addEventListener('toggle', () => { kcal.day = null; kcalRender(); });
// An event's bar clicked: the zones keyframed over it (the zones selected that follow its schedule, else
// the one zone that does): to a configuration of theirs, or to what they hold now, from its first day,
// and back to what held before it the day after it ends. The keyframes stay tied to the event: changed
// in the schedule, they follow; dragged by hand, they are let go.
function kcalEventMenu(ev, i, x, y) {
  document.querySelector('.kevmenu')?.remove();
  const sel = cfgFocusZones().filter((z) => ev.zones.includes(z)), zs = sel.length ? sel : ev.zones.length === 1 ? ev.zones : [];
  const a = (ev.runs[i] || ev.runs[0])[0];
  const back = (z) => { const k = keyAt(occ, z, a * 24 - 1); return k && !(k.tie && k.tie.s === ev.s && k.tie.r === ev.r) ? (k.items ? { items: k.items } : { cfg: k.cfg }) : null; };
  const now = (z) => { const st = configStatus(occ, z, cfgZoneOf); return st.id != null && !st.changed ? { cfg: st.id } : { items: zoneItems(occ, z, cfgZoneOf) }; };
  const head = `<div class="kevhd">${esc(ev.name)}<span class="muted"> | ${esc(ev.runs.map(kcalRunWords).join(', '))}</span></div>`;
  let items = '';
  if (!zs.length) items = `<button type="button" disabled title="${esc(`${ev.zones.join(', ')} follow this schedule`)}">Select the zones to keyframe over it</button>`;
  else {
    const noBack = zs.filter((z) => !back(z)), who = zs.length === 1 ? zs[0] : `the ${zs.length} zones`;
    const tipBack = noBack.length ? ` No keyframe before it to go back to for ${noBack.join(', ')}: the layout given holds on after it (keyframe the usual one first)` : ' Back to the layout before it the day after it ends';
    items += `<button type="button" data-kev="now" title="${esc(`${who} keyframed over ${ev.name} to what ${zs.length === 1 ? 'it holds' : 'each holds'} now.${tipBack}`)}">◆ ${esc(who)} as ${zs.length === 1 ? 'it is' : 'they are'} now</button>`;
    if (zs.length === 1) for (const c of (occ.configs || []).filter((q) => q.zone === zs[0])) items += `<button type="button" data-kev="cfg" data-id="${c.id}" title="${esc(`${zs[0]} keyframed to ${c.name} over ${ev.name}.${tipBack}`)}">◆ ${esc(c.name)}</button>`;
  }
  const m = document.createElement('div');
  m.className = 'olmenu kevmenu';
  m.innerHTML = head + items;
  m.style.left = `${Math.min(x, innerWidth - 220)}px`; m.style.top = `${y + 6}px`;
  document.body.appendChild(m);
  const close = () => { m.remove(); removeEventListener('pointerdown', off, true); removeEventListener('keydown', esc1, true); };
  const off = (e) => { if (!m.contains(e.target)) close(); };
  const esc1 = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  addEventListener('pointerdown', off, true); addEventListener('keydown', esc1, true);
  m.addEventListener('click', (e) => {
    const b = e.target.closest('[data-kev]');
    if (!b || b.disabled) return;
    close();
    const to = (z) => (b.dataset.kev === 'cfg' ? { cfg: Number(b.dataset.id) } : now(z));
    occCommit(`${zs.length === 1 ? zs[0] : `${zs.length} zones`} keyframed over ${ev.name}`, () => { for (const z of zs) keyOverEvent(occ, z, ev.s, ev.r, ev.runs, to(z), back(z)); followKeys(nowH(), true); });
    kcalRender();
  });
}
// the keyframes of the zones shown at the hours picked
const kcalPicked = () => kfShownKeys().filter((k) => kcal.sel.has(k.h));
function kcalDelete() {
  const ks = kcalPicked();
  if (!ks.length) return;
  occCommit(`${ks.length} keyframe${ks.length === 1 ? '' : 's'} taken out`, () => { for (const k of ks) deleteKey(occ, k.id); followKeys(nowH(), true); });
  kcal.sel = new Set();
  kcalRender();
}
$('kcal').addEventListener('change', (e) => {
  const k = e.target.dataset?.kfLay;
  if (!k) return;
  kfLay[k] = e.target.checked;
  localStorage.setItem(`nvv.kcal.key${k}`, kfLay[k] ? '1' : '0');
  const d = e.target.closest('details'); kcalFoot(); $('kcal').querySelector('details.kflay')?.setAttribute('open', ''); void d;
});
$('kcal').addEventListener('click', (e) => {
  const ev = e.target.closest('.kev');
  if (ev) { const [n, i] = ev.dataset.ev.split('.').map(Number); if (kcal.evs?.[n]) kcalEventMenu(kcal.evs[n], i, e.clientX, e.clientY); return; }
  const b = e.target.closest('[data-kc]');
  if (!b) return;
  const act = b.dataset.kc;
  if (act === 'tog') { const t = b.dataset.t; kcalOpt[t] = !kcalOpt[t]; localStorage.setItem(`nvv.kcal.${t}`, kcalOpt[t] ? '1' : '0'); kcalRender(); return; }
  if (act === 'mode') { kcal.mode = b.dataset.m; kcalRender(); }
  if (act === 'page') {
    const d = kcal.day ?? Math.floor(nowH() / 24) + 1, dir = Number(b.dataset.dir);
    if (kcal.mode === 'week') kcal.day = d + 7 * dir;
    else if (kcal.mode === 'month') { const m = Math.max(0, Math.min(11, dateOf(Math.max(1, Math.min(365, d))).month - 1 + dir)); kcal.day = MSTART[m]; }
    kcal.day = Math.max(1, Math.min(365, kcal.day ?? d));
    kcalRender();
  }
  if (act === 'del') kcalDelete();
  if (act === 'key-sel') kfSelected();
  if (act === 'key-all') kfAll();
});
const kcalSvgPt = (svg, e) => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
$('kcal').addEventListener('pointerdown', (e) => {
  const svg = e.target.closest('svg.kcsvg');
  if (!svg || e.button !== 0) return;
  e.preventDefault();
  $('kcal').focus({ preventScroll: true });
  const m = e.target.closest('.kmark'), add = e.shiftKey, sub = e.ctrlKey || e.metaKey;
  try { svg.setPointerCapture(e.pointerId); } catch { /* (a pointer already gone) */ }
  if (m) {
    const hs = m.dataset.hs.split(',').map(Number);
    if (sub) { for (const h of hs) kcal.sel.delete(h); kcalFoot(); return; }
    if (add) for (const h of hs) kcal.sel.add(h);
    else if (!hs.every((h) => kcal.sel.has(h))) kcal.sel = new Set(hs);
    kcalFoot();
    kcal.drag = { h: hs[0], x: e.clientX, y: e.clientY, moved: false };
    return;
  }
  // a box over the marks: they picked (Shift: added, Ctrl: taken out)
  kcal.box = { p: kcalSvgPt(svg, e), mode: sub ? 'sub' : add ? 'add' : 'set', moved: false };
});
$('kcal').addEventListener('pointermove', (e) => {
  const svg = $('kcal').querySelector('svg.kcsvg');
  if (!svg) return;
  const D = kcal.drag, B = kcal.box;
  if (D) {
    if (Math.hypot(e.clientX - D.x, e.clientY - D.y) > 3) D.moved = true;
    const c = D.moved && kcalCell(svg, e), hl = svg.querySelector('#kc-hl'), [x, y, w, h] = c ? c.rect : [-99, -99, 0, 0];
    hl.setAttribute('x', x); hl.setAttribute('y', y); hl.setAttribute('width', w); hl.setAttribute('height', h);
    svg.style.cursor = D.moved ? (e.altKey ? 'copy' : 'grabbing') : '';
  }
  if (B) {
    const q = kcalSvgPt(svg, e), r = svg.querySelector('#kc-box');
    if (Math.hypot(q[0] - B.p[0], q[1] - B.p[1]) > 3) B.moved = true;
    r.setAttribute('x', Math.min(q[0], B.p[0])); r.setAttribute('y', Math.min(q[1], B.p[1])); r.setAttribute('width', Math.abs(q[0] - B.p[0])); r.setAttribute('height', Math.abs(q[1] - B.p[1]));
  }
});
$('kcal').addEventListener('pointerup', (e) => {
  const svg = $('kcal').querySelector('svg.kcsvg'), D = kcal.drag, B = kcal.box;
  kcal.drag = null; kcal.box = null;
  if (!svg) return;
  svg.style.cursor = '';
  if (B) {
    const q = kcalSvgPt(svg, e), [x0, x1] = [Math.min(q[0], B.p[0]), Math.max(q[0], B.p[0])], [y0, y1] = [Math.min(q[1], B.p[1]), Math.max(q[1], B.p[1])];
    const inBox = B.moved ? kcal.marks.filter((m) => m.x >= x0 && m.x <= x1 && m.y >= y0 && m.y <= y1).flatMap((m) => m.hs) : [];
    if (B.mode === 'set') kcal.sel = new Set(inBox);
    else for (const h of inBox) { if (B.mode === 'add') kcal.sel.add(h); else kcal.sel.delete(h); }
    const r = svg.querySelector('#kc-box'); r.setAttribute('width', 0); r.setAttribute('height', 0);
    kcalFoot();
    return;
  }
  if (!D || !D.moved) return;
  const c = kcalCell(svg, e);
  if (!c) { kcalRender(); return; }
  // how far: in a week to the hour; in a month or the year by whole days (each keeps its hour)
  const dh = c.hr != null ? (c.d - 1) * 24 + c.hr - D.h : (c.d - 1 - Math.floor(D.h / 24)) * 24, ks = kcalPicked(), copy = e.altKey;
  if (!dh || !ks.length) { kcalRender(); return; }
  occCommit(`${ks.length} keyframe${ks.length === 1 ? '' : 's'} ${copy ? 'copied' : 'moved'} to ${kfWhen(Math.max(0, Math.min(8759, D.h + dh)))}${ks.length > 1 ? '…' : ''}`, () => { shiftKeys(occ, ks.map((k) => k.id), dh, copy); followKeys(nowH(), true); });
  kcal.sel = new Set([...new Set(ks.map((k) => k.h))].map((h) => Math.max(0, Math.min(8759, h + dh))));
  kcalRender();
});
// The wheel over the calendar: the date moved by an hour (a week), a day (a month) or a month (the
// year; the same day, or its last), the page following it into the next week or month
let kcalWheelAcc = 0;
$('kcal').addEventListener('wheel', (e) => {
  if (!model || !e.target.closest('svg.kcsvg')) return;
  e.preventDefault();
  kcalWheelAcc += e.deltaY;
  if (Math.abs(kcalWheelAcc) < 50) return; // (a touchpad's small steps added up)
  const dir = Math.sign(kcalWheelAcc);
  kcalWheelAcc = 0;
  if (play) setPlaying(false);
  const H = nowH();
  if (kcal.mode === 'week') { kfGo(Math.max(0, Math.min(8759, H + dir))); return; }
  let d = Math.floor(H / 24) + 1;
  if (kcal.mode === 'month') d += dir;
  else { const m = Math.max(0, Math.min(11, dateOf(d).month - 1 + dir)); d = MSTART[m] + Math.min(dateOf(d).day, MDAYS[m]) - 1; }
  kcal.day = null;
  $('day').value = Math.max(1, Math.min(365, d));
  $('day').dispatchEvent(new Event('input', { bubbles: true }));
}, { passive: false });
$('kcal').addEventListener('dblclick', (e) => {
  const m = e.target.closest('.kmark'), svg = e.target.closest('svg.kcsvg');
  if (!svg) return;
  if (m) { kfGo(Number(m.dataset.hs.split(',')[0])); return; }
  const c = kcalCell(svg, e);
  if (c) kfGo((c.d - 1) * 24 + (c.hr ?? nowH() % 24));
});
// Delete with keyframes picked in the calendar: taken out; Ctrl+A: all of them picked
$('kcal').addEventListener('keydown', (e) => {
  if ((e.key === 'Delete' || e.key === 'Backspace') && kcal.sel.size) { e.preventDefault(); e.stopPropagation(); kcalDelete(); }
  if (e.key.toLowerCase() === 'a' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); kcal.sel = new Set(kfShownKeys().map((k) => k.h)); kcalFoot(); }
});
