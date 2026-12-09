// People and lights (a draft): the area loose boundary lines enclose, and lights confined to zones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { regionOf, shapeArea, insideShape, fittings, countOf } from '../src/model/occupancy.js';

const sq = (x0, y0, s) => [[[x0, y0], [x0 + s, y0]], [[x0 + s, y0], [x0 + s, y0 + s]], [[x0 + s, y0 + s], [x0, y0 + s]], [[x0, y0 + s], [x0, y0]]];
const region = (segs) => ({ kind: 'region', loops: regionOf(segs) });

test('a loop inside another is a hole (a donut)', () => {
  const R = region([...sq(0, 0, 10), ...sq(3, 3, 4)]);
  assert.equal(R.loops.length, 2);
  assert.ok(Math.abs(shapeArea(R) - 84) < 1e-9);
  assert.ok(insideShape(R, [1, 1]));
  assert.ok(!insideShape(R, [5, 5]));
});

test('lines across an area or left hanging change nothing', () => {
  const R = region([[[0, 0], [10, 0]], [[10, 5], [10, 0]], [[5, -1], [5, 6]], [[0, 5], [10, 5]], [[0, 0], [0, 5]], [[2, 2], [3, 3]]]);
  assert.equal(R.loops.length, 1);
  assert.ok(Math.abs(shapeArea(R) - 50) < 1e-9);
  assert.ok(insideShape(R, [7, 2]) && insideShape(R, [2, 2]));
});

test('two rooms picked with a shared wall: one area', () => {
  const R = region([...sq(0, 0, 4), ...sq(4, 0, 4), [[4, 0], [4, 2]]]);
  assert.equal(R.loops.length, 1);
  assert.ok(Math.abs(shapeArea(R) - 32) < 1e-9);
});

test('lines that enclose nothing', () => {
  assert.equal(regionOf([[[0, 0], [1, 0]], [[1, 0], [1, 1]]]), null);
});

test('an array confined to a zone keeps the fittings over it', () => {
  const ax = { by: 'spacing', n: 1, sp: 1, just: 'centre' };
  const L = { box: { c: [2, 0.5], u: [1, 0], bw: 4, bh: 1 }, arr: { x: ax, y: ax } };
  assert.equal(countOf(L), 4);
  L.confine = { zones: ['A'], polys: [[[0, 0], [2, 0], [2, 1], [0, 1]]] };
  assert.equal(countOf(L), 2);
  assert.ok(fittings(L).every((p) => p[0] < 2));
});

test('a region keeps its lines, moved and turned with it', async () => {
  const { moveShape, turnShape, linesOf } = await import('../src/model/occupancy.js');
  const segs = [...sq(0, 0, 4), [[2, -1], [2, 5]]];
  const R = { kind: 'region', loops: regionOf(segs), segs };
  assert.equal(linesOf(R).length, 5); // the line across it kept
  const M = turnShape(moveShape(R, [1, 0]), Math.PI / 2, [0, 0]);
  assert.ok(Math.abs(M.segs[0][0][0] - 0) < 1e-9 && Math.abs(M.segs[0][0][1] - 1) < 1e-9);
  assert.equal(linesOf({ kind: 'rect', c: [0, 0], u: [1, 0], hw: 1, hh: 1 }).length, 4);
});

test('presets are linked: a change reaches everything made from them; a duplicate is its own', async () => {
  const { newOccupancy, presetOf, applyPreset, setPreset, duplicatePreset, seatsOf } = await import('../src/model/occupancy.js');
  const st = newOccupancy(), desk = presetOf(st, 'desk'), meet = presetOf(st, 'meeting');
  const a = applyPreset({ id: 1 }, desk), b = applyPreset({ id: 2 }, desk);
  st.furniture.push(a, b);
  setPreset(st, desk, 'd', 0.8);
  assert.equal(a.d, 0.8); assert.equal(b.d, 0.8);
  const q = duplicatePreset(st, desk);
  assert.equal(q.name, 'Desk 2'); assert.ok(q.own);
  applyPreset(b, q); setPreset(st, q, 'd', 0.7);
  assert.equal(a.d, 0.8); assert.equal(b.d, 0.7);
  // seats: six on two sides, three a side; ten grow the table to five a side (700 mm each)
  assert.equal(seatsOf(meet).length, 6);
  assert.equal(seatsOf(meet).filter((s) => s.y < 0).length, 3);
  setPreset(st, meet, 'seats', 10);
  assert.ok(Math.abs(meet.w - 3.5) < 1e-9);
  setPreset(st, meet, 'sides', 4);
  assert.equal(seatsOf(meet).filter((s) => s.y === 0).length, 2); // one at each end
  // a length typed is kept as seats change
  setPreset(st, meet, 'w', 3); setPreset(st, meet, 'seats', 14);
  assert.equal(meet.w, 3);
  // lights: the kind is the light's type
  const L = applyPreset({ id: 3 }, presetOf(st, 'suspended'));
  assert.equal(L.type, 'suspended'); assert.equal(L.watts, 40);
});

test('a buffer keeps array members clear of the zone edges, its pieces as one floor', () => {
  const ax = { by: 'spacing', n: 1, sp: 1, just: 'centre' };
  // a 4 x 1 m zone in two floor pieces; fittings 0.6 m square at 1 m spacing
  const L = { box: { c: [2, 0.5], u: [1, 0], bw: 4, bh: 1 }, arr: { x: ax, y: ax }, w: 0.6, d: 0.6, confine: { zones: ['A'], polys: [[[0, 0], [2, 0], [2, 1], [0, 1]], [[2, 0], [4, 0], [4, 1], [2, 1]]] } };
  assert.equal(countOf(L), 4); // the seam between the pieces is no edge
  L.buffer = 0.15;
  assert.equal(countOf(L), 4); // 0.2 m from the edges each way
  L.buffer = 0.25;
  assert.equal(countOf(L), 0); // too close to the long edges
});

test('people are held in by the buffer, not taken away while they fit', async () => {
  const { scatter } = await import('../src/model/occupancy.js');
  const floors = [{ zone: 'A', poly: [[0, 0], [10, 0], [10, 10], [0, 10]] }];
  const crowd = { shape: { kind: 'rect', c: [5, 5], u: [1, 0], hw: 4, hh: 4 }, count: 10, posture: 'standing', seed: 3, buffer: 2 };
  const r = scatter(crowd, floors);
  assert.equal(r.fitted, 10);
  assert.ok(r.people.every((p) => p.x >= 3 - 1e-9 && p.x <= 7 + 1e-9 && p.y >= 3 - 1e-9 && p.y <= 7 + 1e-9));
});

test('filling by the schedule: the same people as it rises, the lowest ranks first', async () => {
  const { presentOf } = await import('../src/model/occupancy.js');
  const places = Array.from({ length: 10 }, (_, i) => ({ key: `p${i}`, zone: i < 8 ? 'A' : 'B', rank: (i * 7) % 10 / 10 }));
  const half = presentOf(places, (z) => (z === 'A' ? 4 : 0)).keys, most = presentOf(places, (z) => (z === 'A' ? 6 : 2)).keys;
  assert.equal(half.size, 4); assert.equal(most.size, 8);
  for (const k of half) assert.ok(most.has(k)); // nobody left as more arrive
  assert.ok(!half.has('p8') && most.has('p8') && most.has('p9'));
});

test('a buffer line: loops moved inwards, a hole outwards', async () => {
  const { insetLoops } = await import('../src/model/occupancy.js');
  const R = region([...sq(0, 0, 10), ...sq(3, 3, 4)]);
  const [outer, hole] = insetLoops(R.loops, 1, (p) => insideShape(R, p)).map((L) => L.map((q) => q.map((v) => Math.round(v * 1e6) / 1e6)));
  const xs = (L) => L.map((q) => q[0]);
  assert.deepEqual([Math.min(...xs(outer)), Math.max(...xs(outer))], [1, 9]);
  assert.deepEqual([Math.min(...xs(hole)), Math.max(...xs(hole))], [2, 8]);
});

test('arrays on one layer overlap where their members do; touching is not overlapping', async () => {
  const { overlapCount, layerOf } = await import('../src/model/occupancy.js');
  const ax = (sp) => ({ by: 'spacing', n: 1, sp, just: 'centre' });
  const lights = (cx, bw) => ({ box: { c: [cx, 0], u: [1, 0], bw, bh: 0 }, arr: { x: ax(1), y: ax(1) }, w: 0.6, d: 0.6, type: 'ceiling' });
  assert.equal(overlapCount(lights(0, 4), lights(4, 4)), 0); // the nearest fittings end at 1.8 and start at 2.2 m
  assert.equal(overlapCount(lights(0, 4), lights(3.5, 4)), 1); // the first's last (1.2-1.8 m) over the second's first (1.7-2.3 m)
  assert.equal(overlapCount(lights(0, 1), lights(0.6, 1)), 0); // edge to edge
  assert.equal(layerOf({ seats: 1 }), 'floor'); assert.equal(layerOf({ type: 'floor' }), 'floor'); assert.equal(layerOf({ type: 'suspended' }), 'ceiling');
});

test("an array's own members run into each other only where its spacing is under their size", async () => {
  const { ownOverlap } = await import('../src/model/occupancy.js');
  const nx = (n) => ({ by: 'number', n, sp: 1, just: 'centre' });
  const row = (n, bh = 0, ny = 1) => ({ box: { c: [0, 0], u: [1, 0], bw: 4, bh }, arr: { x: nx(n), y: nx(ny) }, w: 0.6, d: 0.6, type: 'ceiling' });
  assert.equal(ownOverlap(row(6)), 0); // 4 m in 6: 0.667 m apart, 0.6 m wide
  assert.equal(ownOverlap(row(7)), 7); // 0.571 m apart: every one runs into the next
  assert.equal(ownOverlap(row(4, 1, 2)), 8); // two rows 0.5 m apart: they run into each other
  assert.equal(ownOverlap(row(4, 1, 1)), 0); // one row: nothing the other way to meet
});

test('an array laid in a drawn boundary: its axes found, its members kept within it', async () => {
  const { boxIn, fittings } = await import('../src/model/occupancy.js');
  // an L-shaped room turned 30 degrees
  const t = Math.PI / 6, T = ([x, y]) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
  const L = [[0, 0], [8, 0], [8, 3], [3, 3], [3, 6], [0, 6]].map(T), sh = { kind: 'poly', pts: L };
  const box = boxIn(sh);
  assert.ok(Math.abs(Math.atan2(box.u[1], box.u[0]) - t) < 1e-9);
  assert.ok(Math.abs(box.bw - 8) < 1e-9 && Math.abs(box.bh - 6) < 1e-9);
  const ax = { by: 'spacing', n: 1, sp: 1, just: 'centre' };
  const it = { box, arr: { x: ax, y: ax }, w: 0.6, d: 0.6, confine: { shape: sh } };
  assert.equal(fittings(it).length, 8 * 3 + 3 * 3); // the L's two arms, none in its notch
});

test('present by the target: seats first, a table whole before the next, then standing places', async () => {
  const { presentOf } = await import('../src/model/occupancy.js');
  const seat = (u, j, ur) => ({ key: `f${u}.${j}`, name: 'furn:1', zone: 'A', seat: true, unitRank: ur, rank: j });
  const stand = (i, r) => ({ key: `c${i}`, name: 'crowd:1', zone: 'A', seat: false, unitRank: r, rank: r });
  // a table of 4 (ranked second), a table of 4 (ranked first), and 3 standing places
  const places = [0, 1, 2, 3].map((j) => seat(1, j, 0.8)).concat([0, 1, 2, 3].map((j) => seat(2, j, 0.2)), [stand(1, 0.1), stand(2, 0.5), stand(3, 0.9)]);
  let r = presentOf(places, () => 5); // 5 present
  assert.equal(r.zones.A.present, 5);
  assert.ok(['f2.0', 'f2.1', 'f2.2', 'f2.3', 'f1.0'].every((k) => r.keys.has(k))); // the first table whole, then the next
  r = presentOf(places, () => 14); // more than the 11 places: 3 unplaced
  assert.equal(r.keys.size, 11); assert.equal(r.zones.A.unplaced, 3);
  r = presentOf(places, () => 6); // fewer: spare places
  assert.ok(!r.keys.has('c1')); // standing places only once the seats are taken
});

test('measured loads: what is drawn within each zone', async () => {
  const { measuredOf } = await import('../src/model/occupancy.js');
  const floors = [{ zone: 'A', poly: [[0, 0], [4, 0], [4, 4], [0, 4]] }, { zone: 'B', poly: [[4, 0], [8, 0], [8, 4], [4, 4]] }];
  const ax = { by: 'spacing', n: 1, sp: 2, just: 'centre' };
  const st = { lights: [{ z: 0, box: { c: [4, 2], u: [1, 0], bw: 8, bh: 0 }, arr: { x: ax, y: ax }, w: 0.6, d: 0.6, watts: 30 }] };
  const m = measuredOf(st, [{ zone: 'A', seat: true }, { zone: 'A', seat: false }, { zone: 'B', seat: true }], () => floors);
  assert.deepEqual(m.A, { people: 2, seats: 1, lights: 60, fittings: 2 });
  assert.deepEqual(m.B, { people: 1, seats: 1, lights: 60, fittings: 2 });
});

test('floor pieces meeting a hair apart, or at a corner on another\'s edge, are welded into one outline', async () => {
  const { weldPolys } = await import('../src/model/occupancy.js');
  const pc = (await import('polygon-clipping')).default;
  // a long strip, and two pieces on it whose corners lie on its top edge 0.3 mm off (T-junctions), and
  // a third meeting the second 1 mm apart
  const strip = [[0, 0], [10, 0], [10, 2], [0, 2]];
  const a = [[0, 2.0003], [2, 2.0003], [2, 4], [0, 4]], b = [[8, 1.9997], [10, 2], [10, 4], [8, 4]], c = [[0.001, 4], [10, 4.0004], [10, 6], [0, 6]];
  assert.equal(pc.union([strip], [a], [b], [c]).length > 1, true, 'apart unwelded');
  const U = pc.union(...weldPolys([strip, a, b, c]).map((p) => [p]));
  assert.equal(U.length, 1, 'one polygon');
  assert.equal(U[0].length, 2, 'its outline and the hole between the pieces');
  // pieces genuinely apart stay apart
  assert.equal(pc.union(...weldPolys([strip, [[0, 2.5], [2, 2.5], [2, 4], [0, 4]]]).map((p) => [p])).length, 2);
});

test('nothing is placed outside the building: members stand over the level floors', async () => {
  const { setFloorsOf } = await import('../src/model/occupancy.js');
  const ax = { by: 'spacing', n: 1, sp: 1, just: 'centre' };
  const L = { z: 0, w: 0.6, d: 0.6, box: { c: [3, 0.5], u: [1, 0], bw: 6, bh: 1 }, arr: { x: ax, y: ax } };
  assert.equal(countOf(L), 6);
  setFloorsOf((z) => (z === 0 ? [[[0, 0], [4, 0], [4, 1], [0, 1]]] : null)); // the building ends at x = 4
  try {
    assert.equal(countOf(L), 4);
    assert.ok(fittings(L).every((p) => p[0] + 0.3 <= 4));
  } finally { setFloorsOf(null); }
});

test('an array in a drawn boundary moves as it is: a row moved over its edge is cut off', () => {
  const ax = { by: 'spacing', n: 1, sp: 1, just: 'centre' };
  // 3 x 2 desks in a 3 x 2 m boundary
  const L = { w: 0.2, d: 0.2, box: { c: [1.5, 1], u: [1, 0], bw: 3, bh: 2 }, arr: { x: ax, y: ax }, confine: { shape: { kind: 'rect', c: [1.5, 1], u: [1, 0], hw: 1.5, hh: 1 } } };
  assert.equal(countOf(L), 6);
  L.box = { ...L.box, c: [1.5, 2] }; // up a metre: the top row over the edge
  assert.equal(countOf(L), 3);
  assert.deepEqual(fittings(L).map((p) => p[1]), [1.5, 1.5, 1.5], 'the rest where they were, moved with it, none added');
  L.box = { ...L.box, c: [2.5, 1] }; // a metre along: a column cut off
  assert.equal(countOf(L), 4);
});

test('Edit boundary: Corner, Extend and Align on its lines', async () => {
  const { OccTools } = await import('../app/occtools.js');
  const T = Object.create(OccTools);
  const c = { op: 'corner', segs: [[[0, 0], [5, 0]], [[4, -1], [4, 3]]] };
  // Corner: the first line clicked near its start, the second near its top: both kept to where they meet
  c.first = { k: 0, t: 0.1, s: c.segs[0] };
  let r = T.boundOpResult(c, { k: 1, t: 0.9, s: c.segs[1] });
  assert.deepEqual(r.segs, [[[0, 0], [4, 0]], [[4, 0], [4, 3]]]);
  // Extend: a short line reaching to the one picked first
  const e = { op: 'extend', segs: [[[0, 0], [5, 0]], [[2, 1], [2, 3]]] };
  e.first = { k: 0, t: 0.5, s: e.segs[0] };
  r = T.boundOpResult(e, { k: 1, t: 0.8, s: e.segs[1] });
  assert.deepEqual(r.segs[1], [[2, 0], [2, 3]]);
  // Align: a parallel line moved onto the reference, the line meeting its end stretching
  const a = { op: 'align', segs: [[[0, 2], [4, 2]], [[4, 2], [4, 0]]] };
  a.first = { w: true, t: 0.5, s: [[0, 3], [9, 3]] };
  r = T.boundOpResult(a, { k: 0, t: 0.5, s: a.segs[0] });
  assert.deepEqual(r.segs, [[[0, 3], [4, 3]], [[4, 3], [4, 0]]]);
  assert.equal(T.boundOpResult(a, { k: 1, t: 0.5, s: a.segs[1] }).segs, null, 'not parallel');
});

test('filling by priority: a tier full before the next, its arrays equally full', async () => {
  const { presentOf } = await import('../src/model/occupancy.js');
  // desks A (12 places) and B (8) at priority 1, a crowd (30) at 2, all in zone Z
  const arr = (name, n, prio, seat) => Array.from({ length: n }, (_, i) => ({ key: `${name}${i}`, name, zone: 'Z', seat, prio, unitRank: i / n, rank: 0 }));
  const places = [...arr('A', 12, 1, true), ...arr('B', 8, 1, true), ...arr('C', 30, 2, false)];
  const count = (r, name) => [...r.keys].filter((k) => k.startsWith(name)).length;
  let r = presentOf(places, () => 19); // a normal day: the desks, 95% full each
  assert.deepEqual([count(r, 'A'), count(r, 'B'), count(r, 'C')], [11, 8, 0]);
  r = presentOf(places, () => 30); // an event: the desks full, the rest stand
  assert.deepEqual([count(r, 'A'), count(r, 'B'), count(r, 'C')], [12, 8, 10]);
  r = presentOf(places, () => 10); // half full each: 6 and 4
  assert.deepEqual([count(r, 'A'), count(r, 'B')], [6, 4]);
  // all three at one priority: each the same share
  const one = places.map((p) => ({ ...p, prio: 1 }));
  r = presentOf(one, () => 25);
  assert.deepEqual([count(r, 'A'), count(r, 'B'), count(r, 'C')], [6, 4, 15]);
});

test('a parent zone: a crowd scattered and an array kept only within it', async () => {
  const { scatter, fittings, setFloorsOf } = await import('../src/model/occupancy.js');
  const box = (x0, s) => [[x0, 0], [x0 + s, 0], [x0 + s, s], [x0, s]];
  const floors = [{ zone: 'A', poly: box(0, 10) }, { zone: 'B', poly: box(10, 10) }];
  const shape = { kind: 'poly', pts: [[2, 2], [18, 2], [18, 8], [2, 8]] };
  const both = scatter({ shape, count: 60, seed: 3, posture: 'standing' }, floors), inA = scatter({ shape, count: 60, seed: 3, posture: 'standing', zone: 'A' }, floors);
  assert.ok(both.people.some((p) => p.zone === 'B'));
  assert.ok(inA.people.length > 0 && inA.people.every((p) => p.zone === 'A'));
  setFloorsOf((z, zone) => floors.filter((f) => !zone || f.zone === zone).map((f) => f.poly));
  const ax = { by: 'spacing', n: 1, sp: 2, just: 'centre' };
  const it = { z: 0, box: { c: [9, 5], u: [1, 0], bw: 16, bh: 0 }, arr: { x: ax, y: ax }, w: 0.6, d: 0.6 };
  assert.equal(fittings(it).length, 8); // x = 2 to 16; the one at 10 straddles the two zones
  assert.ok(fittings({ ...it, zone: 'A' }).every((p) => p[0] < 10) && fittings({ ...it, zone: 'A' }).length === 4);
  assert.equal(fittings({ ...it, zone: 'C' }).length, 0); // a zone not on its level: none
  setFloorsOf(null);
});

test('a crowd keeps its spacing, as many as fit, and spreads evenly when fewer', async () => {
  const { scatter } = await import('../src/model/occupancy.js');
  const floors = [{ zone: 'A', poly: [[0, 0], [24, 0], [24, 12], [0, 12]] }];
  const crowd = (count, spacing) => scatter({ shape: { kind: 'rect', c: [12, 6], u: [1, 0], hw: 5, hh: 4 }, count, posture: 'standing', spacing, seed: 7, buffer: 0 }, floors);
  const near = (P) => P.map((a) => Math.min(...P.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
  const all = crowd(1000, 0.6);
  assert.ok(all.fit > 200 && all.fitted === all.fit); // a 10 x 8 m boundary at 0.6 m (about 250 on a lattice)
  assert.ok(Math.min(...near(all.people)) >= 0.6 - 1e-9);
  for (const n of [20, 60, 150]) {
    const r = crowd(n, 0.6), d = near(r.people), avg = d.reduce((s, x) => s + x, 0) / n, sd = Math.sqrt(d.reduce((s, x) => s + (x - avg) ** 2, 0) / n);
    assert.equal(r.fitted, n);
    assert.ok(Math.min(...d) >= 0.6 - 1e-9);
    assert.ok(sd / avg < 0.12, `${n}: nearest ${avg.toFixed(2)} ± ${sd.toFixed(2)}`); // evenly: each about as far from the next
    assert.ok(avg > 0.85 * Math.sqrt(80 / (n * 0.866)), `${n}: ${avg.toFixed(2)}`); // spread over the whole boundary
  }
  assert.ok(crowd(1000, 1.2).fit < all.fit / 3); // a wider spacing holds fewer
});

test('zone configurations: saved, changed, opened again, deleted', async () => {
  const { newOccupancy, saveConfig, openConfig, overwriteConfig, configStatus, deleteConfig } = await import('../src/model/occupancy.js');
  const st = newOccupancy();
  st.furniture.push({ id: st.next++, zone: 'A', box: { c: [1, 1] } }, { id: st.next++, zone: 'B', box: { c: [9, 9] } });
  st.crowds.push({ id: st.next++, zone: 'A', count: 4 });
  const a1 = saveConfig(st, 'A');
  assert.equal(st.configs.find((c) => c.id === a1).name, 'Configuration 1');
  assert.deepEqual(configStatus(st, 'A'), { id: a1, changed: false });
  // changed: a desk moved; saved again as a second one
  st.furniture[0].box.c = [2, 1];
  assert.equal(configStatus(st, 'A').changed, true);
  const a2 = saveConfig(st, 'A', 'Exams');
  assert.equal(configStatus(st, 'A').id, a2);
  // the first opened again: zone A's items replaced (new ids), zone B's left alone; not changed
  openConfig(st, a1);
  assert.deepEqual(st.furniture.filter((f) => f.zone === 'A').map((f) => f.box.c), [[1, 1]]);
  assert.deepEqual(st.furniture.filter((f) => f.zone === 'B').map((f) => f.box.c), [[9, 9]]);
  assert.equal(new Set([...st.furniture, ...st.crowds].map((x) => x.id)).size, 3);
  assert.deepEqual(configStatus(st, 'A'), { id: a1, changed: false });
  // changed back by hand: not changed
  st.crowds[0].count = 5; assert.equal(configStatus(st, 'A').changed, true);
  st.crowds[0].count = 4; assert.equal(configStatus(st, 'A').changed, false);
  // Save over it, then deleted: the zone on none
  st.crowds[0].count = 6; overwriteConfig(st, a1); assert.equal(configStatus(st, 'A').changed, false);
  deleteConfig(st, a1); assert.deepEqual(configStatus(st, 'A'), { id: null, changed: false });
  assert.equal(st.configs.length, 1);
});

test('keyframes: each zone holds a configuration from its keyframe to its next, the year round', async () => {
  const { newOccupancy, saveConfig, deleteConfig, keyAt, setKey, moveKey, deleteKey, keysOf } = await import('../src/model/occupancy.js');
  const st = newOccupancy();
  const a = saveConfig(st, 'A', 'Lecture'), b = saveConfig(st, 'A', 'Exams'), c = saveConfig(st, 'B', 'Open');
  assert.equal(keyAt(st, 'A', 100), null);
  const k1 = setKey(st, 'A', 24 * 10 + 9, a), k2 = setKey(st, 'A', 24 * 40 + 13, b);
  setKey(st, 'B', 0, c);
  assert.equal(keyAt(st, 'A', 24 * 10 + 9).cfg, a); // from its hour
  assert.equal(keyAt(st, 'A', 24 * 40 + 12).cfg, a); // until the next
  assert.equal(keyAt(st, 'A', 24 * 300).cfg, b);
  assert.equal(keyAt(st, 'A', 5).cfg, b); // before the first: the last, from the year before
  assert.equal(keyAt(st, 'B', 8000).cfg, c); // each zone its own
  assert.equal(setKey(st, 'A', 24 * 40 + 13, a), k2); // the same hour: given another configuration
  moveKey(st, k1, 24 * 40 + 13); // moved onto another of its zone's: that one taken out
  assert.deepEqual(keysOf(st, 'A').map((k) => k.id), [k1]);
  assert.ok(deleteKey(st, k1));
  assert.equal(keyAt(st, 'A', 100), null);
  setKey(st, 'A', 50, b);
  deleteConfig(st, b); // its keyframes keep what it held
  assert.equal(keysOf(st, 'A')[0].cfg, null); assert.ok(keysOf(st, 'A')[0].items);
});

test('keyframes: a zone keyframed as it is (not saved), moved and copied together', async () => {
  const { newOccupancy, saveConfig, setKey, keyItems, shiftKeys, keysOf, openItems } = await import('../src/model/occupancy.js');
  const st = newOccupancy();
  st.furniture.push({ id: st.next++, zone: 'A', box: { c: [1, 1] } });
  const a = saveConfig(st, 'A', 'Lecture');
  const k1 = setKey(st, 'A', 10, null, { crowds: [], furniture: [{ id: 99, zone: 'A', box: { c: [5, 5] } }], lights: [] });
  assert.deepEqual(keyItems(st, keysOf(st, 'A')[0]).furniture[0].box.c, [5, 5]); // its own items
  const k2 = setKey(st, 'A', 40, a), k3 = setKey(st, 'B', 10, a);
  assert.equal(keyItems(st, keysOf(st, 'A')[1]).furniture[0].box.c[0], 1); // the configuration's
  shiftKeys(st, [k1, k3], 30); // both moved a day and more on: k1 lands on k2's hour, which goes
  assert.deepEqual(keysOf(st, 'A').map((k) => [k.id, k.h]), [[k1, 40]]);
  assert.equal(keysOf(st, 'B')[0].h, 40);
  const made = shiftKeys(st, [k1], 24, true); // copied
  assert.deepEqual(keysOf(st, 'A').map((k) => k.h), [40, 64]);
  assert.notEqual(made[0], k1);
  openItems(st, 'A', keyItems(st, keysOf(st, 'A')[1]));
  assert.deepEqual(st.furniture.filter((f) => f.zone === 'A').map((f) => f.box.c), [[5, 5]]);
});

test('keyframes over an event: start and back, tied, following its dates', async () => {
  const O = await import('../src/model/occupancy.js');
  const st = O.newOccupancy();
  st.configs = [{ id: 1, name: 'Workday', zone: 'B', items: {} }, { id: 2, name: 'Open house', zone: 'B', items: {} }];
  st.next = 3;
  O.setKey(st, 'B', 0, 1);
  const ids = O.keyOverEvent(st, 'B', 'Occ', 'e1', [[194, 195]], { cfg: 2 }, { cfg: 1 });
  assert.equal(ids.length, 2);
  const hs = () => O.keysOf(st, 'B').map((k) => [k.h, k.cfg]);
  assert.deepEqual(hs(), [[0, 1], [194 * 24, 2], [196 * 24, 1]]);
  // the event moved a week on: its keyframes follow; taken out: they stay, untied
  let runs = [[201, 202]];
  assert.equal(O.followTies(st, () => runs), true);
  assert.deepEqual(hs(), [[0, 1], [201 * 24, 2], [203 * 24, 1]]);
  assert.equal(O.followTies(st, () => runs), false);
  // one dragged by hand: no longer tied
  O.shiftKeys(st, [ids[1]], 24);
  assert.equal(st.keys.find((k) => k.id === ids[1]).tie, undefined);
  runs = null;
  O.followTies(st, () => runs);
  assert.ok(st.keys.every((k) => !k.tie));
  // an event to the year's end: no keyframe back
  const st2 = O.newOccupancy();
  assert.equal(O.keyOverEvent(st2, 'B', 'Occ', 'e1', [[363, 364]], { items: { crowds: [] } }, { cfg: 1 }).length, 1);
});

test('window keyframes: kept apart from the zone\'s own, held to the next, the year round', async () => {
  const O = await import('../src/model/occupancy.js');
  const st = O.newOccupancy();
  O.setKey(st, 'A', 100, null, { crowds: [] });
  O.setWinKey(st, 'A', 100, { w1: 0.5, w2: 0 });
  O.setWinKey(st, 'A', 300, { w1: 0 });
  O.setWinKey(st, 'A', 300, { w1: 1.4 }); // (merged, kept within 0-1)
  assert.equal(O.keysOf(st, 'A').length, 1); // the zone's own alone
  assert.equal(O.winKeysOf(st, 'A').length, 2);
  assert.equal(O.keyAt(st, 'A', 400).h, 100);
  assert.equal(O.winKeyAt(st, 'A', 'w1', 200).amount, 0.5);
  assert.equal(O.winKeyAt(st, 'A', 'w1', 350).amount, 1);
  assert.equal(O.winKeyAt(st, 'A', 'w1', 50).amount, 1); // before the first: the last
  assert.equal(O.winKeyAt(st, 'A', 'w2', 350).amount, 0); // (not named at 300: holds 100's)
  assert.equal(O.winKeyAt(st, 'A', 'w3', 350), null);
  const v = O.winKeyHours(st, () => 'A');
  assert.equal(v.w1[0], 1); assert.equal(v.w1[150], 0.5); assert.equal(v.w1[8759], 1);
  // moved onto the zone's own keyframe's hour: neither taken out
  const wk = O.winKeysOf(st, 'A')[1];
  O.shiftKeys(st, [wk.id], -200);
  assert.equal(O.keysOf(st, 'A').length, 1);
  assert.equal(O.winKeysOf(st, 'A').length, 1); // (the window keyframe at 100 taken out, the moved one there)
  assert.equal(O.winKeysOf(st, 'A')[0].wins.w1, 1);
  // doors: keyframes of their own at the same hour, not merged into the windows', and moved apart
  O.setWinKey(st, 'A', 100, { d1: 0.5 }, true);
  const ks = O.winKeysOf(st, 'A').filter((k) => k.h === 100);
  assert.equal(ks.length, 2);
  assert.ok(!('d1' in ks.find((k) => !k.doors).wins));
  assert.equal(O.winKeyAt(st, 'A', 'd1', 4000).amount, 0.5);
  assert.equal(O.winKeyHours(st, () => 'A').d1[0], 0.5);
  assert.ok(O.moveKey(st, ks.find((k) => k.doors).id, 100)); // (onto the windows' hour: both kept)
  assert.equal(O.winKeysOf(st, 'A').filter((k) => k.h === 100).length, 2);
});

test("activity is each person's: a crowd's, the furniture's (its preset's); a zone's W per person the mean of those present", async () => {
  const { newOccupancy, presetOf, applyPreset, setPreset, duplicatePreset, presentOf, actOf, wattsOf } = await import('../src/model/occupancy.js');
  const st = newOccupancy(), desk = presetOf(st, 'desk');
  const a = applyPreset({ id: 1 }, desk);
  assert.equal(a.activity, 'seated');
  assert.equal(actOf({ posture: 'standing' }), 'standing'); assert.equal(actOf({}), 'seated');
  st.furniture.push(a);
  const q = duplicatePreset(st, desk), b = applyPreset({ id: 2 }, q);
  st.furniture.push(b);
  setPreset(st, q, 'activity', 'typing');
  assert.equal(b.activity, 'typing'); assert.equal(a.activity, 'seated'); // a duplicate for another activity
  b.activity = 'writing'; setPreset(st, q, 'd', 0.7);
  assert.equal(b.activity, 'writing'); // another figure changed: the activity kept
  // two seated at desks first, then two standing
  const seat = (i) => ({ key: `f${i}`, name: 'furn:1', zone: 'A', seat: true, unitRank: i, rank: 0, act: 'seated' });
  const stand = (i) => ({ key: `c${i}`, name: 'crowd:1', zone: 'A', seat: false, unitRank: i, rank: 0, act: 'standing' });
  const places = [seat(0), seat(1), stand(0), stand(1)], S = wattsOf('seated'), T = wattsOf('standing');
  assert.ok(Math.abs(presentOf(places, () => 2).zones.A.watts - S) < 1e-9);
  assert.ok(Math.abs(presentOf(places, () => 4).zones.A.watts - (S + T) / 2) < 1e-9);
  assert.ok(Math.abs(presentOf(places, () => 6).zones.A.watts - (S + T) / 2) < 1e-9); // the unplaced at the mean of all
  assert.ok(Math.abs(presentOf(places, () => 0).zones.A.watts - (S + T) / 2) < 1e-9);
});
