// Edits to Example_02's .epJSON (src/model/edit.js): each is checked by reading the edited file again,
// as the tool does, and each undoes to the file as it was. Skipped when the example is missing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { importEpJSON } from '../src/model/import-epjson.js';
import { dot, unitNormal } from '../src/model/geometry.js';
import { constructionProperties } from '../src/model/constructions.js';
import {
  edit, windowRect, rectProblem, clampRect, setWindowRect, setSurfaceConstruction, copyConstruction, setLayer,
  addLayer, removeLayer, layersOf, setZoneSetting, zoneSettings, outdoorAirSpec, toZone,
} from '../src/model/edit.js';
import { toBuilding } from '../src/model/geometry.js';
import * as lib from '../src/model/edit.js';

const FILE = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'Example 02', 'Results', '2226_Emmenweid.epJSON');
const skip = !existsSync(FILE) && 'Example_02 is not on this computer';
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const fresh = () => { const epjson = JSON.parse(readFileSync(FILE, 'utf8')); return { epjson, model: importEpJSON(epjson) }; };
const WIN = '2F_Office_8:f4:w0';

test('zone coordinates go back and forth', () => {
  const zone = { x_origin: 3, y_origin: -2, z_origin: 1, direction_of_relative_north: 30 };
  const p = [[1, 2, 3], [-4, 5, 0]];
  toBuilding(toZone(p, zone), zone).forEach((q, i) => q.forEach((x, j) => near(x, p[i][j])));
});

test('a window moved in its wall stays in it, faces out, and undoes', { skip }, () => {
  const { epjson, model } = fresh();
  const before = JSON.stringify(epjson);
  const r = windowRect(model, WIN), w = model.windows[WIN];
  const moved = { s0: r.s0 - 0.3, s1: r.s1 - 0.3, z0: r.z0, z1: r.z1 - 0.4 };
  assert.equal(rectProblem(model, WIN, moved), null);
  const e = edit(epjson, (tx) => setWindowRect(tx, model, WIN, moved));
  const m2 = importEpJSON(epjson), w2 = m2.windows[WIN], r2 = windowRect(m2, WIN);
  near(r2.s0, moved.s0); near(r2.s1, moved.s1); near(r2.z1, moved.z1);
  assert.ok(dot(unitNormal(w2.vertices), unitNormal(m2.surfaces[w2.parent].vertices)) > 0.999, 'faces the way its wall does');
  assert.equal(m2.checks.filter((c) => c.objects.includes(WIN)).length, 0, 'no model check names it');
  // The opening area follows the glazing, so the operable fraction holds.
  near(m2.zones[w.zone].ventilation.operableFraction.value, model.zones[w.zone].ventilation.operableFraction.value, 1e-6);
  e.undo();
  assert.equal(JSON.stringify(epjson), before);
  e.redo();
  near(windowRect(importEpJSON(epjson), WIN).z1, moved.z1);
});

test('a window cannot leave its wall or overlap another', { skip }, () => {
  const { model } = fresh();
  const r = windowRect(model, WIN);
  assert.match(rectProblem(model, WIN, { ...r, z1: r.z1 + 50 }), /past its wall/);
  assert.match(rectProblem(model, WIN, { ...r, s1: r.s0 + 0.1 }), /at least/);
  const c = clampRect(model, WIN, { ...r, z0: r.z0 + 50, z1: r.z1 + 50 });
  assert.ok(c.z1 - c.z0 > r.z1 - r.z0 - 1e-9 && c.z1 < r.z1 + 50);
  const wall = model.surfaces[model.windows[WIN].parent];
  const other = wall.windows.find((n) => n !== WIN);
  if (other) assert.match(rectProblem(model, WIN, windowRect(model, other)), /overlap/);
});

test('a shared wall takes a construction on both sides, one reversed', { skip }, () => {
  const { epjson, model } = fresh();
  const s = Object.values(model.surfaces).find((x) => x.boundary === 'Surface' && x.surfaceType === 'Wall');
  const to = Object.keys(epjson.Construction).find((n) => !n.endsWith('_FLIPPED') && n !== s.construction.replace(/_FLIPPED$/, '') && !constructionProperties(epjson, n).glazing);
  const e = edit(epjson, (tx) => setSurfaceConstruction(tx, model, s.name, to));
  const m2 = importEpJSON(epjson), a = m2.surfaces[s.name].construction, b = m2.surfaces[s.adjacentSurface].construction;
  assert.deepEqual([a, b].map((x) => x.replace(/_FLIPPED$/, '')), [to, to]);
  assert.notEqual(a, b);
  assert.deepEqual(layersOf(epjson.Construction[to + '_FLIPPED']), layersOf(epjson.Construction[to]).reverse());
  assert.equal(m2.checks.filter((c) => c.level === 'error').length, 0);
  e.undo();
});

test('a layer made thicker changes only its own construction', { skip }, () => {
  const { epjson } = fresh();
  const name = Object.keys(epjson.Construction).find((n) => !n.endsWith('_FLIPPED') && layersOf(epjson.Construction[n]).some((m) => epjson.Material?.[m]));
  const i = layersOf(epjson.Construction[name]).findIndex((m) => epjson.Material?.[m]);
  const R0 = constructionProperties(epjson, name).R, m = layersOf(epjson.Construction[name])[i];
  const others = JSON.stringify(Object.fromEntries(Object.entries(epjson.Construction).filter(([n]) => n.replace(/_FLIPPED$/, '') !== name)));
  const t0 = epjson.Material[m].thickness;
  edit(epjson, (tx) => setLayer(tx, name, i, { thickness: t0 * 2 }));
  const R1 = constructionProperties(epjson, name).R;
  near(R1 - R0, t0 / epjson.Material[layersOf(epjson.Construction[name])[i]].conductivity, 1e-9);
  assert.equal(JSON.stringify(Object.fromEntries(Object.entries(epjson.Construction).filter(([n]) => n.replace(/_FLIPPED$/, '') !== name))), others);
  if (epjson.Construction[name + '_FLIPPED']) assert.deepEqual(layersOf(epjson.Construction[name + '_FLIPPED']), layersOf(epjson.Construction[name]).reverse());
  // Layers added and removed, and a copy that does not share materials.
  const n0 = layersOf(epjson.Construction[name]).length;
  edit(epjson, (tx) => addLayer(tx, name, 0, layersOf(epjson.Construction[name])[i])); // (renamed by its thickness when only it used it)
  assert.equal(layersOf(epjson.Construction[name]).length, n0 + 1);
  edit(epjson, (tx) => removeLayer(tx, name, 0));
  edit(epjson, (tx) => copyConstruction(tx, name, 'My wall'));
  assert.ok(layersOf(epjson.Construction['My wall']).every((x) => !layersOf(epjson.Construction[name]).includes(x)));
});

test('zone settings are written to the zone\'s own objects', { skip }, () => {
  const { epjson } = fresh();
  const zone = '2F_Office_8';
  assert.ok(outdoorAirSpec(epjson, zone));
  const e = edit(epjson, (tx) => {
    setZoneSetting(tx, zone, 'peoplePerArea', 0.1);
    setZoneSetting(tx, zone, 'lightsPerArea', 5);
    setZoneSetting(tx, zone, 'equipmentPerArea', 8);
    setZoneSetting(tx, zone, 'infiltrationAch', 0.3);
    setZoneSetting(tx, zone, 'outdoorAirPerPerson', 0.01);
    setZoneSetting(tx, zone, 'ventMinIndoor', 23);
  });
  const s = zoneSettings(epjson, zone);
  assert.deepEqual([s.peoplePerArea, s.lightsPerArea, s.equipmentPerArea, s.infiltrationAch, s.outdoorAirPerPerson, s.ventMinIndoor], [0.1, 5, 8, 0.3, 0.01, 23]);
  const m2 = importEpJSON(epjson).zones[zone];
  near(m2.people.density.value, 0.1); near(m2.infiltration.airChangesPerHour, 0.3);
  assert.equal(zoneSettings(epjson, 'GF_Office_1_0').peoplePerArea !== 0.1, true, 'other zones untouched');
  e.undo();
  assert.notEqual(zoneSettings(epjson, zone).peoplePerArea, 0.1);
});

test('the library: layers reordered, materials and assemblies made, renamed and removed', { skip }, () => {
  const { epjson } = fresh();
  const { moveLayer, newMaterial, newConstruction, rename, setMaterialField, removeMaterial, removeConstruction, constructionUses, materialUses, schedulesOfType } = lib;
  const name = Object.keys(epjson.Construction).find((n) => !n.endsWith('_FLIPPED') && layersOf(epjson.Construction[n]).length > 1);
  const l0 = layersOf(epjson.Construction[name]);
  edit(epjson, (tx) => moveLayer(tx, name, 0, 1));
  assert.deepEqual(layersOf(epjson.Construction[name]), [l0[1], l0[0], ...l0.slice(2)]);
  let m, c;
  edit(epjson, (tx) => { m = newMaterial(tx, 'Material', 'Hemp'); setMaterialField(tx, m, 'conductivity', 0.04); c = newConstruction(tx, 'Hemp wall', [m]); });
  assert.equal(materialUses(epjson, m), 1);
  edit(epjson, (tx) => rename(tx, 'material', m, 'Hempcrete'));
  assert.deepEqual(layersOf(epjson.Construction[c]), ['Hempcrete']);
  const used = Object.values(epjson['BuildingSurface:Detailed'])[0].construction_name.replace(/_FLIPPED$/, '');
  const n = constructionUses(epjson, used);
  edit(epjson, (tx) => rename(tx, 'construction', used, 'Renamed'));
  assert.equal(constructionUses(epjson, 'Renamed'), n);
  assert.equal(importEpJSON(epjson).checks.filter((x) => x.level === 'error').length, 0);
  assert.throws(() => edit(epjson, (tx) => removeConstruction(tx, 'Renamed')), /used by surfaces/);
  edit(epjson, (tx) => { removeConstruction(tx, c); removeMaterial(tx, 'Hempcrete'); });
  assert.equal(epjson.Material.Hempcrete, undefined);
  assert.ok(schedulesOfType(epjson, 'Fraction').every((x) => !Object.keys(epjson.Zone).some((z) => x.includes(z))));
});

test('lengths typed in any unit: mm by default, metric and imperial suffixes, feet with inches, fractions', async () => {
  const { parseLength } = await import('../app/units.js');
  const near2 = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
  for (const [t, m] of [['1200', 1.2], ['1.2m', 1.2], ['120 cm', 1.2], ['48in', 1.2192], ['48"', 1.2192], ['4 ft', 1.2192], ["5'6\"", 1.6764], ["5' 6", 1.6764], ['5ft 6in', 1.6764], ['3 1/2"', 0.0889], ['-300', -0.3], ['2 metres', 2]]) near2(parseLength(t), m);
  for (const t of ['abc', '12 parsecs', '']) assert.equal(parseLength(t), null, t);
});

test('an .idf reads into epJSON as EnergyPlus reads it, and writes back the same', async () => {
  const { parseIDF, writeIDF } = await import('../src/model/idf.js');
  const idd = (await import('../src/model/idd-fields.js')).default;
  const text = `Version,23.1;  ! a comment
    zone, Office 1, 0, 0,0,0, 1, 1, autocalculate;
    BuildingSurface:Detailed, Office 1 Floor, FLOOR, Slab, Office 1, , ground, , nosun, nowind, 0, 4,
      0,0,0, 0,5,0, 5,5,0, 5,0,0;
    Timestep,6;`;
  const { epjson, count, unknown } = parseIDF(text, idd);
  assert.equal(count, 4); assert.deepEqual(unknown, []);
  assert.deepEqual(epjson.Version, { 'Version 1': { version_identifier: '23.1' } });
  assert.equal(epjson.Zone['Office 1'].ceiling_height, 'Autocalculate', 'a choice takes the schema\'s spelling');
  const s = epjson['BuildingSurface:Detailed']['Office 1 Floor'];
  assert.equal(s.surface_type, 'Floor'); assert.equal(s.outside_boundary_condition, 'Ground'); assert.equal(s.sun_exposure, 'NoSun');
  assert.equal(s.vertices.length, 4); assert.deepEqual(s.vertices[2], { vertex_x_coordinate: 5, vertex_y_coordinate: 5, vertex_z_coordinate: 0 });
  assert.equal(epjson.Timestep['Timestep 1'].number_of_timesteps_per_hour, 6);
  assert.deepEqual(parseIDF(writeIDF(epjson, idd), idd).epjson, epjson);
});

test('an imported model: levels found, a wall pushed with the zones sharing it, a zone drawn against it', async () => {
  const M = await import('../src/model/massing.js');
  const G = await import('../src/model/editgeo.js');
  const { importEpJSON } = await import('../src/model/import-epjson.js');
  const { enclosedVolume } = await import('../src/model/geometry.js');
  const ms = M.massingBlank();
  for (const [a, b] of [[[0, 0], [10, 0]], [[10, 0], [10, 6]], [[10, 6], [0, 6]], [[0, 6], [0, 0]], [[5, 0], [5, 6]]]) M.addWall(ms, { a, b, base: 0, top: 1 });
  let model = importEpJSON(M.massingEpJSON(ms));
  assert.deepEqual(model.levels.map((l) => l.z), [0, ms.levels[1].z]);
  const vol = (m, z) => enclosedVolume(m.zones[z].surfaces.map((n) => m.surfaces[n].vertices));
  // matching a model already matched changes nothing
  let n = -1;
  edit(model.epjson, (tx) => { n = G.rematch(tx); });
  assert.equal(n, 0);
  // the wall between the two rooms pushed 1 m into the second: one grows as the other shrinks
  const [A, B] = Object.keys(model.zones), shared = Object.values(model.surfaces).find((s) => s.zone === A && s.boundary === 'Surface' && s.surfaceType === 'Wall');
  const vA = vol(model, A), vB = vol(model, B), h = ms.levels[1].z;
  edit(model.epjson, (tx) => G.pushSurface(tx, model, shared.name, 1));
  model = importEpJSON(model.epjson);
  assert.ok(Math.abs(vol(model, A) - (vA + 6 * h)) < 1e-6, 'its own zone grows');
  assert.ok(Math.abs(vol(model, B) - (vB - 6 * h)) < 1e-6, 'the one sharing it shrinks');
  // a zone against the south of the first room: the wall split, its middle shared
  const south = Object.values(model.surfaces).find((s) => s.zone === A && s.surfaceType === 'Wall' && s.boundary === 'Outdoors' && Math.abs(s.azimuth - 180) < 1);
  const xs = south.vertices.map((p) => p[0]), y = south.vertices[0][1], x0 = Math.min(...xs) + 1;
  let Z;
  edit(model.epjson, (tx) => { Z = G.addZoneTo(tx, model, [[x0, y], [x0 + 2, y], [x0 + 2, y - 3], [x0, y - 3]], 0, h, { template: A }); });
  model = importEpJSON(model.epjson);
  assert.ok(Math.abs(vol(model, Z) - 6 * h) < 1e-6);
  const paired = model.zones[Z].surfaces.map((s) => model.surfaces[s]).filter((s) => s.boundary === 'Surface');
  assert.equal(paired.length, 1);
  assert.equal(model.surfaces[paired[0].adjacentSurface].zone, A);
  assert.equal(model.checks.filter((c) => c.level === 'error').length, 0);
});

test('an imported model: a zone cut by a drawn wall, a corner moved, a level moved; every zone stays closed', async () => {
  const M = await import('../src/model/massing.js');
  const G = await import('../src/model/editgeo.js');
  const { importEpJSON } = await import('../src/model/import-epjson.js');
  const { enclosedVolume } = await import('../src/model/geometry.js');
  const ms = M.massingBlank();
  for (const [a, b] of [[[0, 0], [10, 0]], [[10, 0], [10, 6]], [[10, 6], [0, 6]], [[0, 6], [0, 0]], [[5, 0], [5, 6]]]) M.addWall(ms, { a, b, base: 0, top: 1 });
  let model = importEpJSON(M.massingEpJSON(ms));
  const h = ms.levels[1].z;
  const vol = (m, z) => enclosedVolume(m.zones[z].surfaces.map((n) => m.surfaces[n].vertices));
  const total = (m) => Object.keys(m.zones).reduce((t, z) => t + vol(m, z), 0);
  // closed: each edge (split where another corner lies on it) used by exactly two of the zone's surfaces
  const closed = (m) => Object.values(m.zones).every((z) => {
    const polys = z.surfaces.map((n) => m.surfaces[n].vertices), pts = polys.flat(), key = (p) => p.map((x) => x.toFixed(3)).join(','), edges = new Map();
    for (const P of polys) P.forEach((a, i) => {
      const b = P[(i + 1) % P.length], d = [0, 1, 2].map((k) => b[k] - a[k]), L2 = d.reduce((t, x) => t + x * x, 0);
      const on = pts.map((p) => { const t = [0, 1, 2].reduce((s, k) => s + (p[k] - a[k]) * d[k], 0) / L2; return { p, t, off: Math.hypot(...[0, 1, 2].map((k) => a[k] + d[k] * t - p[k])) }; }).filter((x) => x.t > 1e-6 && x.t < 1 - 1e-6 && x.off < 0.005).sort((x, y) => x.t - y.t);
      const chain = [a, ...on.map((x) => x.p), b];
      for (let k = 0; k + 1 < chain.length; k++) { const e = [key(chain[k]), key(chain[k + 1])].sort().join('|'); edges.set(e, (edges.get(e) || 0) + 1); }
    });
    return [...edges].every(([e, n]) => e.split('|')[0] === e.split('|')[1] || n === 2);
  });
  const vent = (m, zs) => zs.reduce((t, z) => t + Object.values(m.epjson['ZoneVentilation:WindandStackOpenArea'] || {}).filter((v) => v.zone_or_space_name === z && v.discharge_coefficient_for_opening === 0).reduce((s, v) => s + v.opening_area, 0), 0);
  const [A] = Object.keys(model.zones).filter((z) => Object.values(model.surfaces).some((s) => s.zone === z && s.surfaceType === 'Floor' && s.vertices.every((p) => p[0] <= 5 + 1e-6)));
  // a wall drawn across the first room, at x = 2 (from the south outside to the north outside)
  const crossed = G.zonesCrossed(model, [2, -1], [2, 7], 0.1);
  assert.deepEqual(crossed.map((x) => x.zone), [A]);
  const v0 = total(model), open0 = vent(model, [A]);
  let Z;
  edit(model.epjson, (tx) => { Z = G.splitZone(tx, model, A, [2, -1], [2, 7]); });
  model = importEpJSON(model.epjson);
  assert.ok(Math.abs(total(model) - v0) < 1e-6, 'the volume is shared out');
  assert.ok(Math.abs(vol(model, Z) - 3 * 6 * h) < 1e-6, 'the new zone: right of the line as drawn (it runs north: east of it, x 2 to 5)');
  assert.ok(closed(model), 'every zone closed after the cut');
  assert.equal(model.surfaces[`${A} cut`].adjacentSurface, `${Z} cut`);
  if (open0 > 0) assert.ok(Math.abs(vent(model, [A, Z]) - open0) < 1e-3, 'the opening area shared out with the glazing');
  // the cut pushed 1 m: the two trade 6 h m3
  const vZ = vol(model, Z);
  edit(model.epjson, (tx) => G.pushSurface(tx, model, `${Z} cut`, 1));
  model = importEpJSON(model.epjson);
  assert.ok(Math.abs(vol(model, Z) - (vZ + 6 * h)) < 1e-6);
  assert.ok(closed(model), 'every zone closed after the push');
  // the building's south-west corner moved 1 m west: the zone there grows by half of 1 x 6 m
  const v1 = total(model);
  edit(model.epjson, (tx) => G.moveCorner(tx, model, [0, 0], [-1, 0], 0.1));
  model = importEpJSON(model.epjson);
  assert.ok(Math.abs(total(model) - (v1 + 3 * h)) < 1e-6);
  assert.ok(closed(model), 'every zone closed after the corner moved');
  // the top level up 0.5 m: every zone 0.5 m taller
  const v2 = total(model), area = Object.values(model.surfaces).filter((s) => s.zone && s.surfaceType === 'Floor').reduce((t, s) => t + s.area, 0);
  edit(model.epjson, (tx) => G.moveLevels(tx, model, [{ z: h, to: h + 0.5 }]));
  model = importEpJSON(model.epjson);
  assert.ok(Math.abs(total(model) - (v2 + area * 0.5)) < 1e-6);
  assert.ok(closed(model));
  assert.throws(() => edit(model.epjson, (tx) => G.moveLevels(tx, model, [{ z: h + 0.5, to: -1 }])), /may not pass/);
  assert.equal(model.checks.filter((c) => c.level === 'error').length, 0);
});

test('an imported model: two zones merged into one, and the surfaces of one zone in one plane made one', async () => {
  const M = await import('../src/model/massing.js');
  const G = await import('../src/model/editgeo.js');
  const { importEpJSON } = await import('../src/model/import-epjson.js');
  const { enclosedVolume } = await import('../src/model/geometry.js');
  const ms = M.massingBlank();
  for (const [a, b] of [[[0, 0], [10, 0]], [[10, 0], [10, 6]], [[10, 6], [0, 6]], [[0, 6], [0, 0]], [[5, 0], [5, 6]]]) M.addWall(ms, { a, b, base: 0, top: 1 });
  let model = importEpJSON(M.massingEpJSON(ms));
  const h = ms.levels[1].z, [A, B] = Object.keys(model.zones);
  const vol = (m, z) => enclosedVolume(m.zones[z].surfaces.map((n) => m.surfaces[n].vertices));
  const v0 = vol(model, A) + vol(model, B), wins0 = Object.keys(model.epjson['FenestrationSurface:Detailed'] || {}).length;
  edit(model.epjson, (tx) => G.mergeZonesIn(tx, model, A, [B]));
  model = importEpJSON(model.epjson);
  assert.deepEqual(Object.keys(model.zones), [A], 'one zone left, the one kept');
  assert.ok(Math.abs(vol(model, A) - v0) < 1e-6, 'its volume both');
  assert.ok(!Object.values(model.surfaces).some((s) => s.zone && s.adjacentSurface), 'no wall between them left');
  assert.ok(!Object.values(model.epjson).some((objs) => Object.values(objs || {}).some((o) => o && typeof o === 'object' && Object.values(o).includes(B))), 'nothing names the zone merged');
  assert.equal(Object.keys(model.epjson['FenestrationSurface:Detailed'] || {}).length, wins0, 'the outside windows all kept');
  assert.equal(model.checks.filter((c) => c.level === 'error').length, 0);
  // its two south walls (in line, meeting at x = 5) made one; its floors likewise
  const south = Object.values(model.surfaces).filter((s) => s.zone === A && s.surfaceType === 'Wall' && s.vertices.every((p) => Math.abs(p[1]) < 1e-6)).map((s) => s.name);
  assert.equal(south.length, 2);
  edit(model.epjson, (tx) => G.mergeSurfacesIn(tx, model, south));
  model = importEpJSON(model.epjson);
  const south2 = Object.values(model.surfaces).filter((s) => s.zone === A && s.surfaceType === 'Wall' && s.vertices.every((p) => Math.abs(p[1]) < 1e-6));
  assert.equal(south2.length, 1);
  assert.ok(Math.abs(south2[0].area - 10 * h) < 1e-6);
  assert.ok(Math.abs(vol(model, A) - v0) < 1e-6, 'still closed, the same volume');
  assert.throws(() => edit(model.epjson, (tx) => G.mergeSurfacesIn(tx, model, [south2[0].name, Object.values(model.surfaces).find((s) => s.zone === A && s.surfaceType === 'Floor').name])), /one plane/);
});

test('levels: a slope makes levels at its foot and head only; a level moved keeps the slopes planes', async () => {
  const { readFileSync } = await import('node:fs');
  const G = await import('../src/model/editgeo.js');
  const { importEpJSON } = await import('../src/model/import-epjson.js');
  const { unitNormal } = await import('../src/model/geometry.js');
  const model = importEpJSON(JSON.parse(readFileSync(new URL('../data/Emmenweid 2226.epJSON', import.meta.url), 'utf8')));
  // partitions under the pitched roof meet it at 10.76 and 10.90 m: not levels
  assert.deepEqual(model.levels.map((l) => l.z), [0, 4, 8, 12]);
  edit(model.epjson, (tx) => G.moveLevels(tx, model, [{ z: 12, to: 12.8 }]));
  const m1 = importEpJSON(model.epjson);
  assert.deepEqual(m1.levels.map((l) => l.z), [0, 4, 8, 12.8]);
  const bend = Math.max(...Object.values(m1.surfaces).map((s) => { const n = unitNormal(s.vertices), d = n[0] * s.vertices[0][0] + n[1] * s.vertices[0][1] + n[2] * s.vertices[0][2]; return Math.max(...s.vertices.map((p) => Math.abs(n[0] * p[0] + n[1] * p[1] + n[2] * p[2] - d))); }));
  assert.ok(bend < 0.001, `every surface stays planar (${bend} m off)`);
});

test('typical assembly sets: added with their materials, given class by class, both sides of a shared surface', async () => {
  const M = await import('../src/model/massing.js');
  const A = await import('../src/model/assemblies.js');
  const { importEpJSON } = await import('../src/model/import-epjson.js');
  const { setSurfaceConstruction } = await import('../src/model/edit.js');
  let model = importEpJSON(M.massingEpJSON(M.massing0()));
  for (const set of Object.values(A.ASSEMBLY_SETS)) for (const [, layers] of Object.values(set)) for (const l of layers) assert.ok(A.TYPICAL_MATERIALS[l], `material ${l}`);
  const set = A.ASSEMBLY_SETS['Commercial, steel stud and brick'];
  edit(model.epjson, (tx) => { for (const s of Object.values(model.surfaces)) { const k = A.CLASS_KEY[s.csType]; if (k && set[k]) setSurfaceConstruction(tx, model, s.name, A.addTypicalAssembly(tx, set[k][0])); } });
  model = importEpJSON(model.epjson);
  assert.equal(model.checks.filter((c) => c.level === 'error').length, 0);
  for (const s of Object.values(model.surfaces)) {
    const k = A.CLASS_KEY[s.csType];
    if (k && set[k]) assert.equal(s.construction.replace(/_FLIPPED$/, ''), set[k][0], s.name);
    const p = s.adjacentSurface && model.surfaces[s.adjacentSurface];
    // a shared surface: the same assembly, one side reversed
    if (p) { assert.equal(p.construction.replace(/_FLIPPED$/, ''), s.construction.replace(/_FLIPPED$/, '')); assert.notEqual(p.construction, s.construction); }
  }
});

test('an imported model: a room split by a wall drawn as a polyline, an L across it', async () => {
  const M = await import('../src/model/massing.js');
  const G = await import('../src/model/editgeo.js');
  const { importEpJSON } = await import('../src/model/import-epjson.js');
  const { enclosedVolume } = await import('../src/model/geometry.js');
  const ms = M.massingBlank();
  for (const [a, b] of [[[0, 0], [10, 0]], [[10, 0], [10, 6]], [[10, 6], [0, 6]], [[0, 6], [0, 0]], [[5, 0], [5, 6]]]) M.addWall(ms, { a, b, base: 0, top: 1 });
  let model = importEpJSON(M.massingEpJSON(ms));
  const h = ms.levels[1].z;
  const vol = (m, z) => enclosedVolume(m.zones[z].surfaces.map((n) => m.surfaces[n].vertices));
  const total = (m) => Object.keys(m.zones).reduce((t, z) => t + vol(m, z), 0);
  const [A] = Object.keys(model.zones).filter((z) => Object.values(model.surfaces).some((s) => s.zone === z && s.surfaceType === 'Floor' && s.vertices.every((p) => p[0] <= 5 + 1e-6)));
  // from the south wall at x 2 north to y 3, then east to the shared wall at x 5: the corner room (x 2-5,
  // y 0-3) is right of it (the way it runs: east of the first run, south of the second)
  const pts = [[2, 0], [2, 3], [5, 3]];
  assert.deepEqual(G.zonesCrossedAlong(model, pts, 0.1).map((x) => x.zone), [A]);
  const v0 = total(model), n0 = Object.keys(model.zones).length;
  let Z;
  edit(model.epjson, (tx) => { Z = G.splitZoneAlong(tx, model, A, pts); });
  model = importEpJSON(model.epjson);
  assert.equal(Object.keys(model.zones).length, n0 + 1);
  assert.ok(Math.abs(total(model) - v0) < 1e-6, 'the volume is shared out');
  assert.ok(Math.abs(vol(model, Z) - 3 * 3 * h) < 1e-6, `the new zone: the 3 x 3 m corner (${vol(model, Z)})`);
  assert.ok(Math.abs(vol(model, A) - (5 * 6 - 9) * h) < 1e-6);
  assert.equal(model.surfaces[`${A} cut`].adjacentSurface, `${Z} cut`);
  assert.equal(model.surfaces[`${A} cut 2`].adjacentSurface, `${Z} cut 2`);
  assert.equal(model.checks.filter((c) => c.level === 'error').length, 0);
  // a polyline ending inside a room splits nothing
  assert.deepEqual(G.zonesCrossedAlong(model, [[1, -1], [1, 2]], 0.1), []);
});
