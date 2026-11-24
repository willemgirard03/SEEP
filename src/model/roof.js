// Roofs: a capped loft from an eave boundary (a closed outline at the eave's height) up to a ridge (a
// line) or a deck (a closed outline) at the ridge's height. Each edge of the eave runs up to the part of
// the ridge or deck nearest it: a face from each eave edge to the ridge or deck corners its two ends are
// nearest, a triangle (a hip) where both ends are nearest the same one. A ridge end on the eave boundary
// makes the faces there upright: a gable. A face that is not flat is made of two or more triangles.
//
// A zone the roof covers - its footprint inside the eave boundary, its base at or below the eave, its
// top above it - is trimmed by it: its top becomes the roof over its footprint (flat at its own top
// where the roof rises above that), and its walls stop at the roof line. A zone only partly inside is a
// conflict: the edit that would make it is refused. Zones outside go up to any level, uncut. Where the
// roof reaches past the zones it covers (an overhang) it is a shading surface. There is no attic: the
// roof only trims.
//
// Roofs are kept with a massing (m.roofs): { id, eave: [[x, y], ...], ridge: { line: [a, b] } or
// { poly: [[x, y], ...] }, base, top (level indices) }, in the massing's own plan axes. An imported
// model's roofs are read from its roof surfaces (roofimp.js).
//
// A footprint is a plan outline ([[x, y], ...]) or a polygon-clipping geometry (polygons with holes, as
// a zone whose floor rings a core); a roof piece over a footprint with a hole is split where a hole
// would be (a surface has none).

import pc from 'polygon-clipping';
import { rematch } from './editgeo.js';

const EPS = 1e-6;
const ON = 0.02; // m: a ridge end this near the eave boundary stands on it (a gable)
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const ringArea = (R) => R.reduce((t, p, i) => { const q = R[(i + 1) % R.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
export const ccw = (P) => (ringArea(P) < 0 ? [...P].reverse() : P);
export const closed = (P) => [...P.map((p) => [p[0], p[1]]), [P[0][0], P[0][1]]];
export const open = (R) => R.slice(0, -1);
const segDist = (p, a, b) => { const d = sub2(b, a), L2 = d[0] ** 2 + d[1] ** 2 || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / L2)); return Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t); };
// the plane through a polygon: { n (Newell's normal, unit), d } with n·p = d
function planeOf(P) {
  let nx = 0, ny = 0, nz = 0;
  P.forEach((p, i) => { const q = P[(i + 1) % P.length]; nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]); });
  const l = Math.hypot(nx, ny, nz) || 1, n = [nx / l, ny / l, nz / l];
  const c = [0, 1, 2].map((k) => P.reduce((t, p) => t + p[k], 0) / P.length);
  return { n, d: n[0] * c[0] + n[1] * c[1] + n[2] * c[2] };
}
const offPlane = (P) => { const { n, d } = planeOf(P); return Math.max(...P.map((p) => Math.abs(n[0] * p[0] + n[1] * p[1] + n[2] * p[2] - d))); };
// point in a plan polygon, its edges counting as in
function inside(P, q) {
  for (let i = 0; i < P.length; i++) if (segDist(q, P[i], P[(i + 1) % P.length]) < 1e-6) return true;
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > q[1]) !== (P[j][1] > q[1]) && q[0] < ((P[j][0] - P[i][0]) * (q[1] - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  return c;
}

// The roof's faces: [{ pts: [[x, y, z], ...] (anticlockwise seen from above; an upright one as made),
// upright, plane }]. eave: the boundary (plan), z0 its height; top: { line: [a, b] } or { poly }, z1.
export function roofFaces(eave, z0, top, z1) {
  const E = ccw(eave.map((p) => [p[0], p[1]]));
  const I = top.line ? top.line.map((p) => [p[0], p[1]]) : ccw(top.poly.map((p) => [p[0], p[1]]));
  const k = I.length, near = E.map((e) => I.reduce((b, q, j) => (Math.hypot(e[0] - q[0], e[1] - q[1]) < Math.hypot(e[0] - I[b][0], e[1] - I[b][1]) ? j : b), 0));
  const faces = [];
  const put = (pts) => {
    const plane = planeOf(pts), upright = Math.abs(plane.n[2]) < 1e-3;
    if (Math.abs(ringArea(pts)) < 1e-6 && !upright) return;
    faces.push({ pts, upright, plane });
  };
  E.forEach((e, i) => {
    const f = E[(i + 1) % E.length], a = near[i], b = near[(i + 1) % E.length];
    // the ridge or deck corners from b back to a (the deck's order runs as the eave's)
    const chain = [];
    if (a === b) chain.push(I[a]);
    else if (top.line) chain.push(I[b], I[a]);
    else { for (let j = b; ; j = (j - 1 + k) % k) { chain.push(I[j]); if (j === a || chain.length > k) break; } }
    const pts = [[e[0], e[1], z0], [f[0], f[1], z0], ...chain.map((q) => [q[0], q[1], z1])];
    if (pts.length === 3 || offPlane(pts) < 1e-3) put(pts);
    else for (let j = 2; j < pts.length; j++) put([pts[0], pts[j - 1], pts[j]]); // not flat: a fan of triangles
  });
  if (top.poly) put(I.map((q) => [q[0], q[1], z1])); // the deck
  return faces;
}

// The roof's height over a plan point (from its faces that are not upright), or null outside it.
export function roofHeight(faces, q) {
  let z = null;
  for (const f of faces) {
    if (f.upright || !inside(f.pts, q)) continue;
    const h = (f.plane.d - f.plane.n[0] * q[0] - f.plane.n[1] * q[1]) / f.plane.n[2];
    z = z === null ? h : Math.max(z, h);
  }
  return z;
}

// a footprint as a polygon-clipping geometry, and its area (holes taken out)
export const geomOf = (foot) => (typeof foot[0][0] === 'number' ? [[closed(foot)]] : foot);
export const geomArea = (G) => G.reduce((t, P) => t + Math.abs(ringArea(open(P[0]))) - P.slice(1).reduce((h, H) => h + Math.abs(ringArea(open(H))), 0), 0);
// A polygon with holes ([outer, ...holes], closed rings) as outlines with none: cut across each hole
// (a line through it, upright in plan), again until none is left. Anticlockwise outlines, open.
export function noHoles(P) {
  if (P.length < 2) return Math.abs(ringArea(open(P[0]))) > 1e-6 ? [ccw(open(P[0]))] : [];
  const xs = P[1].map((p) => p[0]), x = (Math.min(...xs) + Math.max(...xs)) / 2, ys = P[0].map((p) => p[1]), X = P[0].map((p) => p[0]);
  const y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1, box = (a, b) => [[[a, y0], [b, y0], [b, y1], [a, y1], [a, y0]]];
  return [...pc.intersection(P, box(Math.min(...X) - 1, x)), ...pc.intersection(P, box(x, Math.max(...X) + 1))].flatMap(noHoles);
}

// How a footprint stands to the eave boundary: 'in', 'out' or 'part'.
export function coverOf(eave, foot) {
  const G = geomOf(foot), A = geomArea(G);
  const inArea = geomArea(pc.intersection(G, [closed(eave)]));
  if (inArea < 0.01) return 'out';
  if (A - inArea < Math.max(0.01, A * 1e-4)) return 'in';
  return 'part';
}

// A plan polygon clipped to where a·p <= c (Sutherland-Hodgman); [] when nothing is left.
function clipHalf(P, a, c) {
  const out = [];
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length], sp = a[0] * p[0] + a[1] * p[1] - c, sq = a[0] * q[0] + a[1] * q[1] - c;
    if (sp <= EPS) out.push(p);
    if ((sp < -EPS && sq > EPS) || (sp > EPS && sq < -EPS)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  });
  return out.length >= 3 && Math.abs(ringArea(out)) > 1e-4 ? out : [];
}

// The roof over a footprint, cut at a top height: [[x, y, z], ...] pieces, anticlockwise from above.
export function roofOver(faces, foot, zTop) {
  const out = [], G = geomOf(foot);
  for (const f of faces) {
    if (f.upright) continue;
    const { n, d } = f.plane, zAt = (p) => (d - n[0] * p[0] - n[1] * p[1]) / n[2];
    for (const R of pc.intersection([closed(f.pts)], G).flatMap(noHoles)) {
      if (Math.abs(ringArea(R)) < 1e-4) continue;
      // below the zone's top: the roof's slope; above it: flat at its top (split only where it crosses)
      const zs = R.map(zAt);
      if (Math.max(...zs) <= zTop + 1e-6) { out.push(R.map((p, i) => [p[0], p[1], zs[i]])); continue; }
      if (Math.min(...zs) >= zTop - 1e-6) { out.push(R.map((p) => [p[0], p[1], zTop])); continue; }
      const low = clipHalf(R, [-n[0] / n[2], -n[1] / n[2]], zTop - d / n[2]), high = clipHalf(R, [n[0] / n[2], n[1] / n[2]], d / n[2] - zTop);
      if (low.length) out.push(low.map((p) => [p[0], p[1], Math.min(zTop, zAt(p))]));
      if (high.length) out.push(high.map((p) => [p[0], p[1], zTop]));
    }
  }
  return out;
}

// A wall (an upright polygon) cut to what lies under the roof: [polygons]. Along the wall's line, the
// roof's height where that line crosses its faces' edges; the wall kept below that line.
export function wallUnder(faces, W) {
  const lo = Math.min(...W.map((p) => p[2])), A = [W[0][0], W[0][1]];
  // the wall's direction in plan: from its lowest-lying extremes
  let far = W[0];
  for (const p of W) if (Math.hypot(p[0] - A[0], p[1] - A[1]) > Math.hypot(far[0] - A[0], far[1] - A[1])) far = p;
  const L = Math.hypot(far[0] - A[0], far[1] - A[1]);
  if (L < 1e-6) return [W];
  const u = [(far[0] - A[0]) / L, (far[1] - A[1]) / L], U = (p) => (p[0] - A[0]) * u[0] + (p[1] - A[1]) * u[1];
  const us = W.map(U), u0 = Math.min(...us), u1 = Math.max(...us);
  const ts = new Set([u0, u1]);
  for (const f of faces) {
    if (f.upright) continue;
    f.pts.forEach((p, i) => {
      const q = f.pts[(i + 1) % f.pts.length], e = sub2(q, p), den = u[0] * e[1] - u[1] * e[0];
      if (Math.abs(den) < 1e-12) return;
      const w = sub2(p, A), t = (w[0] * e[1] - w[1] * e[0]) / den, s = (w[0] * u[1] - w[1] * u[0]) / den;
      if (s >= -1e-9 && s <= 1 + 1e-9 && t > u0 && t < u1) ts.add(t);
    });
  }
  const prof = [...ts].sort((a, b) => a - b).map((t) => [t, roofHeight(faces, [A[0] + u[0] * t, A[1] + u[1] * t])]);
  if (prof.some(([, z]) => z === null)) return [W]; // (off the roof: not cut)
  const under = [[u0 - 1, lo - 1000], [u1 + 1, lo - 1000], [u1 + 1, prof[prof.length - 1][1]], ...[...prof].reverse(), [u0 - 1, prof[0][1]]];
  const W2 = W.map((p) => [U(p), p[2]]), sign = Math.sign(ringArea(W2));
  return pc.intersection([closed(W2)], [closed(under)]).filter((P) => Math.abs(ringArea(open(P[0]))) > 1e-4).map((P) => {
    let R = open(P[0]);
    if (Math.sign(ringArea(R)) !== sign) R = R.reverse();
    return R.map(([t, z]) => [A[0] + u[0] * t, A[1] + u[1] * t, z]);
  }).filter((R) => R.length >= 3);
}

// ---------- in a model's .epJSON ----------

// The roof past the footprints it covers (an overhang): shading surfaces named `${prefix} 1`, 2, ...
export function overhang(tx, faces, covered, prefix) {
  let k = 0;
  for (const f of faces) {
    if (f.upright) continue;
    const rest = covered.length ? pc.difference([closed(f.pts)], ...covered) : [[closed(f.pts)]];
    const { n, d } = f.plane;
    for (const R of rest.flatMap(noHoles)) {
      if (Math.abs(ringArea(R)) < 0.05) continue;
      let name = `${prefix} ${++k}`;
      while (tx.epjson['Shading:Building:Detailed']?.[name]) name = `${prefix} ${++k}`;
      writeVerts(tx.get('Shading:Building:Detailed', name, true), R.map((p) => [p[0], p[1], (d - n[0] * p[0] - n[1] * p[1]) / n[2]]));
    }
  }
}

export const ptsOf = (o) => (o.vertices || []).map((v) => [v.vertex_x_coordinate, v.vertex_y_coordinate, v.vertex_z_coordinate]);
export const writeVerts = (o, P) => { o.number_of_vertices = P.length; o.vertices = P.map(([x, y, z]) => ({ vertex_x_coordinate: +x.toFixed(6), vertex_y_coordinate: +y.toFixed(6), vertex_z_coordinate: +z.toFixed(6) })); };
export const fenPts = (w) => { const P = []; for (let i = 1; w[`vertex_${i}_x_coordinate`] !== undefined; i++) P.push([w[`vertex_${i}_x_coordinate`], w[`vertex_${i}_y_coordinate`], w[`vertex_${i}_z_coordinate`]]); return P; };
export function inside3(W, q) {
  // a point on an upright polygon's plane, in it (its horizontal direction and height)
  const A = W[0], far = W.reduce((b, p) => (Math.hypot(p[0] - A[0], p[1] - A[1]) > Math.hypot(b[0] - A[0], b[1] - A[1]) ? p : b), A), L = Math.hypot(far[0] - A[0], far[1] - A[1]) || 1;
  const u = [(far[0] - A[0]) / L, (far[1] - A[1]) / L], f = (p) => [(p[0] - A[0]) * u[0] + (p[1] - A[1]) * u[1], p[2]];
  return inside(W.map(f), f(q));
}

// The roofs applied to a model written from footprints (all its coordinates the building's): roofs
// [{ id, eave, faces, z0 }], zones [{ name, foot (plan, anticlockwise), z0, z1 }]. Each zone covered is
// trimmed, the overhangs made shading, and the zones' faces matched again. Returns the zones trimmed.
export function applyRoofs(tx, roofs, zones) {
  const ep = tx.epjson, cut = [];
  for (const r of roofs) {
    const under = zones.filter((z) => z.z0 <= r.z0 + 1e-6 && z.z1 > r.z0 + 1e-6 && coverOf(r.eave, z.foot) === 'in');
    for (const z of under) {
      cut.push(z.name);
      const surfs = Object.entries(ep['BuildingSurface:Detailed'] || {}).filter(([, o]) => o.zone_name === z.name);
      // its top: the roof over its footprint
      let roofAsm = null;
      for (const [n, o] of surfs) {
        const P = ptsOf(o);
        if (P.every((p) => Math.abs(p[2] - z.z1) < 1e-4) && /roof|ceiling/i.test(o.surface_type)) {
          if (!roofAsm || /roof/i.test(o.surface_type)) roofAsm = String(o.construction_name).replace(/_FLIPPED$/, '');
          tx.remove('BuildingSurface:Detailed', n);
        }
      }
      roofOver(r.faces, z.foot, z.z1).forEach((P, k) => {
        const o = tx.get('BuildingSurface:Detailed', `${z.name}:roof${r.id}.${k}`, true);
        Object.assign(o, { surface_type: 'Roof', construction_name: roofAsm || 'Generic Roof', zone_name: z.name, outside_boundary_condition: 'Outdoors', sun_exposure: 'SunExposed', wind_exposure: 'WindExposed', view_factor_to_ground: 'Autocalculate' });
        writeVerts(o, P);
      });
      // its walls: kept under the roof line; their windows and doors with the piece holding them whole
      for (const [n, o] of surfs) {
        if (!/wall/i.test(o.surface_type)) continue;
        const W = ptsOf(o);
        if (Math.max(...W.map((p) => p[2])) <= r.z0 + 1e-6) continue; // wholly below the eave
        const parts = wallUnder(r.faces, W);
        const subs = Object.entries(ep['FenestrationSurface:Detailed'] || {}).filter(([, w]) => w.building_surface_name === n);
        if (!parts.length) { tx.remove('BuildingSurface:Detailed', n); for (const [wn] of subs) tx.remove('FenestrationSurface:Detailed', wn); continue; }
        const names = parts.map((P, j) => {
          const nm = j ? `${n} r${j + 1}` : n, w = tx.get('BuildingSurface:Detailed', nm, true);
          if (j) Object.assign(w, structuredClone(o));
          writeVerts(w, P);
          return nm;
        });
        for (const [wn, w] of subs) {
          const F = fenPts(w), k = parts.findIndex((P) => F.every((p) => inside3(P, p)));
          if (k < 0) tx.remove('FenestrationSurface:Detailed', wn); else if (names[k] !== n) tx.get('FenestrationSurface:Detailed', wn).building_surface_name = names[k];
        }
      }
      const Z = tx.get('Zone', z.name);
      if (Z) Z.volume = 'Autocalculate';
    }
    // the overhang: the roof past the zones it covers, a shading surface
    overhang(tx, r.faces, zones.filter((z) => cut.includes(z.name)).map((z) => geomOf(z.foot)), `Roof ${r.id} overhang`);
  }
  if (cut.length || roofs.length) rematch(tx);
  return cut;
}
