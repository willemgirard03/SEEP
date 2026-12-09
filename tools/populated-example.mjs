// Makes data/rhino/pancake-slab populated.epJSON: the Rhino example (data/rhino/pancake-slab.3dm, its
// rooms and sheets as tests/fromrooms.test.js has them) with an assembly set, a space use for each
// room, Max, lighting settings and activity, and people, furniture and lights drawn, so the tool can
// be tried on a building already set up. Run from the project folder: node tools/populated-example.mjs
//
// Ground floor: Room A an open office (12 desks; lights in two on orders, as drawn, dimming), Room B a
// conference room (two meeting tables, 12 seats, its people those 12; suspended lights over them, as drawn, switched).
// Upper floor: an enclosed office (6 desks, ceiling lights at the template's watts) and an open office
// (12 desks, suspended lights and floor lamps).
// Assemblies: ASHRAE 90.1-2019's climate zone 5 set; its doors the tool's default (the set has none).
// The door between Room A and Room B keyframed shut for a meeting, Monday 17 July 10:00 to 11:00
// (open before and after), on its own layer of the calendar.
import { writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const P = process.cwd(), imp = (f) => import(pathToFileURL(path.join(P, f)).href);
const { buildFromRooms } = await imp('src/model/fromrooms.js');
const { outward } = await imp('src/model/read3dm.js');
const { importEpJSON } = await imp('src/model/import-epjson.js');
const { edit, freeName, zoneSettings } = await imp('src/model/edit.js');
const Z = await imp('src/model/zonetemplates.js');
const { MAX_TYPE, LIGHTS_TYPE, VBBL_2025, vbblPeople } = await imp('src/model/occupancies.js');
const O = await imp('src/model/occupancy.js');
const { buildNetwork } = await imp('src/solver/network.js');

// the building (data/rhino/pancake-slab.3dm)
const H = 3.5;
function box(x0, y0, z0, x1, y1, z1, name) {
  const c = (x, y, z) => [x, y, z];
  const f = [[c(x0, y0, z0), c(x1, y0, z0), c(x1, y1, z0), c(x0, y1, z0)], [c(x0, y0, z1), c(x1, y0, z1), c(x1, y1, z1), c(x0, y1, z1)],
    [c(x0, y0, z0), c(x1, y0, z0), c(x1, y0, z1), c(x0, y0, z1)], [c(x0, y1, z0), c(x1, y1, z0), c(x1, y1, z1), c(x0, y1, z1)],
    [c(x0, y0, z0), c(x0, y1, z0), c(x0, y1, z1), c(x0, y0, z1)], [c(x1, y0, z0), c(x1, y1, z0), c(x1, y1, z1), c(x1, y0, z1)]];
  return { name, faces: outward(f.map((outer) => ({ outer, holes: [] }))) };
}
const wy = (x0, x1, y, z0, z1) => ({ name: '', outer: [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]] });
const wx = (x, y0, y1, z0, z1, name = '') => ({ name, outer: [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]] });
const rooms = [box(0, 0, 0, 12, 12, H, 'Room A'), box(12, 0, 0, 24, 12, H, 'Room B'), box(0, -2, H, 24, 12, 2 * H, 'Upper floor')];
const sheets = [wy(2, 5, 0, 0.9, 2.4), wy(14, 17, 0, 0.9, 2.4), wy(4, 8, 12, 0.9, 2.4), wx(0, 4, 8, 0.9, 2.4), wy(2, 6, -2, H + 0.9, H + 2.6), wy(18, 22, -2, H + 0.9, H + 2.6),
  wx(12, 5, 5.9, 0, 2.1), wx(8, -2, 12, H, 2 * H, 'Partition'), wx(8, 4, 4.9, H, H + 2.1)];
const { epjson } = buildFromRooms({ rooms, sheets });
const name = 'pancake-slab populated.epJSON';
let model = importEpJSON(epjson, { fileName: name });
const zones = Object.keys(model.zones);
const need = ['Room A', 'Room B', 'Upper floor', 'Upper floor 2'];
if (need.some((z) => !zones.includes(z))) throw new Error(`zones are ${zones.join(', ')}`);

// assemblies (Vancouver: ASHRAE climate zone 5) and space uses
const free = (types, n) => freeName(epjson, types, n);
edit(epjson, (tx) => Z.applyZoneSet(tx, model, zones, 'cs|90.1-2019 Nonresidential CZ 5'));
model = importEpJSON(epjson, { fileName: name });
const USE = { 'Room A': 'MediumOffice - OpenOffice', 'Room B': 'MediumOffice - Conference', 'Upper floor': 'MediumOffice - ClosedOffice', 'Upper floor 2': 'MediumOffice - OpenOffice' };
for (const [z, u] of Object.entries(USE)) {
  edit(epjson, (tx) => Z.applySpaceUse(tx, [z], `cs|90.1-2019 ${u}`, free));
  model = importEpJSON(epjson, { fileName: name });
}
// Room B's people its 12 seats, not the conference template's 0.54 people/m2 (77 in its 144 m2, all
// day on the office schedule: far more than the room seats)
edit(epjson, (tx) => { tx.get('People', 'People Room B').people_per_floor_area = +(12 / model.zones['Room B'].floorArea.value).toFixed(6); });
model = importEpJSON(epjson, { fileName: name });
// Max (VBBL 2025's occupant load for offices) and lighting settings: the tool's own records (what people
// are doing is theirs: the furniture's and the crowds' below)
const offices = VBBL_2025.find((r) => r[1] === 'offices');
const A = (z) => model.zones[z].floorArea.value;
edit(epjson, (tx) => {
  for (const z of ['Room A', 'Upper floor']) Object.assign(tx.get(MAX_TYPE, z, true), { src: 'vbbl', use: `vbbl|${offices[1]}`, people: vbblPeople(offices, A(z)), by: 'people' });
  Object.assign(tx.get(LIGHTS_TYPE, 'Room A', true), { asDrawn: true });
  Object.assign(tx.get(LIGHTS_TYPE, 'Room B', true), { asDrawn: true, dim: false });
});
model = importEpJSON(epjson, { fileName: name });

// the people, furniture and lights drawn (occupancy.js), as the page's tools make them
const occ = O.newOccupancy();
const preset = (id) => O.presetOf(occ, id);
// a room's ceiling at a point: its ceilings' lowest corner less their build-up (the page's occCeiling)
function ceilingOf(zone) {
  const zo = model.zones[zone];
  const tops = zo.surfaces.map((n) => model.surfaces[n]).filter((x) => /ceiling|roof/i.test(String(x?.surfaceType)))
    .map((x) => Math.min(...x.vertices.map((v) => v[2])) - (model.constructions[x.construction]?.thickness?.value ?? 0));
  return tops.length ? Math.min(...tops) : null;
}
const axis = (len, sp, n = null) => (n ? { by: 'number', n, sp, just: 'centre' } : { by: 'spacing', n: O.layoutAxis(len, { by: 'spacing', sp, just: 'centre' }).n, sp, just: 'centre' });
// an array in a box [x0, y0] - [x1, y1] on a level (z), along x
function array(cat, id, [x0, y0], [x1, y1], level, z, o = {}) {
  const p = preset(id), bw = x1 - x0, bh = y1 - y0;
  const spX = cat === 'light' ? p.spacing : p.spX ?? p.w, spY = cat === 'light' ? p.spacing : p.spY ?? p.d;
  const it = O.applyPreset({ id: occ.next++, level, z, box: { c: [(x0 + x1) / 2, (y0 + y1) / 2], u: [1, 0], bw, bh }, arr: { x: axis(bw, o.spX ?? spX, o.nx), y: axis(bh, o.spY ?? spY, o.ny) } }, p);
  if (o.priority) it.priority = o.priority;
  it.confine = { shape: { kind: 'rect', c: [...it.box.c], u: [...it.box.u], hw: it.box.bw / 2, hh: it.box.bh / 2 } }; // (laid in a rectangle: its boundary)
  it.zone = o.zone;
  if (cat === 'light') { it.ceiling = ceilingOf(o.zone); occ.lights.push(it); } else { it.seed = it.id; occ.furniture.push(it); }
  return it;
}
// a crowd in a rectangle (centre c, half sizes hw along x and hh), as the People tool draws one
function crowd([cx, cy], hw, hh, level, z, o) {
  const c = { id: occ.next++, level, z, shape: { kind: 'rect', c: [cx, cy], u: [1, 0], hw, hh }, count: o.count, posture: o.posture, activity: o.activity, seed: occ.next * 7, buffer: 0, spacing: O.SPACING[o.posture === 'standing' ? 'standing' : 'seated'], zone: o.zone };
  occ.crowds.push(c);
  return c;
}
// a desk for typing: the library's desk duplicated (as Duplicate does) and given the activity
const typing = O.duplicatePreset(occ, preset('desk'));
Object.assign(typing, { name: 'Typing desk', activity: 'typing' });
const z1 = 0, z2 = H; // the levels' floors
// Room A: 12 desks, 4 along x 3 rows; ceiling lights inside (on first) and along the window wall (on second)
// (typing at them), and three filing, standing, along the back wall: the last to fill
array('furniture', typing.id, [2, 3], [10, 10], 0, z1, { zone: 'Room A', nx: 4, ny: 3, spX: 2, spY: 2.6 });
crowd([6, 11], 4, 0.4, 0, z1, { zone: 'Room A', count: 3, posture: 'standing', activity: 'filing' });
array('light', 'ceiling', [1.5, 4.5], [10.5, 10.5], 0, z1, { zone: 'Room A', priority: 1 });
array('light', 'ceiling', [1.5, 1], [10.5, 2.5], 0, z1, { zone: 'Room A', priority: 2 });
// Room B: two meeting tables (seated, quiet), suspended lights over them
array('furniture', 'meeting', [14.5, 3], [21.5, 8], 0, z1, { zone: 'Room B', nx: 2, ny: 1, spX: 4.4 });
array('light', 'suspended', [14.5, 4.6], [21.5, 6.4], 0, z1, { zone: 'Room B', nx: 2, ny: 2, spX: 4.4, spY: 1.8 });
// Upper floor: 6 desks (the library's: seated, quiet), ceiling lights
array('furniture', 'desk', [1.5, 1], [6.5, 10], 1, z2, { zone: 'Upper floor', nx: 2, ny: 3, spX: 2.6, spY: 3 });
array('light', 'ceiling', [1, 0], [7, 11], 1, z2, { zone: 'Upper floor' });
// Upper floor 2: an open office of 12 desks (typing), 4 along x 3 rows, four standing in the gallery;
// suspended lights, floor lamps
array('furniture', typing.id, [11.5, 2], [20.5, 10], 1, z2, { zone: 'Upper floor 2', nx: 4, ny: 3, spX: 2.4, spY: 2.6 });
crowd([16, -1], 6, 0.4, 1, z2, { zone: 'Upper floor 2', count: 4, posture: 'standing', activity: 'standing' });
array('light', 'suspended', [10, 1], [22, 11], 1, z2, { zone: 'Upper floor 2', spX: 3, spY: 2.5 });
array('light', 'floor', [9, 0], [10, 10], 1, z2, { zone: 'Upper floor 2', nx: 1, ny: 3, spY: 4.5 });

// the door between Room A and Room B: shut for a meeting on Monday 17 July, 10:00 to 11:00 (hours of
// the year; open, as the doors are, before and after)
// (keyed, as the page keys it, by the door's airflow link: its name and the zone it runs from)
const door = buildNetwork(model, { systemLess: true }).links.find((l) => l.door && [l.from, l.to].includes('Room A') && [l.from, l.to].includes('Room B'));
if (!door) throw new Error('No door between Room A and Room B');
const h17 = (31 + 28 + 31 + 30 + 31 + 30 + 16) * 24;
O.setWinKey(occ, door.from, h17 + 9, { [door.name]: 1 }, true);
O.setWinKey(occ, door.from, h17 + 10, { [door.name]: 0 }, true);
O.setWinKey(occ, door.from, h17 + 11, { [door.name]: 1 }, true);

// kept with the model (the page reads it into the drawing on opening; EnergyPlus never sees it)
epjson[O.POPULATE_TYPE] = { Populate: { crowds: occ.crowds, lights: occ.lights, furniture: occ.furniture, next: occ.next, keys: occ.keys, lib: occ.lib.filter((p) => p.own) } };
const out = path.join(P, 'data', 'rhino', name);
writeFileSync(out, JSON.stringify(epjson, null, 1));
const n = (k) => occ[k].length;
console.log(`${out}: ${zones.length} zones; ${n('furniture')} furniture arrays, ${n('lights')} light arrays, ${n('crowds')} crowds, ${n('keys')} door keyframes (${door.name}); doors ${[...new Set(Object.values(model.doors).map((d) => d.construction))].join(', ')}`);
for (const z of zones) { const s = zoneSettings(epjson, z); console.log(' ', z, `${A(z).toFixed(0)} m2`, '| people', (s.peoplePerArea * A(z)).toFixed(1), '| lights', (s.lightsPerArea * A(z)).toFixed(0), 'W'); }
