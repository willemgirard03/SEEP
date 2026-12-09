// A model made from closed solids and loose surfaces (src/model/fromrooms.js), as a Rhino model is read
// (src/model/read3dm.js gives rooms and sheets like these): the test building of data/rhino/pancake-slab.3dm.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFromRooms } from '../src/model/fromrooms.js';
import { outward } from '../src/model/read3dm.js';
import { importEpJSON } from '../src/model/import-epjson.js';
import { enclosedVolume } from '../src/model/geometry.js';
import { openZones } from '../src/model/editgeo.js';
import { edit, freeName } from '../src/model/edit.js';
import { applyZoneSet, applySpaceUse, zoneSetState, spaceUseState } from '../src/model/zonetemplates.js';
import { CS_SPACE_USES, CS_ZONE_SETS } from '../src/model/libtemplates.js';
import { freshAirTargets, toAirflowNetwork } from '../src/model/airflow-network.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
// a box's faces, every other one turned inward, as a file may give them: outward() puts them right
function box(x0, y0, z0, x1, y1, z1, name) {
  const c = (x, y, z) => [x, y, z];
  const f = [
    [c(x0, y0, z0), c(x1, y0, z0), c(x1, y1, z0), c(x0, y1, z0)], [c(x0, y0, z1), c(x1, y0, z1), c(x1, y1, z1), c(x0, y1, z1)],
    [c(x0, y0, z0), c(x1, y0, z0), c(x1, y0, z1), c(x0, y0, z1)], [c(x0, y1, z0), c(x1, y1, z0), c(x1, y1, z1), c(x0, y1, z1)],
    [c(x0, y0, z0), c(x0, y1, z0), c(x0, y1, z1), c(x0, y0, z1)], [c(x1, y0, z0), c(x1, y1, z0), c(x1, y1, z1), c(x1, y0, z1)],
  ];
  return { name, faces: outward(f.map((outer) => ({ outer, holes: [] }))) };
}
const H = 3.5;
const wy = (x0, x1, y, z0, z1) => ({ name: '', outer: [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]] });
const wx = (x, y0, y1, z0, z1, name = '') => ({ name, outer: [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]] });
function pancake() {
  const rooms = [box(0, 0, 0, 12, 12, H, 'Room A'), box(12, 0, 0, 24, 12, H, 'Room B'), box(0, -2, H, 24, 12, 2 * H, 'Upper floor')];
  const sheets = [wy(2, 5, 0, 0.9, 2.4), wy(14, 17, 0, 0.9, 2.4), wy(4, 8, 12, 0.9, 2.4), wx(0, 4, 8, 0.9, 2.4), wy(2, 6, -2, H + 0.9, H + 2.6), wy(18, 22, -2, H + 0.9, H + 2.6),
    wx(12, 5, 5.9, 0, 2.1), wx(8, -2, 12, H, 2 * H, 'Partition'), wx(8, 4, 4.9, H, H + 2.1), { name: 'Table', outer: [[5, 5, 0.75], [7, 5, 0.75], [7, 6, 0.75], [5, 6, 0.75]] }];
  return { rooms, sheets };
}

test('closed solids become closed zones; shared faces interior, the lowest floors on the ground', () => {
  const { epjson, report } = buildFromRooms(pancake()), m = importEpJSON(epjson);
  assert.deepEqual([...openZones(epjson)], []);
  assert.deepEqual(m.levels.map((l) => l.z), [0, 3.5, 7]);
  const vol = (z) => enclosedVolume(m.zones[z].surfaces.map((s) => m.surfaces[s].vertices));
  near(vol('Room A'), 12 * 12 * H, 0.01);
  near(vol('Room B'), 12 * 12 * H, 0.01);
  near(vol('Upper floor') + vol('Upper floor 2'), 24 * 14 * H, 0.01); // divided by the loose surface at x = 8
  assert.deepEqual(report.partitions.length, 1);
  const classes = new Set(Object.values(m.surfaces).map((s) => s.csType));
  for (const c of ['Facade', 'Partition', 'Ground Slab', 'Slab', 'Roof', 'External Floor']) assert.ok(classes.has(c), `no ${c}`);
  assert.equal(m.checks.filter((c) => c.level === 'error').length, 0);
});

test('loose surfaces in outside walls are windows, in walls between rooms doors; others left out', () => {
  const { epjson, report } = buildFromRooms(pancake()), m = importEpJSON(epjson);
  assert.equal(report.windows, 6);
  assert.equal(report.doors, 2);
  assert.deepEqual(report.ignored, ['Table']);
  const doors = Object.values(epjson['FenestrationSurface:Detailed']).filter((w) => w.surface_type === 'Door');
  assert.equal(doors.length, 4); // each door on both sides of its wall
  assert.ok(doors.every((d) => epjson['FenestrationSurface:Detailed'][d.outside_boundary_condition_object]));
  // each zone with windows vents through them: a wind opening each, and a stack opening
  const vents = Object.values(epjson['ZoneVentilation:WindandStackOpenArea']);
  assert.equal(vents.filter((v) => v.zone_or_space_name === 'Room A').length, 3 + 1);
  assert.ok(Object.values(m.windows).every((w) => w.surfaceType === 'Door' || m.surfaces[w.parent].csType === 'Facade'));
});

test('a Rhino model given a library assembly set and space use: its run takes them (outdoor air included)', () => {
  const { epjson } = buildFromRooms(pancake());
  let m = importEpJSON(epjson);
  const zones = Object.keys(m.zones), use = CS_SPACE_USES.find((u) => u[0] === 'NECB-2020 Office - WholeBuilding');
  edit(epjson, (tx) => applyZoneSet(tx, m, zones, 'cs|90.1-2019 Nonresidential CZ 5'));
  m = importEpJSON(epjson);
  edit(epjson, (tx) => applySpaceUse(tx, zones, `cs|${use[0]}`, (t, n) => freeName(epjson, t, n)));
  m = importEpJSON(epjson);
  for (const z of zones) { assert.ok(zoneSetState(epjson, m, z).matches, z); assert.ok(spaceUseState(epjson, z).matches, z); }
  // the windows' CO2 control: the template's outdoor air, read through the zone's ideal loads unit
  for (const t of Object.values(freshAirTargets(m))) { assert.ok(t.fromModel); near(t.rp, use[2].oaPerson, 1e-9); }
  const run = toAirflowNetwork(m, { runPeriod: [7, 9, 7, 15], skipSizing: true, systemLess: true });
  assert.ok(!Object.keys(run).some((k) => k.startsWith('NVV:')));
  assert.ok(Object.values(run['BuildingSurface:Detailed']).some((s) => s.construction_name === '90.1-2019 Nonresidential CZ 5 Exterior Wall (Mass)'));
});

test('doors as a class of an assembly set: a DOE set\'s swinging door, else the default 40 mm wood door', async () => {
  const Z = await import('../src/model/zonetemplates.js');
  const { epjson } = buildFromRooms(pancake());
  let m = importEpJSON(epjson);
  const zones = Object.keys(m.zones), doors = () => Object.values(epjson['FenestrationSurface:Detailed']).filter((w) => w.surface_type === 'Door');
  assert.ok(doors().length > 0);
  const doe = CS_ZONE_SETS.find((s) => /^DOE 5A /.test(s[0]))[0];
  assert.equal(Z.zoneSetOf(epjson, `cs|${doe}`).cls.door, 'DOE 5A SWINGING DOOR NON-RES');
  edit(epjson, (tx) => applyZoneSet(tx, m, zones, `cs|${doe}`));
  m = importEpJSON(epjson);
  assert.ok(doors().every((d) => d.construction_name === 'DOE 5A SWINGING DOOR NON-RES'), 'every door, both sides');
  for (const z of zones) assert.ok(zoneSetState(epjson, m, z).matches, z);
  // a set with no door of its own: the default
  edit(epjson, (tx) => applyZoneSet(tx, m, zones, 'cs|90.1-2019 Nonresidential CZ 5'));
  m = importEpJSON(epjson);
  assert.ok(doors().every((d) => d.construction_name === Z.DEFAULT_DOOR));
  assert.equal(epjson.Material[epjson.Construction[Z.DEFAULT_DOOR].outside_layer].thickness, 0.04);
  assert.equal(Z.zoneClasses(m, zones[0]).door, Z.DEFAULT_DOOR);
});
