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
// z0, z1, opts) ; rematch(tx)

import pc from 'polygon-clipping';
import { toBuilding, fromBuilding, verticesOf, unitNormal } from './geometry.js';

const TOL = 0.01; // m: corners this close are one; planes this close are one
const LEVEL_TOL = 0.05; // m: heights this close are one level
const MIN_AREA = 0.01; // m2: a piece smaller than this is left out

// ---------- levels ----------

// The heights the zones' corners stand at, each a level (within 5 cm): floors, ceilings, and the foot
// and head of every slope. [{ name, z }] from the lowest.
export function detectLevels(model) {
  const zs = [];
  for (const s of Object.values(model.surfaces || {})) if (s.zone) for (const p of s.vertices) zs.push(p[2]);
  zs.sort((a, b) => a - b);
  const out = [];
  for (const z of zs) {
    const last = out[out.length - 1];
    if (last && z - last.hi <= LEVEL_TOL) { last.hi = z; last.sum += z; last.n++; } else out.push({ lo: z, hi: z, sum: z, n: 1 });
  }
  return out.map((c, i) => ({ name: `Level ${i + 1}`, z: +(c.sum / c.n).toFixed(3) }));
}

// ---------- the epJSON's geometry, in building coordinates ----------

const relativeOf = (ep) => String(Object.values(ep.GlobalGeometryRules || {})[0]?.coordinate_system || 'Relative').toLowerCase() === 'relative';
const zoneOf = (ep, name) => ep.Zone?.[name] || {};
function ptsOf(ep, o, zone) { const p = verticesOf(o); return relativeOf(ep) ? toBuilding(p, zoneOf(ep, zone)) : p; }
function writePts(ep, o, pts, zone) {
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
// The surfaces grouped by plane (either way it faces): [[s, ...], ...]
function byPlane(list) {
  const key = (n) => { const s = Math.sign(n[2]) || Math.sign(n[1]) || Math.sign(n[0]); return n.map((x) => Math.round(x * s * 1000)).join(','); };
  const groups = new Map();
  for (const s of list) {
    const k = key(s.n), sg = Math.sign(s.n[2]) || Math.sign(s.n[1]) || Math.sign(s.n[0]);
    s.canon = s.n.map((x) => x * sg); s.off = s.d * sg; s.facing = sg;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(s);
  }
  const out = [];
  for (const g of groups.values()) {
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
        writePts(ep, o, R.map((q) => to3(A, D, q)), s.zone);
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

// ---------- push and pull ----------

// The wall `name` pushed: its plane, and the zones moving with it - its own, and every zone sharing a
// wall in that plane with one moving (so a wall shared with a shaft rising past it moves the shaft's
// whole wall, and what shares that wall above). Every corner of those zones on the plane moves.
function faceOf(list, name) {
  const s = list.find((x) => x.name === name);
  if (!s || Math.abs(s.n[2]) > 0.05) return null;
  const inPlane = (t) => Math.abs(Math.abs(dot(t.n, s.n)) - 1) < 1e-3 && Math.abs(dot(t.n, s.n) * t.d - s.d) < TOL;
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
// of the zones moving with it (faceOf) that lies on its plane moved in plan, each at its own height -
// so their floors, ceilings, the walls meeting it and a roof sloping from it follow; then matched
// again. Throws when a surface would fold over (moved too far).
export function pushSurface(tx, model, name, d) {
  const ep = tx.epjson, list = allSurfaces(ep), f = faceOf(list, name);
  if (!f) throw new Error('Only walls are pushed and pulled; floors and roofs move with their level.');
  if (Math.abs(d) < 1e-6) return false;
  const n = f.s.n, mv = [n[0] * d, n[1] * d, 0], onPlane = (p) => Math.abs(dot(n, p) - f.s.d) < TOL;
  for (const t of list) {
    if (!f.zones.has(t.zone)) continue;
    const moved = t.pts.map((p) => (onPlane(p) ? [p[0] + mv[0], p[1] + mv[1], p[2]] : p));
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
  rematch(tx);
  return true;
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

// The zone settings a new zone takes from another (its loads, outdoor air, infiltration, openings): the
// objects naming that zone in a zone field, but its own equipment's (nodes and systems, which name it
// in several places) left out.
const COPY_TYPES = ['People', 'Lights', 'ElectricEquipment', 'ZoneInfiltration:DesignFlowRate', 'ZoneVentilation:WindandStackOpenArea', 'ZoneVentilation:DesignFlowRate'];
const zoneField = (o) => o && (o.zone_or_zonelist_or_space_or_spacelist_name ?? o.zone_or_space_name ?? o.zone_or_zonelist_name ?? o.zone_name);

// A zone drawn on an imported model: plate (plan corners, building coordinates, anticlockwise from
// above) from height z0 to z1, its walls, floor and roof the model's usual assemblies, its settings a
// copy of `template`'s; then the zones matched again, so the walls it stands against are split and
// shared. Returns its name.
export function addZoneTo(tx, model, plate, z0, z1, { name = null, template = null } = {}) {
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
  if (t) {
    for (const type of COPY_TYPES) for (const [n, o] of Object.entries(ep[type] || {})) {
      if (zoneField(o) !== template) continue;
      const copy = structuredClone(o);
      for (const k of Object.keys(copy)) if (copy[k] === template) copy[k] = Z;
      Object.assign(tx.get(type, freeName(ep, n.includes(template) ? n.replace(template, Z) : `${n} ${Z}`), true), copy);
    }
  }
  rematch(tx);
  return Z;
}
