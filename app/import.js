import * as THREE from 'three';
import { importEpJSON, MODEL_VERSION } from '../src/model/import-epjson.js';
import { exportEpJSON, serializeEpJSON } from '../src/model/export-epjson.js';
import { frameOf, askNumber } from './sections.js';
import { View3D, fade, TYPE_COLORS, PROBLEM, OPEN_WINDOW, zoneColor, pressureColor, NO_PRESSURE, co2Color, CO2_SCALE, peopleColor } from './view3d.js';
import { footprintAxis, toAirflowNetwork, freshAirTargets, isToilet } from '../src/model/airflow-network.js';
import { outdoorAirByZone, requiredOutdoorAir } from '../src/solver/freshair.js';
import { newOccupancy, scatter, floorsAt, fittings, ACTIVITIES, wattsOf, heatByZone, outline, centreOf, moveShape, turnShape, insidePoly, polyArea, layoutAxis, anchorOf, justSign, countOf, loopsOf, insideShape, shapeArea, kept, linesOf, insetLoops, boxIn, layerOf, overlapCount, placesOf, presentOf, measuredOf, weldPolys, rng, presetOf, applyPreset, setPreset, duplicatePreset, seatsOf, setFloorsOf, footprintOf } from '../src/model/occupancy.js';
import { ObjLibrary } from './objlib.js';
import { mountScheduleEditor, refreshScheduleEditor } from './schededit.js';
import { landFluid } from './landfluid.js';
import { loadSchedules } from '../src/model/schedrules.js';
import { SETS, prototypeSchedules, findPrototype, prototypeName, prototypeNote, addPrototype } from '../src/model/prototypes.js';
import { ASHRAE_62_1, VBBL_2025, ashraePeople, vbblPeople, USE_TYPE, AIR_TYPE } from '../src/model/occupancies.js';
import { importHelp } from './importhelp.js';
import { applyMeasured } from '../src/model/loads.js';
import { OccupancyView } from './occupancy3d.js';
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
import { pushSurface, addZoneTo, splitZone, moveCorner, moveLevels, zonesCrossed, mergeZonesIn, mergeSurfacesIn } from '../src/model/editgeo.js';
import { ImportedHandles3D } from './impedit.js';
import { ASSEMBLY_SETS, CLASS_KEY, TYPICAL_ASSEMBLIES, addTypicalAssembly } from '../src/model/assemblies.js';
import { pathOf, pathCurve, pathOpenings, setPathSmooth, deletePath, applyPath, releasePathOpening, isPathOpening } from '../src/model/airpath.js';
import { readZoneResultsStream, mergeResults, zoneAtTime, windowAtTime, ventShare, surfaceAtTime, surfaceHeatAtTime, resultsTiming } from '../src/model/results.js';
import { SASH_TYPES, sashAngle, freeFraction } from '../src/model/sash.js';
import { daylightSavingDays, hourlyValues, weekdayOn } from '../src/model/schedules.js';
import { unitNormal } from '../src/model/geometry.js';
import { constructionProperties } from '../src/model/constructions.js';
import {
  edit, windowRect, rectProblem, clampRect, setWindowRect, setSurfaceConstruction, copyConstruction, setLayer, addLayer, removeLayer,
  moveLayer, layersOf, baseConstruction, materialType, setZoneSetting, zoneSettings, schedulesOfType, MATERIAL_FIELDS, MATERIAL_KINDS, freeName as freeEpName,
  setMaterialField, newMaterial, newConstruction, rename, removeMaterial, removeConstruction, materialUses, constructionUses,
} from '../src/model/edit.js';
import { HoverPick } from './hover.js';
import { WindowEditor } from './winedit.js';
import { WallEnds3D } from './wallends.js';
import { RoofGrips3D } from './roofgrips.js';
import { RAMPS, rampAt, rampCss, UNITS, niceRange, DEFAULT_RAMP, DEFAULT_RANGE, CAP_DEFAULT } from './ramps.js';
import { openColorPicker } from './colorpick.js';
import { commandLine } from './cmdline.js';
import {
  massing0, massingBlank, massingEpJSON, applyMassing, massingWindow, breakOutWindow, massingGeometry, unitLayout, unitOf, isArray, brokenOf,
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
  const key = JSON.stringify([c.shape, c.count, c.posture, c.seed, c.z, c.buffer]);
  const hit = occCache.get(c.id);
  if (hit && hit.key === key) return hit.r;
  const r = scatter(c, floorsAt(model, c.z));
  occCache.set(c.id, { key, r });
  return r;
}
// Who is shown: each zone's target people (Full), or the share of it its occupancy schedule gives at the
// hour shown (By schedule), in the places drawn (occupancy.js presentOf). occPresent: the keys of the
// places taken.
// The schedule whose editor shows in a zone's pop-up and the Zones window: 'occ', 'lights' or 'equip'.
let schedOpen = 'occ';
let occFill = 'schedule', occHour = 0, occPresent = null, occPresentKey = '';
const occFraction = (zone) => { const z = model?.zones[zone]; return z?.people ? scheduleValues(z.people.schedule)?.[occHour] ?? 1 : 1; };
const occPlacesNow = () => placesOf(occ, peopleOf, (z) => floorsAt(model, z));
// A zone's targets (its settings): people (density x floor area; null without a People object) and
// lighting watts (null without Lights).
const occTargetPeople = (zone) => { const z = model?.zones[zone]; return z?.people?.density?.value != null ? z.people.density.value * z.floorArea.value : null; };
const occTargetLights = (zone) => { const z = model?.zones[zone]; return z?.lights?.powerDensity?.value != null ? z.lights.powerDensity.value * z.floorArea.value : null; };
// Who is present: of the target (Full: all of it; By schedule: its share now), in the places drawn
// (occupancy.js presentOf: seats first, a piece whole before the next, then crowds' places).
const occPresentNow = (all = occPlacesNow()) => presentOf(all, occFill === 'schedule' ? occFraction : () => 1, (z) => { const t = occTargetPeople(z); return t == null ? null : Math.round(t); });
function occFigures(st = occ) {
  if (st !== occ) return [];
  const all = occPlacesNow(), r = occPresentNow(all);
  occPresent = r.keys;
  return all.filter((p) => occPresent.has(p.key));
}
function occDraw() { occView.update(occ, occFigures, selected); occPresentKey = occPresent ? [...occPresent].join() : ''; ws.selection(); }
// the hour shown changed (solveAir): redrawn only when who is present has changed
function occHourNow(hourAt) {
  occHour = hourAt;
  if (occFill !== 'schedule' || !(occ.crowds.length || occ.furniture.length)) return;
  const key = [...occPresentNow().keys].join();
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
// the cuts' particles as dense and as fast as the 3D particles (Layers ▸ Airflow particles)
slices.density = () => air.densityScale ?? 1;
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
  const h = view.hitAt(e);
  if (!h || !model) return [];
  const out = [], front = zoneUnder(e, h);
  const add = (kind, name, label) => { if (name && !out.some((c) => c.kind === kind && c.name === name)) out.push({ kind, name, label }); };
  const zone = (z) => { if (z && model.zones[z]) add('zone', z, `Zone · ${z}`); };
  if (h.kind === 'shading') add('shading', h.item.name, `Shading · ${h.item.name}`);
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
  if (h.kind === 'window') add('window', h.item.name, `Window · ${h.item.zone}`);
  if (h.kind === 'door') add('door', h.item.name, `Door · ${h.item.zone} – ${h.item.partnerZone ?? 'outdoors'}`);
  if (near) add('surface', near.name, `${near.csType} · ${near.zone}`);
  // a roof's surface: the roof itself next (Tab), to edit as a whole
  const rid = near && roofOfSurface(near.name);
  if (rid) add('roof', `roof:${rid}`, `Roof ${rid}`);
  // the zone's floor: its largest piece
  const floor = model.zones[own]?.surfaces.map((n) => model.surfaces[n]).filter((x) => /floor/i.test(x.surfaceType)).sort((a, b) => b.area - a.area)[0];
  if (floor) add('surface', floor.name, `${floor.csType} · ${floor.zone} floor`);
  if (far) { add('surface', far.name, `${far.csType} · ${far.zone}`); zone(far.zone); }
  for (const z of [front, h.item?.zone, h.item?.partnerZone]) zone(z);
  return out;
}
// A candidate's outline: a zone's edges once each; a surface, window or door's own edges.
function edgesOf(c) {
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
const hover = new HoverPick(view, { candidatesAt, edgesOf });
// Pointing at a cut: its room-air cell outlined and the air's values, read from the room air as it is now.
{
  const el = view.renderer.domElement;
  let pending = false, last = null;
  el.addEventListener('pointermove', (e) => {
    last = e;
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      const h = slices.visible && !e.buttons ? view.hitAt(last) : null;
      const behind = h ? h.distance : Infinity; // along the same ray as the probe's (the parallel view's starts at its near plane)
      slices.showProbe(slices.visible && !last.buttons ? slices.probeAt(last, behind) : null, last);
    });
  });
  el.addEventListener('pointerleave', () => slices.showProbe(null));
}
view.offered = (e) => hover.pickFor(e);
// While a plane's or a window's handle is under the pointer, nothing else is offered.
view.busy = (e) => !!(placing || tools.active || view.sections.handleAt(e) || winEdit.handleAt(e) || massEdit.handleAt(e) || sky.handleAt(e));
hover.setEnabled($('show-labels').checked);
$('show-labels').addEventListener('change', (e) => hover.setEnabled(e.target.checked));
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
    document.body.classList.remove('bedit'); // a boundary edited sets it again once its tool is on
    const asked = tool && (tools.asked || tool);
    for (const b of document.querySelectorAll('.mtools [data-tool]')) b.setAttribute('aria-pressed', String(!!asked && b.dataset.tool === asked));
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
for (const b of document.querySelectorAll('#model-tools [data-tool], #create-tools [data-tool], #populate-tools [data-tool]')) {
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
  sky.update({ R, north: model.site.northAxis, doy: Number($('day').value), hour: hourEnding(), weather, limits: ventLimits() });
  if (!play) sky.setTime(Number($('day').value), heldH() - (Number($('day').value) - 1) * 24); // the sun at the minute picked (the hour's middle, not interpolating)
}
$('show-sky').addEventListener('change', (e) => { sky.set({ shown: e.target.checked }); updateSky(); legend(); });
$('show-sun').addEventListener('change', (e) => sky.set({ sunShown: e.target.checked }));
$('sun-shadows').addEventListener('change', (e) => sky.set({ shadows: e.target.checked }));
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
  fade(view.skin, opacity('sun') * opacity('shadows')); fade(view.ground, opacity('sun') * opacity('shadows'));
  fade(view.overlay, opacity('rose'));
  for (const o of view.overlay?.children || []) if (o.isSprite) fade(o, opacity('rose') * opacity('labels-rose')); // the rose's labels
  fade(hover.outline, opacity('labels'));
  hover.layer.style.opacity = String(opacity('labels'));
  hover.tag.style.opacity = String(opacity('labels-preview')); // the name beside what a click would select
  if (levelMarks?.svg) levelMarks.svg.style.opacity = String(opacity('levels'));
}
for (const el of document.querySelectorAll('[id^="op-"]')) el.addEventListener('input', layerOpacity);
// A dropdown menu opened: held within the window, moved in from its right edge and scrolling when it is
// taller (Layers in a short view).
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (!d.matches?.('details.dd') || !d.open) return;
  const m = d.querySelector(':scope > .ddmenu');
  if (!m) return;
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
  if (!any || !model || !rooms || (simulated ? !gridLive : !field)) { slices.hide(); sliceRanges = {}; legend(); return; }
  const wait = 300 - (performance.now() - sliceLast);
  if (!now && wait > 0) { clearTimeout(sliceTimer); sliceTimer = setTimeout(() => drawSlices(true), wait); return; }
  sliceLast = performance.now();
  // points on the cuts are the model's; the grid's own axes may be turned to the building's (frame.js)
  const g = rooms.g, F = g.frame, L = (x, y, z) => toGrid(F, [x, y, z]);
  const fluid = (x, y, z) => { const c = cellAt(g, L(x, y, z)); return c >= 0 && g.zone[c] >= 0; };
  const velocity = simulated ? (x, y, z) => fromGrid(F, grid.velocityAt(L(x, y, z)))
    : (x, y, z) => { const c = cellAt(g, L(x, y, z)); return fromGrid(F, [field.velocity[3 * c], field.velocity[3 * c + 1], field.velocity[3 * c + 2]]); };
  const temperature = simulated ? (x, y, z) => grid.temperatureAt(...L(x, y, z)) : (x, y, z) => airflow.conditions.zones[g.zones[g.zone[cellAt(g, L(x, y, z))]]]?.t ?? 20;
  const co2 = (x, y, z) => co2Near(L(x, y, z));
  const value = (kind, x, y, z) => (kind === 'speed' ? Math.hypot(...velocity(x, y, z)) : kind === 'co2' ? co2(x, y, z) : temperature(x, y, z));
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
  sliceRanges = slices.update({ inside: fluid, value, velocity, temperature, co2, cellValue, cellVelocity, cellCentreAt, zoneAt, zoneMean, zoneKnown }, null, g);
  legend();
}
let net = null, airflow = null; // the network for the loaded model, and its latest solution
const liveGrid = () => grid, liveField = () => field;
let co2Timer = 0, co2Last = 0, fieldLast = 0;
let rooms = null, field = null, fieldTimer = 0; // cells and faces for the room flow, and its latest field
let pressureRange = 1; // Pa, the end of the pressure colour scale for the hour solved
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
    if (!gridLive && airflow) { gridLive = true; air.clear(); air.setField(grid, airflow.conditions); }
    const pace = data.dt / (data.ms / 1000);
    $('room-air-status').textContent = `${fmt(grid.fluid.length / 1000, 0)}k cells · computes ${pace.toFixed(1).padStart(4, ' ')}× real time`;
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
  airBox.hidden = !model;
  if (!model) return;
  if (sim) playControls(); // the most the day can play at without waiting, as the pace is known
  let how, tip;
  if (!sim) { how = 'Ideal flow · steady'; tip = 'Ideal flow: the smoothest path between the openings, worked out at once for each set of conditions; it has no time of its own.'; }
  else if (P?.warming) { how = 'Settling'; tip = 'The room air settling under the first weather step before the day starts.'; }
  else if (P && playRegime() === 'settle') { how = 'Steady state at each step'; tip = 'At each weather step the room air is run (by the same transient solver, in 2 s steps, as fast as the computer can) until it stops changing: a steady state for that step\'s conditions; between steps it runs on under them.'; }
  else if (P) { how = 'Transient'; tip = 'The room air runs in step with the day: each second of the day, a second of air physics.'; }
  else { how = 'Time held'; tip = 'The room air under the time picked, at its own steps: it settles as fast as the computer can to the flow those conditions give (steady on average), then runs on in real time, wandering about it as real air does, so the cuts change a little from moment to moment.'; }
  const speed = P ? ` · ${P.played !== null && P.played !== undefined && P.played < 0.9 * playSpeed() ? `${times(P.played)} of ${times(playSpeed())}` : times(playSpeed())}` : '';
  const settle = !sim || P?.warming ? '' : gridState.settled ? (P ? ' · settled' : ' · settled · real time') : ` · settling ${Math.round(gridState.settling ?? 0)} s${P ? '' : ` · ${heldLabel()}`}`;
  const text = how + speed + settle;
  if (airBox.textContent !== text) airBox.textContent = text;
  airBox.title = `${tip}${sim ? ' Settling: the air still changing towards the flow its conditions give (the figure is the air time since they changed); settled once its change has stopped falling, what is left being the flow\'s own wandering.' : ''} Every view of the air reads this one simulation.${sim ? (turbulenceOn() ? ' Turbulence: zero-equation (Chen).' : ' Turbulence: off.') : ''}${gridAirTime && sim ? ` Air time in all ${Math.round(gridAirTime)} s.` : ''}`;
}

// Windows opened or closed one by one (by window name) or room by room (by zone), over the Windows setting.
const windowSet = new Map(), roomSet = new Map();
// Sashes set window by window ({ type, hinge }), over the Sashes setting.
const sashSet = new Map();
const sashOf = (name) => ({ type: $('sash-type').value, hinge: 'left', ...sashSet.get(name) });
// How a window's sash opens to give `fraction` of its rough opening: { angle, fraction, reachable, maxFraction }.
const sashFor = (l, fraction) => sashAngle(sashOf(l.name).type, l.width, l.height, fraction);
// Each window's opening amount: 0 to 1 of its sash's travel (1 = at the mechanism's limit). By default,
// the amount that frees the model's operable fraction (ClimateStudio's 0.8 in the examples).
const amountSet = new Map();
const maxAngleOf = (l) => SASH_TYPES[sashOf(l.name).type].maxAngle;
const defaultAmount = (l) => Math.min(1, sashFor(l, l.openFactor).angle / maxAngleOf(l));
const amountOf = (l) => (amountSet.has(l.name) ? amountSet.get(l.name) : defaultAmount(l));
// The free fraction of the opening at a window's amount: the opening factor EnergyPlus gets.
const openFraction = (l) => freeFraction(sashOf(l.name).type, l.width, l.height, amountOf(l) * maxAngleOf(l));
// A door opens on its hinge, up to 90°: its amount (1, wide open, unless set) and the free fraction of
// its opening at that angle (as a casement's, hinged at the side).
const DOOR_MAX_ANGLE = 90;
const doorAmountOf = (name) => (amountSet.has(name) ? amountSet.get(name) : 1);
const doorFraction = (l) => freeFraction('casement', l.door?.width || 0.9, l.door?.height || 2.1, doorAmountOf(l.name) * DOOR_MAX_ANGLE);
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
      // doors between rooms as the Doors setting; a door to outdoors shut until opened
      if (l.door) return [l.name, (windowSet.has(l.name) ? windowSet.get(l.name) : l.to !== null && $('doors').value === 'open') ? l.openFactor * doorFraction(l) : 0];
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
  const volumes = net.zones.map((z) => model.zones[z].volume.value);
  let C = null;
  for (let k = CO2_HOURS - 1; k >= 0; k--) {
    const i = (hourAt - k + 8760) % 8760;
    const outdoor = k && weather ? outdoorAt(weather, Math.floor(i / 24) + 1, (i % 24) + 1) : outdoorNow;
    const solution = k ? solveNetwork(net, conditionsAt(i, outdoor, site)) : solutionNow;
    const co = outdoorCO2(model, i);
    const generation = co2Generation(model, net.zones, i), supply = systemLessOn() ? net.zones.map(() => 0) : outdoorAirSupply(model, net.zones, i, site.elevation);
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

// Solves the network for the conditions in the Airflow controls and hands the flows to the particles.
function solveAir() {
  if (!model || !net) return;
  // The site comes from the weather file when there is one, else from the model, else sea level.
  const loc = weather?.location || Object.values(model.epjson['Site:Location'] || {})[0] || {};
  const site = { elevation: loc.elevation ?? 0, latitude: loc.latitude ?? 45 };
  const hourAt = hourIndex(Number($('day').value), hourEnding()), H = momentH();
  const outdoor = {
    t: Number($('t-out').value), w: weatherHour?.w ?? 0.008, pressure: weatherHour?.pressure ?? standardPressure(site.elevation),
    windSpeed: Number($('wind').value), windDirection: Number($('wind-dir').value),
  };
  const conditions = conditionsAt(hourAt, outdoor, site, H, playAt ? (play?.stepMin ?? 10) / 60 : 0);
  view.setPeople(peopleNow(hourAt), peopleTop());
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
  // and the heat each gives the air beside it, as EnergyPlus works it out (Surface heat: EnergyPlus),
  // where the results have it; the room air uses its inside temperature at a fixed coefficient otherwise
  conditions.surfaceHeat = {};
  if ($('surface-heat').value === 'energyplus' && results?.surfaceHeat) {
    for (const name of [...Object.keys(model.surfaces), ...Object.keys(model.windows)]) {
      const q = surfaceHeatAtTime(results, name, H);
      if (q !== null) conditions.surfaceHeat[name] = q;
    }
  }
  const solution = solveNetwork(net, conditions);
  const flows = flowStreams(net, solution, conditions);
  // CO2 keeps the last figures until its history (up to a few seconds in large models) is redone once the controls settle.
  airflow = { solution, flows, conditions, co2: airflow?.co2 ?? null, site, outdoor, hourAt, H };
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
    $('stale').innerHTML = `${modelEdited ? 'The model has been edited since' : 'Windows differ from'} ${esc(results.name)}. Room temperatures are still the ones it recorded with its own windows, so the stack effect and two-way flows use temperatures that these windows would change over the following hours. `
      + (runner ? `<button class="quiet" id="rerun">Rerun ${esc(dateOf(a).label)}–${esc(dateOf(b).label)} in EnergyPlus</button> (about 20 s, with these windows and doors)`
        : 'Running EnergyPlus again, with these windows and doors, needs the tool on this computer.');
  }
  // Pressure difference across every surface with a crack, seen from its own zone (its partner's is opposite).
  const dps = {};
  solution.links.forEach((r, i) => {
    if (net.links[i].type !== 'crack') return;
    dps[r.name] = r.dp;
    const partner = model.surfaces[r.name]?.adjacentSurface;
    if (partner && model.surfaces[partner]) dps[partner] = -r.dp;
  });
  const top = Math.max(0.1, ...Object.values(dps).map(Math.abs));
  pressureRange = [0.5, 1, 2, 3, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100].find((x) => x >= top) || Math.ceil(top);
  view.setPressures(dps, pressureRange);
  if ($('color-by').value === 'pressure' || $('color-by').value === 'co2') legend();
  if ($('room-air').value === 'grid') {
    // Simulated: the background solver takes the new conditions; the page's copy of the grid follows.
    if (grid && worker) {
      const hour = hourIndex(Number($('day').value), hourEnding());
      grid.setConditions(flows, conditions, { hour, copy: true });
      worker.postMessage({ type: 'conditions', conditions, hour });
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
  // Which rooms have windows open this hour, so a still room is not mistaken for a fault.
  const openZones = [...new Set(net.links.filter((l) => l.control === 'zone' && conditions.open[l.name] > 0).map((l) => l.from))];
  const ventilable = new Set(net.links.filter((l) => l.control === 'zone').map((l) => l.from)).size;
  const which = !openZones.length ? 'all windows closed' : openZones.length === ventilable ? 'windows open in every room that has them'
    : `windows open in ${openZones.length <= 3 ? openZones.join(', ') : `${openZones.length} of ${ventilable} rooms`}`;
  $('air-total').textContent = `Outdoor air ${fmt(m3h, 0)} m³/h · ${fmt(m3h / volume, m3h / volume < 1 ? 2 : 1)} air changes/h · ${which}`;
  $('air-total').title = 'Outdoor air entering the building through windows, doors and leaks, from the airflow network. Air changes per hour: that flow divided by the volume of all zones.';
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
  // cloud, the wind's handle) shows with or without it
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
  const mode = $('windows').value, states = {};
  for (const l of net.links) {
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
  const file = $('weather-file').value, local = $('weather-file').selectedOptions[0]?.file;
  const [a, b] = year ? [1, 365] : rerunWeek(), da = dateOf(a), db = dateOf(b);
  const forModel = model, label = year ? 'whole year' : `${da.label}–${db.label}`;
  // Windows open as far as their sashes allow; EnergyPlus's control then opens them up to that.
  const openFactors = Object.fromEntries(net.links.filter((l) => l.control === 'zone').map((l) => [l.name, openFraction(l)]));
  // Hoppers and awnings run as EnergyPlus's pivoted openings, at the angle their opening amount gives.
  const pivoted = Object.fromEntries(net.links.filter((l) => l.control === 'zone' && ['hopper', 'awning'].includes(sashOf(l.name).type))
    .map((l) => [l.name, { type: sashOf(l.name).type, angle: amountOf(l) * maxAngleOf(l) }]));
  // a week kept at the step asked (EnergyPlus reporting at its 10-minute timesteps, averaged); a year hourly
  const step = year ? 60 : runStep();
  const epjson = toAirflowNetwork(model, {
    states: linkStates(), openFactors, sashes: pivoted, runPeriod: [da.month, da.day, db.month, db.day], skipSizing: true, surfaceTemperatures: true,
    gradual: $('run-gradual').checked, systemLess: systemLessOn(), ...(step < 60 ? { reporting: 'Timestep', timestepsPerHour: 6 } : {}),
  });
  // the people and lights drawn: each zone's measured loads (where none are drawn, its target)
  applyMeasured(epjson, occMeasuredNow());
  rerunning = true;
  updateRun();
  $('stale').hidden = false;
  const t0 = Date.now();
  const tick = setInterval(() => { $('stale').textContent = `Running EnergyPlus for ${label}… ${Math.round((Date.now() - t0) / 1000)} s`; }, 500);
  try {
    // A weather file loaded from this computer goes with the model; the server's own go by name.
    const weatherBody = local ? { weatherText: await local.text() } : { weather: file };
    const res = await fetch(`${runnerBase}/run`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ epjson, ...weatherBody }) });
    const out = await res.json();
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
    modelEdited = false; // and the model as it is
    $('windows').value = 'results';
    clearInterval(tick);
    rerunning = false;
    $('stale').hidden = true;
    setResults(merged, year ? `EnergyPlus run, whole year (${Math.round(out.seconds)} s)` : `${results.name.replace(/; rerun .*$/, '')}; rerun ${label} (${Math.round(out.seconds)} s)`);
  } catch (err) {
    $('stale').textContent = `The rerun did not finish: ${err.message}`;
  } finally {
    clearInterval(tick);
    rerunning = false;
    updateRun();
  }
}
$('stale').addEventListener('click', (e) => { if (e.target.id === 'rerun') rerun(); });
$('run-period').addEventListener('change', (e) => { yearPicked = e.target.value === 'year'; });
$('run-eplus').addEventListener('click', () => rerun($('run-period').value === 'year'));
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
const airTarget = () => airRecord() || view.sections.selected;

// Section planes: added from the bar (dragged in, or a click on the button and then on the view), and
// picked, moved and turned in the view (sections.js). The air on them follows every change.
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
$('info').addEventListener('change', (e) => {
  if (e.target.dataset?.act !== 'sash') return;
  for (const n of scopeOf(e.target.dataset.name)) {
    sashSet.set(n, { ...sashSet.get(n), type: e.target.value });
    amountSet.delete(n); // a new mechanism: back to the amount that frees the model's fraction
  }
  solveAir();
  showInfo(current());
});
$('info').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act=hinge]');
  if (!b) return;
  const s = sashOf(b.dataset.name);
  sashSet.set(b.dataset.name, { ...sashSet.get(b.dataset.name), hinge: s.hinge === 'left' ? 'right' : 'left' });
  solveAir();
  showInfo(current());
});
$('sash-type').addEventListener('change', () => { sashSet.clear(); amountSet.clear(); solveAir(); if (model) showInfo(current()); });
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
    generation: Object.fromEntries(net.zones.map((z, i) => [z, co2Generation(model, net.zones, hourAt)[i]])),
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
// (src/solver/frame.js), the one nearest true north; null when it has none.
function buildingNorth(m) {
  const F = gridFrame(m), t = -m.site.northAxis;
  if (!F) return null;
  const a = (F.angle * 180) / Math.PI, wrap = (x) => ((((x + 180) % 360) + 360) % 360) - 180;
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
// from, or, for the web demo, one started at RUNNER. runnerBase: where the runner is; runnerStatus: its answer.
const RUNNER = 'http://localhost:8000';
let runner = false, runnerBase = '', runnerStatus = null, yearPicked = false;
function updateRun() {
  const b = $('run-eplus'), week = $('run-period').querySelector('option[value=week]');
  // Without results only the whole year can run; the week comes back once there are some, unless a year was picked.
  week.disabled = !results;
  $('run-period').value = results && !yearPicked ? 'week' : 'year';
  $('run-step').disabled = $('run-period').value === 'year'; // a year is kept hourly
  b.disabled = !runner || !runnerStatus?.energyplus || !model || !weather || rerunning;
  b.title = !runner ? `Running EnergyPlus needs the runner on this computer: in the tool's folder, run npm run serve (with Node.js and EnergyPlus 23.1 installed). This page then finds it at ${RUNNER.replace('http://', '')}.`
    : !runnerStatus?.energyplus ? 'The runner on this computer has no EnergyPlus 23.1: install it, or run tools/run_alignment.py once to set it up.'
    : !model ? 'Load a model first' : !weather ? 'Pick a weather file first'
    : 'Run EnergyPlus on this model with the windows, doors and sashes as set now, and read its results in';
}
function applyHour() {
  updateRun();
  if (keyframes.length) followKeyframes(hourEnding() - 1);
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
  if (!r) esoSource = null;
  queueMicrotask(() => { $('export-eso').disabled = !esoSource?.blob; });
  const option = $('windows').querySelector('option[value=results]');
  option.disabled = !r;
  if (r) $('windows').value = 'results';
  else if ($('windows').value === 'results') $('windows').value = 'open';
  $('t-in').disabled = !!r;
  const missing = r?.missing.length ? ` (no temperatures for ${r.missing.length} zones: ${r.missing.slice(0, 3).join(', ')}${r.missing.length > 3 ? '…' : ''})` : '';
  $('results-status').textContent = r ? `Zone temperatures from ${name}${missing}` : '';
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
  const url = e.target.value, res = await fetch(url);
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
// The dev server offers the course weather files; the one ClimateStudio's runs used is picked first.
// The runner: the page's own server first, then one on this computer for a page served elsewhere.
const askStatus = (base) => fetch(`${base}/status`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
async function findRunner() {
  let base = '', s = await askStatus('');
  if (!s?.runner && location.origin !== RUNNER) { base = RUNNER; s = await askStatus(RUNNER); }
  const found = !!s?.runner, first = !runner && found;
  runner = found; runnerBase = found ? base : ''; runnerStatus = found ? s : null;
  updateRun();
  // The runner's weather files, offered by name; the one ClimateStudio's runs used is picked first.
  if (!first) return;
  const files = s.weather || [], have = new Set([...$('weather-file').options].map((o) => o.value));
  for (const f of files) if (!have.has(f)) $('weather-file').add(new Option(f, f));
  const pick = files.find((f) => f.includes('TDY-CWEC2020v2'));
  if (pick && !weather) { $('weather-file').value = pick; $('weather-file').dispatchEvent(new Event('change')); }
}
findRunner().then(async () => {
  // no server offering weather files (the web copy): the bundled ones, the first picked
  if (runner) return;
  const data = await bundled;
  for (const w of data?.weather || []) {
    if ([...$('weather-file').options].some((o) => o.value === w.name)) continue;
    const o = new Option(w.name, w.name);
    o.url = w.url;
    $('weather-file').add(o);
  }
  if (!weather && data?.weather?.length) { $('weather-file').value = data.weather[0].name; $('weather-file').dispatchEvent(new Event('change')); }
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
  } catch (err) {
    model = null;
    $('status').innerHTML = `<span class="error-text">Could not read ${esc(name)}: ${esc(err.message)}</span>`;
    $('results').hidden = true;
    $('export').disabled = true; $('export-idf').disabled = true;
    return;
  }
  $('status').textContent = '';
  document.title = `${name} · Seep`;
  $('export').disabled = false;
  $('export-idf').disabled = false;
  render(model);
  if (readNote) popMessage(readNote);
}

// The examples: the bundled ones (data/index.json: a model, its results and a weather file, so the
// web copy has something to open), and the dev server's when they are on this computer (see
// tools/serve.mjs), each once.
Promise.all([fetch('/examples/').then((r) => (r.ok ? r.json() : [])).catch(() => []), bundled]).then(([own, data]) => {
  const list = [...own];
  for (const e of data?.examples || []) if (!list.some((x) => x.label === e.label)) list.push({ id: e.id, label: e.label, file: e.file, url: e.url });
  if (!list.length) return;
  $('examples').hidden = false;
  $('examples').innerHTML = list.map((e, i) => `<button class="minibtn" data-i="${i}" title="${esc(e.file)}">${esc(e.label)}</button>`).join(' ');
  $('land-examples').insertAdjacentHTML('afterbegin', list.map((e, i) => `<button type="button" class="ddbtn" data-land="${i}" title="${esc(e.file)}">${esc(e.label)}</button>`).join(''));
  $('examples').addEventListener('click', (ev) => {
    const e = list[ev.target.dataset?.i];
    if (e) loadText(e.file, () => fetch(e.url).then((r) => r.text())).then(() => offerResults(e.id));
  });
}).catch(() => {});

// The selected surface, window, zone, door or section plane, in a pop-up beside where it was picked
// (as the Solar Shading Explorer's): its settings to change, the air through it, and any checks that
// name it. The pop-up keeps beside its selection on screen, clear of it, as the view turns, until it
// is dragged somewhere; then it stays there while the same thing is selected.
let popKey = null, popMin = false, layersOpen = false, popPinned = false, popShut = null; // popShut: the selection whose pop-up was closed
// The pop-ups of geometry (what can be edited in the view): each opens with Show edit handles.
function geometryPop(kind) { return ['surface', 'window', 'roof', 'zone', 'wall', 'door', 'path', 'crowd', 'light', 'furn'].includes(kind); }
// Show edit handles is each thing's own: as last set for it, else on for an array of lights or
// furniture and off for the rest (a selection is then only looked at).
const handlesFor = new Map();
const handlesDefault = (kind) => kind === 'light' || kind === 'furn';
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
  handlesFor.set(selected, e.target.checked);
  setHandlesOn(e.target.checked);
  redrawHandles();
});
function showInfo(found) {
  const box = $('info');
  // A room picked while a deleted wall asks which room's settings to keep: that one.
  if (mergeAsk && found?.kind === 'zone') { const i = massingGeometry(massing).findIndex((z) => z.name === found.item.name); if (mergeAsk.zones.includes(i)) { mergeKeep(i); return; } }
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
  else if (found?.kind === 'zone' && !$('massing').hidden) massingUI.showName(found.item.name);
  if (found && levelEdits.selected !== null) levelEdits.select(null);
  // a massing's zone or surface: its handles
  const mt = massing && massingTarget(found);
  if (mt) massEdit.start(mt); else massEdit.stop();
  if (found?.kind !== 'plane' && found?.kind !== 'viewair') selected = found?.item?.name ?? null;
  queueMicrotask(() => occLibShow()); // the library beside a light or piece of furniture selected
  // people and lights: the one selected shown in the selection's colour in 3D
  queueMicrotask(() => { const on = /^(crowd|light|furn):/.test(String(selected || '')); if (on || occShown) { occShown = on; occView.update(occ, occFigures, selected); } });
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
  if (key === popKey && box.contains(document.activeElement) && document.activeElement.matches('input:not([type=range]), select')) return;
  // several things: their number, what kinds, and Delete (a zone's own walls go with it, not counted)
  const principal = principalOf(selection);
  if (principal.length > 1) {
    box.dataset.kind = 'many';
    const kinds = {};
    for (const n of principal) { const k = kindOf(n); kinds[k] = (kinds[k] || 0) + 1; }
    box.innerHTML = `<div class="pophd" title="Drag to move"><span class="popttl">${principal.length} selected</span><span class="popbtns"><button type="button" data-pop="close" title="Close this pop-up; the selection stays (Esc lets it go)">×</button></span></div>`
      + `<div class="popbody"><div class="muted">${Object.entries(kinds).map(([k, v]) => `${v} ${k}${v === 1 ? '' : 's'}`).join(' · ')}</div>`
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
    + (geometryPop(kind) ? `<label class="chk pophandles" title="The grips, gumballs and figures to drag or type on what is selected, in 3D and in plans; off, it is only looked at"><input type="checkbox" data-pop-handles${handlesOn() ? ' checked' : ''}> Show edit handles</label>` : '')
    + `<div class="popbody"${popMin ? ' hidden' : ''}>${rows.map((r) => (r.startsWith('<div') ? r : `<div>${r}</div>`)).join('')}</div>`;
  box.hidden = false;
  occScheduleMount(box);
  if (key !== popKey) { popKey = key; popPinned = false; placePop(); }
}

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
  if (kind === 'plane') return { title: esc(item.name), rows: planeRows(item) };
  if (kind === 'viewair') return { title: `Air · ${esc(item.name)}`, rows: airRows(item, false) };
  let title;
  if (kind === 'surface') {
    title = `${esc(item.csType)} · ${esc(item.zone)}`;
    rows.push(`<span class="muted">${esc(item.name)}</span>`,
      `${fmt(item.area, 2)} m² · ${item.azimuth === null ? (item.tilt < 90 ? 'faces up' : 'faces down') : `faces ${deg(item.azimuth)} from north`} · tilt ${deg(item.tilt)}`);
    if (item.adjacentZone) rows.push(`Shared with zone ${esc(item.adjacentZone)}`);
    { const ms = massingSide(kind, item); if (ms) rows.push(...sideRows(ms)); }
    rows.push(...assemblyRows(item));
    rows.push(...faceLineRows(item));
  } else if (kind === 'window') {
    const r = windowRect(model, item.name), floor = model.zones[item.zone].bottom;
    title = `Window · ${dirWord(item.azimuth)} · level ${levelOf(item) + 1}`;
    rows.push(`<span class="muted">${esc(item.name)}, ${esc(item.zone)}</span>`,
      r ? `${fmt(r.s1 - r.s0, 2)} × ${fmt(r.z1 - r.z0, 2)} m, sill ${fmt(r.z0 - floor, 2)} m · ${fmt(item.area, 2)} m²` : `${fmt(item.area, 2)} m² · ${fmt(item.height, 2)} m tall`,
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
      rows.push(`${r.ridge.line ? 'Ridge' : 'Deck'} · ${r.eave.length} eave edges${slopes.length ? ` · pitch ${slopes.map((d) => `${d}°`).join(', ')}` : ''}`,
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
    rows.push(`${r.ridge.line ? 'Ridge' : 'Deck'} · ${r.eave.length} eave edges${slopes.length ? ` · pitch ${slopes.map((d) => `${d}°`).join(', ')}` : ''}`,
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
    rows.push(`${p.pts.length} control points · ${nw} window${nw === 1 ? '' : 's'}, ${nd} door${nd === 1 ? '' : 's'}`,
      `<label title="To the left every bend of the stroke kept, to the right only its broad way, with fewer control points. Points dragged by hand go when it is set again.">Smoothness <input type="range" data-act="path-smooth" data-id="${p.id}" min="0" max="100" value="${Math.round(p.smooth * 100)}"></label>`,
      `<div class="poprow"><button type="button" class="pbtn" data-act="path-apply" data-id="${p.id}" title="Its doors and windows become the model's own, staying where they are; the path goes">Apply</button><button type="button" class="pbtn danger" data-act="path-del" data-id="${p.id}" title="Take the path out, with the doors and windows it makes (Delete); Ctrl+Z puts it back">Delete path</button></div>`);
  } else if (kind === 'wall') {
    const w = massing?.walls?.find((x) => x.id === item.id);
    if (!w) return { title: 'Wall', rows: [] };
    title = `Wall · ${esc(w.asm || 'Generic Exterior Wall')}`;
    rows.push(...freeWallRows(w));
  } else if (kind === 'door') {
    title = 'Door';
    rows.push(item.partnerZone ? `Between ${esc(item.zone)} and ${esc(item.partnerZone)}` : `${esc(item.zone)} to outdoors`, `${fmt(item.width, 2)} × ${fmt(item.height, 2)} m`);
    rows.push(...pathRows(massingDoorId(item.name)));
    if (item.own) rows.push(`<div class="poprow"><button type="button" class="pbtn danger" data-act="door-del" data-name="${esc(item.name)}" title="Take this door out of the model (Delete); Ctrl+Z puts it back">Delete door</button></div>`);
    else rows.push('<span class="muted" title="Added by the tool for the airflow network, as the model has no opening between these rooms. A door put here with the Door tool takes its place.">Added for the airflow network</span>');
  } else if (kind === 'zone') {
    title = `Zone · ${esc(item.name)}`;
    rows.push(`${fmt(item.floorArea.value, 1)} m² floor · ${fmt(item.volume.value, 0)} m³ · ${fmt(item.height, 2)} m high`);
    rows.push(`<div class="ztabs" role="tablist">${ZONE_TABS.map(([k, label, tip]) => `<button type="button" role="tab" data-ztab="${k}" aria-selected="${k === zoneTab}" title="${esc(tip)}">${label}</button>`).join('')}</div>`);
    const all = zoneRows(item), v = all.findIndex((r) => r.includes('>Ventilation<'));
    if (zoneTab === 'use') rows.push(...zoneLevelRows(item), ...all.slice(0, v < 0 ? all.length : v));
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
    ...made.map((v) => `<span class="popkv"><span class="tipped" title="A ${v.kind} view made from this plane, linked to it: moving either moves the other">View</span><button type="button" class="pbtn" data-plview-open="${v.id}" title="Show it">${esc(v.name)}</button></span>`),
    // a plane bound to a view already (one made from a plan's Cut in 3D, say) needs no view of its own
    ...(made.length ? [] : [`<div class="poprow"><input class="popname" data-plview-name placeholder="${esc(suggest)}" title="The view's name (Tab takes the suggestion)"><button type="button" class="pbtn" data-plview title="A ${kindWord} view of this cut, named and linked to this plane: show it from its name here, or pick it in a plan or section view">Create ${kindWord} view</button></div>`]),
    `<label class="chk" title="Switch the plane's clipping off without removing it: the building, the air and the particles show whole; switch it on again to clip as before"><input type="checkbox" data-air="on"${p.off ? '' : ' checked'}> Clip on</label>`,
    ...airRows(p, true),
  ];
}
// The air on a cut (a clipping plane's, or a plan or section view's): its fill and its particles.
// plane: a clipping plane (it may show the 3D particles beyond it).
function airRows(p, plane) {
  const a = p.air, opt = (list, now) => list.map(([v, l]) => `<option value="${v}"${v === now ? ' selected' : ''}>${l}</option>`).join('');
  const fields = [['', 'None'], ['temperature', 'Temperature'], ['speed', 'Speed'], ['co2', 'CO₂']];
  return [
    `<span class="popkv"><span class="tipped" title="Fill the cut where it passes through rooms with the air's temperature, speed or CO2, at the opacity beside (drag it left or right, or type it). Point at the cut to read the values there, and its zone's averages.">Clip fill</span><span class="popv"><select class="popsel" data-air="field">${opt(fields, a.field)}</select>${a.field ? ` <input class="popnum short scrubnum" data-air="fillOpacity" data-min="5" data-max="100" value="${Math.round((a.fillOpacity ?? 0.82) * 100)}" title="Opacity: drag left or right, or type">%` : ''}</span></span>`,
    ...(a.field ? [`<span class="popkv"><span class="tipped" title="Gradient: values blended between the centres of the room air's cells, so the fill is smooth and a point reads between cells. Cells: each cell filled with its own value, as the solver holds it, and a point reads its cell's value.">Show</span><span class="popv"><select class="popsel" data-air="display">${opt([['gradient', 'Gradient'], ['cells', 'Cells']], a.display || 'gradient')}</select></span></span>`] : []),
    ...(a.field ? gradientRows('fill', a.field, p.shown?.fill) : []),
    `<label class="chk" title="An arrow in each room-air cell the cut passes through, along the cell's own velocity as it lies in the cut (air crossing the cut is not drawn; point at a cell for all three parts). Lengths in proportion to speed: the fastest on all the cuts showing arrows is 0.9 of a cell."><input type="checkbox" data-air="arrows"${a.arrows ? ' checked' : ''}> Cell arrows</label>`,
    popSec('Particle data', 'Particles moving with the air within this plane, trailing, as in a 2D section: its own, apart from the 3D particles'),
    `<span class="popkv"><span class="tipped" title="Particles in this plane, coloured by the air's temperature, speed or CO2 where each is, or plain black, at the opacity beside (drag it left or right, or type it); None: no particles in it">Clip particles</span><span class="popv"><select class="popsel" data-air="color">${opt([['none', 'None'], ['temperature', 'Temperature'], ['speed', 'Speed'], ['co2', 'CO₂'], ['plain', 'Plain (black)']], a.particles ? a.color : 'none')}</select>${a.particles ? ` <input class="popnum short scrubnum" data-air="partOpacity" data-min="5" data-max="100" value="${Math.round((a.partOpacity ?? 1) * 100)}" title="Opacity: drag left or right, or type">%` : ''}</span></span>`,
    ...(a.particles && a.color !== 'plain' ? gradientRows('part', a.color, p.shown?.part) : []),
    ...(a.particles ? [`<span class="popkv"><span class="tipped" title="How many particles in this plane: a share of all the particles' density (Layers ▸ Airflow particles), which with their speed is set there for every view alike">Density</span><span class="popv"><input type="range" data-air="density" min="0" max="1" step="0.05" value="${Math.min(1, a.density ?? 1)}"> <output>×${+Math.min(1, a.density ?? 1).toFixed(2)}</output></span></span>`] : []),
    ...(plane ? [`<label class="chk" title="The 3D airflow particles seen through this cut: off, only the cut's own particles show there. Each plane decides for what is seen through it."><input type="checkbox" data-air="beyond"${a.beyond ? ' checked' : ''}> Show 3D particles beyond</label>`] : []),
  ].map((r) => r.replace('Fill the cut where', plane ? 'Fill the cut where' : 'Fill the view\'s cut where').replace('>Clip fill<', plane ? '>Clip fill<' : '>Fill<').replace('>Clip particles<', plane ? '>Clip particles<' : '>Particles<'));
}
// Its settings changed: the cut redrawn (density and speed as the slider moves).
function onAir(e) {
  const t = e.target, key = t.dataset?.air, p = airTarget();
  if (!key || !p) return;
  const a = p.air;
  if (key === 'on') { p.off = !t.checked; view.sections.changed(); drawSlices(true); showInfo(current()); legend(); return; }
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
$('info').addEventListener('click', (e) => {
  const p = airTarget(), b = e.target.closest('[data-ramp-pick], [data-air-flip], [data-air-sync]');
  if (!b || !p) return;
  if (b.dataset.rampPick) p.air[`${b.dataset.which}Ramp`] = b.dataset.rampPick;
  else if (b.dataset.airFlip) p.air[b.dataset.airFlip] = !p.air[b.dataset.airFlip];
  else {
    const which = b.dataset.airSync === 'fillRange' ? 'fill' : 'part', sh = p.shown?.[which];
    if (sh?.data) p.air[b.dataset.airSync] = niceRange(sh.field, sh.data[0], sh.data[1]);
  }
  drawSlices(true); showInfo(current()); legend();
});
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
$('info').addEventListener('pointerdown', (e) => {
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
});
$('info').addEventListener('click', (e) => {
  const p = view.sections.selected, b = e.target.closest('[data-plview], [data-plview-open]');
  if (!b || !p) return;
  if (b.dataset.plviewOpen !== undefined) { ws.open(Number(b.dataset.plviewOpen)); return; }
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
  const opts = Object.keys(ep.Construction || {}).filter((n) => !n.endsWith('_FLIPPED') && !constructionProperties(ep, n)?.glazing).sort()
    .map((n) => `<option${n === base ? ' selected' : ''}>${esc(n)}</option>`).join('');
  // The construction's outside layer faces the other side of the surface; on a shared surface that
  // takes the reversed one, the construction's outside faces this zone.
  const other = s.boundary === 'Surface' ? `Zone ${s.adjacentZone}` : s.boundary === 'Outdoors' ? 'Exterior' : /ground/i.test(s.boundary) ? 'Ground' : s.boundary;
  const mine = s.boundary === 'Surface' ? `Zone ${s.zone}` : 'Interior';
  const [outside, inside] = s.construction.endsWith('_FLIPPED') ? [mine, other] : [other, mine];
  const along = String(s.surfaceType).toLowerCase() === 'wall' ? 'wall' : String(s.surfaceType).toLowerCase() === 'floor' ? 'floor' : 'roof';
  return [popSec('Assembly', 'The construction of this surface. Partitions and slabs shared by two zones take it on both sides, reversed on the other.'),
    `<select class="popsel wide" data-act="construction" title="Give this surface another of the model's assemblies">${opts}</select>`,
    `<div class="poprow"><button type="button" class="pbtn" data-act="asm-edit" data-v="${esc(base)}" title="Open this assembly in Materials &amp; assemblies">Edit assembly</button></div>`,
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
  return [`<span class="muted">${fmt(len, 2)} m long · standing free: it closes no zone. Drag its ends in a view.</span>`,
    popSec('Assembly', 'What the wall is built of; its thickness is drawn from it'),
    `<div class="poprow"><select class="popsel wide" data-wall="asm">${asm.map((n) => `<option${n === now ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`,
    `<div class="poprow"><button type="button" class="pbtn" data-act="asm-edit" data-v="${esc(now)}" title="Open this assembly in Materials &amp; assemblies, to set its layers">Edit assembly</button></div>`,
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
  libTab = 'assemblies'; libOpen = name;
  $('library').hidden = false;
  renderLibrary();
  requestAnimationFrame(() => [...$('library').querySelectorAll('[data-act=asm-open]')].find((b) => b.dataset.v === name)?.scrollIntoView({ block: 'nearest' }));
}

// Layers of an assembly, drawn and listed, for the pop-up and the Materials and assemblies window.
// along: 'wall' (outside left), 'roof' (outside on top) or 'floor' (outside below).
function assemblyEditor(base, { outside = 'Exterior', inside = 'Interior', along = 'wall', users = constructionUses(model.epjson, base), film = 0.17, open = true, copy = false } = {}) {
  const ep = model.epjson, c = constructionProperties(ep, base);
  if (!c) return [];
  const rows = [`<div class="popdraw" data-c="${esc(base)}">${assemblyDrawing(base, { outside, inside, along })}</div>`,
    `R ${fmt(c.R, 2)} m²·K/W · U ${c.R === null ? '–' : fmt(1 / (c.R + film), 3)} W/m²·K · ${fmt((c.thickness || 0) * 1000, 0)} mm · <span title="Surfaces and windows with this assembly (both sides of shared ones count)">${users} surface${users === 1 ? '' : 's'}</span>`];
  if (copy) rows.push(`<button class="pbtn more" data-act="layers" aria-expanded="${open}">${open ? 'Layers ▴' : 'Layers ▸'}</button>`);
  if (!open) return rows;
  const mats = materialNames(), layers = layersOf(ep.Construction[base]);
  rows.push(`<div class="lside" data-c="${esc(base)}">▲ ${esc(outside)} side</div>`);
  layers.forEach((m, i) => {
    const thick = materialType(ep, m) === 'Material';
    rows.push(`<div class="poplayer" data-c="${esc(base)}"><span class="lnum" title="${i ? `Layer ${i + 1} from the ${esc(outside)} side` : `Outermost, on the ${esc(outside)} side`}">${i + 1}</span>`
      + `<select class="popsel" data-act="layer-mat" data-i="${i}" title="${esc(m)}">${mats.map((n) => `<option${n === m ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`
      + (thick ? `<input class="popnum" data-act="layer-thk" data-i="${i}" value="${+(ep.Material[m].thickness * 1000).toFixed(1)}" title="Thickness, mm"> mm` : '<span class="muted" title="A layer without mass: a resistance only">R only</span>')
      + `<button type="button" class="pbtn x" data-act="layer-up" data-i="${i}" title="Move it one layer towards the ${esc(outside)} side"${i ? '' : ' disabled'}>↑</button>`
      + `<button type="button" class="pbtn x" data-act="layer-down" data-i="${i}" title="Move it one layer towards the ${esc(inside)} side"${i < layers.length - 1 ? '' : ' disabled'}>↓</button>`
      + `<button type="button" class="pbtn x" data-act="layer-del" data-i="${i}" title="Take this layer out">×</button></div>`);
  });
  rows.push(`<div class="lside" data-c="${esc(base)}">▼ ${esc(inside)} side</div>`,
    `<div class="poprow" data-c="${esc(base)}"><button class="pbtn" data-act="layer-add" title="A layer added on the ${esc(inside)} side, a copy of the innermost one's material">Add layer</button>`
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
  rows.push(popSec('Occupancy', 'People in the zone: a peak density, and a schedule of the fraction present each hour'));
  // the peak set from a code's figure (ASHRAE 62.1's default density, or VBBL's occupant load for exits),
  // or Custom: typed below
  if (z.people) {
    const A = z.floorArea.value, use = ep[USE_TYPE]?.[z.name];
    const groups = (rows, src, label) => {
      const by = new Map();
      for (const r of rows) if (r[2] != null) (by.get(r[0]) || by.set(r[0], []).get(r[0])).push(r);
      return [...by].map(([g, rs]) => `<optgroup label="${esc(`${label} · ${g}`)}">${rs.map((r) => {
        const n = src === 'ashrae' ? ashraePeople(r, A) : vbblPeople(r, A), on = use?.src === src && use.use === `${src}|${r[1]}`;
        return `<option value="${src}|${esc(r[1])}"${on ? ' selected' : ''}>${esc(r[1])} · ${src === 'ashrae' ? `${r[2]}/100 m²` : `${r[2].toFixed(2)} m²/person`} → ${fmt(n, src === 'ashrae' ? 1 : 0)}</option>`;
      }).join('')}</optgroup>`).join('');
    };
    const tip = 'Set the peak from a code figure, or type your own below (Custom). ASHRAE 62.1-2013 Table 6.2.2.1 gives a default occupant density, to use when the actual density is not known: a typical figure. VBBL 2025 Table 3.1.17.1 gives a floor area per person for the occupant load, at least that unless the room is shown to hold fewer: a maximum, for exits (the tool rounds it up). Each option shows the people it gives this zone.';
    const custom = !use || use.src === 'custom', was = use?.src === 'custom' && use.use ? ` · changed from ${use.use.split('|')[1]}` : '';
    rows.push(`<span class="popkv"><span class="tipped" title="${esc(tip)}">From</span><select class="popsel" data-zuse title="${esc(tip)}"><option value="custom"${custom ? ' selected' : ''}>${esc(`Custom${was}`)}</option>${groups(ASHRAE_62_1, 'ashrae', 'ASHRAE 62.1')}${groups(VBBL_2025, 'vbbl', 'VBBL 2025')}</select></span>`);
  }
  // the peak as a number of people, people per m2 or m2 per person: any one typed, the others follow from
  // the floor area; EnergyPlus is given the one typed (its People object's method), marked
  {
    const d = z.people?.density?.value ?? null, A = z.floorArea.value, how = s.peopleMethod;
    const set = (m) => (how === m ? ' data-set="1"' : '');
    const tip = (what) => `${what}. Type any one of the three: the others follow from the zone's floor area (${fmt(A, 1)} m²). EnergyPlus is given the one typed; it is outlined.`;
    rows.push(
      `<span class="popkv"><span class="tipped" title="${esc(tip('The peak number of people in the zone'))}">People</span>${popNum('peopleCount', d == null ? null : d * A, 'people', 'Peak number of people', 1, set('People'))}</span>`,
      `<span class="popkv"><span class="tipped" title="${esc(tip('Peak people per square metre of floor'))}">Density</span>${popNum('peoplePerArea', d, 'people/m²', 'Peak people per square metre of floor', 4, set('People/Area'))}</span>`,
      `<span class="popkv"><span class="tipped" title="${esc(tip('Floor area per person at the peak'))}">Area each</span>${popNum('areaPerPerson', d ? 1 / d : null, 'm²/person', 'Square metres of floor per person at the peak', 2, set('Area/Person'))}</span>`);
  }
  // a schedule's picker, and under it its editor (schededit.js, occScheduleMount) where it is the one
  // chosen (one at a time: occupancy at first), else a button to choose it
  const schedRow = (kind, key, cur, tip) => {
    // the schedules people, lights and equipment follow (ClimateStudio's availability and CO2 ones left out)
    const loads = loadSchedules(ep), opts = schedulesOfType(ep, 'Fraction', cur).filter((n) => loads.has(n) || n === cur).map((n) => `<option${n === cur ? ' selected' : ''}>${esc(n)}</option>`).join('');
    // DOE's model buildings' schedules of this kind, by set and building (brought in when chosen)
    const protoKind = { occ: 'occupancy', lights: 'lighting', equip: 'equipment' }[kind], byB = new Map();
    for (const p of prototypeSchedules(protoKind).sort((a, b) => Object.keys(SETS).indexOf(a.set) - Object.keys(SETS).indexOf(b.set))) {
      if (ep['Schedule:Year']?.[prototypeName(p)]) continue;
      const g = `${SETS[p.set][0]} · ${p.building}`;
      (byB.get(g) || byB.set(g, []).get(g)).push(p);
    }
    const protos = [...byB].map(([g, l]) => `<optgroup label="${esc(g)}">${l.map((p) => `<option value="${esc(`proto|${p.set}|${p.building}|${p.name}`)}">${esc(`${p.name}${prototypeNote(p) ? ` (${prototypeNote(p)})` : ''}`)}</option>`).join('')}</optgroup>`).join('');
    const out = [`<select class="popsel wide" data-zset="${key}" title="${esc(`${tip}. Below this model's own: the schedules of DOE's model buildings - the ASHRAE 90.1-2019 prototypes and the 2004 commercial reference buildings (from EnergyPlus's example files) - brought into the model as templates when chosen.`)}"><optgroup label="This model">${opts}</optgroup>${protos}</select>`];
    if (schedOpen === kind) out.push(`<div class="schedinline" data-sched-zone="${esc(z.name)}" data-kind="${kind}" data-now="${hourAt - dayStart}" data-day="${Math.floor(dayStart / 24)}"></div>`);
    else out.push(`<div class="poprow"><button type="button" class="pbtn" data-act="sched-open" data-kind="${kind}" title="Its calendars and profiles, to change (the one shown now closes)">Edit schedule</button></div>`);
    return out;
  };
  if (s.peopleSchedule) {
    rows.push(...schedRow('occ', 'peopleSchedule', s.peopleSchedule, 'The fraction of the peak present each hour'));
    const values = scheduleValues(s.peopleSchedule);
    if (values) {
      const now = values[hourAt] ?? 0, people = (z.people?.density.value || 0) * z.floorArea.value * now;
      rows.push(`${fmt(people, 1)} people now (${fmt(100 * now, 0)}% of peak)`);
    }
  }
  rows.push(...occBudget(z.name).map((l) => `<span class="popline">${l}</span>`));
  rows.push(popSec('Loads'),
    `<span class="popkv"><span>Lights</span>${popNum('lightsPerArea', s.lightsPerArea, 'W/m²', 'Lighting power per square metre of floor, at full use', 2)}</span>`);
  if (s.lightsSchedule) rows.push(...schedRow('lights', 'lightsSchedule', s.lightsSchedule, 'The fraction of the lighting power on each hour'));
  rows.push(`<span class="popkv"><span>Equipment</span>${popNum('equipmentPerArea', s.equipmentPerArea, 'W/m²', 'Equipment power per square metre of floor, at full use', 2)}</span>`);
  if (s.equipmentSchedule) rows.push(...schedRow('equip', 'equipmentSchedule', s.equipmentSchedule, 'The fraction of the equipment power on each hour'));
  // the outdoor air rates from ASHRAE 62.1 Table 6.2.2.1 (Rp per person, Ra per m2), or Custom: typed below
  const air = ep[AIR_TYPE]?.[z.name], airCustom = !air || air.src === 'custom', airWas = air?.src === 'custom' && air.use ? ` · changed from ${air.use.split('|')[1]}` : '';
  const airTip = 'The outdoor air rates from ASHRAE 62.1-2013 Table 6.2.2.1 for an occupancy category (Rp per person plus Ra per square metre of floor), or your own typed below (Custom). Choosing an ASHRAE occupancy above sets these too.';
  const airGroups = (() => { const by = new Map(); for (const r of ASHRAE_62_1) (by.get(r[0]) || by.set(r[0], []).get(r[0])).push(r); return [...by].map(([g, rs]) => `<optgroup label="${esc(`ASHRAE 62.1 · ${g}`)}">${rs.map((r) => `<option value="ashrae|${esc(r[1])}"${air?.src === 'ashrae' && air.use === `ashrae|${r[1]}` ? ' selected' : ''}>${esc(r[1])} · ${r[3]} L/s·p + ${r[4]} L/s·m²</option>`).join('')}</optgroup>`).join(''); })();
  rows.push(popSec('Ventilation', 'Mechanical: the outdoor air the zone\'s ideal loads supply (people and floor area add up). Infiltration: air leaking in, as air changes per hour. Natural: windows open when the room is warmer than this.'),
    ...(s.outdoorAirPerPerson !== null ? [`<span class="popkv"><span class="tipped" title="${esc(airTip)}">From</span><select class="popsel" data-zair title="${esc(airTip)}"><option value="custom"${airCustom ? ' selected' : ''}>${esc(`Custom${airWas}`)}</option>${airGroups}</select></span>`] : []),
    `<span class="popkv"><span>Outdoor air</span>${popNum('outdoorAirPerPerson', s.outdoorAirPerPerson === null ? null : s.outdoorAirPerPerson * 1000, 'L/s·person', 'Mechanical outdoor air per person', 2, ' data-scale="0.001"')}</span>`,
    `<span class="popkv"><span></span>${popNum('outdoorAirPerArea', s.outdoorAirPerArea === null ? null : s.outdoorAirPerArea * 1000, 'L/s·m²', 'Mechanical outdoor air per square metre of floor', 3, ' data-scale="0.001"')}</span>`,
    `<span class="popkv"><span>Infiltration</span>${popNum('infiltrationAch', s.infiltrationAch, 'ach', 'Air changes per hour leaking in', 3)}</span>`,
    `<span class="popkv"><span>Windows open above</span>${popNum('ventMinIndoor', s.ventMinIndoor, '°C', 'Natural ventilation: the room temperature above which its windows open', 1)}</span>`);
  return rows;
}

const CO2_HELP = `The mean over this hour: by the tool, from a balance over the airflow network run through the ${CO2_HOURS} hours before: the people in the model's schedules breathing out CO2, outdoor air coming in through windows, leaks and any ventilation equipment, and air passing between rooms. Windows and doors are held as set now for those hours. Outdoor air is about 400 ppm; above 1000 ppm rooms feel stuffy. Where the results report CO2 for every zone, each zone's level is EnergyPlus's instead, as its temperature is.`;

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
  const trTxt = tr !== null && tr !== undefined ? ` · <span title="EnergyPlus's area-rate tracer this hour: 1 means the zone receives exactly Ra × floor area of outdoor air (in steady state); below 1 is more">area rate ${fmt(tr, 2)}</span>` : '';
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
    const s = sashOf(l.name), now = airflow.conditions.open[l.name], need = sashFor(l, l.openFactor);
    const types = Object.entries(SASH_TYPES).map(([k, t]) => `<option value="${k}"${k === s.type ? ' selected' : ''}>${t.label}</option>`).join('');
    lines.push(`Sash <select data-act="sash" data-name="${esc(l.name)}" title="${esc(Object.values(SASH_TYPES).map((t) => `${t.label}: ${t.help}, up to ${t.maxAngle}°`).join('. '))}">${types}</select>`
      + (s.type === 'casement' ? ` <button class="quiet" data-act="hinge" data-name="${esc(l.name)}">hinged ${s.hinge}</button>` : ''));
    lines.push(`Opening <input type="range" data-act="amount" data-name="${esc(l.name)}" min="0" max="100" step="1" value="${Math.round(100 * (now > 0 ? sashAngleNow(l, now) / maxAngleOf(l) : amountOf(l)))}" title="How far the sash opens, as a share of its travel (100% = ${maxAngleOf(l)}°, the mechanism's limit)"> <output data-for="${esc(l.name)}">${esc(amountText(l))}</output>`);
    if (!need.reachable) {
      lines.push(`<span class="warning-text">At its ${SASH_TYPES[s.type].maxAngle}° limit this sash frees ${fmt(100 * need.maxFraction, 0)}% of the opening, not the ${fmt(100 * l.openFactor, 0)}% the model asks for; the airflow uses ${fmt(100 * need.maxFraction, 0)}%.</span>`);
    }
  }
  if (l.door) lines.push(`Opening <input type="range" data-act="amount" data-name="${esc(l.name)}" min="0" max="100" step="1" value="${Math.round(100 * (airflow.conditions.open[l.name] > 0 ? doorAmountOf(l.name) : 0))}" title="How far the door swings open, as a share of ${DOOR_MAX_ANGLE}°"> <output data-for="${esc(l.name)}">${esc(amountText(l))}</output>`);
  if (l.control === 'zone' || l.door) {
    const open = airflow.conditions.open[l.name] > 0, what = l.door ? 'door' : 'window';
    if (l.door && !open) lines.push(`Closed: leaks like a 1 cm gap under it`);
    lines.push(`<button class="quiet" data-act="window" data-name="${esc(l.name)}" data-open="${open ? 0 : 1}">${open ? 'Close' : 'Open'} this ${what}</button>`);
  }
  return lines;
}

// The angle a window's sash stands at now: the slider's, where it was set (a wide sash frees all of its
// opening well before its travel ends, so the angle cannot be read back from the free share); else the
// angle that gives the free share it has now (from the results or the model's opening factor).
const sashAngleNow = (l, now) => (amountSet.has(l.name) ? amountSet.get(l.name) * maxAngleOf(l) : sashFor(l, now).angle);
// What a window's opening amount gives now: its angle, the free share of the opening, and the opening
// factor EnergyPlus gets; or closed.
function amountText(l) {
  const now = airflow.conditions.open[l.name];
  if (!(now > 0)) return 'closed';
  if (l.door) { const angle = doorAmountOf(l.name) * DOOR_MAX_ANGLE; return `${fmt(angle, 0)}°, ${fmt(100 * now, 0)}% free`; }
  const angle = sashAngleNow(l, now);
  return `${fmt((100 * angle) / maxAngleOf(l), 0)}% of its travel: ${fmt(angle, 0)}°, ${fmt(100 * now, 0)}% free (EnergyPlus opening factor ${fmt(now, 2)})`;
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
  rows.push(popSec(`${faceWord(at)} · windows`, 'The window array on this face of the zone: set out along it by number or spacing, every window of it the same type unless broken out'));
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
        rows.push(`<b>Window ${k + 1} · broken from array</b>`);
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

function legend() {
  const chip = (color, label, title = '') => `<span${title ? ` title="${esc(title)}"` : ''}><i style="background:${color}"></i>${esc(label)}</span>`;
  const items = [];
  const ramp = (colors, w = 36) => `<i style="background:linear-gradient(90deg,${colors.map((c) => '#' + c.getHexString()).join(',')});width:${w}px"></i>`;
  if ($('color-by').value === 'pressure') {
    items.push(`<span title="Pressure difference across each surface in the hour solved, inside minus outside at the surface's height. Blue: outside pressure is higher, so air is pushed into the room through any opening or leak; red: pushed out. Square-root scale, so small differences still show.">${ramp([pressureColor(-pressureRange, pressureRange), pressureColor(0, pressureRange), pressureColor(pressureRange, pressureRange)], 48)}Pushed in ${pressureRange} Pa … pushed out ${pressureRange} Pa</span>`);
    items.push(chip(NO_PRESSURE, 'No airflow across it', 'Surfaces on the ground or between parts of the same zone carry no flow in the network.'));
  } else if ($('color-by').value === 'co2') {
    if (airflow) {
      const [lo, mid, hi] = CO2_SCALE;
      items.push(`<span title="${esc(CO2_HELP)} Each zone's surfaces take its colour.">${ramp([co2Color(lo), co2Color(mid), co2Color(hi)], 48)}CO₂ ${lo} … ${mid} … ${hi}+ ppm</span>`);
    } else items.push('<span class="muted">CO₂ needs the airflow on</span>');
  } else if ($('color-by').value === 'people') {
    const top = peopleTop();
    items.push(`<span title="People per square metre of floor in each zone this hour: its peak density times its occupancy schedule's fraction now. Pale: nobody there.">${ramp([peopleColor(0, top), peopleColor(top / 2, top), peopleColor(top, top)], 48)}Occupancy 0 … ${fmt(top, 2)} people/m² this hour</span>`);
  } else if ($('color-by').value === 'zone') {
    Object.keys(model.zones).forEach((z, i) => items.push(chip(`#${zoneColor(i).getHexString()}`, z)));
  } else if ($('color-by').value !== 'white') {
    const types = new Set(Object.values(model.surfaces).map((s) => s.csType));
    for (const [t, c] of Object.entries(TYPE_COLORS)) if (types.has(t)) items.push(chip(c, t));
  }
  // (only colour scales here: the wind rose's speeds show on pointing at it, windTip)
  if (sky.shown && sky.layers.dots && weather) {
    const names = ventBandLabels(ventLimits());
    items.push('<span title="Every daylit hour of the weather file, as a dot where the sun stood then, by whether the windows may open">Weather hours:</span>');
    for (const b of VENT_BANDS) items.push(chip(b.color, names[b.key][0], names[b.key][1]));
  }
  // The cuts: each plane's fill and its particles, by their gradient over their range.
  const shownPlanes = slices.visible ? view.sections.planes.filter((q) => q.shown && !q.off) : [];
  const UNIT = { temperature: '°C', speed: 'm/s', co2: 'ppm' }, WORD = { temperature: 'temperature', speed: 'speed', co2: 'CO₂' };
  const figure = (k, v) => (k === 'speed' ? +v.toPrecision(2) : k === 'co2' ? Math.round(v) : fmt(v, 1));
  const cutKey = (sh, who) => {
    const stops = [0, 0.25, 0.5, 0.75, 1].map((x) => rampAt(sh.ramp, sh.flip ? 1 - x : x));
    const how = sh.how || 'over the range set in its pop-up';
    const cap = sh.cap?.on ? (c) => `<i class="capkey" style="background:${c}"></i>` : () => '';
    return `<span title="${who}: air ${WORD[sh.field]}, ${how}${sh.field === 'speed' ? ', on a log scale' : ''}${sh.cap?.on ? '; below and above the range in the colours at its ends' : ''}">${cap(sh.cap?.lo)}${ramp(stops, 48)}${cap(sh.cap?.hi)}${who}: ${WORD[sh.field]} ${figure(sh.field, sh.range[0])} … ${figure(sh.field, sh.range[1])} ${UNIT[sh.field]}</span>`;
  };
  for (const q of shownPlanes) {
    const who = shownPlanes.length > 1 ? q.name : 'Cut';
    if (q.shown.fill) items.push(cutKey(q.shown.fill, who));
    if (q.shown.part) items.push(cutKey(q.shown.part, `${who} particles`));
    else if (q.air.particles && q.air.color === 'plain') items.push(chip('#000000', `${who} particles: plain`));
  }
  // Particles: the 3D ones and those in the cuts, each by its own colour setting; one entry when they agree.
  const particleKey = (mode, who) => {
    if (mode === 'speed') {
      const stops = [0, 0.25, 0.5, 0.75, 1].map((x) => speedColor(SPEED_RANGE[0] * (SPEED_RANGE[1] / SPEED_RANGE[0]) ** x));
      return `<span title="${who} colour: air speed, on a log scale (each step ten times faster)">${ramp(stops, 48)}${who}: speed ${SPEED_RANGE[0]} … ${SPEED_RANGE[1]} m/s</span>`;
    }
    if (mode === 'co2') return `<span title="${who} colour: the CO2 of the air they carry; amber from 1000 ppm, where rooms feel stuffy">${ramp(CO2_SCALE.map((c) => co2Color(c)), 48)}${who}: CO₂ ${CO2_SCALE[0]} … ${CO2_SCALE[2]}+ ppm</span>`;
    if (mode === 'none') return chip('#000000', `${who}: black`);
    return `<span title="${who} colour: the temperature of the air they carry">${ramp([temperatureColor(14), temperatureColor(22), temperatureColor(30)])}${who}: 14–30 °C</span>`;
  };
  if ($('show-air').checked && air.gradient) items.push(cutKey({ field: $('air-color').value, ...air.gradient, how: 'over the range set in Layers' }, 'Particles'));
  if (view.problems.length) items.push(chip(PROBLEM, 'Geometry fault', 'A surface a model check finds standing wrong: facing the wrong way, not closing its zone, out of line with its partner. Red on both sides; its arrow points the way EnergyPlus takes as its outside, from the order of its corner points. The checks are listed under Model details.'));
  $('legend').innerHTML = items.join('');
}

$('color-by').addEventListener('change', (e) => { view.setColorBy(e.target.value); legend(); });
$('show-shading').addEventListener('change', (e) => view.setShadingVisible(e.target.checked));
// The thickness switch: off, the thin surfaces as modelled; on, the location line chosen.
const wallMode = () => ($('wall-thick').checked ? $('walls').value : 'thin');
$('walls').addEventListener('change', () => view.setWalls(wallMode()));
$('wall-thick').addEventListener('change', () => { $('walls').disabled = !$('wall-thick').checked; view.setWalls(wallMode()); });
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
  if (view.selectedPolys?.length) view.zoomTo(view.selectedPolys);
  else popMessage('Select something first: a surface, window, zone or clipping plane.');
});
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
$('surface-heat').addEventListener('change', () => solveAir());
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
  if (keyframes.length) followKeyframes(hour);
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

// ---------- window keyframes ----------
// The windows and doors kept at an hour (◆ Keyframe): the Windows, Doors and Sashes settings and every
// window or room set one by one. From each keyframe's hour until the next they hold, as the day plays,
// as it is baked and as the hour is moved; before the first, the first holds. Editing windows between
// keyframes changes only what is shown until the hour moves, unless it is kept as a keyframe.
let keyframes = [], kfHour = null;
function windowState() {
  return { windows: $('windows').value, doors: $('doors').value, sash: $('sash-type').value,
    windowSet: [...windowSet], roomSet: [...roomSet], sashSet: [...sashSet].map(([k, v]) => [k, { ...v }]), amountSet: [...amountSet] };
}
const sameState = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function keyframeAt(hour) {
  if (!keyframes.length) return null;
  return [...keyframes].reverse().find((k) => k.hour <= hour) || keyframes[0];
}
// Puts the windows as a keyframe has them, when the hour has moved to another keyframe's span.
function followKeyframes(hour) {
  const k = keyframeAt(hour);
  if (!k || kfHour === k.hour) return;
  kfHour = k.hour;
  const s = k.state;
  $('windows').value = s.windows; $('doors').value = s.doors; $('sash-type').value = s.sash;
  windowSet.clear(); roomSet.clear(); sashSet.clear(); amountSet.clear();
  for (const [n, v] of s.windowSet) windowSet.set(n, v);
  for (const [n, v] of s.roomSet) roomSet.set(n, v);
  for (const [n, v] of s.sashSet) sashSet.set(n, { ...v });
  for (const [n, v] of s.amountSet) amountSet.set(n, v);
}
function saveKeyframe() {
  const hour = hourEnding() - 1, state = windowState();
  keyframes = keyframes.filter((k) => k.hour !== hour).concat({ hour, state }).sort((a, b) => a.hour - b.hour);
  kfHour = hour;
  showKeyframes();
}
// What a keyframe holds, in a few words.
function keyframeWords(s) {
  const mode = { open: 'all open', closed: 'all closed', results: 'as in results' }[s.windows] || s.windows;
  const own = s.windowSet.filter(([n]) => !isDoor(n)).length + s.roomSet.length, doors = s.windowSet.filter(([n]) => isDoor(n)).length;
  return [`windows ${mode}`, s.sash !== 'casement' ? s.sash : null, own ? `${own} set one by one` : null, s.amountSet.length ? `${s.amountSet.length} opening${s.amountSet.length === 1 ? '' : 's'} set` : null,
    `doors ${s.doors}${doors ? `, ${doors} set` : ''}`].filter(Boolean).join(', ');
}
function showKeyframes() {
  const hour = hourEnding() - 1, now = keyframeAt(hour), changed = now && !sameState(now.state, windowState());
  $('keyframes').innerHTML = keyframes.length ? keyframes.map((k) => `<div class="kfrow${k === now ? ' on' : ''}"><button type="button" class="linkbtn" data-kf="go" data-h="${k.hour}" title="Go to ${pad2(k.hour)}:00">${pad2(k.hour)}:00</button>`
    + `<span class="muted">${esc(keyframeWords(k.state))}</span><button type="button" class="pbtnx" data-kf="del" data-h="${k.hour}" title="Remove this keyframe">×</button></div>`).join('')
    : '<span class="muted">None: set the windows, then ◆ Keyframe.</span>';
  $('keyframe').disabled = !model;
  $('keyframe').textContent = changed ? '◆ Keyframe *' : '◆ Keyframe';
  $('keyframe').title = (changed ? `The windows differ from the keyframe at ${pad2(now.hour)}:00: keep them as a keyframe at ${pad2(hour)}:00. ` : '') + 'Keep the windows and doors as they are now as a keyframe at this hour. From then on, as the day plays (and in bakes) they change at each keyframe and hold until the next. The keyframes are listed in the Play day menu.';
}
$('keyframe').addEventListener('click', saveKeyframe);
$('keyframes').addEventListener('click', (e) => {
  const b = e.target.closest('[data-kf]');
  if (!b) return;
  const h = Number(b.dataset.h);
  if (b.dataset.kf === 'del') { keyframes = keyframes.filter((k) => k.hour !== h); kfHour = null; showKeyframes(); return; }
  const el = $('hour'); el.value = h * 60; el.dispatchEvent(new Event('input', { bubbles: true }));
});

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
function ribbon(k) {
  for (const b of document.querySelectorAll('.ribtabs [data-rib]')) b.setAttribute('aria-selected', String(b.dataset.rib === k));
  for (const p of document.querySelectorAll('.calcbar .ribbon')) p.hidden = p.dataset.panel !== k;
  document.body.classList.remove('bartucked');
  try { localStorage.setItem('natvent-ribbon', k); } catch { /* not kept */ }
}
for (const b of document.querySelectorAll('.ribtabs [data-rib]')) b.addEventListener('click', () => ribbon(b.dataset.rib));
try { const k = localStorage.getItem('natvent-ribbon'); if (k && document.querySelector(`.ribtabs [data-rib="${k}"]`)) ribbon(k); } catch { /* not kept */ }
$('tuck').addEventListener('click', () => {
  const on = document.body.classList.toggle('bartucked');
  $('tuck').textContent = on ? '▾' : '▴';
  $('tuck').title = on ? 'Show all the settings' : 'Fold the settings to one line';
});
new ResizeObserver(() => document.documentElement.style.setProperty('--cbh', `${$('drop').offsetHeight}px`)).observe($('drop'));
// A menu in a view's bar closes on a click anywhere outside it.
document.addEventListener('pointerdown', (e) => {
  for (const d of document.querySelectorAll('details.dd[open]')) if (!d.contains(e.target)) d.open = false;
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
  undoStack.length = 0; redoStack.length = 0; modelEdited = false; axisCache = null; schedCache.clear();
  edits = 0;
  keyframes = []; kfHour = null;
  $('lib-open').disabled = false;
  libOpen = null;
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
  occ = { ...newOccupancy(), lib: occ.lib }; occCache.clear(); occView.update(occ, occFigures, null); // another model: the library kept
  $('results-file').value = '';
  windowSet.clear(); roomSet.clear(); sashSet.clear(); amountSet.clear();
  const a = ((footprintAxis(m).azimuth - m.site.northAxis) * Math.PI) / 180;
  view.longAxis = Math.atan2(Math.cos(a), Math.sin(a)); // the footprint's long side, from model x
  view.cube.setNorth(-m.site.northAxis, buildingNorth(m));
  view.frame(); // framed again now its norths are known: from the south-west of the building's north
  sky.turned = null;
  setResults(null); // results belong to the previous model; this also solves the network
  queueMicrotask(airCorner);
  if ($('show-air').checked) air.play();
  view.setColorBy($('color-by').value);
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
let modelEdited = false;
// geometry: the edit moves or resizes something, so the room air's cells are laid out again (about a
// second for Example_02); settings and assemblies keep them.
function applyEdit(change, what, { geometry = false } = {}) {
  if (!model) return false;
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
function offerAt(wall, p) {
  const s = model?.surfaces[wall], ext = s && wallExtent(model, wall), door = placing === 'door';
  if (!ext) return null;
  const mt = massing && massingTarget({ kind: 'surface', item: s });
  let w, h, sill;
  if (door) { w = DOOR.width; sill = DOOR.sill; h = Math.min(DOOR.height, ext.z1 - ext.z0 - sill - 0.05); }
  else {
    const like = s.windows.map((n) => windowRect(model, n)).find(Boolean) || model.zones[s.zone].windows.map((n) => windowRect(model, n)).find(Boolean);
    w = like ? like.s1 - like.s0 : 1.2; h = like ? like.z1 - like.z0 : 1.5; sill = like ? like.z0 - ext.z0 : 0.9;
  }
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
  return { kind: door ? 'door' : 'window', wall, r, ends: [P(r.s0, r.z0), P(r.s1, r.z0)], corners: [P(r.s0, r.z0), P(r.s1, r.z0), P(r.s1, r.z1), P(r.s0, r.z1)], out: f.out, problem, massing: onMassing };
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
function placeOffer(o) {
  if (!o || o.problem) return;
  if (o.massing) {
    const { zone, face, u, w, h, sill } = o.massing;
    if (o.kind === 'door') massingChange((x) => { addDoor(x, zone, face, u); }, 'door added');
    else massingChange((x) => { addOpening(x, zone, face, u, { w, h, sill }); }, 'window added');
    return;
  }
  applyEdit((tx, m) => addWindow(tx, m, o.wall, o.r, o.kind === 'door' ? 'Door' : 'Window'), `${o.kind} added on ${o.wall}`, { geometry: true });
}
// A massing's window put on its own, moved or resized in its wall (r: edit.js's rectangle).
function openingEdit(name, r) {
  const at = massingOpening(massing, name), f = windowRect(model, name)?.frame;
  if (!at || !f) return false;
  const c = (r.s0 + r.s1) / 2, u = alongFace(at, [f.right[0] * c + f.out[0] * f.plane, f.right[1] * c + f.out[1] * f.plane]);
  return massingChange((x) => { setOpening(x, at.id, at.zone, at.face, u, { w: r.s1 - r.s0, h: r.z1 - r.z0, sill: r.z0 - at.z0 }); }, 'window moved or resized');
}
function setPlacing(kind) {
  placing = kind;
  $('place-window').setAttribute('aria-pressed', String(kind === 'window'));
  $('place-door').setAttribute('aria-pressed', String(kind === 'door'));
  if (!kind) { offer3d = null; showOffer(null); }
  if (kind) { view.select(null); tools.stop?.(); cmdLine?.remember(TOOL_COMMAND[kind]); }
  ws.selection?.(); // the plans' offers drawn again (gone)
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
    offerMesh.renderOrder = 40;
    offerMesh.userData.noSection = true;
    view.scene.add(offerMesh);
  }
  view.render();
}
$('place-window').addEventListener('click', () => setPlacing(placing === 'window' ? null : 'window'));
$('place-door').addEventListener('click', () => setPlacing(placing === 'door' ? null : 'door'));
$('draw-zone').addEventListener('click', () => { if (!model || massing) return; if (tools.tool === 'room') tools.stop(); else { setPlacing(null); tools.start('room'); } });
view.renderer.domElement.addEventListener('pointermove', (e) => {
  if (!placing || e.buttons) return;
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
  box.innerHTML = `<div class="pophd"><span class="popttl">Delete wall · one room</span></div><div class="popbody"><div class="muted">The rooms either side become one. Keep the settings of:</div>`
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
    { name: 'Populate', also: ['Library', 'People', 'Furniture', 'Lights'], run: () => occLibSet(true), title: 'Open the Populate library: people, furniture and lights to draw' },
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
    { name: 'New massing', run: click('new-blank') },
    { name: 'Example massing', run: click('new-massing') },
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
const popSnap = () => ({ win: windowState(), planes: view.sections.selected ? view.sections.state() : null, viewAir: airRecord() ? { rec: airRecord(), air: structuredClone(airRecord().air) } : null });
function setWindowState(s) {
  $('windows').value = s.windows; $('doors').value = s.doors; $('sash-type').value = s.sash;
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
for (const el of [$('info'), $('windows'), $('doors'), $('sash-type'), $('windows-reset')]) {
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
function popMessage(text) {
  const body = !$('info').hidden && $('info').querySelector('.popbody');
  if (body) { body.insertAdjacentHTML('afterbegin', `<div class="error-text popmsg">${esc(text)}</div>`); return; }
  let t = document.querySelector('.notice');
  if (!t) { t = document.createElement('div'); t.className = 'notice'; document.body.appendChild(t); }
  t.textContent = text;
  const r = $('viewer').getBoundingClientRect();
  Object.assign(t.style, { left: `${r.left + r.width / 2}px`, top: `${r.top + 12}px` });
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
  modelEdited = true;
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
  view.cube.setNorth(-m.site.northAxis, buildingNorth(m));
  view.setColorBy($('color-by').value);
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
  if (win && t.matches('input, select, textarea')) {
    e.preventDefault(); e.stopImmediatePropagation();
    t.blur();
    if (win.id === 'info') { if (winEdit.active) winEdit.stop(); view.sections.select(null); view.select(null); }
    else if (win.classList.contains('lvpop')) levelEdits.select(null);
    else win.hidden = true;
    return;
  }
  const menus = [...document.querySelectorAll('details.dd[open]')];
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
  const t = e.target, zone = named && model?.zones[named] ? named : selected && model?.zones[selected] ? selected : null;
  if (!model) return;
  if (t.dataset.zcons && zone) {
    const list = Object.values(model.surfaces).filter((x) => x.zone === zone && x.csType === t.dataset.zcons);
    applyEdit((tx, m) => { if (TYPICAL_ASSEMBLIES[t.value]) addTypicalAssembly(tx, t.value); for (const x of list) setSurfaceConstruction(tx, m, x.name, t.value); }, `${zone} ${t.dataset.zcons} assembly ${t.value}`);
    return;
  }
  // the zone's peak occupancy from a code figure (occupancies.js), kept as the tool's own record of it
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
    if (t.value.trim() && t.value.trim() !== m) applyEdit((tx) => rename(tx, 'material', m, t.value), `material ${m} renamed`);
  } else if (act === 'asm-name' && base) {
    if (t.value.trim() && t.value.trim() !== base) { libOpen = t.value.trim(); applyEdit((tx) => rename(tx, 'construction', base, t.value), `assembly ${base} renamed`); }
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
  else if (act === 'asm-edit') editAssembly(b.dataset.v);
  else if (act === 'wall-flip' || act === 'fline-flip') flipSelected();
  else if (act === 'wall-del') { const f = current(); if (f?.kind === 'wall') { const b = wallBetween(f); view.select(null); if (b?.zones.length > 1) deleteWallAsk(b); else massingChange((x) => deleteWall(x, f.item.id), 'wall deleted'); } }
  else if (act === 'layer-del' && base) applyEdit((tx) => removeLayer(tx, base, i), `layer of ${base}`);
  else if (act === 'layer-up' && base) applyEdit((tx) => moveLayer(tx, base, i, -1), `layer of ${base}`);
  else if (act === 'layer-down' && base) applyEdit((tx) => moveLayer(tx, base, i, 1), `layer of ${base}`);
  else if (act === 'layer-add' && base) applyEdit((tx) => { const l = layersOf(tx.epjson.Construction[base]); addLayer(tx, base, l.length, l[l.length - 1]); }, `layer of ${base}`);
  else if (act === 'copy' && s && base) {
    const box = b.closest('.poprow').querySelector('[data-act=copy-name]'), name = (box.value || box.placeholder).trim();
    if (name) applyEdit((tx, m) => { copyConstruction(tx, base, name); setSurfaceConstruction(tx, m, s.name, name); }, `copy of ${base}`);
  } else if (act === 'winedit' && model.windows[selected]) {
    if (winEdit.name === selected) winEdit.stop(); else winEdit.start(selected);
    showInfo(current());
  } else if (act === 'lib-tab') { libTab = b.dataset.v; renderLibrary(); }
  else if (act === 'asm-open') { libOpen = libOpen === b.dataset.v ? null : b.dataset.v; renderLibrary(); }
  else if (act === 'asm-new') {
    const first = materialNames()[0];
    let made = null;
    if (first) applyEdit((tx) => { made = newConstruction(tx, 'New assembly', [first]); }, 'new assembly');
    if (made) { libOpen = made; renderLibrary(); }
  } else if (act === 'asm-del') applyEdit((tx) => removeConstruction(tx, b.dataset.v), `assembly ${b.dataset.v} removed`);
  else if (act === 'mat-new') applyEdit((tx) => newMaterial(tx, $('lib-kind').value, 'New material'), 'new material');
  else if (act === 'mat-del') applyEdit((tx) => removeMaterial(tx, b.dataset.v), `material ${b.dataset.v} removed`);
}
$('massing').addEventListener('change', onChange);
for (const id of ['info', 'library']) {
  $(id).addEventListener('change', onChange);
  $(id).addEventListener('keydown', onKey);
  $(id).addEventListener('click', onClick);
}
function refreshPanels() { showInfo(current()); renderLibrary(); massingUI.render(); }

// ---------- massing ----------
// A building modelled from scratch: zones standing on levels, each face with a window array
// (src/model/massing.js). The massing is kept beside the model; each change to it rewrites the model's
// geometry as one undoable edit, keeping the assemblies, loads and settings changed since.
let massing = null;
const massingUI = massingPanel($('massing'), {
  get: () => massing, model: () => model, change: massingChange,
  zoneExtra: (name) => zoneExtraRows(name),
  onPick: (name) => { if (model?.zones[name] && selected !== name) view.select(name); },
  onRendered: (box) => occScheduleMount(box),
});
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
  const b = e.target.closest('[data-zsetapply]');
  if (!b || !model) return;
  const name = $('info').querySelector('[data-zsetname]')?.value, every = $('info').querySelector('[data-zsetall]')?.checked;
  const zone = selected && model.zones[selected] ? selected : null;
  if (!name || !ASSEMBLY_SETS[name] || (!zone && !every)) return;
  applyAssemblySet(name, every ? Object.keys(model.zones) : [zone]);
});
// A typical set's assemblies given to the zones' surfaces, class by class (a shared surface's other
// side too, reversed).
function applyAssemblySet(name, zones) {
  const set = ASSEMBLY_SETS[name], on = new Set(zones);
  applyEdit((tx, m) => {
    for (const s of Object.values(m.surfaces)) {
      const key = on.has(s.zone) && CLASS_KEY[s.csType];
      if (!key || !set[key]) continue;
      setSurfaceConstruction(tx, m, s.name, addTypicalAssembly(tx, set[key][0]));
    }
  }, `${name} assemblies given to ${zones.length === 1 ? zones[0] : `${zones.length} zones`}`);
}
function zoneAssemblyRows(name) {
  const opts = Object.keys(ASSEMBLY_SETS).map((n) => `<option>${esc(n)}</option>`).join('');
  return [popSec('Typical set', 'A typical assembly for each class of surface, as a BIM tool\'s wall, floor and roof types: picked and applied, they go to every surface of this zone (or of every zone), shared surfaces on both sides'),
    `<div class="poprow"><select class="popsel wide" data-zsetname title="The set">${opts}</select></div>`
    + `<div class="poprow"><label class="chk" title="Give the set to every zone of the model, not only this one"><input type="checkbox" data-zsetall> Every zone</label><button type="button" class="pbtn" data-zsetapply title="Give this set's assemblies to the zone's surfaces, class by class">Apply</button></div>`,
    ...zoneConstructionRows(name)];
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
    const opts = (one ? '' : '<option selected disabled>mixed</option>') + names.map((n) => `<option${n === one ? ' selected' : ''}>${esc(n)}</option>`).join('')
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
  onCut3d: cut3d,
  setCut: (id, cut) => viewsChange((x) => { const v = x.views.find((y) => y.id === id); if (v) v.cut = cut; }, `plan cut ${fmt(cut, 2)} m above its level`),
  // a view's Air: the clipping plane linked to it (made, if it has none), its settings in the pop-up;
  // the view shows that plane's own cut of the air
  onAirSettings: (id, button, host) => {
    // its pop-up opens over this view, under the button (the 3D view may be off the page)
    const r = button.getBoundingClientRect();
    drawnPick = { el: host, x: 0, y: 0, cx: r.left, cy: r.bottom, time: performance.now() };
    if (planeById(namedViews().find((v) => v.id === id)?.plane)) popKey = null; // picked again: placed again
    cut3d(id);
  },
  slices,
  busy: () => !!tools.tool || !!placing,
  norths: () => view.cube.norths || null,
  defaultNorth: () => 'building', // plans: the building's own north up (its walls square to the view) unless a plan chooses another
  // under each zone's name in plans: its peak occupancy, the zone's people at their most (its target)
  zoneNote: (zn) => { const t = occTargetPeople(zn); return t > 0 ? `max ${+t.toFixed(1)} ${+t.toFixed(1) === 1 ? 'person' : 'people'}` : ''; },
  wind: () => (weather ? { speed: Number($('wind').value) || 0, dir: Number($('wind-dir').value) || 0 } : null),
  // a plan edited as the 3D view is: its zones, walls and windows picked and pushed, the tools at work
  editorFor: (d) => (d.host.addEventListener('pointerdown', (e) => {
    const r = d.host.getBoundingClientRect();
    if (getComputedStyle(d.host).position === 'static') d.host.style.position = 'relative';
    drawnPick = { el: d.host, x: e.clientX - r.left, y: e.clientY - r.top, cx: e.clientX, cy: e.clientY, time: performance.now() };
  }, true), new PlanEdit(d, {
    view, tools, massing: () => massing, selected: () => selected,
    occupancyAt: (pe, e) => occAt(pe, e), occupancyAll: (pe, e) => occAllAt(pe, e), occupancyHover: (pe, name) => { const it = occFind(name); return it ? occItemDrawn(pe, it, 'hover') : ''; }, occupancyDrawn: (pe, sel) => occDrawnIn(pe, sel), occupancyDown: (pe, e) => occDown(pe, e),
    roofs: () => roofList(), levelZ: (L) => levelsNow()?.[L]?.z,
    roofMove: (id, which, k, p) => roofMovePoint(id, which, k, p),
    roofMoveEdge: (id, which, k, v) => roofMoveEdge(id, which, k, v),
    select: (name) => { selectNames(name ? [name] : []); },
    selectNames: (names, add) => selectNames(names, add),
    selection: () => selection,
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
// Levels in the views (levels.js): markers in 3D and in sections, a pop-up for the level picked.
const levelHost = () => massing || (model?.levels ? { levels: importedLevels(), imported: true } : null);
const levelEdits = new LevelEdits({
  massing: levelHost, change: massingChange,
  moveImported: (moves, what) => applyEdit((tx, m) => moveLevels(tx, m, moves), what, { geometry: true }),
  renameImported: (L, name) => { impNames[L] = name; levelMarks.draw(); levelEdits.render(); vbar.render(); ws.redraw(); },
  planOf: (L) => namedViews().find((v) => v.kind === 'plan' && v.level === L)?.id ?? null,
  openPlan: (L) => {
    let id = namedViews().find((v) => v.kind === 'plan' && v.level === L)?.id;
    if (id === undefined) {
      const taken = new Set(namedViews().map((v) => v.name)), base = `${levelsNow()[L].name} plan`;
      let name = base;
      for (let k = 2; taken.has(name); k++) name = `${base} ${k}`;
      viewsChange((x) => { x.views ||= []; id = Math.max(0, ...x.views.map((v) => v.id + 1)); x.views.push({ id, kind: 'plan', name, level: L, cut: 1.2 }); }, `plan view ${name} created`);
    }
    ws.swapIn(id);
  },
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
  fromPlane: (id) => { const p = planeById(id); if (p) viewFromPlane(p, planeViewName(p)); },
  onCreated: (id) => ws.swapIn(id),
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
const MASSING_ONLY = ['wall-line'].map((id) => $(id)?.closest('.barsel')).concat([$('wall-chain')?.closest('label')]).filter(Boolean);
function wallTab(on) {
  wallGroup.hidden = !on;
  for (const el of MASSING_ONLY) el.hidden = on !== 'massing';
  if (on === 'imported') {
    const ep = model.epjson, cur = $('wall-asm').value, usualOne = Object.values(ep['BuildingSurface:Detailed'] || {}).find((o) => o.surface_type === 'Wall' && o.outside_boundary_condition === 'Surface')?.construction_name?.replace(/_FLIPPED$/, '');
    const walls = Object.keys(ep.Construction || {}).filter((n) => !n.endsWith('_FLIPPED') && !constructionProperties(ep, n)?.glazing && !/slab|floor|roof/i.test(n)).sort();
    const pick = walls.includes(cur) ? cur : usualOne;
    $('wall-asm').innerHTML = walls.map((n) => `<option${n === pick ? ' selected' : ''}>${esc(n)}</option>`).join('');
    fillBase();
    return;
  }
  if (on) {
    const ep = model.epjson, cur = $('wall-asm').value || 'Generic Exterior Wall';
    const walls = Object.keys(ep.Construction || {}).filter((n) => !n.endsWith('_FLIPPED') && !constructionProperties(ep, n)?.glazing && !/slab|floor|roof/i.test(n)).sort();
    $('wall-asm').innerHTML = walls.map((n) => `<option${n === cur ? ' selected' : ''}>${esc(n)}</option>`).join('');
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
  $('model-tools').hidden = false; $('create-tools').hidden = false; $('populate-tools').hidden = false;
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
  if (p) { viewsChange((x) => { x.views.find((y) => y.id === id).plane = p.id; }, `${v.name} linked to ${p.name}`); showInfo(current()); }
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
function viewFromPlane(p, name) {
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
  if (made) { showInfo(current()); ws.swapIn(made.id); }
}
// The airflow paths in 3D: each curve at 1.2 m over its level, in the building's axes.
function showPaths() {
  view.setPaths?.(massing ? (massing.paths || []).map((p) => ({ name: `path:${p.id}`, pts: pathCurve(p).map((q) => [...turnPlan(q, massing.rot || 0), massing.levels[p.level].z + 1.2]) })) : []);
}
function massingChange(mutate, what) {
  if (!massing) return false;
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
function newBlank(draw = true) { replaceOK(() => newBlankNow(draw)); }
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
  const land = $('landing'), done = () => { land.hidden = true; landAir.stop(); }, drop = $('land-drop');
  $('land-file').addEventListener('change', (e) => { if (e.target.files[0]) { done(); load(e.target.files[0]); } });
  for (const t of [land, drop]) t.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  land.addEventListener('dragleave', (e) => { if (!land.contains(e.relatedTarget)) drop.classList.remove('over'); });
  land.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) { done(); load(f); } });
  $('land-new').addEventListener('click', () => { done(); newBlankNow(true); });
  const help = importHelp($('land-helppop'));
  $('land-help').addEventListener('click', () => help.open());
  $('land-examples').addEventListener('click', (e) => {
    const b = e.target.closest('[data-land]');
    if (!b) return;
    done();
    if (b.dataset.land === 'massing') newMassing(massing0());
    else if (b.dataset.land === 'rhino') $('rhino-example').click();
    else $('examples').querySelector(`[data-i="${b.dataset.land}"]`)?.click();
  });
}
function newMassing(m) {
  massing = m;
  model = importEpJSON(massingEpJSON(massing, { weather }), { fileName: 'Massing.epJSON' });
  $('status').textContent = '';
  document.title = 'Massing · Seep';
  $('export').disabled = false;
  $('export-idf').disabled = false;
  render(model);
  $('mass-open').hidden = false;
  toolMode(false);
  $('massing').hidden = true;
  massingUI.reset(); massingUI.render();
  vbar.render();
  ws.listChanged();
  ribbon('model');
  return true;
}
$('mass-open').addEventListener('click', () => { $('massing').hidden = !$('massing').hidden; massingUI.render(); });

// ---------- the Materials and assemblies window ----------
// The model's library: every material with the figures that define it, and every assembly with its
// layers, each typed over, renamed, added or (when nothing uses it) removed.
let libTab = 'assemblies', libOpen = null;
function renderLibrary() {
  const box = $('library');
  if (box.hidden || !model) return;
  if (box.contains(document.activeElement) && document.activeElement.matches('input, select')) return;
  const ep = model.epjson, scroll = box.querySelector('.libbody')?.scrollTop || 0;
  const tab = (v, label) => `<button type="button" data-act="lib-tab" data-v="${v}" aria-pressed="${libTab === v}">${label}</button>`;
  let body = '';
  if (libTab === 'materials') {
    // One table for each kind of material, its figures under column titles that stay in view.
    for (const type of Object.keys(MATERIAL_FIELDS)) {
      const list = Object.entries(ep[type] || {}).sort(([a], [b]) => a.localeCompare(b));
      if (!list.length) continue;
      body += `<table class="libtable"><thead><tr><th>${MATERIAL_KINDS[type]}</th>`
        + MATERIAL_FIELDS[type].map(([, label, unit]) => `<th class="num">${label}${unit ? `<span class="unit"> ${unit}</span>` : ''}</th>`).join('')
        + '<th class="num" title="Assemblies using it">Used</th><th></th></tr></thead><tbody>';
      for (const [name, m] of list) {
        const uses = materialUses(ep, name);
        body += `<tr data-m="${esc(name)}"><td><input class="libname" data-act="mat-name" value="${esc(name)}" title="${esc(name)}: type a new name"></td>`
          + MATERIAL_FIELDS[type].map(([f, label, unit, per]) => `<td class="num"><input class="popnum" data-act="mat-field" data-f="${f}" data-per="${per}" value="${+((m[f] ?? 0) * per).toFixed(per > 1 ? 1 : 4)}" title="${label}${unit ? `, ${unit}` : ''}"></td>`).join('')
          + `<td class="num">${uses}</td><td>${uses ? '' : `<button type="button" class="pbtn x" data-act="mat-del" data-v="${esc(name)}" title="Remove this material (no assembly uses it)">×</button>`}</td></tr>`;
      }
      body += '</tbody></table>';
    }
    body += `<div class="poprow libfoot"><select id="lib-kind" class="popsel">${Object.entries(MATERIAL_KINDS).map(([t, l]) => `<option value="${t}">${l}</option>`).join('')}</select><button type="button" class="pbtn" data-act="mat-new">New material</button></div>`;
  } else {
    body += '<div class="libasms">';
    for (const name of Object.keys(ep.Construction || {}).filter((n) => !n.endsWith('_FLIPPED')).sort()) {
      const c = constructionProperties(ep, name), uses = constructionUses(ep, name), open = libOpen === name;
      body += `<div class="libasm${open ? ' open' : ''}" data-c="${esc(name)}"><div class="libasmhd">`
        + `<button type="button" class="pbtn more" data-act="asm-open" data-v="${esc(name)}" title="${open ? 'Close' : 'Show and edit its layers'}">${open ? '▾' : '▸'}</button>`
        + `<input class="libname" data-act="asm-name" value="${esc(name)}" title="Its name: type a new one">`
        + `<span class="muted">${c.layers.length} layer${c.layers.length === 1 ? '' : 's'} · ${c.glazing ? (c.uFactor ? `U ${fmt(c.uFactor, 2)}` : 'glazing') : `R ${fmt(c.R, 2)}`} · ${uses} surface${uses === 1 ? '' : 's'}</span>`
        + (uses ? '' : `<button type="button" class="pbtn x" data-act="asm-del" data-v="${esc(name)}" title="Remove this assembly (no surface uses it)">×</button>`)
        + '</div>';
      if (open) body += (c.glazing ? [`<span class="muted">A window's glazing: its layers are set in the material list.</span>`] : assemblyEditor(name, { users: uses }))
        .map((r) => (r.startsWith('<div') ? r : `<div>${r}</div>`)).join('');
      body += '</div>';
    }
    body += '</div><div class="poprow libfoot"><button type="button" class="pbtn" data-act="asm-new" title="A new assembly of one layer, to build up here and give to surfaces from their pop-up">New assembly</button></div>';
  }
  box.innerHTML = `<div class="pophd" title="Drag to move"><span class="popttl">Materials and assemblies</span><span class="seg mini">${tab('assemblies', 'Assemblies')}${tab('materials', 'Materials')}</span>`
    + '<span class="popbtns"><button type="button" data-pop="close" title="Close">×</button></span></div>'
    + `<div class="libbody">${body}</div>`;
  box.querySelector('.libbody').scrollTop = scroll;
}
$('lib-open').addEventListener('click', () => { const box = $('library'); box.hidden = !box.hidden; renderLibrary(); });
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
  applyMeasured(ep, occMeasuredNow()); // the people and lights drawn, where they are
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
  applyMeasured(ep, occMeasuredNow()); // the people and lights drawn, where they are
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
  const set = (s) => { occ = occClone(s); occCache.clear(); if (!occFind(selected)) { selectNames([]); showInfo(null); } else showInfo(current()); occDraw(); occLib.refresh(); };
  undoStack.push({ undo: () => set(before), redo: () => set(after), what, view: true });
  if (undoStack.length > 100) undoStack.shift();
  redoStack.length = 0;
  occDraw();
  occLib.refresh();
}
tools.crowdMode = () => ({ shape: $('crowd-draw').querySelector('[aria-pressed="true"]')?.dataset.draw || (tools.crowdLine?.select || tools.crowdLine?.op ? 'select' : 'rect'), chain: $('crowd-chain').checked, centre: $('crowd-centre').checked, three: $('crowd-3pt').checked, snap: $('crowd-snap').checked });
for (const id of ['crowd-centre', 'crowd-3pt', 'crowd-snap', 'crowd-chain']) $(id).addEventListener('change', () => { tools.crowdClick = null; });
for (const b of $('crowd-draw').querySelectorAll('[data-draw]')) b.addEventListener('click', () => {
  for (const x of $('crowd-draw').querySelectorAll('[data-draw]')) x.setAttribute('aria-pressed', String(x === b));
  $('crowd-chain-l').hidden = b.dataset.draw !== 'line';
  $('crowd-centre-l').hidden = b.dataset.draw !== 'rect' && b.dataset.draw !== 'ellipse';
  $('crowd-3pt-l').hidden = $('crowd-centre-l').hidden;
  $('crowd-snap-l').hidden = b.dataset.draw === 'pick' || b.dataset.draw === 'zone';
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
setFloorsOf((z) => { if (!model || !Number.isFinite(z)) return null; occFloors(z); const p = occFloorCache.by.get(z.toFixed(3)).polys; return p.length ? p : null; });
// A crowd as it would be drawn in a boundary (model axes), not yet added
function occDraftCrowd(shape, level) {
  const z = occLevelZ(level), c = centreOf(shape), floors = occFloors(z);
  // as many people as the room's own density gives for the boundary's area (ASHRAE's office density, 5 per 100 m2, without one)
  const room = floors.find((f) => insidePoly(f.poly, c) && insideShape(shape, c)) || floors.find((f) => f.poly.some((q) => insideShape(shape, q)) || loopsOf(shape)[0].some((q) => insidePoly(f.poly, q)));
  const dens = model.zones[room?.zone]?.people?.density.value || 0.05;
  return { id: 0, level, z, shape, count: Math.max(2, Math.ceil(shapeArea(shape) * Math.max(dens, 0.05))), posture: occPeopleNext, activity: occPeopleNext === 'standing' ? 'standing' : 'typing', seed: occSeedNext, buffer: 0 };
}
function occNewCrowd(shape, level) {
  const cr = occDraftCrowd(shape, level);
  cr.id = occ.next++;
  occSeedNext = Math.floor(Math.random() * 1e6);
  occCommit('people drawn', () => occ.crowds.push(cr));
  selectNames([`crowd:${cr.id}`]);
}
// The boundary's settings (the People bar): shown for People, and for Light and Furniture set to
// Boundary, titled for which.
function occBoundaryBar(tool = tools.tool) {
  const on = tool === 'crowd' || ((tool === 'light' || tool === 'furniture') && tools.arrayMode() === 'boundary');
  crowdGroup.hidden = !on;
  crowdGroup.querySelector('.ribttl').textContent = tool === 'crowd' ? 'People' : 'Boundary';
  queueMicrotask(placeToolset);
}
tools.arrayMode = () => $(tools.tool === 'furniture' ? 'furn-place' : 'light-place').querySelector('[aria-pressed="true"]')?.dataset.place || 'box';
for (const bar of ['light-place', 'furn-place']) for (const b of $(bar).querySelectorAll('[data-place]')) b.addEventListener('click', () => {
  for (const x of $(bar).querySelectorAll('[data-place]')) x.setAttribute('aria-pressed', String(x === b));
  tools.crowdLine = null; tools.crowdClick = null;
  occBoundaryBar();
});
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
  const bar = cat === 'furniture' ? 'furn-place' : 'light-place';
  $(bar).querySelector('[data-place="boundary"]').click();
  if (!['line', 'pick', 'zone'].includes(tools.crowdMode().shape)) $('crowd-draw').querySelector('[data-draw="line"]').click();
  tools.crowdLine = { level: it.level, pts: [], segs: linesOf(shape).map((sg) => sg.map(occPlanPt)), open: null, editing: name };
  document.body.classList.add('bedit');
  popMessage('Editing the boundary: Delete takes off the line under the pointer, Lines, Pick walls or Zone add more, Enter keeps it; Esc leaves it as it was.');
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
  // its lines are shown and added to in Lines or Pick walls
  if (!['line', 'pick'].includes(tools.crowdMode().shape)) $('crowd-draw').querySelector('[data-draw="line"]').click();
  tools.crowdLine = { level: c.level, pts: [], segs: linesOf(c.shape).map((s) => s.map(occPlanPt)), open: null, editing: id };
  document.body.classList.add('bedit');
  popMessage('Editing the boundary: Delete takes off the line under the pointer, Lines and Pick walls add more, Enter makes it again; Esc leaves it as it was.');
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
for (const b of $('occ-fill').querySelectorAll('[data-fill]')) b.addEventListener('click', () => {
  for (const x of $('occ-fill').querySelectorAll('[data-fill]')) x.setAttribute('aria-pressed', String(x === b));
  occFill = b.dataset.fill;
  occDraw();
});
// What a box or boundary being drawn would place (occtools.js draws it as it goes), in the tools' own
// axes: an array's members and its first direction ({ pts, u, spec, overlaps }), or a crowd's people
// ({ pts, count }); null where nothing would be.
tools.arrayPreview = (cat, { box, shape }, level) => {
  let it;
  if (shape) {
    const sh = occModelShape(shape), b = boxIn(sh);
    if (!(b.bw > 0.3 && b.bh > 0.3)) return null;
    it = occDraftArray(cat, { c: occPlanPt(b.c), u: occPlanDir(b.u), bw: b.bw, bh: b.bh }, level, { shape: sh });
  } else it = occDraftArray(cat, box, level);
  return { pts: fittings(it).map(occPlanPt), u: occPlanDir(it.box.u), spec: presetOf(occ, it.preset), overlaps: occOverlaps(it) > 0 };
};
tools.crowdPreview = (shape, level) => {
  const cr = occDraftCrowd(occModelShape(shape), level);
  cr.count = Math.min(cr.count, 400);
  return { pts: scatter(cr, occFloors(cr.z)).people.map((q) => occPlanPt([q.x, q.y])), count: cr.count };
};
tools.onLight = ({ box, level }) => occNewArray(tools.tool === 'furniture' ? 'furniture' : 'light', box, level);
tools.placeName = (cat) => presetOf(occ, occActive[cat])?.name || '';
tools.placeSpec = (cat) => presetOf(occ, occActive[cat]); // the preset placed next: its sizes, for the tool's preview
function occListOf(kind) { return kind === 'crowd' ? occ.crowds : kind === 'furn' ? occ.furniture : occ.lights; }
const occFind = (name) => {
  const m = /^(crowd|light|furn):(\d+)$/.exec(String(name || ''));
  return m ? occListOf(m[1]).find((x) => x.id === Number(m[2])) : null;
};
const occKind = (it) => (it && 'shape' in it ? 'crowd' : it && 'seats' in it ? 'furn' : 'light');
const occNameOf = (it) => `${occKind(it)}:${it.id}`;

// ----- the library (objlib.js) -----
// The people the library offers to draw (their posture), and the one drawn next
const OCC_PEOPLE = [{ id: 'seated', name: 'Seated', note: '0.85 m apart' }, { id: 'standing', name: 'Standing', note: '0.65 m apart' }];
let occPeopleNext = 'seated';
// open or closed (the ribbon's Library, its ×), remembered in this browser; a draw command ending leaves it
let occLibOpen = (() => { try { return localStorage.getItem('nvv.objlib.open') === '1'; } catch { return false; } })();
function occLibSet(open) {
  occLibOpen = open;
  try { localStorage.setItem('nvv.objlib.open', open ? '1' : '0'); } catch { /* not kept */ }
  occLibShow();
}
$('pop-lib').addEventListener('click', () => occLibSet(!occLibOpen));
const occLib = new ObjLibrary($('objlib'), {
  lib: () => occ.lib,
  people: () => OCC_PEOPLE,
  uses: (id) => [...occ.lights, ...occ.furniture].filter((x) => x.preset === id).length,
  state: () => {
    const t = tools.tool, sel = occFind(selected);
    const drawing = t === 'crowd' && tools.crowdLine?.editing == null ? { cat: 'people', id: occPeopleNext } : t === 'light' || t === 'furniture' ? { cat: t, id: occActive[t] } : null;
    const selItem = !sel ? null : occKind(sel) === 'crowd' ? { cat: 'people', id: sel.posture === 'standing' ? 'standing' : 'seated' } : { cat: occCatOf(occKind(sel)), id: sel.preset };
    return { drawing, selected: selItem };
  },
  // a tile clicked: its draw command started (or the item it draws switched); on the one being drawn, stopped
  onPick: (cat, id) => {
    if (!massing && !model) return;
    const tool = cat === 'people' ? 'crowd' : cat, same = tools.tool === tool && (cat === 'people' ? occPeopleNext === id : occActive[cat] === id);
    if (same) { tools.stop(); occLibShow(); return; }
    if (cat === 'people') occPeopleNext = id; else { occActive[cat] = id; occBarNames(); }
    if (tools.tool !== tool || tools.crowdLine?.editing != null) { setPlacing(null); tools.start(tool); }
    else if (tools.last) tools.preview(tools.last);
    occLibShow();
  },
  onClose: () => occLibSet(false),
  onSet: (id, key, v) => { const p = presetOf(occ, id); if (!p) return; occCommit(`${p.name} changed`, () => { if (key === 'name') p.name = v; else setPreset(occ, p, key, v); }); showInfo(current()); },
  onDuplicate: (id) => {
    const p = presetOf(occ, id);
    if (!p) return;
    // with a light or piece made from it selected (no tool on): the copy is its, to change it alone
    const it = !tools.tool && occFind(selected), mine = it && occKind(it) !== 'crowd' && it.preset === id;
    let q;
    occCommit(`${p.name} duplicated`, () => { q = duplicatePreset(occ, p); if (mine) applyPreset(it, q); });
    occActive[p.cat] = q.id; occBarNames(); occLib.focus = { cat: p.cat, id: q.id }; occLibShow();
    if (mine) showInfo(current());
  },
  onDelete: (id) => { const p = presetOf(occ, id); if (!p?.own) return; occCommit(`${p.name} deleted`, () => { occ.lib = occ.lib.filter((x) => x !== p); }); if (occActive[p.cat] === id) occActive[p.cat] = occ.lib.find((x) => x.cat === p.cat).id; occBarNames(); occLibShow(); },
});
// the bars name the preset placed next
function occBarNames() { $('light-pick').textContent = presetOf(occ, occActive.light)?.name || ''; $('furn-pick').textContent = presetOf(occ, occActive.furniture)?.name || ''; }
// The library shown while it is open (the item being drawn lit, the selection's outlined); the ribbon's
// Library pressed with it.
function occLibShow() {
  $('pop-lib').setAttribute('aria-pressed', String(occLibOpen));
  if (!occLibOpen || (!massing && !model)) { occLib.hide(); return; }
  occLib.show();
}

// ----- in a plan -----
const occPx = (pe, q) => { const o3 = view.origin || [0, 0, 0]; return pe.d.toPx(q[0] - o3[0], q[1] - o3[1]); };
const occAtPx = (pe, x, y) => { const o3 = view.origin || [0, 0, 0], [u, v] = pe.d.fromPx(x, y); return [u + o3[0], v + o3[1]]; };
const occPxPerM = (pe) => { const a = pe.d.toPx(0, 0), b = pe.d.toPx(1, 0); return Math.hypot(b[0] - a[0], b[1] - a[1]); };
// the plan's right and up as model directions
const occAxes = (pe) => { const o = occAtPx(pe, 0, 0), r = occAtPx(pe, 100, 0), up = occAtPx(pe, 0, -100), n = (a) => { const L = Math.hypot(a[0], a[1]) || 1; return [a[0] / L, a[1] / L]; }; return [n([r[0] - o[0], r[1] - o[1]]), n([up[0] - o[0], up[1] - o[1]])]; };
const PEOPLE_COLOR = '#C65D3B', LIGHT_COLOR = '#B8860B', FURN_COLOR = '#7A6A58';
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
function occItemDrawn(pe, it, look) {
  // look: 'sel' (selected), 'hover' (what a click would take: Tab steps through what is under the pointer), 'ghost' (a paste) or null
  const k = occPxPerM(pe), col = look === 'sel' || look === 'hover' ? 'var(--glass)' : look === 'ghost' ? '#7FA6A0' : null;
  let g = '';
  const pts = (P) => P.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ');
  if (occKind(it) === 'crowd') {
    // its boundary only while it is selected (or carried to a paste)
    const c = col || PEOPLE_COLOR, loops = loopsOf(it.shape).map((L) => L.map((q) => occPx(pe, q))), P = loops.flat();
    if (look) g += `<path d="${loops.map((L) => `M${L.map((q) => q.map((v) => v.toFixed(1)).join(',')).join('L')}Z`).join('')}" fill="${c}" fill-opacity="0.08" fill-rule="evenodd" stroke="${c}" stroke-width="${look === 'sel' ? 1.8 : 1}" stroke-dasharray="6 4"/>`;
    if (look === 'sel' && it.buffer > 0) g += occBufferLine(pe, insetLoops(loopsOf(it.shape), it.buffer, (p) => insideShape(it.shape, p)));
    const r = peopleOf(it), rad = Math.max(2.5, 0.22 * k);
    for (const [i, p] of r.people.entries()) {
      if (look !== 'ghost' && occPresent && !occPresent.has(`c${it.id}.${i}`)) continue;
      const [x, y] = occPx(pe, [p.x, p.y]);
      if (p.seated) {
        const bx = x - Math.cos(p.yaw + Math.PI / 2) * rad * 1.1, by = y + Math.sin(p.yaw + Math.PI / 2) * rad * 1.1;
        g += `<rect x="${(bx - rad * 0.9).toFixed(1)}" y="${(by - rad * 0.9).toFixed(1)}" width="${(rad * 1.8).toFixed(1)}" height="${(rad * 1.8).toFixed(1)}" fill="none" stroke="${c}" stroke-width="0.8" opacity="0.6"/>`;
      }
      g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad.toFixed(1)}" fill="${c}" fill-opacity="${p.seated ? 0.35 : 0.8}" stroke="${c}" stroke-width="1"/>`;
    }
    const top = P.reduce((m, q) => (q[1] < m[1] ? q : m), P[0]);
    const here = occPresent ? r.people.filter((_, i) => occPresent.has(`c${it.id}.${i}`)).length : r.fitted;
    if (look === 'sel') g += svgLabel(top[0] + 4, top[1] - 6, occPresent ? `${here} of ${r.fitted} here now` : `${r.fitted}${r.fitted < it.count ? ` of ${it.count}` : ''} people`, { size: 9, fill: c, anchor: 'start' });
    return g;
  }
  if (occKind(it) === 'furn') {
    // a table's top, and a chair at each seat (a chair is its own seat)
    const c = col || FURN_COLOR, [ux, uy] = it.box.u, seats = seatsOf(it);
    if (look === 'sel') g += occArrayBuffer(pe, it);
    if (look === 'sel' && (it.box.bw || it.box.bh)) g += `<polygon points="${pts(occLightBox(it).map((q) => occPx(pe, q)))}" fill="none" stroke="${c}" stroke-width="1" stroke-dasharray="5 4" opacity="0.8"/>`;
    for (const [fi, q] of fittings(it).entries()) {
      const at = (a, b) => occPx(pe, [q[0] + a * ux - b * uy, q[1] + a * uy + b * ux]), o = at(0, 0), ex = at(1, 0), ey = at(0, 1);
      if (it.kind === 'table') g += `<polygon points="${pts([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at((a * it.w) / 2, (b * it.d) / 2)))}" fill="${c}" fill-opacity="0.1" stroke="${c}" stroke-width="1.4"/>`;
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
        const P = (x, y) => [o[0] + (ex[0] - o[0]) * x + (ey[0] - o[0]) * y, o[1] + (ex[1] - o[1]) * x + (ey[1] - o[1]) * y], m = P(s.x, s.y);
        g += `<circle cx="${m[0].toFixed(1)}" cy="${m[1].toFixed(1)}" r="${Math.max(2.5, 0.22 * k).toFixed(1)}" fill="${PEOPLE_COLOR}" fill-opacity="0.35" stroke="${PEOPLE_COLOR}" stroke-width="1"/>`;
      });
    }
    return g;
  }
  const c = col || LIGHT_COLOR, [ux, uy] = it.box.u;
  // an array's box and buffer, only while it is selected
  if (look === 'sel') g += occArrayBuffer(pe, it);
  if (look === 'sel' && (it.box.bw || it.box.bh)) g += `<polygon points="${pts(occLightBox(it).map((q) => occPx(pe, q)))}" fill="none" stroke="${c}" stroke-width="1" stroke-dasharray="5 4" opacity="0.8"/>`;
  for (const q of fittings(it)) {
    if (it.type === 'floor') {
      const [x, y] = occPx(pe, q), r = Math.max(4, (it.w / 2) * k);
      g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="none" stroke="${c}" stroke-width="1.4"/><line x1="${x - r}" y1="${y}" x2="${x + r}" y2="${y}" stroke="${c}"/><line x1="${x}" y1="${y - r}" x2="${x}" y2="${y + r}" stroke="${c}"/>`;
      continue;
    }
    const hw = it.w / 2, hd = it.d / 2, C = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([a, b]) => occPx(pe, [q[0] + a * ux - b * uy, q[1] + a * uy + b * ux]));
    g += `<polygon points="${pts(C)}" fill="${c}" fill-opacity="0.12" stroke="${c}" stroke-width="1.4"${it.type === 'suspended' ? ' stroke-dasharray="4 2"' : ''}/>`;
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
  const crowd = occKind(it) === 'crowd';
  if (crowd) {
    const sh = it.shape;
    if (sh.kind === 'poly') sh.pts.forEach((q, i) => mark(occPx(pe, q), `v${i}`));
    else if (sh.kind === 'region') sh.loops.forEach((L, l) => L.forEach((q, i) => mark(occPx(pe, q), `r${l}.${i}`)));
    else {
      const [ux, uy] = sh.u, at = (a, b) => occPx(pe, [sh.c[0] + a * ux - b * uy, sh.c[1] + a * uy + b * ux]);
      for (const [a, b, key] of [[1, 0, 'e+u'], [-1, 0, 'e-u'], [0, 1, 'e+v'], [0, -1, 'e-v']]) mark(at(a * sh.hw, b * sh.hh), key);
      if (sh.kind === 'rect') for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) mark(at(a * sh.hw, b * sh.hh), `c${a}${b}`);
    }
  } else if (occDims === occNameOf(it)) { const dm = occDimGrips(pe, it, grips, mark); g += dm; return { grips, g }; }
  else { const br = occBrackets(pe, it, grips, mark); g += br + occTotals(pe, it); }
  g += occGumball(pe, it, grips).g;
  return { grips, g };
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
function occBrackets(pe, it, grips, mark) {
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
    if (len > 0) { mark(e0, `end:${ax}:-1`); mark(e1, `end:${ax}:1`); }
    // its number and spacing, beyond the line's middle
    const m = off([(e0[0] + e1[0]) / 2, (e0[1] + e1[1]) / 2], 12), many = `${L.n} ${occWord(it, L.n)}`, at = `@ ${Math.round(L.pitch * 1000)} mm`;
    const fig = (text, x, y, anchor, key) => {
      g += svgLabel(x, y, text, { size: 9, bg: 0.94, anchor, edit: key });
      const w = text.length * 5.6 + 6, x0 = anchor === 'end' ? x - w : anchor === 'start' ? x - 3 : x - w / 2;
      grips.push({ key, box: [x0 - 3, y - 12, x0 + w + 3, y + 5] });
    };
    fig(many, m[0] - 3, m[1] + 3, len > 0 && L.n > 1 ? 'end' : 'middle', `${ax}.n`);
    if (L.n > 1) fig(at, m[0] + 3, m[1] + 3, 'start', `${ax}.sp`);
  }
  if (bw > 0 && bh > 0) {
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
  const total = furn ? `${lead}${n} ${occWord(it, n)}${seats ? ` · ${seats} seat${seats === 1 ? '' : 's'}` : ''}` : `${lead}${n} ${occWord(it, n)} · ${fmt(it.watts * n, 0)} W`;
  // the zone holding most of its members
  const fl = floorsAt(model, it.z), count = {};
  for (const q of F) { const z = fl.find((f) => insidePoly(f.poly, q))?.zone; if (z) count[z] = (count[z] || 0) + 1; }
  const zone = Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0];
  let tgt = '';
  if (zone) {
    const m = occMeasuredNow()[zone] || {}, t = furn ? occTargetPeople(zone) : occTargetLights(zone);
    if (t != null) tgt = furn ? `${zone} target: ${m.people || 0} / ${fmt(t, 1)} people` : `${zone} target: ${fmt(m.lights || 0, 0)} / ${fmt(t, 0)} W`;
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
  const selIt = occFind(sel);
  for (const it of [...occ.crowds, ...occ.furniture, ...occ.lights]) if (it.level === L && occShownIn(pe, it)) g += occItemDrawn(pe, it, it === selIt ? 'sel' : null);
  if (occPaste?.pe === pe && occPaste.at) for (const it of occPasteItems(pe)) g += occItemDrawn(pe, it, 'ghost');
  pe.occGrips = null;
  if (occDims && occDims !== sel) occDims = null;
  if (selIt && selIt.level === L && occShownIn(pe, selIt) && !tools.tool && !occPaste && handlesOn()) { const r = occGrips(pe, selIt); pe.occGrips = r.grips; g += r.g; }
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
  if (!Number.isInteger(L)) return [];
  const q = occAtPx(pe, ...pe.px(e)), out = [], seen = new Set();
  const pick = (it) => { const name = occNameOf(it); if (!seen.has(name)) { seen.add(name); out.push({ kind: occKind(it), name, item: { name } }); } };
  for (const m of occMembersAt(L, q, pe)) pick(m.it);
  if (!pe.d.rcp) { const r = Math.max(0.3, 9 / occPxPerM(pe)); for (const c of occ.crowds) if (c.level === L && peopleOf(c).people.some((p) => Math.hypot(p.x - q[0], p.y - q[1]) < r)) pick(c); }
  const sel = occFind(selected);
  if (sel && sel.level === L && occShownIn(pe, sel)) {
    if (occKind(sel) === 'crowd' ? insideShape(sel.shape, q) : (sel.box.bw || sel.box.bh) && insidePoly(occLightBox(sel), q)) pick(sel);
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
// A press in a plan: placing a paste, a grip of the one selected, or a light's fitting (selected, and
// dragged: the array's spacing, as a window of an array sets its pitch). True when taken, so the plan
// does not begin a box selection.
function occDown(pe, e) {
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
    if (member) { it = member.it; if (selected !== occNameOf(it)) selectNames([occNameOf(it)]); }
  }
  if (!gp && !member) return false;
  e.preventDefault(); e.stopPropagation();
  if (gp && /^dim/.test(gp.key)) { occDimDrag(pe, e, it, gp.key); return true; }
  const { C, u } = occGumAxes(pe, it);
  occDrag = { pe, it, start: occClone(it), key: gp ? gp.key : 'member', member, q0: occAtPx(pe, x, y), gu: u, gv: [-u[1], u[0]], O: C, moved: false, ev0: e, over0: occKind(it) === 'crowd' ? 0 : occOverlaps(it) };
  pe.d.host.setPointerCapture?.(e.pointerId);
  const move = (ev) => {
    const q = occAtPx(pe, ...pe.px(ev)), d = [q[0] - occDrag.q0[0], q[1] - occDrag.q0[1]];
    if (!occDrag.moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return;
    occDrag.moved = true;
    occDragTo(occDrag, q, d, ev);
    // an array stops where it would overlap another on its layer: held as it last was clear
    if (occKind(it) !== 'crowd') {
      // overlapping no more than the least so far in this drag (none, unless it began overlapping: then
      // it may only come clear)
      const n = occOverlaps(it);
      if (n > (occDrag.okOver ?? occDrag.over0)) { Object.assign(it, occClone(occDrag.ok || occDrag.start)); if (!occDrag.capped) popMessage('Stopped where it would overlap another array.'); occDrag.capped = true; }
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
    occCommit({ move: 'moved', gx: 'moved', gy: 'moved', turn: 'turned', member: 'array spacing changed', corner: 'resized' }[dr.key] || (dr.key.endsWith('.n') ? 'array renumbered' : dr.key.endsWith('.sp') ? 'array spacing changed' : 'resized'), () => Object.assign(it, after));
    showInfo(current());
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up);
  return true;
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const snap = (v, s = 0.05) => Math.round(v / s) * s;
// Moved or turned: a crowd's boundary; an array's box, as it is (its members neither re-laid nor added):
// laid in a drawn boundary, the boundary stays (Edit boundary moves that) and only the members still
// within it are kept, so a row or column moved over its edge is cut off.
const occMoved = (it, m) => {
  if (occKind(it) === 'crowd') { it.shape = moveShape(it.shape, m); return; }
  it.box = { ...it.box, c: [it.box.c[0] + m[0], it.box.c[1] + m[1]] };
};
function occTurned(it, a, O) {
  if (occKind(it) === 'crowd') { it.shape = turnShape(it.shape, a, O); return; }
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
  let n = 0;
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
    if (occOverlaps(it) <= n0) { popMessage('Fewer than asked: more would overlap another array.'); return; }
  }
  Object.assign(it, before);
  popMessage('Not changed: it would overlap another array.');
}
// A grip dragged: the item as the drag makes it (from its state at the press).
function occDragTo(dr, q, d, ev) {
  const { it, start, key } = dr;
  const crowd = occKind(it) === 'crowd';
  occRestore(it, start);
  if (key === 'move') { occMoved(it, [snap(d[0]), snap(d[1])]); return; }
  if (key === 'gx' || key === 'gy') { const ax = key === 'gx' ? dr.gu : dr.gv, s = snap(dot(d, ax)); occMoved(it, [s * ax[0], s * ax[1]]); return; }
  if (key === 'turn') {
    const a0 = Math.atan2(dr.q0[1] - dr.O[1], dr.q0[0] - dr.O[0]), a1 = Math.atan2(q[1] - dr.O[1], q[0] - dr.O[0]);
    const step = (ev.shiftKey ? 15 : 5) * (Math.PI / 180);
    occTurned(it, Math.round((a1 - a0) / step) * step, dr.O);
    return;
  }
  if (!crowd) { occDragLight(dr, d, ev); return; }
  const sh0 = start.shape;
  if (key[0] === 'v') { const i = Number(key.slice(1)); it.shape = { ...sh0, pts: sh0.pts.map((p, k) => (k === i ? [p[0] + snap(d[0]), p[1] + snap(d[1])] : p)) }; return; }
  const rc = /^r(\d+)\.(\d+)$/.exec(key);
  if (rc) {
    // a corner of a region: it and any corner of another loop at the same place
    const at = sh0.loops[Number(rc[1])][Number(rc[2])];
    const mv = (p) => (Math.hypot(p[0] - at[0], p[1] - at[1]) < 1e-6 ? [p[0] + snap(d[0]), p[1] + snap(d[1])] : p);
    it.shape = { ...sh0, loops: sh0.loops.map((L) => L.map(mv)), ...(sh0.segs && { segs: sh0.segs.map((s) => s.map(mv)) }) };
    return;
  }
  const u = sh0.u, v = [-u[1], u[0]], du = snap(dot(d, u)), dv = snap(dot(d, v));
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
    it.shape = n;
  }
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
      const pitch = i > 0 ? (pos - L0.first) / i : (last - pos) / (L0.n - 1);
      if (!(pitch > 0.1)) continue;
      it.arr[ax] = a0.by === 'number' ? { ...a0, n: Math.max(1, Math.round(len / pitch)) } : { ...a0, sp: Math.max(0.3, snap(pitch)) };
    }
    return;
  }
  const fig = /^([xy])\.(n|sp)$/.exec(key);
  if (!fig) return;
  const ax = fig[1], a0 = start.arr[ax], len0 = ax === 'x' ? b0.bw : b0.bh, L0 = layoutAxis(len0, a0), along = ax === 'x' ? u : v, t = dot(d, along);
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
function occCopy() { const it = occFind(selected); if (!it) return false; occClip = { kind: occKind(it), item: occClone(it) }; popMessage(`${occClip.kind === 'crowd' ? 'People' : 'Light'} copied: Ctrl+V to paste.`); return true; }
function occPasteStart() {
  if (!occClip) return false;
  tools.stop();
  occPaste = { pe: null, at: null };
  popMessage('Click in a plan to put it there (any level); Enter or a right click pastes it in place; Esc stops.');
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
  return it;
}
function occPasteItems(pe) {
  const src = occClip.item, c = 'shape' in src ? centreOf(src.shape) : src.box.c, at = occPaste.at, next = occ.next;
  const it = occShifted(src, [at[0] - c[0], at[1] - c[1]], pe.ctx.level());
  occ.next = next;
  return [it];
}
function occPasteAt(pe, e) {
  const at = occAtPx(pe, ...pe.px(e)), src = occClip.item, c = 'shape' in src ? centreOf(src.shape) : src.box.c;
  const it = occShifted(src, [snap(at[0] - c[0]), snap(at[1] - c[1])], pe.ctx.level());
  if (occKind(it) !== 'crowd' && occOverlaps(it)) { popMessage('Not here: it would overlap another array. Click somewhere clear, or Esc.'); return; }
  occPasteStop();
  occCommit('pasted', () => occListOf(occKind(it)).push(it));
  selectNames([`${occKind(it)}:${it.id}`]);
}
function occPasteInPlace() {
  const level = Number.isInteger(occLastPe?.ctx.level()) ? occLastPe.ctx.level() : occClip.item.level;
  const it = occShifted(occClip.item, [0, 0], level);
  occPasteStop();
  if (occKind(it) !== 'crowd' && occOverlaps(it)) { popMessage('Not pasted: in place it would overlap another array (paste it on another level, or click somewhere clear).'); return; }
  occCommit('pasted in place', () => occListOf(occKind(it)).push(it));
  selectNames([`${occKind(it)}:${it.id}`]);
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
function occRows(kind, name) {
  const it = occFind(name);
  if (!it) return { title: kind === 'crowd' ? 'People' : kind === 'furn' ? 'Furniture' : 'Light', rows: [] };
  const opt = (list, now) => list.map(([v, l]) => `<option value="${v}"${v === now ? ' selected' : ''}>${l}</option>`).join('');
  const num = (key, v, unit, tip, step = 1) => `<input class="popnum short" type="number" data-occ="${key}" data-id="${it.id}" value="${v}" step="${step}" min="0" title="${esc(tip)}"> ${unit}`;
  const draft = '<span class="muted" title="What is drawn in a zone is its measured load: a rerun or an export gives EnergyPlus that, in place of the zone settings. The room air does not place it yet (its heat is spread through the room).">Counted for EnergyPlus; not yet placed in the room air</span>';
  const del = `<button type="button" class="pbtn danger" data-occ-act="del" data-kind="${kind}" data-id="${it.id}" title="Take ${kind === 'crowd' ? 'these people' : kind === 'furn' ? 'this furniture' : 'this light'} out (Delete); Ctrl+Z puts ${kind === 'crowd' ? 'them' : 'it'} back">Delete</button>`;
  if (kind === 'crowd') {
    const r = peopleOf(it), w = wattsOf(it.activity);
    return {
      title: `People · ${r.fitted}`,
      rows: [
        `<span class="popkv"><span class="tipped" title="How many people within the boundary: drag the number left or right, or type it. They keep 600 mm from walls and 0.65 m (standing) or 0.85 m (seated) from each other; those that do not fit are left out.">People</span><span class="popv"><input class="popnum short scrubnum" data-occ="count" data-id="${it.id}" data-min="1" data-max="500" data-per="0.25" value="${it.count}" title="Drag left or right, or type">${r.fitted < it.count ? ` <span class="warn" title="The boundary holds no more at these spacings">${r.fitted} fit</span>` : ''}</span></span>`,
        `<span class="popkv"><span class="tipped" title="Seated on chairs, standing, or about half of each">Posture</span><span class="popv"><select class="popsel" data-occ="posture" data-id="${it.id}">${opt([['seated', 'Seated'], ['standing', 'Standing'], ['mixed', 'Mixed']], it.posture)}</select></span></span>`,
        `<span class="popkv"><span class="tipped" title="What they are doing: its metabolic rate (ASHRAE 55-2010 Addendum g, Table 5.2.1.2), 1 met = 58.2 W/m² of skin, an adult 1.8 m²">Activity</span><span class="popv"><select class="popsel" data-occ="activity" data-id="${it.id}">${opt(Object.entries(ACTIVITIES).map(([k, a]) => [k, `${a.label} · ${a.met} met`]), it.activity)}</select></span></span>`,
        `<span class="popkv"><span class="tipped" title="How far in from the boundary they are kept (beyond the 600 mm they keep from walls): drag the figure left or right, or type it. It holds them in; none are taken away while they fit.">Buffer</span><span class="popv"><input class="popnum short scrubnum" data-occ="buffer" data-id="${it.id}" data-min="0" data-max="5000" data-per="10" value="${Math.round((it.buffer || 0) * 1000)}" title="Drag left or right, or type (mm)"> mm</span></span>`,
        `<span class="popkv"><span class="tipped" title="The scatter's variation: another number, another arrangement of the same people (the same number always gives the same one)">Seed</span><span class="popv">${num('seed', it.seed, '', 'Seed')} <button type="button" class="pbtn" data-occ-act="reshuffle" data-id="${it.id}" title="Another seed, at random">Shuffle</button></span></span>`,
        `<span title="Each person's heat at this activity, and the crowd's">${fmt(w, 0)} W each · ${fmt((w * r.fitted) / 1000, 2)} kW in all</span>`,
        ...occItemZones(it),
        `<div class="poprow"><button type="button" class="pbtn" data-occ-act="editb" data-id="${it.id}" title="Draw the boundary again from its lines: take lines off (Delete, with the pointer on one), draw or pick more, and Enter">Edit boundary</button> ${del}</div>`, draft,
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
  const bound = it.confine?.shape ? 'Drawn' : it.confine?.zones?.length ? esc(it.confine.zones.join(', ')) : 'None';
  // one placed alone: an Array switch; its set out, justification and boundary once it is an array
  const single = !(it.box.bw || it.box.bh);
  const rows = [
    `<span class="popkv"><span class="tipped" title="Make it an array of ${word} (three along at the preset's spacing to start, to drag out or renumber on its brackets), or one alone again">Array</span><span class="popv"><button type="button" class="pbtn" data-occ-act="array" data-name="${kind}:${it.id}" aria-pressed="${!single}">${single ? 'Off' : 'On'}</button></span></span>`,
  ];
  if (!single) rows.push(
    `<span class="popkv"><span class="tipped" title="Set out both ways by Number (the count kept as the array's length changes) or by Spacing (the spacing kept). Switching keeps the layout: the count becomes the number, the spacing the spacing.">Set out</span><span class="popv">${segBtns('by', [['number', 'Number'], ['spacing', 'Spacing']], it.arr.x.by, 'Set out both ways by this')}</span></span>`,
    arrRow('x', 'along'), arrRow('y', 'across'),
    `<span class="popkv"><span class="tipped" title="The boundary the array is kept within: ${word} over its edge or within the buffer of it are left out. Edit boundary draws it (a rectangle, ellipse, lines, walls picked or zones), or draws it again from its lines; Clear frees the array of it.">Boundary</span><span class="popv">${bound} ${it.confine ? `<button type="button" class="pbtn" data-occ-act="unconfine" data-name="${kind}:${it.id}" title="Free of its boundary: the whole array">Clear</button> ` : ''}<button type="button" class="pbtn" data-occ-act="editab" data-name="${kind}:${it.id}" title="Draw its boundary, or again from its lines: Delete takes off the line under the pointer, draw or pick more, or take zones; Enter keeps it (the array laid along it again), Esc turns to selecting lines, Esc again leaves it as it was">Edit boundary</button></span></span>`,
    ...(it.confine ? [`<span class="popkv"><span class="tipped" title="How far in from the boundary each ${furn ? 'piece (with its chairs)' : 'fitting'} must lie to be kept: drag the figure left or right, or type it.">Buffer</span><span class="popv"><input class="popnum short scrubnum" data-occ="buffer" data-id="${it.id}" data-min="0" data-max="3000" data-per="10" value="${Math.round((it.buffer || 0) * 1000)}" title="Drag left or right, or type (mm)"> mm</span></span>`] : []),
  );
  rows.push(
    furn ? `<span>${n} ${occWord(it, n)} · ${n * seatsOf(it).length} seat${n * seatsOf(it).length === 1 ? '' : 's'}</span>` : `<span>${n} fitting${n === 1 ? '' : 's'} · ${fmt(it.watts * n, 0)} W in all</span>`,
    ...occItemZones(it),
    `<div class="poprow"><button type="button" class="pbtn" data-occ-act="dims" data-name="${kind}:${it.id}" aria-pressed="${occDims === `${kind}:${it.id}`}" title="Its sizes in the plan: grips on one ${furn ? 'piece' : 'fitting'}'s edges to drag, its figures to click and type (the preset's sizes, so every ${furn ? 'piece' : 'light'} made from it follows). Esc ends it.">Edit in view</button> ${del}</div>`, draft,
  );
  return { title: `${furn ? 'Furniture' : 'Light'} · ${esc(p?.name || it.type)}${n > 1 ? ` × ${n}` : ''}`, rows };
}
// A zone's people and lights as drawn, in its info.
// Each zone's measured loads: what is drawn within its floor (occupancy.js measuredOf).
const occMeasuredNow = () => measuredOf(occ, occPlacesNow(), (z) => floorsAt(model, z));
// A zone's people and lights: its target (its settings), what is measured from the drawing (what a
// rerun gives EnergyPlus) and what remains to place; where nothing is drawn, the target is used and
// that is said. Lines for a pop-up.
function occBudget(zone, m = occMeasuredNow()[zone]) {
  const out = [], tp = occTargetPeople(zone), tl = occTargetLights(zone);
  const tip = 'Target: the zone settings. Measured: what is drawn within the zone, which is what a rerun gives EnergyPlus; where nothing is drawn, the target.';
  if (tp != null) {
    if (!m?.people) out.push(`<span class="muted" title="${tip}">People: target ${fmt(tp, 1)} · none modelled, EnergyPlus uses the target</span>`);
    else {
      const left = tp - m.people, stand = m.people - m.seats;
      out.push(`<span title="${tip}">People: target ${fmt(tp, 1)} · measured ${m.people} (${m.seats} seated${stand ? `, ${stand} standing` : ''}) · ${left > 0.05 ? `${fmt(left, 1)} to place` : left < -0.05 ? `<span class="warn">${fmt(-left, 1)} over</span>` : 'on target'}</span>`);
    }
  }
  if (tl != null) {
    if (!m?.lights) out.push(`<span class="muted" title="${tip}">Lights: target ${fmt(tl, 0)} W · none modelled, EnergyPlus uses the target</span>`);
    else { const left = tl - m.lights; out.push(`<span title="${tip}">Lights: target ${fmt(tl, 0)} W · measured ${fmt(m.lights, 0)} W (${m.fittings} fittings) · ${left > 0.5 ? `${fmt(left, 0)} W to place` : left < -0.5 ? `<span class="warn">${fmt(-left, 0)} W over</span>` : 'on target'}</span>`); }
  }
  return out;
}
function occZoneLine(zone) { return occBudget(zone).join('<br>'); }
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
  const v = t.tagName === 'SELECT' ? t.value : Number(String(t.value).replace(',', '.'));
  if (t.tagName !== 'SELECT' && !Number.isFinite(v)) return;
  const apply = () => {
    if (key === 'count') it.count = Math.max(1, Math.min(500, Math.round(v)));
    else if (key === 'seed') it.seed = Math.max(0, Math.round(v));
    else if (key === 'buffer') it.buffer = Math.max(0, v / 1000);
    else if (key === 'posture' || key === 'activity') it[key] = v;
    else if (key === 'preset') { const p = presetOf(occ, v); if (p) applyPreset(it, p); }
    else if (key.startsWith('p.')) {
      // the preset's own figure: everything made from it follows
      const p = presetOf(occ, it.preset), k = key.slice(2);
      if (p) setPreset(occ, p, k, ['w', 'd', 'h'].includes(k) ? Math.max(0.05, Number(v) / 1000) : k === 'seats' || k === 'sides' ? Math.max(0, Math.round(Number(v))) : Math.max(0, Number(v)));
    }
    else if (/^[xy]\.(n|sp)$/.test(key)) occSetFigure(it, key[0], key.slice(2), v);
    else if (key === 'by') occSetBy(it, v); else if (/^[xy]\.just$/.test(key)) it.arr[key[0]] = { ...it.arr[key[0]], just: v };
  };
  const what = `${{ crowd: 'people', light: 'light', furn: 'furniture' }[occKind(it)]} changed`;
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
  const s = zoneSettings(model.epjson, zone), key = { occ: 'peopleSchedule', lights: 'lightsSchedule', equip: 'equipmentSchedule' }[kind], name = s[key];
  if (!name) return;
  // what each hour's fraction gives: people, or watts of lighting or equipment (at the target, and as drawn)
  const counts = {
    occ: () => ({ target: occTargetPeople(zone), measured: occMeasuredNow()[zone]?.people || 0 }),
    lights: () => ({ target: occTargetLights(zone), measured: occMeasuredNow()[zone]?.lights || 0, unit: 'W' }),
    equip: () => { const e = zoneSettings(model.epjson, zone).equipmentPerArea; return { target: e == null ? null : e * model.zones[zone].floorArea.value, measured: 0, unit: 'W' }; },
  }[kind];
  mountScheduleEditor(el, {
    epjson: () => model.epjson, zone, name, now: Number(el.dataset.now), day: Number(el.dataset.day),
    label: { occ: 'occupancy', lights: 'lighting', equip: 'equipment' }[kind],
    counts,
    commit: (fn, what) => { if (applyEdit((tx) => fn(tx), what)) { showInfo(current()); occDraw(); } },
    freeName: (types, n) => freeEpName(model.epjson, types, n),
    setZoneSchedule: (tx, n) => setZoneSetting(tx, zone, key, n),
  });
}
$('info').addEventListener('click', (e) => {
  // a set out or justification button: as a choice made in a list
  const sb = e.target.closest('[data-occ-set]');
  if (sb) { occSetting({ type: 'change', target: { dataset: { occ: sb.dataset.occSet, id: sb.dataset.id }, tagName: 'SELECT', value: sb.dataset.v } }); return; }
  const b = e.target.closest('[data-occ-act]');
  if (!b) return;
  const id = Number(b.dataset.id);
  if (b.dataset.occAct === 'reshuffle') { const c = occ.crowds.find((x) => x.id === id); if (c) occCommit('people shuffled', () => { c.seed = Math.floor(Math.random() * 1e6); }); showInfo(current()); }
  if (b.dataset.occAct === 'del') occDelete(`${b.dataset.kind}:${id}`);
  if (b.dataset.occAct === 'editab') occEditArrayBoundary(b.dataset.name);
  if (b.dataset.occAct === 'array') {
    // one alone made an array (three along at its spacing, held at its middle), or an array one alone again
    const it = occFind(b.dataset.name);
    if (!it) return;
    const on = !(it.box.bw || it.box.bh);
    occCommit(on ? 'made an array' : 'made one alone', () => occCapped(it, () => {
      if (on) { it.box = { ...it.box, bw: 3 * it.arr.x.sp, bh: 0 }; it.arr = { x: { ...it.arr.x, n: 3 }, y: { ...it.arr.y, n: 1 } }; }
      else { it.box = { ...it.box, bw: 0, bh: 0 }; delete it.confine; }
    }));
    showInfo(current());
  }
  if (b.dataset.occAct === 'editb') occEditBoundary(id);
  if (b.dataset.occAct === 'unconfine') { const L = occFind(b.dataset.name); if (L) { occCommit('array unconfined', () => delete L.confine); showInfo(current()); } }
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
  if (ctrl && e.key.toLowerCase() === 'c' && occFind(selected)) { if (occCopy()) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
  if (ctrl && e.key.toLowerCase() === 'v' && occClip) { if (occPasteStart()) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
  if (e.key === 'Delete' && occFind(selected) && !tools.tool) { e.preventDefault(); e.stopImmediatePropagation(); occDelete(selected); }
}, true);

// Test hooks (window.__seep), on this computer's server only: see devhooks.js
installDevHooks({ tools, view, ws, undoStack, undo, redo, get model() { return model; }, get massing() { return massing; }, get occ() { return occ; }, selected: () => selected, selection: () => selection });
