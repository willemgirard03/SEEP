// Sun patches (PLAN.md, Sun patch): where each window's direct sun lands on its zone's floor, and how
// much warmer the floor is there, now and where the patch was in the hours before.
//
// What EnergyPlus gives: each window's transmitted beam (W, "Surface Window Transmitted Beam Solar
// Radiation Rate", hourly) and each floor's inside face temperature. With its FullExterior solar
// distribution all of a zone's transmitted beam falls on its floor, spread evenly, so the floor's mean
// temperature already holds it; the patch only moves it about (**own**):
//   - the patch: the window's opening (its outline at the wall's inside face and at its outside face, a
//     wall's thickness out) projected along the sun onto the floor's plane, the two intersected: the
//     beam through the hole in the wall, its reveals inside and out; clipped to the floor. Its flux is
//     the beam over the sunlit glass's projected area (the glass between the faces, as Windows at puts
//     it); beam on the reveals or past the floor stays spread over the floor.
//   - the floor's response: ISO 13786's layer matrices (the dynamic thermal characteristics of building
//     components) at each harmonic of a long period give the inside face's temperature for an hour of
//     1 W/m2 absorbed at it, hour by hour after (pulseResponse): it warms during the hour and cools as
//     the heat goes into the room and the slab. The rise at a point is the sum over past hours of the
//     flux absorbed there then (the floor's solar absorptance) times that response, less the floor's
//     mean of the same, so the floor's mean stays EnergyPlus's.

import pc from 'polygon-clipping';

const LAYER_FIELDS = ['outside_layer', ...Array.from({ length: 9 }, (_, i) => `layer_${i + 2}`)];
export const H_SI = 10; // W/m2.K: the inside face to the room, heat flowing up (ISO 6946, Rsi 0.10)
export const R_BACK = { Outdoors: 0.04, Ground: 0, Surface: 0.17, Adiabatic: 1e6 }; // m2.K/W behind the floor (ISO 6946 Rse, Rsi down)

// A construction's layers, its inside face first: { d, k, rho, c } with mass, { R } without; and the
// solar absorptance of its inside face (0.7, EnergyPlus's default, where not set)
export function layersOf(epjson, name) {
  const c = epjson?.Construction?.[name];
  if (!c) return null;
  const out = [];
  let alpha = 0.7;
  for (const f of LAYER_FIELDS) {
    const n = c[f];
    if (!n) continue;
    const m = epjson.Material?.[n], nm = epjson['Material:NoMass']?.[n] || epjson['Material:AirGap']?.[n];
    if (m) { out.push({ d: m.thickness, k: m.conductivity, rho: m.density, c: m.specific_heat }); alpha = m.solar_absorptance ?? 0.7; }
    else if (nm) { out.push({ R: nm.thermal_resistance || 0 }); alpha = nm.solar_absorptance ?? 0.7; }
  }
  return { layers: out.reverse(), alpha };
}

// complex numbers, as [re, im]
const cx = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1]],
  mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]],
  div: (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; },
  exp: (a) => { const e = Math.exp(a[0]); return [e * Math.cos(a[1]), e * Math.sin(a[1])]; },
};
const cosh = (z) => cx.mul([0.5, 0], cx.add(cx.exp(z), cx.exp([-z[0], -z[1]])));
const sinh = (z) => cx.mul([0.5, 0], cx.add(cx.exp(z), cx.mul([-1, 0], cx.exp([-z[0], -z[1]]))));
const mat = (A, B) => [
  [cx.add(cx.mul(A[0][0], B[0][0]), cx.mul(A[0][1], B[1][0])), cx.add(cx.mul(A[0][0], B[0][1]), cx.mul(A[0][1], B[1][1]))],
  [cx.add(cx.mul(A[1][0], B[0][0]), cx.mul(A[1][1], B[1][0])), cx.add(cx.mul(A[1][0], B[0][1]), cx.mul(A[1][1], B[1][1]))],
];
// ISO 13786 (clause 6, Annex A): a layer's matrix taking temperature and flux on its far side to its
// near side, at angular frequency w (rad/s): cosh, sinh of its thickness over the periodic penetration
// depth, (1 + i) d / delta; a layer without mass, its resistance.
function layerMatrix(L, w) {
  if (L.R !== undefined || !(L.d > 0)) return [[[1, 0], [L.R || 0, 0]], [[0, 0], [1, 0]]];
  if (w === 0) return [[[1, 0], [L.d / L.k, 0]], [[0, 0], [1, 0]]];
  const delta = Math.sqrt((2 * L.k) / (w * L.rho * L.c)), g = [L.d / delta, L.d / delta], kg = [L.k / delta, L.k / delta]; // (1 + i) d / delta; k (1 + i) / delta
  const ch = cosh(g), sh = sinh(g);
  return [[ch, cx.div(sh, kg)], [cx.mul(kg, sh), ch]];
}
// The floor's admittance seen from its inside face (W/m2.K, complex): the heat into it over its inside
// face temperature, its far side held at a steady temperature through rBack.
function admittance(layers, w, rBack) {
  let M = [[[1, 0], [0, 0]], [[0, 0], [1, 0]]];
  for (const L of layers) M = mat(M, layerMatrix(L, w));
  M = mat(M, [[[1, 0], [rBack, 0]], [[0, 0], [1, 0]]]);
  return cx.div(M[1][1], M[0][1]); // (T1, q1) = M (0, q2): q1 / T1
}
// The inside face's mean temperature rise (K) in each hour after an hour of 1 W/m2 absorbed at it
// (index 0: that hour), to `hours`: a train of such hours, one every `period` hours, summed over its
// harmonics (each the flux over the room's coefficient h and the floor's admittance), less what is left
// of the earlier ones. **own** use of ISO 13786's matrices.
export function pulseResponse(layers, { h = H_SI, rBack = R_BACK.Surface, hours = 48, period = 168 } = {}) {
  const P = period, N = 6 * P, want = [...Array.from({ length: hours }, (_, k) => k), P - 1], g = new Float64Array(want.length);
  const z0 = 1 / (h + 1 / (layers.reduce((s, L) => s + (L.R ?? L.d / L.k), 0) + rBack)); // steady: the room and the floor's conductance
  g.fill(z0 / P);
  for (let n = 1; n <= N; n++) {
    const wh = (2 * Math.PI * n) / P, Y = admittance(layers, wh / 3600, rBack), Z = cx.div([1, 0], cx.add([h, 0], Y));
    const cn = cx.div(cx.add([1, 0], cx.mul([-1, 0], cx.exp([0, -wh]))), [0, wh * P]); // the pulse's coefficient
    const cz = cx.mul(cn, Z);
    want.forEach((k, j) => { const a = cx.div(cx.add(cx.exp([0, wh * (k + 1)]), cx.mul([-1, 0], cx.exp([0, wh * k]))), [0, wh]); g[j] += 2 * cx.mul(cz, a)[0]; });
  }
  const tail = g[want.length - 1];
  return Float64Array.from(g.slice(0, hours), (v) => Math.max(0, v - tail));
}

// ----- geometry -----
const area = (ring) => { let a = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
export const multiArea = (mp) => mp.reduce((s, poly) => s + Math.abs(area(poly[0])) - poly.slice(1).reduce((t, r) => t + Math.abs(area(r)), 0), 0);
// a 3D outline along the sun (s, a unit vector to it, s[2] > 0) onto the plane at height z: a ring
const project = (pts, s, z) => pts.map((p) => [p[0] - (s[0] * (p[2] - z)) / s[2], p[1] - (s[1] * (p[2] - z)) / s[2]]);
const ring = (r) => { const out = r.map((p) => [p[0], p[1]]); if (area(out) < 0) out.reverse(); return [out]; };
const shift = (pts, n, t) => pts.map((p) => [p[0] + n[0] * t, p[1] + n[1] * t, p[2] + n[2] * t]);
const safe = (f) => { try { return f(); } catch { return []; } };

// One window's patch on a floor at height z, the sun along s: { hole (the beam through the opening,
// as a polygon-clipping multipolygon), glassArea (m2: the sunlit glass projected, for the flux) }, or
// null with the sun behind its wall or below the window. outline: its vertices in the wall's inside
// face; n: its outward unit normal; t: the wall's thickness; glass: how far out from the inside face
// the glass sits (m).
export function windowPatch(outline, n, t, glass, s, z) {
  if (!(s[2] > 0.02) || s[0] * n[0] + s[1] * n[1] + s[2] * n[2] <= 0.01 || outline.every((p) => p[2] <= z + 1e-6)) return null;
  const inner = ring(project(outline, s, z)), outer = ring(project(shift(outline, n, t), s, z)), pane = ring(project(shift(outline, n, glass), s, z));
  const hole = safe(() => pc.intersection(inner, outer)), lit = safe(() => pc.intersection(pane, outer));
  return { hole, glassArea: multiArea(lit) };
}
// The patches on a floor (plan polygon `floor`, its inside face at z) at an hour: each window's
// { beam (W), outline, n, t, glass }, s the sun. [{ poly (multipolygon on the floor), q (W/m2 on it) }]
// and won, the beam landing on them (W).
export function floorPatches(floor, z, wins, s) {
  const F = ring(floor), out = [];
  let won = 0;
  for (const w of wins) {
    if (!(w.beam > 0)) continue;
    const p = windowPatch(w.outline, w.n, w.t, w.glass, s, z);
    if (!p || !(p.glassArea > 1e-4)) continue;
    const on = safe(() => pc.intersection(p.hole, F)), a = multiArea(on);
    if (!(a > 1e-4)) continue;
    const q = w.beam / p.glassArea;
    out.push({ poly: on, q });
    won += Math.min(w.beam, q * a);
  }
  return { patches: out, won };
}

const inside = (rings, x, y) => {
  let n = 0;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) n++;
  return n % 2 === 1;
};
// A floor's rise above its mean (K) on a grid of d (m): history[k] the patches k hours before now
// ({ patches, won }), g the floor's pulse response, alpha its solar absorptance, A its area.
// { x0, y0, d, nx, ny, dT: Float32Array (NaN off the floor), max }
export function patchField(floor, history, g, alpha, A, d = 0.1) {
  const xs = floor.map((p) => p[0]), ys = floor.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
  d = Math.max(d, Math.sqrt(A / 40000));
  const nx = Math.max(1, Math.ceil((Math.max(...xs) - x0) / d)), ny = Math.max(1, Math.ceil((Math.max(...ys) - y0) / d)), dT = new Float32Array(nx * ny).fill(NaN);
  let base = 0;
  history.forEach((hk, k) => { if (k < g.length) base += g[k] * (hk?.won || 0) / A; });
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + 0.5) * d, y = y0 + (j + 0.5) * d;
    if (inside([floor], x, y)) dT[j * nx + i] = -alpha * base;
  }
  let max = 0;
  history.forEach((hk, k) => {
    if (k >= g.length || !hk?.patches.length) return;
    for (const { poly, q } of hk.patches) for (const P of poly) {
      const px = P[0].map((p) => p[0]), py = P[0].map((p) => p[1]);
      const i0 = Math.max(0, Math.floor((Math.min(...px) - x0) / d)), i1 = Math.min(nx - 1, Math.floor((Math.max(...px) - x0) / d));
      const j0 = Math.max(0, Math.floor((Math.min(...py) - y0) / d)), j1 = Math.min(ny - 1, Math.floor((Math.max(...py) - y0) / d));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const c = j * nx + i;
        if (Number.isNaN(dT[c]) || !inside(P, x0 + (i + 0.5) * d, y0 + (j + 0.5) * d)) continue;
        dT[c] += alpha * g[k] * q;
      }
    }
  });
  for (const v of dT) if (v > max) max = v;
  return { x0, y0, d, nx, ny, dT, max };
}
// the rise at a point of a field (0 off it)
export const fieldAt = (f, x, y) => { const i = Math.floor((x - f.x0) / f.d), j = Math.floor((y - f.y0) / f.d); if (i < 0 || j < 0 || i >= f.nx || j >= f.ny) return 0; const v = f.dT[j * f.nx + i]; return Number.isNaN(v) ? 0 : v; };
