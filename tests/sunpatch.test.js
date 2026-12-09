// Sun patches: the opening projected along the sun, the floor's response (ISO 13786), the floor's mean kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { windowPatch, floorPatches, patchField, pulseResponse, layersOf, multiArea } from '../src/model/sunpatch.js';

// a window 2 x 1.5 m in a wall along y = 0 (outward -y), sill 0.9 m; the sun from the south at 45 degrees
const win = [[0, 0, 0.9], [2, 0, 0.9], [2, 0, 2.4], [0, 0, 2.4]], n = [0, -1, 0], s = [0, -Math.SQRT1_2, Math.SQRT1_2];
const room = [[0, 0], [6, 0], [6, 5], [0, 5]];

test('the patch is the beam through the hole in the wall: its reveals cut it, inside and out', () => {
  const thin = windowPatch(win, n, 0, 0, s, 0);
  assert.ok(Math.abs(multiArea(thin.hole) - 3) < 1e-9); // 2 m by 1.5 m, at 45 degrees on the floor
  const thick = windowPatch(win, n, 0.3, 0.3, s, 0); // glass at the outside face: the inside reveal shades
  assert.ok(Math.abs(multiArea(thick.hole) - 2.4) < 1e-9); // 1.5 - 0.3 deep
  assert.ok(Math.abs(thick.glassArea - 3) < 1e-9); // the glass all sunlit
  const set = windowPatch(win, n, 0.3, 0, s, 0); // glass at the inside face: the outside reveal shades the glass
  assert.ok(Math.abs(set.glassArea - 2.4) < 1e-9);
  assert.equal(windowPatch(win, n, 0.3, 0, [0, 0.7, 0.7], 0), null); // the sun behind the wall
  assert.equal(windowPatch(win, n, 0.3, 0, [0, -1, 0], 0), null); // the sun on the horizon
});

test("the patch's flux: the beam over the sunlit glass; what misses the floor is not on it", () => {
  const r = floorPatches(room, 0, [{ beam: 1000, outline: win, n, t: 0.3, glass: 0.3 }], s);
  assert.equal(r.patches.length, 1);
  assert.ok(Math.abs(r.patches[0].q - 1000 / 3) < 1e-9);
  assert.ok(Math.abs(r.won - 800) < 1e-6); // 200 W on the inside reveal
  const small = floorPatches([[0, 0], [6, 0], [6, 1.5], [0, 1.5]], 0, [{ beam: 1000, outline: win, n, t: 0.3, glass: 0.3 }], s);
  assert.ok(Math.abs(small.won - (1000 / 3) * 2 * 0.6) < 1e-6); // the floor ends 1.5 m in
});

test('the floor warms in the sun and cools after; heavy floors less, light floors more, at first', () => {
  const concrete = pulseResponse([{ d: 0.2, k: 1.8, rho: 2400, c: 1000 }, { d: 0.1, k: 0.035, rho: 30, c: 1400 }], { rBack: 0 });
  const timber = pulseResponse([{ d: 0.02, k: 0.15, rho: 600, c: 1600 }, { d: 0.2, k: 1.8, rho: 2400, c: 1000 }]);
  for (let k = 1; k < 12; k++) assert.ok(concrete[k] <= concrete[k - 1] + 1e-9);
  // a thick solid takes an hour's 1 W/m2 at (4/3) sqrt(t / pi) / e on average, before losing any: less, with its losses
  const e = Math.sqrt(1.8 * 2400 * 1000), solid = ((4 / 3) * Math.sqrt(3600 / Math.PI)) / e;
  assert.ok(concrete[0] < solid && concrete[0] > 0.7 * solid);
  assert.ok(timber[0] > 2 * concrete[0]);
  assert.ok(timber[3] < concrete[3]); // and gives it up sooner
});

test("the floor's mean stays EnergyPlus's: the patch warmer, the rest cooler", () => {
  const g = pulseResponse([{ d: 0.2, k: 1.8, rho: 2400, c: 1000 }]);
  const now = floorPatches(room, 0, [{ beam: 1000, outline: win, n, t: 0.3, glass: 0.3 }], s);
  const before = floorPatches(room, 0, [{ beam: 800, outline: win, n, t: 0.3, glass: 0.3 }], [0.3, -0.6, 0.74]);
  const f = patchField(room, [now, before], g, 0.7, 30, 0.1);
  let sum = 0, cnt = 0;
  for (const v of f.dT) if (!Number.isNaN(v)) { sum += v; cnt++; }
  assert.equal(cnt, 60 * 50);
  assert.ok(Math.abs(sum / cnt) < 1e-3);
  assert.ok(f.max > 1);
});

test("a construction's layers, inside first, and its inside face's solar absorptance", () => {
  const ep = { Construction: { F: { outside_layer: 'Ins', layer_2: 'Slab', layer_3: 'Tile' } }, Material: { Slab: { thickness: 0.2, conductivity: 1.8, density: 2400, specific_heat: 1000 }, Tile: { thickness: 0.01, conductivity: 1, density: 2000, specific_heat: 800, solar_absorptance: 0.5 } }, 'Material:NoMass': { Ins: { thermal_resistance: 3 } } };
  const L = layersOf(ep, 'F');
  assert.equal(L.layers.length, 3); assert.equal(L.layers[0].d, 0.01); assert.equal(L.layers[2].R, 3); assert.equal(L.alpha, 0.5);
});
