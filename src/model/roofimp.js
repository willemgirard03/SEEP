// Roofs of an imported model, read from its own roof surfaces and edited as roof.js's capped lofts.
//
// Reading: the outside roof surfaces that touch (a corner within 5 mm) are one roof if some of them
// slope. Its eave is at the lowest of their slopes, its top at the highest; its eave boundary is the
// outline of the slopes and the flat pieces at the top, taken together (plan); its top a deck (the
// outline of the flat pieces at the top) or, with none, a ridge (the line through the corners at the top,
// when they lie on one). It fits when that loft, made again from these alone (roofFaces), passes through
// every corner of its surfaces within 3 cm: only then is it edited as a loft.
//
// Editing (retrimRoof): the zones under the old roof take the new one as their top, over their
// footprints (their floors), and their walls that met the old roof are drawn up from their foot and cut
// to the new one; zones the new roof covers that the old did not are trimmed as a massing's are (their
// top kept where the roof is higher). A zone under it only in part, or one the old roof covered that the
// new does not, is refused. The overhang is shading. Then the model's faces are matched again and every
// zone checked closed (editgeo.js finish).
//
// This module uses polygon-clipping (through roof.js): never import it from anything import-epjson.js
// loads (the room-air worker has no import map).

import pc from 'polygon-clipping';
import { roofFaces, roofHeight, roofOver, wallUnder, coverOf, overhang, geomOf, ptsOf, writeVerts, fenPts, inside3, ringArea, ccw, closed, open } from './roof.js';
import { beginEdit, finishEdit } from './editgeo.js';

const BS = 'BuildingSurface:Detailed', FS = 'FenestrationSurface:Detailed', SH = 'Shading:Building:Detailed';
const zr = (P) => [Math.min(...P.map((p) => p[2])), Math.max(...P.map((p) => p[2]))];
// a plan outline without corners lying on the line between their neighbours (within 1 mm), nor repeats
function simplify(R) {
  let P = R.filter((p, i) => Math.hypot(p[0] - R[(i + 1) % R.length][0], p[1] - R[(i + 1) % R.length][1]) > 1e-4);
  for (let again = true; again && P.length > 3;) {
    again = false;
    for (let i = 0; i < P.length; i++) {
      const a = P[(i - 1 + P.length) % P.length], b = P[i], c = P[(i + 1) % P.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      if (Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / L < 1e-3) { P.splice(i, 1); again = true; break; }
    }
  }
  return P;
}
const unionOf = (rings) => (rings.length ? pc.union(...rings.map((R) => [closed(ccw(R))])) : []);

// The roofs read from a model's .epJSON: [{ id, eave, ridge: { line } | { poly }, z0, z1, faces,
// surfaces (names), zones (names), fits }], their plans in the model's coordinates.
export function detectRoofs(ep) {
  const all = Object.entries(ep[BS] || {}).map(([name, o]) => ({ name, o, zone: o.zone_name, pts: ptsOf(o) }));
  // the outside roof surfaces, and the overhangs this tool made of a roof (shading named so)
  const roofs = all.filter((s) => /roof/i.test(s.o.surface_type) && s.o.outside_boundary_condition === 'Outdoors' && s.pts.length >= 3)
    .concat(Object.entries(ep[SH] || {}).filter(([n]) => /^Roof .*overhang/.test(n)).map(([name, o]) => ({ name, o, zone: null, shade: true, pts: ptsOf(o) })));
  // touching roof surfaces together (a union-find over shared corners)
  const up = roofs.map((_, i) => i), find = (i) => (up[i] === i ? i : (up[i] = find(up[i])));
  const near = (a, b) => a.pts.some((p) => b.pts.some((q) => Math.abs(p[0] - q[0]) < 0.005 && Math.abs(p[1] - q[1]) < 0.005 && Math.abs(p[2] - q[2]) < 0.005));
  for (let i = 0; i < roofs.length; i++) for (let j = i + 1; j < roofs.length; j++) if (find(i) !== find(j) && near(roofs[i], roofs[j])) up[find(i)] = find(j);
  const groups = new Map();
  roofs.forEach((s, i) => { const k = find(i); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(s); });
  const out = [];
  for (const g of groups.values()) {
    const sloped = g.filter((s) => { const [a, b] = zr(s.pts); return b - a > 0.02; });
    if (!sloped.length) continue;
    const z0 = Math.min(...sloped.map((s) => zr(s.pts)[0])), z1 = Math.max(...sloped.map((s) => zr(s.pts)[1]));
    const flat = g.filter((s) => !s.shade && !sloped.includes(s) && s.pts.every((p) => Math.abs(p[2] - z1) < 0.02));
    const members = [...sloped, ...flat], plan = (s) => s.pts.map((p) => [p[0], p[1]]);
    const U = unionOf(members.map(plan));
    if (U.length !== 1) continue;
    const eave = simplify(ccw(open(U[0][0])));
    let ridge = null;
    if (flat.length) {
      const D = unionOf(flat.map(plan));
      if (D.length !== 1) continue;
      ridge = { poly: simplify(ccw(open(D[0][0]))) };
    } else {
      const tops = [];
      for (const s of sloped) for (const p of s.pts) if (Math.abs(p[2] - z1) < 0.02 && !tops.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.005)) tops.push([p[0], p[1]]);
      let a = tops[0], b = tops[0];
      for (const p of tops) for (const q of tops) if (Math.hypot(p[0] - q[0], p[1] - q[1]) > Math.hypot(a[0] - b[0], a[1] - b[1])) { a = p; b = q; }
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!(L > 0.01) || tops.some((p) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / L > 0.01)) continue;
      ridge = { line: [a, b] };
    }
    let faces = [], fits = false;
    try {
      faces = roofFaces(eave, z0, ridge, z1);
      fits = members.every((s) => s.pts.every((p) => { const h = roofHeight(faces, p); return h !== null && Math.abs(h - p[2]) < 0.03; }));
    } catch { /* not a loft */ }
    if (members.every((s) => s.shade)) continue;
    out.push({ eave, ridge, z0, z1, faces, surfaces: members.filter((s) => !s.shade).map((s) => s.name), zones: [...new Set(members.filter((s) => !s.shade).map((s) => s.zone))], fits });
  }
  // numbered by where they stand (west to east, then south to north), so a roof keeps its number
  out.sort((a, b) => a.eave[0][0] - b.eave[0][0] || a.eave[0][1] - b.eave[0][1]);
  return out.map((r, i) => ({ id: i + 1, ...r }));
}

// Each zone's footprint (its floors at its lowest, together, as a geometry with any holes) and its
// height range.
export function zoneShapes(ep) {
  const by = new Map();
  for (const [, o] of Object.entries(ep[BS] || {})) {
    const z = o.zone_name;
    if (!by.has(z)) by.set(z, { floors: [], z0: Infinity, z1: -Infinity });
    const e = by.get(z), P = ptsOf(o), [a, b] = zr(P);
    e.z0 = Math.min(e.z0, a); e.z1 = Math.max(e.z1, b);
    if (/floor/i.test(o.surface_type)) e.floors.push(P);
  }
  const out = new Map();
  for (const [name, e] of by) {
    const rings = e.floors.filter((P) => P.every((p) => Math.abs(p[2] - e.z0) < 0.02)).map((P) => P.map((p) => [p[0], p[1]]));
    if (rings.length) out.set(name, { geom: unionOf(rings), z0: e.z0, z1: e.z1 });
  }
  return out;
}

// A wall drawn up from its foot to height `to`, over its own run in plan, turned as it was.
function wallUp(W, to) {
  const lo = zr(W)[0], A = W[0];
  let far = W[0];
  for (const p of W) if (Math.hypot(p[0] - A[0], p[1] - A[1]) > Math.hypot(far[0] - A[0], far[1] - A[1])) far = p;
  const L = Math.hypot(far[0] - A[0], far[1] - A[1]);
  if (L < 1e-6) return null;
  const u = [(far[0] - A[0]) / L, (far[1] - A[1]) / L], ts = W.map((p) => (p[0] - A[0]) * u[0] + (p[1] - A[1]) * u[1]);
  const t0 = Math.min(...ts), t1 = Math.max(...ts), at = (t, z) => [A[0] + u[0] * t, A[1] + u[1] * t, z];
  let R = [at(t0, lo), at(t1, lo), at(t1, to), at(t0, to)];
  // the same way out as the wall: its Newell normal's horizontal part
  const nrm = (P) => { let x = 0, y = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; x += (p[1] - q[1]) * (p[2] + q[2]); y += (p[2] - q[2]) * (p[0] + q[0]); }); return [x, y]; };
  const a = nrm(W), b = nrm(R);
  if (a[0] * b[0] + a[1] * b[1] < 0) R = R.reverse();
  return R;
}

// The roof `old` (one detectRoofs read, or null for a new one) made `roof`: { eave, ridge, z0, z1 }.
// Returns the zones it covers.
export function retrimRoof(tx, old, roof) {
  const ep = tx.epjson, before = beginEdit(ep);
  const faces = roofFaces(roof.eave, roof.z0, roof.ridge, roof.z1), shapes = zoneShapes(ep), under = [], bad = [];
  for (const [name, z] of shapes) {
    const follows = !!old?.zones.includes(name);
    if (!follows && !(z.z0 <= roof.z0 + 1e-6 && z.z1 > roof.z0 + 1e-6)) continue;
    const c = coverOf(roof.eave, z.geom);
    if (c === 'in') under.push({ name, ...z, follows });
    else if (follows || c === 'part') bad.push(name);
  }
  if (bad.length) throw new Error(`${bad.join(', ')} would stand partly under the roof, or out from under it: a roof covers whole zones (draw it round them).`);
  const template = old?.surfaces.map((n) => ep[BS][n]).find(Boolean);
  for (const z of under) {
    const surfs = Object.entries(ep[BS]).filter(([, o]) => o.zone_name === z.name);
    // its top: what it had of the old roof (or, newly covered, its flat roof at its top) goes
    let tpl = null;
    for (const [n, o] of surfs) {
      const P = ptsOf(o), was = z.follows ? old.surfaces.includes(n) : /roof/i.test(o.surface_type) && o.outside_boundary_condition === 'Outdoors' && P.every((p) => Math.abs(p[2] - z.z1) < 0.02);
      if (!was) continue;
      tpl ||= o;
      tx.remove(BS, n);
      for (const [wn, w] of Object.entries(ep[FS] || {})) if (w.building_surface_name === n) tx.remove(FS, wn);
    }
    tpl ||= template;
    // the new roof over its footprint (a zone it newly covers keeps its top where the roof is higher)
    let k = 0;
    for (const P of roofOver(faces, z.geom, z.follows ? Infinity : z.z1)) {
      let name = `${z.name}:roof.${++k}`;
      while (ep[BS][name]) name = `${z.name}:roof.${++k}`;
      const o = tx.get(BS, name, true);
      Object.assign(o, structuredClone(tpl || {}), { surface_type: 'Roof', zone_name: z.name, outside_boundary_condition: 'Outdoors', sun_exposure: 'SunExposed', wind_exposure: 'WindExposed' });
      delete o.outside_boundary_condition_object;
      o.construction_name ||= 'Generic Roof';
      writeVerts(o, P);
    }
    // its walls: those that met the old roof drawn up from their foot, then each cut to the new roof
    for (const [n, o] of surfs) {
      if (!/wall/i.test(o.surface_type) || !ep[BS][n]) continue;
      let W = ptsOf(o);
      if (z.follows) {
        const onOld = W.filter((p) => { const h = roofHeight(old.faces, p); return h !== null && p[2] > old.z0 - 1e-3 && Math.abs(h - p[2]) < 0.03; });
        if (onOld.length < 2) continue;
        W = wallUp(W, Math.max(roof.z1, old.z1) + 1) || W;
      } else if (zr(W)[1] <= roof.z0 + 1e-6) continue;
      const parts = wallUnder(faces, W), subs = Object.entries(ep[FS] || {}).filter(([, w]) => w.building_surface_name === n);
      if (!parts.length) { tx.remove(BS, n); for (const [wn] of subs) tx.remove(FS, wn); continue; }
      const names = parts.map((P, j) => {
        let nm = j ? `${n} r${j + 1}` : n;
        while (j && ep[BS][nm]) nm += "'";
        const w = tx.get(BS, nm, true);
        if (j) Object.assign(w, structuredClone(o));
        writeVerts(w, P);
        return nm;
      });
      for (const [wn, w] of subs) {
        const F = fenPts(w), j = parts.findIndex((P) => F.every((p) => inside3(P, p)));
        if (j < 0) tx.remove(FS, wn); else if (names[j] !== n) tx.get(FS, wn).building_surface_name = names[j];
      }
    }
    const Z = tx.get('Zone', z.name);
    if (Z) Z.volume = 'Autocalculate';
  }
  // the old roof's overhangs go; the new one's are made
  if (old) {
    for (const [n, o] of Object.entries(ep[SH] || {})) {
      if (!/^Roof .*overhang/.test(n)) continue;
      if (ptsOf(o).every((p) => { const h = roofHeight(old.faces, p); return h !== null && Math.abs(h - p[2]) < 0.03; })) tx.remove(SH, n);
    }
  }
  overhang(tx, faces, under.map((z) => z.geom), 'Roof overhang');
  finishEdit(tx, before);
  return under.map((z) => z.name);
}

// the plan area a roof covers, for its pop-up
export const roofArea = (r) => Math.abs(ringArea(r.eave));
export { geomOf };
