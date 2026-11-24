// The levels of an imported model, found from its geometry (no polygon clipping here: the room air's
// worker reads models through import-epjson.js, and a worker has no import map for that library).

import { unitNormal } from './geometry.js';

const TOL = 0.01; // m: corners this close lie in one plane
const LEVEL_TOL = 0.05; // m: heights this close are one level
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// The model's levels (within 5 cm): the heights of its level surfaces (floors, ceilings, flat roofs), and
// the foot and head of each sloping plane - its pieces taken together, so a corner where a wall meets a
// slope part way up it (a partition under a pitched roof) is no level of its own. The lowest and highest
// corners are levels too. [{ name, z }] from the lowest.
export function detectLevels(model) {
  const zs = [], slopes = [];
  const all = Object.values(model.surfaces || {}).filter((s) => s.zone);
  for (const s of all) {
    const P = s.vertices, n = unitNormal(P), h = P.map((p) => p[2]);
    if (Math.abs(n[2]) > 0.99) zs.push(h.reduce((a, b) => a + b, 0) / h.length);
    else if (Math.abs(n[2]) > 0.05) {
      const c = n[2] < 0 ? n.map((x) => -x) : n, d = dot(c, P[0]);
      let g = slopes.find((x) => dot(x.n, c) > 1 - 5e-5 && P.every((p) => Math.abs(dot(x.n, p) - x.d) < TOL));
      if (!g) { g = { n: c, d, lo: Infinity, hi: -Infinity }; slopes.push(g); }
      g.lo = Math.min(g.lo, ...h); g.hi = Math.max(g.hi, ...h);
    }
  }
  for (const g of slopes) zs.push(g.lo, g.hi);
  const every = all.flatMap((s) => s.vertices.map((p) => p[2]));
  if (every.length) zs.push(Math.min(...every), Math.max(...every));
  zs.sort((a, b) => a - b);
  const out = [];
  for (const z of zs) {
    const last = out[out.length - 1];
    if (last && z - last.hi <= LEVEL_TOL) { last.hi = z; last.sum += z; last.n++; } else out.push({ lo: z, hi: z, sum: z, n: 1 });
  }
  return out.map((c, i) => ({ name: `Level ${i + 1}`, z: +(c.sum / c.n).toFixed(3) }));
}

