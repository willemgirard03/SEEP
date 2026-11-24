// Roofs (src/model/roof.js, src/model/massing.js): a capped loft from an eave boundary up to a ridge or
// deck; the zones it covers cut to it, its overhang a shading surface.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importEpJSON } from '../src/model/import-epjson.js';
import { enclosedVolume } from '../src/model/geometry.js';
import { openZones } from '../src/model/editgeo.js';
import { massing0, massingEpJSON, addRoof, deleteRoof, roofConflicts, moveRoofEdge, insertStorey, removeStorey, zoneName } from '../src/model/massing.js';
import { roofFaces, coverOf } from '../src/model/roof.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
// massing0: two storeys of 20 × 10 m, 3.5 m each; the roof's eave on level 1 (3.5 m), its ridge on level 2 (7 m)
const PLATE = [[-10, -5], [10, -5], [10, 5], [-10, 5]];
function built(ridge, eave = PLATE) {
  const m = massing0();
  addRoof(m, { eave, ridge, base: 1, top: 2 });
  const ep = massingEpJSON(m), md = importEpJSON(ep);
  const vol = (z) => enclosedVolume(md.zones[z].surfaces.map((s) => md.surfaces[s].vertices));
  return { m, ep, md, vol, top: zoneName(m, 1), bottom: zoneName(m, 0) };
}

test('a gable roof: the top storey becomes a triangular prism, closed', () => {
  const b = built({ line: [[-10, 0], [10, 0]] });
  assert.deepEqual([...openZones(b.ep)], []);
  near(b.vol(b.top), 20 * 10 * 3.5 / 2, 0.01);
  near(b.vol(b.bottom), 20 * 10 * 3.5, 0.01); // the storey below the eave untouched
  assert.equal(b.md.checks.filter((c) => c.level === 'error').length, 0);
});

test('a hip roof: each eave edge slopes up to the nearest point of the ridge', () => {
  const b = built({ line: [[-5, 0], [5, 0]] });
  assert.deepEqual([...openZones(b.ep)], []);
  near(b.vol(b.top), 10 * 10 * 3.5 / 2 + 2 * (10 * 5 * 3.5 / 3), 0.01); // the prism and two half pyramids
});

test('a deck: a flat top inside sloping sides (prismatoid volume)', () => {
  const b = built({ poly: [[-7, -2], [7, -2], [7, 2], [-7, 2]] });
  assert.deepEqual([...openZones(b.ep)], []);
  near(b.vol(b.top), (3.5 / 6) * (200 + 4 * 17 * 7 + 14 * 4), 0.01);
});

test('an eave boundary beyond the walls: the overhang is a shading surface', () => {
  const b = built({ line: [[-5, 0], [5, 0]] }, [[-11, -6], [11, -6], [11, 6], [-11, 6]]);
  assert.deepEqual([...openZones(b.ep)], []);
  assert.ok(Object.keys(b.ep['Shading:Building:Detailed'] || {}).some((n) => n.startsWith('Roof 1 overhang')));
  assert.ok(b.vol(b.top) < 20 * 10 * 3.5 && b.vol(b.top) > 20 * 10 * 3.5 / 2);
});

test('a zone partly under a roof is a conflict; wholly inside or outside is not', () => {
  const m = massing0();
  addRoof(m, { eave: [[-10, -5], [0, -5], [0, 5], [-10, 5]], ridge: { line: [[-8, 0], [-2, 0]] }, base: 1, top: 2 });
  assert.deepEqual(roofConflicts(m), [zoneName(m, 1)]);
  assert.equal(coverOf(PLATE, PLATE), 'in');
  assert.equal(coverOf([[20, 0], [30, 0], [30, 5]], PLATE), 'out');
});

test('the faces: one per eave edge (triangulated where not flat), the deck on top', () => {
  const f = roofFaces(PLATE, 3.5, { poly: [[-7, -2], [7, -2], [7, 2], [-7, 2]] }, 7);
  assert.equal(f.filter((x) => Math.abs(x.plane.n[2]) > 1 - 1e-9).length, 1); // the deck
  const g = roofFaces(PLATE, 3.5, { line: [[-10, 0], [10, 0]] }, 7);
  assert.equal(g.filter((x) => x.upright).length, 2); // the gables
});

test('Align moves a roof edge; Delete puts the zones back; storeys shift its levels', () => {
  const m = massing0();
  const id = addRoof(m, { eave: PLATE, ridge: { line: [[-5, 0], [5, 0]] }, base: 1, top: 2 });
  moveRoofEdge(m, id, 'ridge', 0, [0, 1]);
  assert.deepEqual(m.roofs[0].ridge.line, [[-5, 1], [5, 1]]);
  moveRoofEdge(m, id, 'eave', 1, [1, 0]);
  assert.deepEqual([m.roofs[0].eave[1], m.roofs[0].eave[2]], [[11, -5], [11, 5]]);
  insertStorey(m, 0, 'below');
  assert.deepEqual([m.roofs[0].base, m.roofs[0].top], [2, 3]);
  removeStorey(m, 0);
  assert.deepEqual([m.roofs[0].base, m.roofs[0].top], [1, 2]);
  deleteRoof(m, id);
  const md = importEpJSON(massingEpJSON(m));
  near(enclosedVolume(md.zones[zoneName(m, 1)].surfaces.map((s) => md.surfaces[s].vertices)), 20 * 10 * 3.5, 0.01);
});
