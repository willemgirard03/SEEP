// Modelling an imported model (its .epJSON's own geometry, not a massing): its levels found from the
// heights its zones' corners stand at, its walls pushed and pulled, new zones drawn against it. Every
// edit moves corners only across their level (in plan, never up or down): a wall pushed carries every
// corner on it, at whatever height, along with it - so a sloping roof running up from it keeps its eave
// and ridge heights, its slope following - and the zones' faces that meet are matched again after it.
//
// Matching (rematch): wherever two zones' surfaces lie in one plane facing each other, the parts that
// overlap are made pairs (each naming the other, Surface boundary) and what is left over is exterior
// again (Outdoors; a floor on the lowest level Ground) - as ClimateStudio's intersect and match does.
// A surface is cut into as many pieces as that needs (holes cut through, as EnergyPlus takes none);
// its windows go with the piece holding their middle, but no outside window stays on a wall made
// interior.
//
// detectLevels(model) -> [{ name, z }] ; pushSurface(tx, model, name, d) ; addZoneTo(tx, model, plate,
// z0, z1, opts) ; zonesCrossed(model, a, b, z) ; splitZone(tx, model, zone, a, b) ;
// zonesCrossedAlong(model, pts, z) ; splitZoneAlong(tx, model, zone, pts) ; moveCorner(tx, model,
// from, to) ; moveLevels(tx, model, moves) ; mergeZonesIn(tx, model, keep, others) ; mergeSurfacesIn(tx,
// model, names) ; rematch(tx)

import pc from 'polygon-clipping';
import { toBuilding, fromBuilding, verticesOf, unitNormal } from './geometry.js';

const TOL = 0.01; // m: corners this close are one; planes this close are one
const LEVEL_TOL = 0.05; // m: heights this close are one level
const MIN_AREA = 0.01; // m2: a piece smaller than this is left out
const SLIVER = 0.08; // m: a piece no thicker than this (twice its area over its perimeter) is a sliver
// how thick a ring is: twice its area over its perimeter (a strip's width)
function thinness(R) { const P = R.slice(0, -1); let per = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); }); return per ? (2 * Math.abs(ringArea(P))) / per : 0; }

// ---------- levels ----------

// detectLevels lives in levels.js (no polygon clipping, so the room air's worker can read models)
export { detectLevels } from './levels.js';
export { begin as beginEdit, finish as finishEdit };
import { detectLevels } from './levels.js';

// ---------- the epJSON's geometry, in building coordinates ----------

const relativeOf = (ep) => String(Object.values(ep.GlobalGeometryRules || {})[0]?.coordinate_system || 'Relative').toLowerCase() === 'relative';
const zoneOf = (ep, name) => ep.Zone?.[name] || {};
function ptsOf(ep, o, zone) { const p = verticesOf(o); return relativeOf(ep) ? toBuilding(p, zoneOf(ep, zone)) : p; }
function writePts(ep, o, pts, zone) {
  if (pts.some((p) => p.some((x) => !Number.isFinite(x)))) throw new Error('That edit cannot be worked out here (a corner would have no place), so it is not made.');
  const q = relativeOf(ep) ? fromBuilding(pts, zoneOf(ep, zone)) : pts, r = (x) => Math.round(x * 1e6) / 1e6;
  if (Array.isArray(o.vertices) || !('vertex_1_x_coordinate' in o)) {
    for (let i = 1; o[`vertex_${i}_x_coordinate`] !== undefined; i++) for (const a of 'xyz') delete o[`vertex_${i}_${a}_coordinate`];
    o.vertices = q.map(([x, y, z]) => ({ vertex_x_coordinate: r(x), vertex_y_coordinate: r(y), vertex_z_coordinate: r(z) }));
  } else {
    for (let i = 1; o[`vertex_${i}_x_coordinate`] !== undefined; i++) for (const a of 'xyz') delete o[`vertex_${i}_${a}_coordinate`];
    q.forEach(([x, y, z], i) => Object.assign(o, { [`vertex_${i + 1}_x_coordinate`]: r(x), [`vertex_${i + 1}_y_coordinate`]: r(y), [`vertex_${i + 1}_z_coordinate`]: r(z) }));
  }
  o.number_of_vertices = pts.length;
}
const surfacesIn = (ep) => Object.entries(ep['BuildingSurface:Detailed'] || {}).filter(([, o]) => o.zone_name);
const freeName = (ep, name, reserved = new Set()) => { let n = name, i = 2; const taken = (x) => reserved.has(x) || ep['BuildingSurface:Detailed']?.[x] || ep['FenestrationSurface:Detailed']?.[x] || ep.Zone?.[x]; while (taken(n)) n = `${name} ${i++}`; reserved.add(n); return n; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };

// A plane's own axes: u level where it can be, v = n x u, so a ring anticlockwise in (u, v) is so seen
// from the side n points to.
function axesOf(n) {
  const zx = cross([0, 0, 1], n), u = Math.hypot(...zx) > 1e-6 ? norm(zx) : [1, 0, 0];
  return { n, u, v: cross(n, u) };
}
const to2 = (A, p) => [Math.round(dot(p, A.u) * 1e4) / 1e4, Math.round(dot(p, A.v) * 1e4) / 1e4];
const to3 = (A, d, [a, b]) => [0, 1, 2].map((k) => A.n[k] * d + A.u[k] * a + A.v[k] * b);
const ringArea = (R) => R.reduce((t, p, i) => { const q = R[(i + 1) % R.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
// a polygon-clipping ring (closed, its last point the first) as a list of corners: a corner within
// 5 mm of the line through the ones either side of it taken out (in line, or a spike of no width where
// two edges nearly the same met), again until none is
function openRing(R) {
  let P = R.slice(0, -1);
  for (let again = true; again && P.length > 3;) {
    again = false;
    for (let i = 0; i < P.length; i++) {
      const a = P[(i - 1 + P.length) % P.length], p = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const off = L > 1e-9 ? Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / L : Math.hypot(p[0] - a[0], p[1] - a[1]);
      if (off < 0.005) { P = P.filter((_, j) => j !== i); again = true; break; }
    }
  }
  return P;
}
// Polygons (polygon-clipping's: [outer, ...holes]) cut until none has a hole: each one with a hole cut
// in two through its first hole's middle.
function noHoles(polys) {
  const out = [], todo = [...polys];
  for (let guard = 0; todo.length && guard < 200; guard++) {
    const P = todo.pop();
    if (P.length < 2) { out.push(P); continue; }
    const h = P[1], c = h.reduce((t, p) => t + p[0], 0) / h.length;
    const xs = P[0].map((p) => p[0]), lo = Math.min(...xs) - 1, hi = Math.max(...xs) + 1, ys = P[0].map((p) => p[1]), y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1;
    const left = [[[lo, y0], [c, y0], [c, y1], [lo, y1], [lo, y0]]], right = [[[c, y0], [hi, y0], [hi, y1], [c, y1], [c, y0]]];
    for (const half of [left, right]) for (const q of pc.intersection([P], half)) todo.push(q);
  }
  return out;
}

// ---------- matching ----------

// Every zone surface: its name, object, zone, corners, outward normal and plane offset.
function allSurfaces(ep) {
  return surfacesIn(ep).map(([name, o]) => {
    const pts = ptsOf(ep, o, o.zone_name), n = unitNormal(pts);
    return { name, o, zone: o.zone_name, pts, n, d: dot(n, pts[0]) };
  });
}
// The surfaces grouped by plane (either way it faces): [[s, ...], ...]. Normals within about 0.6° are
// one direction (a hair's tilt from corners a millimetre apart is not another plane), offsets within
// TOL one plane.
function byPlane(list) {
  const dirs = [];
  for (const s of list) {
    const sg = Math.sign(s.n[2]) || Math.sign(s.n[1]) || Math.sign(s.n[0]), c = s.n.map((x) => x * sg);
    let g = dirs.find((x) => dot(x.n, c) > 1 - 5e-5);
    // a direction near the sign's turning point (a wall facing along x) may be met flipped
    if (!g) { const f = dirs.find((x) => dot(x.n, c) < -1 + 5e-5); if (f) { s.canon = f.n; s.off = -s.d * sg; s.facing = -sg; f.list.push(s); continue; } }
    if (!g) { g = { n: c, list: [] }; dirs.push(g); }
    s.canon = g.n; s.off = dot(g.n, s.pts[0]); s.facing = dot(s.n, g.n) > 0 ? 1 : -1;
    g.list.push(s);
  }
  const out = [];
  for (const { list: g } of dirs) {
    for (const s of g) s.off = dot(s.canon, s.pts[0]);
    g.sort((a, b) => a.off - b.off);
    let cur = [];
    for (const s of g) { if (cur.length && s.off - cur[cur.length - 1].off > TOL) { out.push(cur); cur = []; } cur.push(s); }
    if (cur.length) out.push(cur);
  }
  return out;
}
// the construction most surfaces of a type and boundary use in the model (or the fallback)
function usual(ep, type, boundary, fallback) {
  const n = new Map();
  for (const [, o] of surfacesIn(ep)) if (o.surface_type === type && o.outside_boundary_condition === boundary) n.set(o.construction_name, (n.get(o.construction_name) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] || fallback;
}

// A piece's plan corners (in the plane's axes A) back in 3D for surface s: a corner standing where
// one of the surface's own corners (or else another of the plane's) stands, within 5 mm, is that very
// corner, so the zone's other surfaces still meet it exactly; any other on the surface's own plane.
// Corners that become one are left out.
function lift(R, s, group, A) {
  const near = (q, pts) => pts.find((p) => { const t = to2(A, p); return Math.hypot(t[0] - q[0], t[1] - q[1]) < 0.005; });
  const others = group.filter((t) => t !== s).flatMap((t) => t.pts);
  const nu = dot(s.n, A.n);
  const out = R.map((q) => near(q, s.pts) || near(q, others) || (() => {
    const flat = to3(A, 0, q);
    return to3(A, (s.d - dot(s.n, flat)) / nu, q);
  })());
  return out.filter((p, i) => { const r = out[(i + 1) % out.length]; return Math.hypot(...sub(p, r)) > 1e-6; }).map((p) => [...p]);
}

// The zones' surfaces matched again (see the head of this file). Returns how many surfaces it changed.
export function rematch(tx) {
  const ep = tx.epjson, list = allSurfaces(ep);
  const ground = Math.min(...list.flatMap((s) => s.pts.map((p) => p[2])));
  let changed = 0;
  const reserved = new Set(); // names given to pieces not yet written
  for (const group of byPlane(list)) {
    if (group.length < 2 && group.every((s) => s.o.outside_boundary_condition !== 'Surface')) continue;
    const A = axesOf(group[0].canon), D = group.reduce((t, s) => t + s.off, 0) / group.length;
    const poly = (s) => [s.pts.map((p) => to2(A, p)).concat([to2(A, s.pts[0])])];
    const shapes = new Map(group.map((s) => [s, poly(s)]));
    // each surface's pieces: those over a surface of another zone facing it, and what is left
    const plan = new Map();
    for (const s of group) {
      const opp = group.filter((t) => t.facing !== s.facing && t.zone !== s.zone);
      const pieces = [];
      for (const t of opp) for (const P of noHoles(pc.intersection(shapes.get(s), shapes.get(t)))) if (Math.abs(ringArea(P[0])) > MIN_AREA) pieces.push({ P, with: t });
      const rest = opp.length ? noHoles(pc.difference(shapes.get(s), ...opp.map((t) => shapes.get(t)))) : [shapes.get(s)];
      for (const P of rest) if (Math.abs(ringArea(P[0])) > MIN_AREA) pieces.push({ P, with: null });
      // pieces too thin to be one once cleaned (a sliver along an edge) left out
      for (let i = pieces.length - 1; i >= 0; i--) { const R = openRing(pieces[i].P[0]); if (R.length < 3 || Math.abs(ringArea(R)) < MIN_AREA) pieces.splice(i, 1); }
      // a sliver left over - thinner than SLIVER, as where one storey's walls stand a few centimetres off
      // those under them - taken into the piece of the same surface beside it, not an exterior surface of
      // its own
      for (let again = true; again;) {
        again = false;
        for (let i = 0; i < pieces.length && pieces.length > 1; i++) {
          // (one paired with another zone stays a pair, however thin: its partner names it)
          if (pieces[i].with || thinness(pieces[i].P[0]) >= SLIVER) continue;
          const others = pieces.map((x, j) => [x, j]).filter(([, j]) => j !== i).sort((a, b) => Math.abs(ringArea(b[0].P[0])) - Math.abs(ringArea(a[0].P[0])));
          for (const [x] of others) {
            const u = noHoles(pc.union(x.P, pieces[i].P));
            if (u.length !== 1) continue;
            x.P = u[0];
            pieces.splice(i, 1);
            again = true;
            break;
          }
          if (again) break;
        }
      }
      plan.set(s, pieces);
    }
    // left as it is: a surface whole, over just the one it names (and that one likewise), or over none
    // and exterior already
    const same = (s) => {
      const ps = plan.get(s), b = s.o.outside_boundary_condition;
      if (ps.length !== 1) return false;
      if (ps[0].with === null) return b !== 'Surface';
      const t = ps[0].with, pt = plan.get(t);
      return b === 'Surface' && s.o.outside_boundary_condition_object === t.name && pt.length === 1 && pt[0].with === s;
    };
    const keep = new Set(group.filter((s) => same(s) && (plan.get(s)[0].with === null || same(plan.get(s)[0].with))));
    if (keep.size === group.length) continue;
    // the new pieces named: the largest keeps the surface's name
    const named = new Map();
    for (const s of group) {
      if (keep.has(s)) continue;
      const ps = plan.get(s).sort((a, b) => Math.abs(ringArea(b.P[0])) - Math.abs(ringArea(a.P[0])));
      ps.forEach((p, i) => { p.name = i ? freeName(ep, `${s.name} ${p.with ? 'to ' + p.with.zone : 'part'}`, reserved) : s.name; });
      named.set(s, ps);
    }
    for (const [s, ps] of named) {
      const wins = Object.entries(ep['FenestrationSurface:Detailed'] || {}).filter(([, w]) => w.building_surface_name === s.name);
      const was = { ...s.o };
      changed++;
      for (const p of ps) {
        const o = tx.get('BuildingSurface:Detailed', p.name, true);
        for (const k of Object.keys(o)) delete o[k];
        Object.assign(o, structuredClone(was));
        delete o.outside_boundary_condition_object;
        // corners anticlockwise seen from outside: as the plane's axes run, or turned the other way
        let R = openRing(p.P[0]);
        if ((ringArea(R) > 0) !== (s.facing > 0)) R = R.reverse();
        writePts(ep, o, lift(R, s, group, A), s.zone);
        const up = s.n[2] > 0.7, down = s.n[2] < -0.7;
        if (p.with) {
          const mate = named.get(p.with)?.find((q) => q.with === s && pc.intersection([p.P], [q.P]).length) || null;
          Object.assign(o, { outside_boundary_condition: 'Surface', outside_boundary_condition_object: mate?.name ?? (keep.has(p.with) ? p.with.name : p.with.name), sun_exposure: 'NoSun', wind_exposure: 'NoWind', view_factor_to_ground: 0 });
          if (up) o.surface_type = 'Ceiling';
          if (was.outside_boundary_condition !== 'Surface') o.construction_name = usual(ep, o.surface_type, 'Surface', was.construction_name);
        } else if (was.outside_boundary_condition === 'Surface') {
          // its partner gone from over it: outside again (on the ground, a floor at the lowest level)
          const onGround = down && Math.abs(D - ground) < TOL; // D: the plane's height, for a level one
          if (up) o.surface_type = 'Roof';
          Object.assign(o, onGround
            ? { outside_boundary_condition: 'Ground', sun_exposure: 'NoSun', wind_exposure: 'NoWind', view_factor_to_ground: 0 }
            : { outside_boundary_condition: 'Outdoors', sun_exposure: 'SunExposed', wind_exposure: 'WindExposed', view_factor_to_ground: 'Autocalculate' });
          o.construction_name = usual(ep, o.surface_type, o.outside_boundary_condition, was.construction_name);
        }
      }
      // its windows: on the piece holding their middle; an outside window on a piece made interior goes
      for (const [wn, w] of wins) {
        const c = ptsOf(ep, w, s.zone), m = to2(A, [0, 1, 2].map((k) => c.reduce((t, q) => t + q[k], 0) / c.length));
        const host = ps.find((p) => pc.intersection([p.P], [[[m[0] - 0.001, m[1] - 0.001], [m[0] + 0.001, m[1] - 0.001], [m[0] + 0.001, m[1] + 0.001], [m[0] - 0.001, m[1] + 0.001], [m[0] - 0.001, m[1] - 0.001]]]).length);
        if (!host || (host.with && !w.outside_boundary_condition_object)) { tx.remove('FenestrationSurface:Detailed', wn); continue; }
        tx.get('FenestrationSurface:Detailed', wn).building_surface_name = host.name;
      }
    }
  }
  return changed;
}

// ---------- openings with the glazing ----------

// Each zone's glazing area (m2, building coordinates).
function glazingByZone(ep) {
  const out = {};
  for (const w of Object.values(ep['FenestrationSurface:Detailed'] || {})) {
    const host = ep['BuildingSurface:Detailed']?.[w.building_surface_name];
    if (!host) continue;
    const P = ptsOf(ep, w, host.zone_name), A = axesOf(unitNormal(P));
    out[host.zone_name] = (out[host.zone_name] || 0) + Math.abs(ringArea(P.map((p) => to2(A, p)))) * (w.multiplier || 1);
  }
  return out;
}
// Before an edit: each zone's glazing, and every surface's corners as they were.
function begin(ep) {
  return { glazing: glazingByZone(ep), verts: new Map(surfacesIn(ep).map(([n, o]) => [n, JSON.stringify(o.vertices)])), open: openZones(ep) };
}
// The zones not closed: an edge of one of its surfaces (split where another of its corners lies on it)
// not used by exactly two of them.
export function openZones(ep) {
  const by = new Map();
  for (const t of allSurfaces(ep)) { if (!by.has(t.zone)) by.set(t.zone, []); by.get(t.zone).push(t.pts); }
  const out = new Set(), key = (p) => p.map((x) => x.toFixed(3)).join(',');
  for (const [zone, polys] of by) {
    const pts = polys.flat(), edges = new Map();
    for (const P of polys) P.forEach((a, i) => {
      const b = P[(i + 1) % P.length], d = sub(b, a), L2 = dot(d, d);
      if (L2 < 1e-12) return;
      const on = pts.map((p) => [dot(sub(p, a), d) / L2, p]).filter(([k, p]) => k > 1e-6 && k < 1 - 1e-6 && Math.hypot(...sub(p, [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k])) < 0.005).sort((x, y) => x[0] - y[0]);
      const chain = [a, ...on.map((x) => x[1]), b];
      for (let k = 0; k + 1 < chain.length; k++) { const ka = key(chain[k]), kb = key(chain[k + 1]); if (ka !== kb) { const e = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`; edges.set(e, (edges.get(e) || 0) + 1); } }
    });
    if ([...edges.values()].some((n) => n !== 2)) out.add(zone);
  }
  return out;
}
// The corners of the surfaces an edit made or moved, put exactly on the corners near them (within
// 3 mm: one corner reached two ways, a hair apart): first those of the surfaces it left alone, then
// one another's - so the zones' edges meet exactly.
function weld(tx, was) {
  const ep = tx.epjson, list = allSurfaces(ep), touched = list.filter((t) => was.get(t.name) !== JSON.stringify(t.o.vertices));
  if (!touched.length) return;
  const fixed = list.filter((t) => !touched.includes(t)).flatMap((t) => t.pts), taken = [];
  const near = (p, pts) => pts.find((q) => q !== p && Math.abs(q[0] - p[0]) < 0.003 && Math.abs(q[1] - p[1]) < 0.003 && Math.abs(q[2] - p[2]) < 0.003 && Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 0.003);
  for (const t of touched) {
    let moved = false;
    const P = t.pts.map((p) => {
      const q = near(p, fixed) || near(p, taken);
      if (q && (q[0] !== p[0] || q[1] !== p[1] || q[2] !== p[2])) { moved = true; return [...q]; }
      taken.push(p);
      return p;
    });
    const out = P.filter((p, i) => { const r = P[(i + 1) % P.length]; return Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]) > 1e-9; });
    if (moved && out.length >= 3) writePts(ep, tx.get('BuildingSurface:Detailed', t.name), out, t.zone);
  }
}
// After an edit: the corners welded, the zones matched again, and each zone's natural-ventilation
// opening areas scaled with its glazing (a new zone's from the zone it copies, `from` { new: source });
// those of a zone left with no glazing removed.
function finish(tx, before, from = {}) {
  weld(tx, before.verts);
  rematch(tx);
  weld(tx, before.verts);
  // an edit that would leave a zone open (its surfaces not meeting) is not made
  const opened = [...openZones(tx.epjson)].filter((z) => !before.open.has(z));
  if (opened.length) throw new Error(`That would leave ${opened.join(', ')} not closed (its surfaces would not meet), so it is not made.`);
  const ep = tx.epjson, T = 'ZoneVentilation:WindandStackOpenArea', after = glazingByZone(ep);
  for (const [name, v] of Object.entries(ep[T] || {})) {
    const z = v.zone_or_space_name, was = before.glazing[from[z] ?? z];
    if (!(was > 0) || typeof v.opening_area !== 'number') continue;
    const now = after[z] || 0;
    if (Math.abs(now - was) < 1e-6) continue;
    if (now <= 0) tx.remove(T, name); else tx.get(T, name).opening_area = +(v.opening_area * now / was).toFixed(4);
  }
}

// ---------- push and pull ----------

// The wall `name` pushed: its plane, and the zones moving with it - its own, and every zone sharing a
// wall in that plane with one moving (so a wall shared with a shaft rising past it moves the shaft's
// whole wall, and what shares that wall above). Every corner of those zones on the plane moves.
function faceOf(list, name) {
  const s = list.find((x) => x.name === name);
  if (!s || Math.abs(s.n[2]) > 0.05) return null;
  const inPlane = (t) => Math.abs(Math.abs(dot(t.n, s.n)) - 1) < 1e-3 && t.pts.every((p) => Math.abs(dot(s.n, p) - s.d) < TOL);
  const planar = list.filter(inPlane), zones = new Set([s.zone]);
  for (let grew = true; grew;) {
    grew = false;
    for (const t of planar) {
      if (!zones.has(t.zone) || t.o.outside_boundary_condition !== 'Surface') continue;
      const mate = planar.find((x) => x.name === t.o.outside_boundary_condition_object);
      if (mate && !zones.has(mate.zone)) { zones.add(mate.zone); grew = true; }
    }
  }
  return { s, zones, moving: planar.filter((t) => zones.has(t.zone)) };
}
// Wall `name` of an imported model moved d m along its outward normal (out of its zone): every corner
// of the zones moving with it (faceOf) that lies on its plane moved in plan, each at its own height and
// along the wall meeting it there (a wall meeting it askew keeps its line) - so their floors, ceilings,
// the walls meeting it and a roof sloping from it follow; then matched again. Throws when a surface would fold over (moved too far).
export function pushSurface(tx, model, name, d) {
  const glazed = begin(tx.epjson);
  const ep = tx.epjson;
  let list = allSurfaces(ep), f = faceOf(list, name);
  if (!f) throw new Error('Only walls are pushed and pulled; floors and roofs move with their level.');
  if (Math.abs(d) < 1e-6) return false;
  const n = f.s.n, mv = [n[0] * d, n[1] * d, 0], onPlane = (p) => Math.abs(dot(n, p) - f.s.d) < TOL;
  // the walls meeting it whole again (pieces of one wall, split where other zones meet it, made one),
  // so it may pass where they were split; matching splits them again after
  if (mergeMeeting(tx, list, f.zones, n, onPlane)) { list = allSurfaces(ep); f = faceOf(list, name); }
  // where each corner on the plane goes: along the wall meeting the plane there (so a wall meeting it
  // askew stays in its own plane, as its partner's), else straight out
  const key = (p) => `${Math.round(p[0] * 200)},${Math.round(p[1] * 200)}`, along = new Map();
  for (const t of list) {
    if (!f.zones.has(t.zone) || Math.abs(t.n[2]) > 0.05 || Math.abs(Math.abs(dot(t.n, n)) - 1) < 1e-3) continue;
    const u = [-t.n[1], t.n[0], 0], c = dot(n, u);
    if (Math.abs(c) < 0.05) continue; // running with the plane: not one it meets
    for (const p of t.pts) if (onPlane(p) && !along.has(key(p))) along.set(key(p), [u[0] * d / c, u[1] * d / c, 0]);
  }
  const shift = (p) => along.get(key(p)) || mv;
  for (const t of list) {
    if (!f.zones.has(t.zone)) continue;
    const moved = t.pts.map((p) => (onPlane(p) ? [p[0] + shift(p)[0], p[1] + shift(p)[1], p[2]] : p));
    if (moved.every((p, i) => p === t.pts[i])) continue;
    // a surface folded over or shrunk to nothing: too far
    const n2 = unitNormal(moved);
    if (dot(n2, t.n) < 0.5 || Math.abs(ringArea(moved.map((p) => to2(axesOf(t.n), p)))) < MIN_AREA) throw new Error(`${t.name} would fold over: push less far.`);
    writePts(ep, tx.get('BuildingSurface:Detailed', t.name), moved, t.zone);
  }
  // the windows on the walls moving go with them
  for (const [wn, w] of Object.entries(ep['FenestrationSurface:Detailed'] || {})) {
    const host = f.moving.find((t) => t.name === w.building_surface_name);
    if (host) writePts(ep, tx.get('FenestrationSurface:Detailed', wn), ptsOf(ep, w, host.zone).map((p) => [p[0] + mv[0], p[1] + mv[1], p[2]]), host.zone);
  }
  fixZoneFigures(tx, f.zones);
  finish(tx, glazed);
  return true;
}
// Each wall of the zones given that meets the plane (normal n) askew, made one surface with the other
// pieces of the zone lying in its plane: their outline joined, the largest piece's name and settings
// kept, the others' windows moved onto it. Returns whether any were joined.
function mergeMeeting(tx, list, zones, n, onPlane) {
  const ep = tx.epjson, done = new Set();
  let any = false;
  for (const t of list) {
    if (done.has(t.name) || !zones.has(t.zone) || Math.abs(t.n[2]) > 0.05 || Math.abs(Math.abs(dot(t.n, n)) - 1) < 1e-3 || !t.pts.some(onPlane)) continue;
    const group = list.filter((x) => x.zone === t.zone && x.o.surface_type === t.o.surface_type && dot(x.n, t.n) > 1 - 1e-3 && x.pts.every((p) => Math.abs(dot(t.n, p) - t.d) < TOL));
    group.forEach((x) => done.add(x.name));
    if (group.length < 2) continue;
    const A = axesOf(t.n), shapes = group.map((x) => [x.pts.map((p) => to2(A, p)).concat([to2(A, x.pts[0])])]);
    const u = noHoles(pc.union(...shapes));
    if (u.length !== 1) continue; // pieces not touching: left as they are
    const keep = [...group].sort((a, b) => Math.abs(ringArea(b.pts.map((p) => to2(A, p)))) - Math.abs(ringArea(a.pts.map((p) => to2(A, p)))))[0];
    let R = openRing(u[0][0]);
    if (ringArea(R) < 0) R = R.reverse();
    writePts(ep, tx.get('BuildingSurface:Detailed', keep.name), lift(R, keep, group, A), keep.zone);
    for (const x of group) {
      if (x === keep) continue;
      for (const [wn, w] of Object.entries(ep['FenestrationSurface:Detailed'] || {})) if (w.building_surface_name === x.name) tx.get('FenestrationSurface:Detailed', wn).building_surface_name = keep.name;
      tx.remove('BuildingSurface:Detailed', x.name);
    }
    any = true;
  }
  return any;
}
// a zone's floor area and volume, where the file gives them, worked out again (else EnergyPlus's own)
function fixZoneFigures(tx, zones) {
  for (const z of zones) {
    const o = tx.epjson.Zone?.[z];
    if (!o) continue;
    if (typeof o.floor_area === 'number') tx.get('Zone', z).floor_area = 'Autocalculate';
    if (typeof o.volume === 'number') tx.get('Zone', z).volume = 'Autocalculate';
  }
}

// ---------- a new zone ----------

// The zone settings a new zone takes from another: the objects naming that zone in a zone field, and
// those named after it (its schedules, thermostat, outdoor air, ideal loads and their nodes), copied
// with the zone's name changed for the new one's wherever it appears. Its equipment is left out (the
// loads and openings only) when the equipment's nodes are not named after the zone, since copies of
// them would share the nodes.
const COPY_TYPES = ['People', 'Lights', 'ElectricEquipment', 'ZoneInfiltration:DesignFlowRate', 'ZoneVentilation:WindandStackOpenArea', 'ZoneVentilation:DesignFlowRate'];
const NOT_SETTINGS = ['Zone', 'BuildingSurface:Detailed', 'FenestrationSurface:Detailed', 'Space', 'ZoneList'];
const zoneField = (o) => o && (o.zone_or_zonelist_or_space_or_spacelist_name ?? o.zone_or_space_name ?? o.zone_or_zonelist_name ?? o.zone_name);
export function copyZoneSettings(tx, from, to) {
  const ep = tx.epjson, longer = Object.keys(ep.Zone || {}).filter((z) => z !== from && z.includes(from));
  const mentions = (x) => typeof x === 'string' && x.includes(from) && !longer.some((z) => x.includes(z));
  const conn = Object.values(ep['ZoneHVAC:EquipmentConnections'] || {}).find((o) => o.zone_name === from);
  const nodesOwn = !conn || ['zone_air_node_name', 'zone_return_air_node_or_nodelist_name', 'zone_air_inlet_node_or_nodelist_name', 'zone_air_exhaust_node_or_nodelist_name'].every((k) => !conn[k] || mentions(conn[k]));
  const swap = (x) => (typeof x === 'string' ? (mentions(x) ? x.split(from).join(to) : x) : Array.isArray(x) ? x.map(swap) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, swap(v)])) : x);
  const types = nodesOwn ? Object.keys(ep).filter((t) => !NOT_SETTINGS.includes(t)) : COPY_TYPES;
  for (const type of types) for (const [n, o] of Object.entries(ep[type] || {})) {
    if (!o || typeof o !== 'object' || !(zoneField(o) === from || mentions(n))) continue;
    let nm = mentions(n) ? n.split(from).join(to) : `${n} ${to}`, i = 2;
    while (ep[type][nm]) nm = `${mentions(n) ? n.split(from).join(to) : `${n} ${to}`} ${i++}`;
    Object.assign(tx.get(type, nm, true), swap(structuredClone(o)));
  }
}

// A zone drawn on an imported model: plate (plan corners, building coordinates, anticlockwise from
// above) from height z0 to z1, its walls, floor and roof the model's usual assemblies, its settings a
// copy of `template`'s; then the zones matched again, so the walls it stands against are split and
// shared. Returns its name.
export function addZoneTo(tx, model, plate, z0, z1, { name = null, template = null } = {}) {
  const glazed = begin(tx.epjson);
  const ep = tx.epjson;
  if (ringArea(plate) < 0) plate = [...plate].reverse();
  const Z = freeName(ep, name || `Zone ${Object.keys(ep.Zone || {}).length + 1}`);
  const t = template && ep.Zone?.[template];
  Object.assign(tx.get('Zone', Z, true), { direction_of_relative_north: 0, x_origin: 0, y_origin: 0, z_origin: 0, multiplier: 1, ...(t ? { zone_inside_convection_algorithm: t.zone_inside_convection_algorithm, zone_outside_convection_algorithm: t.zone_outside_convection_algorithm } : {}) });
  for (const k of Object.keys(ep.Zone[Z])) if (ep.Zone[Z][k] === undefined) delete ep.Zone[Z][k];
  const levels = model.levels || detectLevels(model), lowest = levels[0]?.z ?? 0;
  const put = (label, type, pts, boundary) => {
    const n = freeName(ep, `${Z} ${label}`), o = tx.get('BuildingSurface:Detailed', n, true);
    const ground = boundary === 'Ground';
    Object.assign(o, { surface_type: type, construction_name: usual(ep, type, boundary, usual(ep, type, 'Outdoors', 'Generic Exterior Wall')), zone_name: Z, outside_boundary_condition: boundary,
      sun_exposure: ground ? 'NoSun' : 'SunExposed', wind_exposure: ground ? 'NoWind' : 'WindExposed', view_factor_to_ground: ground ? 0 : 'Autocalculate', number_of_vertices: pts.length, vertices: [] });
    writePts(ep, o, pts, Z);
  };
  put('Floor', 'Floor', [...plate].reverse().map(([x, y]) => [x, y, z0]), Math.abs(z0 - lowest) < LEVEL_TOL ? 'Ground' : 'Outdoors');
  put('Roof', 'Roof', plate.map(([x, y]) => [x, y, z1]), 'Outdoors');
  plate.forEach((a, k) => { const b = plate[(k + 1) % plate.length]; put(`Wall ${k + 1}`, 'Wall', [[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]], 'Outdoors'); });
  // its settings, from the zone it copies
  if (t) copyZoneSettings(tx, template, Z);
  finish(tx, glazed, template ? { [Z]: template } : {});
  return Z;
}

// ---------- a zone split by a wall ----------

// A planar polygon (3D corners) cut by the plane n·p = c: the part on each side ([] where none) and
// the segment it leaves on the plane (two points, or null).
function clipBy(P, n, c) {
  const side = P.map((p) => dot(n, p) - c), lo = [], hi = [], on = [];
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length], a = side[i], b = side[(i + 1) % P.length];
    if (a <= 1e-9) lo.push(p);
    if (a >= -1e-9) hi.push(p);
    if ((a < -1e-9 && b > 1e-9) || (a > 1e-9 && b < -1e-9)) {
      const t = a / (a - b), x = [0, 1, 2].map((k) => p[k] + (q[k] - p[k]) * t);
      lo.push(x); hi.push(x); on.push(x);
    } else if (Math.abs(a) <= 1e-9) on.push(p);
  });
  const N = unitNormal(P), big = (Q) => Q.length >= 3 && Math.abs(ringArea(Q.map((p) => to2(axesOf(N), p)))) > MIN_AREA;
  return { lo: big(lo) ? lo : [], hi: big(hi) ? hi : [], seg: on.length >= 2 ? [on[0], on[on.length - 1]] : null };
}
// segments joined end to end into closed loops (ends within 5 mm are one: a floor's edge and the wall
// over it may meet the cut a hair apart)
function loopsOf(segs) {
  const reps = [], key = (p) => { let i = reps.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 0.005); if (i < 0) { reps.push(p); i = reps.length - 1; } return String(i); };
  const next = new Map(), loops = [];
  const link = (a, b) => { if (!next.has(key(a))) next.set(key(a), []); next.get(key(a)).push(b); };
  for (const [a, b] of segs) { if (key(a) === key(b)) continue; link(a, b); link(b, a); }
  const used = new Set(), ekey = (a, b) => [key(a), key(b)].sort().join('|');
  for (const [a, b] of segs) {
    if (key(a) === key(b) || used.has(ekey(a, b))) continue;
    const loop = [a];
    let prev = a, cur = b;
    used.add(ekey(a, b));
    for (let guard = 0; guard < 1000 && key(cur) !== key(a); guard++) {
      loop.push(cur);
      const nb = (next.get(key(cur)) || []).find((x) => !used.has(ekey(cur, x)) && key(x) !== key(prev));
      if (!nb) break;
      used.add(ekey(cur, nb)); prev = cur; cur = nb;
    }
    if (loop.length >= 3 && key(cur) === key(a)) loops.push(loop);
  }
  return loops;
}
// The zones a wall drawn in plan from a to b (building coordinates) at height z cuts in two: those
// standing at z (from their floor to their top) whose footprint the line runs right across - from
// outside it (or on its edge, within 50 mm) to outside it again. [{ zone, part }]: part, the plan
// outline(s) of what goes to the new zone (right of a to b).
export function zonesCrossed(model, a, b, z) {
  const u = [b[0] - a[0], b[1] - a[1]], len = Math.hypot(...u);
  if (len < 0.05) return [];
  const d = [u[0] / len, u[1] / len], n = [d[1], -d[0]], tol = 0.05, out = [];
  for (const zn of Object.values(model.zones)) {
    const all = zn.surfaces.map((x) => model.surfaces[x]).filter(Boolean), hs = all.flatMap((s) => s.vertices.map((p) => p[2]));
    if (!(Math.min(...hs) <= z + 1e-6 && Math.max(...hs) > z + 1e-6)) continue;
    const floors = all.filter((s) => s.surfaceType === 'Floor').map((s) => [s.vertices.map((p) => [p[0], p[1]]).concat([[s.vertices[0][0], s.vertices[0][1]]])]);
    if (!floors.length) continue;
    const foot = pc.union(...floors);
    // where the line meets the footprint's edges, as distances along it from a
    const ts = [];
    for (const P of foot) for (const R of P) for (let i = 0; i + 1 < R.length; i++) {
      const p = R[i], q = R[i + 1], e = [q[0] - p[0], q[1] - p[1]], den = d[0] * e[1] - d[1] * e[0];
      if (Math.abs(den) < 1e-12) continue;
      const w = [p[0] - a[0], p[1] - a[1]], t = (w[0] * e[1] - w[1] * e[0]) / den, s2 = (w[0] * d[1] - w[1] * d[0]) / den;
      if (s2 >= -1e-9 && s2 <= 1 + 1e-9) ts.push(t);
    }
    if (ts.length < 2) continue;
    const t0 = Math.min(...ts), t1 = Math.max(...ts);
    if (t0 < -tol || t1 > len + tol || t1 - t0 < 0.1) continue;
    // the part right of the line, within the chord's reach
    const far = 1e3, half = [[[a[0] - d[0] * far, a[1] - d[1] * far], [b[0] + d[0] * far, b[1] + d[1] * far], [b[0] + d[0] * far + n[0] * far, b[1] + d[1] * far + n[1] * far], [a[0] - d[0] * far + n[0] * far, a[1] - d[1] * far + n[1] * far], [a[0] - d[0] * far, a[1] - d[1] * far]]];
    const part = pc.intersection(foot, half), rest = pc.difference(foot, half), area = (G) => G.reduce((t, P) => t + Math.abs(ringArea(P[0])), 0);
    if (area(part) < MIN_AREA * 10 || area(rest) < MIN_AREA * 10) continue;
    out.push({ zone: zn.name, part: part.map((P) => P[0].slice(0, -1)) });
  }
  return out;
}

// Zone `zone` of an imported model cut in two by the upright plane through plan points a and b: each
// of its surfaces (and windows) cut there, the part to the right of the line (from a to b) a new zone
// with the zone's settings, the cut a wall between them; then matched again. Returns the new zone's
// name. Throws when the line does not cross the zone.
export function splitZone(tx, model, zone, a, b, { asm = null } = {}) {
  const glazed = begin(tx.epjson);
  const ep = tx.epjson, u = norm([b[0] - a[0], b[1] - a[1], 0]), n = [u[1], -u[0], 0], c = dot(n, [a[0], a[1], 0]);
  const mine = allSurfaces(ep).filter((s) => s.zone === zone);
  const cut = mine.map((s) => ({ s, ...clipBy(s.pts, n, c) }));
  if (!cut.some((x) => x.lo.length) || !cut.some((x) => x.hi.length)) throw new Error(`The line does not cross ${zone}.`);
  const loops = loopsOf(cut.map((x) => x.seg).filter(Boolean));
  if (!loops.length) throw new Error(`The cut through ${zone} does not close: draw it right across the zone.`);
  const Z = freeName(ep, `${zone} 2`);
  Object.assign(tx.get('Zone', Z, true), structuredClone(ep.Zone[zone]));
  for (const { s, lo, hi } of cut) {
    const was = structuredClone(ep['BuildingSurface:Detailed'][s.name]);
    let hiName = null;
    if (hi.length) {
      hiName = freeName(ep, `${s.name} b`);
      const h = tx.get('BuildingSurface:Detailed', hiName, true);
      Object.assign(h, structuredClone(was), { zone_name: Z });
      writePts(ep, h, hi, Z);
    }
    if (lo.length) writePts(ep, tx.get('BuildingSurface:Detailed', s.name), lo, zone); else tx.remove('BuildingSurface:Detailed', s.name);
    // its windows: cut too, each part on the part of the wall it lies on
    for (const [wn, w] of Object.entries(ep['FenestrationSurface:Detailed'] || {})) {
      if (w.building_surface_name !== s.name) continue;
      const wasW = structuredClone(w), wc = clipBy(ptsOf(ep, w, zone), n, c);
      if (wc.lo.length && lo.length) writePts(ep, tx.get('FenestrationSurface:Detailed', wn), wc.lo, zone); else tx.remove('FenestrationSurface:Detailed', wn);
      if (wc.hi.length && hiName) {
        const w2 = tx.get('FenestrationSurface:Detailed', freeName(ep, `${wn} b`), true);
        Object.assign(w2, wasW, { building_surface_name: hiName });
        writePts(ep, w2, wc.hi, Z);
      }
    }
  }
  // the cut: a wall between the two, one face for each
  // the cut's assembly: the one asked for, else the model's usual wall between zones
  const wallAsm = asm && ep.Construction?.[asm] ? asm : usual(ep, 'Wall', 'Surface', usual(ep, 'Wall', 'Outdoors', 'Generic Interior Wall'));
  loops.forEach((L, i) => {
    const A = axesOf(n), up = ringArea(L.map((p) => to2(A, p))) > 0 ? L : [...L].reverse();
    const nA = freeName(ep, `${zone} cut${i ? ` ${i + 1}` : ''}`), nB = freeName(ep, `${Z} cut${i ? ` ${i + 1}` : ''}`);
    const make = (name, z, pts, other) => {
      const o = tx.get('BuildingSurface:Detailed', name, true);
      Object.assign(o, { surface_type: 'Wall', construction_name: wallAsm, zone_name: z, outside_boundary_condition: 'Surface', outside_boundary_condition_object: other, sun_exposure: 'NoSun', wind_exposure: 'NoWind', view_factor_to_ground: 0, number_of_vertices: pts.length, vertices: [] });
      writePts(ep, o, pts, z);
    };
    make(nA, zone, up, nB); // the zone's side faces the new zone (along +n)
    make(nB, Z, [...up].reverse(), nA);
  });
  // the new zone's settings, as the zone's
  copyZoneSettings(tx, zone, Z);
  fixZoneFigures(tx, [zone, Z]);
  finish(tx, glazed, { [Z]: zone });
  return Z;
}

// ---------- a zone split by a wall drawn as a polyline ----------

// even-odd: plan point p inside multipolygon G (polygon-clipping's [[ring, hole...], ...])
function insideG(G, p) {
  let inside = false;
  for (const P of G) for (const R of P) for (let i = 0, j = R.length - 1; i < R.length; j = i++) {
    const a = R[i], b = R[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
const closeRing = (R) => (R.length && (R[0][0] !== R.at(-1)[0] || R[0][1] !== R.at(-1)[1]) ? [...R, R[0]] : R);
// segment p-q (plan) against segment a-b: [s along p-q, r along a-b] where they cross, or null
function crossAt(p, q, a, b) {
  const d = [q[0] - p[0], q[1] - p[1]], e = [b[0] - a[0], b[1] - a[1]], den = d[0] * e[1] - d[1] * e[0];
  if (Math.abs(den) < 1e-12) return null;
  const w = [a[0] - p[0], a[1] - p[1]], s = (w[0] * e[1] - w[1] * e[0]) / den, r = (w[0] * d[1] - w[1] * d[0]) / den;
  return s >= -1e-9 && s <= 1 + 1e-9 && r >= -1e-9 && r <= 1 + 1e-9 ? [s, r] : null;
}
// The way a polyline (plan points) runs across footprint ring R (anticlockwise, open): where it comes
// in and goes out (its ends run on 60 mm, so one ending on the room's side counts), and the room's two
// parts either side of it. null unless it crosses the ring exactly twice, in between inside it.
function ringCut(R, pts) {
  const P = pts.map((p) => [...p]), ext = 0.06;
  const run = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (a[0] - b[0]) / L * ext, a[1] + (a[1] - b[1]) / L * ext]; };
  P[0] = run(P[0], P[1]); P[P.length - 1] = run(P.at(-1), P.at(-2));
  const hits = [];
  let at = 0;
  for (let k = 0; k + 1 < P.length; k++) {
    const len = Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]);
    for (let i = 0; i < R.length; i++) {
      const x = crossAt(P[k], P[k + 1], R[i], R[(i + 1) % R.length]);
      if (!x) continue;
      const t = at + x[0] * len, pt = [P[k][0] + (P[k + 1][0] - P[k][0]) * x[0], P[k][1] + (P[k + 1][1] - P[k][1]) * x[0]];
      if (hits.some((h) => Math.abs(h.t - t) < 1e-6)) continue; // (a corner: two edges)
      hits.push({ t, k, edge: i, r: x[1], pt });
    }
    at += len;
  }
  if (hits.length !== 2) return null;
  hits.sort((a, b) => a.t - b.t);
  const [c1, c2] = hits, Q = [c1.pt, ...P.slice(c1.k + 1, c2.k + 1).map((p) => [...p]), c2.pt];
  // in between: inside the ring
  if (!insideG([[closeRing(R)]], [(Q[0][0] + Q[1][0]) / 2, (Q[0][1] + Q[1][1]) / 2])) return null;
  // the ring's corners from crossing X going round to crossing Y
  const walk = (X, Y) => {
    if (X.edge === Y.edge && X.r <= Y.r) return [];
    const out = [];
    for (let i = (X.edge + 1) % R.length, g = 0; g <= R.length; i = (i + 1) % R.length, g++) { out.push(R[i]); if (i === Y.edge) break; }
    return out;
  };
  return { path: Q, left: [...Q, ...walk(c2, c1)], right: [...[...Q].reverse(), ...walk(c1, c2)] };
}
// The zones a wall drawn in plan along pts (building coordinates) at height z cuts in two: those
// standing at z whose footprint it runs right across, in and out once. [{ zone, part, path, region }]:
// part, the plan outline(s) of what goes to the new zone (right of the way it is drawn); path, the
// wall's line within the zone; region, that part as polygon-clipping's multipolygon.
export function zonesCrossedAlong(model, pts, z) {
  const out = [];
  if (pts.length < 2) return out;
  for (const zn of Object.values(model.zones)) {
    const all = zn.surfaces.map((x) => model.surfaces[x]).filter(Boolean), hs = all.flatMap((s) => s.vertices.map((p) => p[2]));
    if (!(Math.min(...hs) <= z + 1e-6 && Math.max(...hs) > z + 1e-6)) continue;
    const floors = all.filter((s) => s.surfaceType === 'Floor').map((s) => [closeRing(s.vertices.map((p) => [p[0], p[1]]))]);
    if (!floors.length) continue;
    const foot = pc.union(...floors);
    for (const F of foot) {
      let R = F[0].slice(0, -1);
      if (ringArea(R) < 0) R = R.reverse();
      const c = ringCut(R, pts);
      if (!c) continue;
      const part = pc.intersection(foot, [closeRing(c.right)]), rest = pc.difference(foot, [closeRing(c.right)]), area = (G) => G.reduce((t, P) => t + Math.abs(ringArea(P[0])), 0);
      if (area(part) < MIN_AREA * 10 || area(rest) < MIN_AREA * 10) continue;
      out.push({ zone: zn.name, part: part.map((P) => P[0].slice(0, -1)), path: c.path, region: part });
      break;
    }
  }
  return out;
}
// Zone `zone` of an imported model cut in two by a wall standing on the plan polyline pts (as
// zonesCrossedAlong finds it: it runs right across the zone): each of its surfaces (and windows) cut
// where the wall stands, the part to the right of the way it is drawn a new zone with the zone's
// settings, the wall between them (a piece for each of its straight runs); then matched again.
// Returns the new zone's name. Throws when the polyline does not cross the zone.
export function splitZoneAlong(tx, model, zone, pts, { asm = null } = {}) {
  const zn = model.zones[zone];
  if (!zn) throw new Error(`No zone ${zone}.`);
  const hs = zn.surfaces.flatMap((n) => model.surfaces[n]?.vertices.map((p) => p[2]) || []), z = Math.min(...hs) + 0.1;
  const x = zonesCrossedAlong(model, pts, z).find((c) => c.zone === zone);
  if (!x) throw new Error(`The wall does not run right across ${zone}: draw it from one side of the room to the other.`);
  const glazed = begin(tx.epjson);
  const ep = tx.epjson, G = x.region, Q = x.path;
  const Z = freeName(ep, `${zone} 2`);
  Object.assign(tx.get('Zone', Z, true), structuredClone(ep.Zone[zone]));
  // a polygon's pieces either side: { lo: [pts...] (stays), hi: [pts...] (the new zone's) }. An upright
  // one (wall W's, or the wall's own) cut across where the polyline crosses the wall's line, each stretch
  // given to the side a point just inside the zone from it lies on; any other, cut by the new zone's
  // outline in plan and lifted back onto its plane.
  const pieces = (P, W = P) => {
    const N = unitNormal(W);
    if (Math.abs(N[2]) < 0.05) {
      const u = norm([-N[1], N[0], 0]), ts = P.map((p) => dot(u, p)), t0 = Math.min(...ts), t1 = Math.max(...ts);
      const wt = W.map((p) => dot(u, p)), w0 = Math.min(...wt), w1 = Math.max(...wt), o = W[0], o0 = dot(u, o);
      const a = [o[0] + u[0] * (w0 - o0), o[1] + u[1] * (w0 - o0)], b = [o[0] + u[0] * (w1 - o0), o[1] + u[1] * (w1 - o0)];
      const brk = [];
      for (let k = 0; k + 1 < Q.length; k++) { const h = crossAt(a, b, Q[k], Q[k + 1]); if (h) brk.push(w0 + h[0] * (w1 - w0)); }
      const cuts = [t0, ...brk.filter((t) => t > t0 + 1e-4 && t < t1 - 1e-4).sort((p, q) => p - q), t1];
      const lo = [], hi = [];
      for (let i = 0; i + 1 < cuts.length; i++) {
        const tm = (cuts[i] + cuts[i + 1]) / 2, m = [a[0] + u[0] * (tm - w0) - N[0] * 0.02, a[1] + u[1] * (tm - w0) - N[1] * 0.02];
        let part = P;
        if (i > 0) part = clipBy(part, u, cuts[i]).hi;
        if (i + 2 < cuts.length && part.length) part = clipBy(part, u, cuts[i + 1]).lo;
        if (part.length) (insideG(G, m) ? hi : lo).push(part);
      }
      return { lo, hi };
    }
    const d = dot(N, P[0]), lift2 = (q) => [q[0], q[1], (d - N[0] * q[0] - N[1] * q[1]) / N[2]];
    const flat = closeRing(P.map((p) => [p[0], p[1]])), sg = Math.sign(ringArea(flat.slice(0, -1)));
    const up = (GG) => noHoles(GG).map((PP) => { let R = PP[0].slice(0, -1); if (Math.sign(ringArea(R)) !== sg) R = R.reverse(); return R; }).filter((R) => R.length >= 3 && Math.abs(ringArea(R)) > MIN_AREA).map((R) => R.map(lift2));
    return { lo: up(pc.difference([flat], G)), hi: up(pc.intersection([flat], G)) };
  };
  const centre = (P) => P.reduce((t, p) => [t[0] + p[0] / P.length, t[1] + p[1] / P.length, t[2] + p[2] / P.length], [0, 0, 0]);
  const mine = allSurfaces(ep).filter((s) => s.zone === zone);
  for (const s of mine) {
    const was = structuredClone(ep['BuildingSurface:Detailed'][s.name]), { lo, hi } = pieces(s.pts);
    if (!hi.length) continue; // all of it stays
    const names = { lo: lo.map((_, i) => (i ? freeName(ep, `${s.name} ${i + 1}`) : s.name)), hi: [] };
    lo.forEach((P, i) => { const o = tx.get('BuildingSurface:Detailed', names.lo[i], true); if (i) Object.assign(o, structuredClone(was)); writePts(ep, o, P, zone); });
    hi.forEach((P) => { const n = freeName(ep, `${s.name} b`); names.hi.push(n); const o = tx.get('BuildingSurface:Detailed', n, true); Object.assign(o, structuredClone(was), { zone_name: Z }); writePts(ep, o, P, Z); });
    if (!lo.length) tx.remove('BuildingSurface:Detailed', s.name);
    // its windows: cut the same way, each piece on the piece of the surface nearest it
    const host = (list, P) => { const c = centre(P); let best = 0, bd = Infinity; list.forEach((H, i) => { const dd = Math.hypot(...sub(c, centre(H))); if (dd < bd) { bd = dd; best = i; } }); return best; };
    for (const [wn, w] of Object.entries(ep['FenestrationSurface:Detailed'] || {})) {
      if (w.building_surface_name !== s.name) continue;
      const wasW = structuredClone(w), wc = pieces(ptsOf(ep, w, zone), s.pts);
      let kept = false;
      for (const P of wc.lo) {
        const i = host(lo, P), o = kept ? tx.get('FenestrationSurface:Detailed', freeName(ep, `${wn} ${i + 2}`), true) : tx.get('FenestrationSurface:Detailed', wn);
        if (kept) Object.assign(o, structuredClone(wasW));
        o.building_surface_name = names.lo[i];
        writePts(ep, o, P, zone);
        kept = true;
      }
      if (!kept) tx.remove('FenestrationSurface:Detailed', wn);
      for (const P of wc.hi) {
        const o = tx.get('FenestrationSurface:Detailed', freeName(ep, `${wn} b`), true);
        Object.assign(o, structuredClone(wasW), { building_surface_name: names.hi[host(hi, P)] });
        writePts(ep, o, P, Z);
      }
    }
  }
  // the wall: a piece for each straight run, from the zone's floor to what is over it there (its
  // ceiling or roof, a ridge where two slopes meet), one face for each zone
  const wallAsm = asm && ep.Construction?.[asm] ? asm : usual(ep, 'Wall', 'Surface', usual(ep, 'Wall', 'Outdoors', 'Generic Interior Wall'));
  const flats = mine.filter((s) => Math.abs(s.n[2]) >= 0.05);
  let made = 0;
  for (let k = 0; k + 1 < Q.length; k++) {
    const p = Q[k], q = Q[k + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 0.01) continue;
    const at = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], segs = [];
    for (const s of flats) {
      const R = s.pts.map((v) => [v[0], v[1]]), zAt = (pt) => (s.d - s.n[0] * pt[0] - s.n[1] * pt[1]) / s.n[2];
      const ss = [0, 1];
      for (let i = 0; i < R.length; i++) { const h = crossAt(p, q, R[i], R[(i + 1) % R.length]); if (h) ss.push(Math.max(0, Math.min(1, h[0]))); }
      ss.sort((a, b) => a - b);
      for (let i = 0; i + 1 < ss.length; i++) {
        if (ss[i + 1] - ss[i] < 1e-6 || !insideG([[closeRing(R)]], at((ss[i] + ss[i + 1]) / 2))) continue;
        const A = at(ss[i]), B = at(ss[i + 1]);
        segs.push([[A[0], A[1], zAt(A)], [B[0], B[1], zAt(B)]]);
      }
    }
    // its two ends: upright, from the floor to what is over it
    for (const e of [p, q]) {
      const ends = segs.flat().filter((v) => Math.hypot(v[0] - e[0], v[1] - e[1]) < 1e-6).sort((a, b) => a[2] - b[2]).filter((v, i, arr) => !i || v[2] - arr[i - 1][2] > 1e-6);
      for (let i = 0; i + 1 < ends.length; i += 2) segs.push([ends[i], ends[i + 1]]);
    }
    const n = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L, 0];
    for (const Lp of loopsOf(segs)) {
      const A = axesOf(n), up = ringArea(Lp.map((v) => to2(A, v))) > 0 ? Lp : [...Lp].reverse();
      const nA = freeName(ep, `${zone} cut${made ? ` ${made + 1}` : ''}`), nB = freeName(ep, `${Z} cut${made ? ` ${made + 1}` : ''}`);
      const make = (name, zz, P, other) => {
        const o = tx.get('BuildingSurface:Detailed', name, true);
        Object.assign(o, { surface_type: 'Wall', construction_name: wallAsm, zone_name: zz, outside_boundary_condition: 'Surface', outside_boundary_condition_object: other, sun_exposure: 'NoSun', wind_exposure: 'NoWind', view_factor_to_ground: 0, number_of_vertices: P.length, vertices: [] });
        writePts(ep, o, P, zz);
      };
      make(nA, zone, up, nB); // the zone's side faces the new zone (to the wall's right)
      make(nB, Z, [...up].reverse(), nA);
      made++;
    }
  }
  if (!made) throw new Error(`The wall through ${zone} could not be made (nothing over the floor where it runs).`);
  copyZoneSettings(tx, zone, Z);
  fixZoneFigures(tx, [zone, Z]);
  finish(tx, glazed, { [Z]: zone });
  return Z;
}

// ---------- a corner moved ----------

// how far a polygon's corners stand off its own plane (m)
function bend(P) { const n = unitNormal(P), d = dot(n, P[0]); return Math.max(...P.map((p) => Math.abs(dot(n, p) - d))); }
// The corner of the zones at plan point `from` moved to `to`: every corner there of the zones whose
// walls meet there (with z given, those standing at that height alone: a plan's storey), at every
// height, moved in plan (heights kept); the zones above and below are matched to them again, so a
// floor left over the edge becomes exterior. The windows on the walls turned with it keep their
// distance from the wall's other end. Throws when a surface would bend (a sloping surface's corner
// moved off its plane) or fold away.
export function moveCorner(tx, model, from, to, z = null) {
  const glazed = begin(tx.epjson);
  const ep = tx.epjson, list = allSurfaces(ep), at = (p) => Math.hypot(p[0] - from[0], p[1] - from[1]) < TOL;
  const span = new Map();
  for (const t of list) { const e = span.get(t.zone) || [Infinity, -Infinity]; span.set(t.zone, [Math.min(e[0], ...t.pts.map((p) => p[2])), Math.max(e[1], ...t.pts.map((p) => p[2]))]); }
  const standing = (zn) => z === null || (span.get(zn)[0] <= z + 1e-6 && span.get(zn)[1] > z + 1e-6);
  const own = new Set(list.filter((t) => Math.abs(t.n[2]) < 0.95 && t.pts.filter(at).length >= 2 && standing(t.zone)).map((t) => t.zone));
  if (z !== null && !own.size) return false;
  // the corner where it lies on an edge of a moving zone's surface without being one of its corners (a
  // floor running straight past it, say): made a corner of it there, so it moves too
  const hs = [...new Set(list.filter((t) => !own.size || own.has(t.zone)).flatMap((t) => t.pts.filter(at).map((p) => +p[2].toFixed(4))))];
  for (const t of list) {
    if ((own.size && !own.has(t.zone)) || t.pts.some(at)) continue;
    const out = [];
    let put = false;
    t.pts.forEach((a, i) => {
      out.push(a);
      const b = t.pts[(i + 1) % t.pts.length], d = sub(b, a), L2 = dot(d, d);
      if (L2 < 1e-12) return;
      for (const h of hs) {
        const P = [from[0], from[1], h], k = dot(sub(P, a), d) / L2;
        if (k <= 1e-4 || k >= 1 - 1e-4) continue;
        if (Math.hypot(...sub(P, [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k])) < 0.005) { out.push([from[0], from[1], a[2] + d[2] * k]); put = true; }
      }
    });
    if (put) t.pts = out;
  }
  // on each edge running from a corner that moves, the other corners lying along it (other rooms meeting
  // that line) made corners of it too, so the edge pivots only up to the nearest of them
  const every = list.flatMap((t) => t.pts);
  const keepAlong = (moves, which) => {
    for (const t of list) {
      if (!which(t) || !t.pts.some(moves)) continue;
      const out = [];
      t.pts.forEach((a, i) => {
        out.push(a);
        const b = t.pts[(i + 1) % t.pts.length];
        if (!moves(a) && !moves(b)) return;
        const d = sub(b, a), L2 = dot(d, d);
        if (L2 < 1e-12) return;
        const on = every.map((q) => [dot(sub(q, a), d) / L2, q]).filter(([k, q]) => k > 1e-4 && k < 1 - 1e-4 && Math.hypot(...sub(q, [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k])) < 0.005)
          .sort((x, y) => x[0] - y[0]).filter(([k], j, arr) => !j || k - arr[j - 1][0] > 1e-6);
        for (const [k] of on) out.push([a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k]);
      });
      t.pts = out;
    }
  };
  keepAlong(at, (t) => !own.size || own.has(t.zone));
  // a corner on a sloping surface (a partition's top meeting a pitched roof part way up) takes the
  // slope's height at its new place, so the slope stays a plane; every corner there at that height
  // goes to it alike. Where two slopes meet (a ridge or hip) they must agree, else it cannot move.
  const moving = (t) => t.pts.some(at) && (!own.size || own.has(t.zone)), slopeZ = new Map(), hk = (h) => h.toFixed(3);
  for (const t of list) {
    if (!moving(t) || !t.n.every(Number.isFinite) || !(Math.abs(t.n[2]) > 0.05 && Math.abs(t.n[2]) < 0.99)) continue;
    for (const p of t.pts) {
      if (!at(p)) continue;
      const zz = (t.d - t.n[0] * to[0] - t.n[1] * to[1]) / t.n[2], was = slopeZ.get(hk(p[2]));
      if (was !== undefined && Math.abs(was - zz) > 0.01) throw new Error('Two slopes meet at this corner (a ridge or hip): it can only move along where they meet.');
      slopeZ.set(hk(p[2]), zz);
    }
  }
  const zTo = (p) => slopeZ.get(hk(p[2])) ?? p[2];
  // a wall turned about its other end: the corners part way along its top (where it crosses a ridge,
  // or a slope's edge) go with it - onto the turned wall's line, on the slope they lie on, or where the
  // ridge (two slopes) meets the turned wall
  const sloped = list.filter((t) => t.n.every(Number.isFinite) && Math.abs(t.n[2]) > 0.05); // roofs and floors: sloping or level (none without a plane)
  const same3 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < TOL, dep = [];
  for (const t of list) {
    if (!moving(t) || Math.abs(t.n[2]) >= 0.05) continue;
    const fixed = t.pts.find((p) => !at(p));
    if (!fixed) continue;
    const A = [fixed[0], fixed[1]], F = [from[0] - A[0], from[1] - A[1]], L2 = F[0] ** 2 + F[1] ** 2, w = norm([-(to[1] - A[1]), to[0] - A[0], 0]);
    if (L2 < 1e-9) continue;
    for (const p of t.pts) {
      if (at(p) || dep.some(([q]) => same3(q, p))) continue;
      const tt = ((p[0] - A[0]) * F[0] + (p[1] - A[1]) * F[1]) / L2;
      if (tt <= 1e-3 || tt >= 1 - 1e-3) continue;
      const planes = [];
      // the planes it lies on: pieces within about 2.5 degrees of one another are one slope (a piece left a
      // hair off its slope by an earlier edit is not a ridge)
      for (const r of sloped) if (r.pts.some((q) => same3(q, p)) && !planes.some((x) => Math.abs(dot(x.n, r.n)) > 1 - 1e-3)) planes.push(r); // (a floor and the ceiling under it, facing apart, are one plane)
      let q = [A[0] + (to[0] - A[0]) * tt, A[1] + (to[1] - A[1]) * tt, p[2]];
      if (planes.length === 1) q[2] = (planes[0].d - planes[0].n[0] * q[0] - planes[0].n[1] * q[1]) / planes[0].n[2];
      else if (planes.length >= 2) {
        const r = cross(planes[0].n, planes[1].n), wr = dot(w, r);
        if (Math.abs(wr) < 1e-3 * Math.hypot(...r)) throw new Error('The wall would run along the ridge: it cannot turn that way.');
        const k = dot(w, [A[0] - p[0], A[1] - p[1], 0]) / wr;
        q = [p[0] + r[0] * k, p[1] + r[1] * k, p[2] + r[2] * k];
      }
      dep.push([p, q]);
    }
  }
  const depOf = (p) => dep.find(([q]) => same3(q, p))?.[1];
  keepAlong((p) => !!depOf(p), (t) => !own.size || own.has(t.zone));
  const zones = new Set();
  for (const t of list) {
    // (the points carried with a turned wall move only the rooms being edited, not those under them)
    if (!moving(t) && !((!own.size || own.has(t.zone)) && t.pts.some((p) => depOf(p)))) continue;
    const moved = t.pts.map((p) => (at(p) && moving(t) ? [to[0], to[1], zTo(p)] : depOf(p) || p));
    if (bend(moved) > 0.01) throw new Error(`${t.name} would bend out of its plane: a sloping surface's corner cannot move that way.`);
    if (Math.abs(ringArea(moved.map((p) => to2(axesOf(unitNormal(moved)), p)))) < MIN_AREA) throw new Error(`${t.name} would fold away.`);
    // windows on a wall turned: kept at their distance from the wall's other (fixed) end
    if (Math.abs(t.n[2]) < 0.05) {
      const fixed = t.pts.find((p) => !at(p)), A = [fixed[0], fixed[1]];
      const u0 = norm([from[0] - A[0], from[1] - A[1], 0]), u1 = norm([to[0] - A[0], to[1] - A[1], 0]), L1 = Math.hypot(to[0] - A[0], to[1] - A[1]);
      for (const [wn, w] of Object.entries(ep['FenestrationSurface:Detailed'] || {})) {
        if (w.building_surface_name !== t.name) continue;
        const wp = ptsOf(ep, w, t.zone).map((p) => { const s = (p[0] - A[0]) * u0[0] + (p[1] - A[1]) * u0[1]; return [A[0] + u1[0] * s, A[1] + u1[1] * s, p[2], s]; });
        if (wp.some((p) => p[3] < 0.02 || p[3] > L1 - 0.02)) { tx.remove('FenestrationSurface:Detailed', wn); continue; }
        writePts(ep, tx.get('FenestrationSurface:Detailed', wn), wp.map((p) => p.slice(0, 3)), t.zone);
      }
    }
    writePts(ep, tx.get('BuildingSurface:Detailed', t.name), moved, t.zone);
    zones.add(t.zone);
  }
  if (!zones.size) return false;
  fixZoneFigures(tx, zones);
  finish(tx, glazed);
  return true;
}

// ---------- levels moved ----------

// Levels moved up or down: moves [{ z (the level's height now), to }]. Every corner at a moved level
// goes with it, and every corner between two levels keeps its share of the height between them; a window keeps its height above the foot of its wall, held under its head. Throws when
// a level would pass the next; then matched again.
export function moveLevels(tx, model, moves) {
  const glazed = begin(tx.epjson);
  const ep = tx.epjson, levels = (model.levels || detectLevels(model)).map((l) => l.z);
  const at = (z) => { const m = moves.find((x) => Math.abs(x.z - z) < LEVEL_TOL); return m ? m.to : z; };
  const after = levels.map(at);
  // a corner at a level goes with it; one between two levels (part way up a slope) keeps its place
  // between them, so the slope stays a plane; one beyond the lowest or highest moves with that one
  const to = (z) => {
    const k = levels.findIndex((l) => Math.abs(l - z) < LEVEL_TOL);
    if (k >= 0) return after[k];
    if (!levels.length) return z;
    if (z < levels[0]) return z + after[0] - levels[0];
    if (z > levels[levels.length - 1]) return z + after[levels.length - 1] - levels[levels.length - 1];
    const i = levels.findIndex((l, j) => l < z && levels[j + 1] > z), t = (z - levels[i]) / (levels[i + 1] - levels[i]);
    return after[i] + t * (after[i + 1] - after[i]);
  };
  if (after.some((z, i) => i && z <= after[i - 1] + 0.05)) throw new Error('A level may not pass the level next to it.');
  const zones = new Set();
  for (const t of allSurfaces(ep)) {
    const moved = t.pts.map((p) => [p[0], p[1], to(p[2])]);
    if (moved.every((p, i) => p[2] === t.pts[i][2])) continue;
    const foot0 = Math.min(...t.pts.map((p) => p[2])), foot1 = Math.min(...moved.map((p) => p[2])), head1 = Math.max(...moved.map((p) => p[2]));
    for (const [wn, w] of Object.entries(ep['FenestrationSurface:Detailed'] || {})) {
      if (w.building_surface_name !== t.name) continue;
      const wp = ptsOf(ep, w, t.zone).map((p) => [p[0], p[1], Math.min(p[2] - foot0 + foot1, head1 - 0.02)]);
      if (Math.max(...wp.map((p) => p[2])) - Math.min(...wp.map((p) => p[2])) < 0.2) { tx.remove('FenestrationSurface:Detailed', wn); continue; }
      writePts(ep, tx.get('FenestrationSurface:Detailed', wn), wp, t.zone);
    }
    writePts(ep, tx.get('BuildingSurface:Detailed', t.name), moved, t.zone);
    zones.add(t.zone);
  }
  fixZoneFigures(tx, zones);
  finish(tx, glazed);
  return true;
}

// ---------- zones and surfaces merged ----------

// Zones `others` merged into zone `keep`: their surfaces and windows become keep's (where they stand),
// the surfaces between them go (with any openings in them), and the others' own settings go with
// them - every object naming one in its zone field, and those named after it that nothing kept uses
// (its equipment and nodes, as copyZoneSettings copies them); keep's settings stay. Then matched
// again. Throws when the zones would not make one closed zone (they do not meet).
export function mergeZonesIn(tx, model, keep, others) {
  const glazed = begin(tx.epjson);
  const ep = tx.epjson, BS = 'BuildingSurface:Detailed', FS = 'FenestrationSurface:Detailed';
  others = others.filter((z) => z !== keep && ep.Zone?.[z]);
  if (!ep.Zone?.[keep] || !others.length) throw new Error('Pick the zone to keep, then the zones to merge with it.');
  for (const z of others) {
    for (const [n, o] of Object.entries(ep[BS] || {})) {
      if (o.zone_name !== z) continue;
      const P = ptsOf(ep, o, z), wins = Object.entries(ep[FS] || {}).filter(([, w]) => w.building_surface_name === n).map(([wn, w]) => [wn, ptsOf(ep, w, z)]);
      const s = tx.get(BS, n);
      s.zone_name = keep;
      writePts(ep, s, P, keep);
      for (const [wn, W] of wins) writePts(ep, tx.get(FS, wn), W, keep);
    }
  }
  // the surfaces between them: pairs now both keep's
  const between = Object.entries(ep[BS] || {}).filter(([, o]) => o.zone_name === keep && o.outside_boundary_condition === 'Surface' && ep[BS][o.outside_boundary_condition_object]?.zone_name === keep).map(([n]) => n);
  if (!between.length) throw new Error(`${others.join(', ')} ${others.length > 1 ? 'share' : 'shares'} no wall, floor or ceiling with ${keep}: only zones that meet are merged.`);
  for (const n of between) {
    for (const [wn, w] of Object.entries(ep[FS] || {})) if (w.building_surface_name === n) tx.remove(FS, wn);
    tx.remove(BS, n);
  }
  // the others' settings
  for (const z of others) {
    const longer = Object.keys(ep.Zone || {}).filter((x) => x !== z && x.includes(z));
    const mentions = (x) => typeof x === 'string' && x.includes(z) && !longer.some((y) => x.includes(y));
    const own = [], named = [];
    for (const type of Object.keys(ep)) {
      if (type === BS || type === FS) continue;
      for (const [n, o] of Object.entries(ep[type] || {})) {
        if (!o || typeof o !== 'object') continue;
        if ((type === 'Zone' && n === z) || zoneField(o) === z) own.push([type, n]);
        else if (type !== 'Zone' && mentions(n)) named.push([type, n]);
      }
    }
    // a setting named after it but used by something staying (a schedule keep's loads share) stays
    const going = new Set([...own, ...named].map(([t, n]) => `${t}|${n}`)), used = new Set();
    const strings = (x) => { if (typeof x === 'string') used.add(x); else if (Array.isArray(x)) x.forEach(strings); else if (x && typeof x === 'object') Object.values(x).forEach(strings); };
    for (const type of Object.keys(ep)) for (const [n, o] of Object.entries(ep[type] || {})) if (!going.has(`${type}|${n}`)) strings(o);
    for (const [t, n] of own) tx.remove(t, n);
    for (const [t, n] of named) if (!used.has(n)) tx.remove(t, n);
    for (const [n, o] of Object.entries(ep.ZoneList || {})) if (Array.isArray(o.zones) && o.zones.some((x) => x.zone_name === z)) tx.get('ZoneList', n).zones = o.zones.filter((x) => x.zone_name !== z);
  }
  fixZoneFigures(tx, [keep]);
  finish(tx, glazed);
  return between.length;
}

// Surfaces `names` of one zone, lying in one plane and facing one way, made one: their outline joined,
// the largest's name and settings kept, the others' windows moved onto it; then matched again. Throws
// when they are not so, when they do not make one piece, or when matching cuts them apart again (they
// face different zones, or the outside and a zone).
export function mergeSurfacesIn(tx, model, names) {
  const glazed = begin(tx.epjson);
  const ep = tx.epjson, list = allSurfaces(ep), group = names.map((n) => list.find((s) => s.name === n)).filter(Boolean);
  if (group.length < 2) throw new Error('Pick two surfaces or more.');
  const t = group[0];
  if (group.some((x) => x.zone !== t.zone)) throw new Error('Only surfaces of one zone are merged.');
  if (group.some((x) => dot(x.n, t.n) < 1 - 1e-3 || x.pts.some((p) => Math.abs(dot(t.n, p) - t.d) > TOL))) throw new Error('Only surfaces in one plane, facing the same way, are merged.');
  const A = axesOf(t.n), area = (x) => Math.abs(ringArea(x.pts.map((p) => to2(A, p))));
  const u = noHoles(pc.union(...group.map((x) => [x.pts.map((p) => to2(A, p)).concat([to2(A, x.pts[0])])])));
  if (u.length !== 1) throw new Error('Only surfaces that meet along an edge are merged.');
  const keep = [...group].sort((a, b) => area(b) - area(a))[0];
  let R = openRing(u[0][0]);
  if (ringArea(R) < 0) R = R.reverse();
  writePts(ep, tx.get('BuildingSurface:Detailed', keep.name), lift(R, keep, group, A), keep.zone);
  for (const x of group) {
    if (x === keep) continue;
    for (const [wn, w] of Object.entries(ep['FenestrationSurface:Detailed'] || {})) if (w.building_surface_name === x.name) tx.get('FenestrationSurface:Detailed', wn).building_surface_name = keep.name;
    tx.remove('BuildingSurface:Detailed', x.name);
  }
  finish(tx, glazed);
  const inPlane = (s) => s.zone === t.zone && dot(s.n, t.n) > 1 - 1e-3 && s.pts.every((p) => Math.abs(dot(t.n, p) - t.d) < TOL);
  const before = list.filter(inPlane).length, after = allSurfaces(ep).filter(inPlane).length;
  if (after >= before) throw new Error('Those surfaces face different zones (or one the outside), so matching keeps them apart.');
  return true;
}
