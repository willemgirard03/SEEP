// A Rhino .3dm model read for the tool, by McNeel's rhino3dm (passed in: the page loads it from its CDN).
// Nothing is read from layers: what an object is comes from its geometry.
//  - a closed polysurface (or a closed extrusion) is a room: its faces, each an outline (and any holes)
//    of its corners in order, turned so they agree along every shared edge and face outward (by the
//    sign of the volume they enclose);
//  - any other surface or open polysurface gives loose surfaces, one per face (fromrooms.js decides
//    what each is: a window, a door, an interior wall, or nothing);
//  - meshes, curves and the rest are passed over and listed.
// Coordinates come out in metres, whatever the model's units. Curved edges are followed by points.

const UNITS = { Microns: 1e-6, Millimeters: 0.001, Centimeters: 0.01, Decimeters: 0.1, Meters: 1, Kilometers: 1000, Inches: 0.0254, Feet: 0.3048, Yards: 0.9144, Miles: 1609.344, None: 1 };
const CURVE_STEPS = 8;

// { unit, rooms: [{ name, faces: [{ outer, holes }] }], sheets: [{ name, outer }], skipped: [names] }
export function read3dm(rhino, bytes) {
  const doc = rhino.File3dm.fromByteArray(bytes);
  if (!doc) throw new Error('That file could not be read as a Rhino model.');
  const u = doc.settings().modelUnitSystem;
  const unit = Object.keys(UNITS).find((k) => rhino.UnitSystem[k] !== undefined && (rhino.UnitSystem[k] === u || rhino.UnitSystem[k]?.value === u?.value)) || 'Meters';
  const s = UNITS[unit];
  const rooms = [], sheets = [], skipped = [], objs = doc.objects();
  for (let i = 0; i < objs.count; i++) {
    const o = objs.get(i), g = o.geometry(), name = o.attributes()?.name || '';
    let brep = null;
    if (g instanceof rhino.Brep) brep = g;
    else if (rhino.Extrusion && g instanceof rhino.Extrusion) brep = g.toBrep(true);
    else if (g instanceof rhino.Surface) brep = rhino.Brep.createFromSurface(g);
    if (!brep) { skipped.push(name || g?.constructor?.name || 'object'); continue; }
    const faces = facesOf(rhino, brep, s);
    if (brep.isSolid) rooms.push({ name, faces: outward(faces) });
    else for (const f of faces) sheets.push({ name, outer: f.outer });
  }
  doc.delete?.();
  return { unit, rooms, sheets, skipped };
}

// each face's loops as rings of corners (curved edges followed by points), its outer loop first
function facesOf(rhino, brep, s) {
  const F = brep.faces(), V = brep.vertices(), E = brep.edges(), out = [];
  const at = (i) => V.get(i).location.map((x) => x * s);
  const isOuter = (L) => L.loopType === rhino.BrepLoopType?.Outer || L.loopType?.value === rhino.BrepLoopType?.Outer?.value;
  for (let i = 0; i < F.count; i++) {
    const f = F.get(i), loops = f.loops, rings = [];
    let outerIndex = 0;
    for (let j = 0; j < loops.count; j++) {
      const L = loops.get(j), T = L.trims, pts = [];
      if (isOuter(L)) outerIndex = j;
      for (let k = 0; k < T.count; k++) {
        const t = T.get(k);
        if (t.startVertexIndex < 0) continue;
        pts.push(at(t.startVertexIndex));
        const e = t.edgeIndex >= 0 ? E.get(t.edgeIndex) : null;
        if (e && typeof e.isLinear === 'function' && !e.isLinear()) {
          const [d0, d1] = e.domain;
          for (let q = 1; q < CURVE_STEPS; q++) { const r = q / CURVE_STEPS, u = t.isReversed ? d1 - (d1 - d0) * r : d0 + (d1 - d0) * r; pts.push(e.pointAt(u).map((x) => x * s)); }
        }
      }
      const ring = pts.filter((p, n) => { const q = pts[(n + 1) % pts.length]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1e-7; });
      if (ring.length >= 3) rings.push({ j, ring });
    }
    const outer = rings.find((r) => r.j === outerIndex) || rings[0];
    if (outer) out.push({ outer: outer.ring, holes: rings.filter((r) => r !== outer).map((r) => r.ring) });
  }
  return out;
}

// A closed set of faces turned to agree along each shared edge (neighbours run it opposite ways), then
// all turned outward: the volume they enclose positive.
const key = (p) => p.map((x) => Math.round(x * 1e5)).join(',');
const flip = (f) => ({ outer: [...f.outer].reverse(), holes: f.holes.map((h) => [...h].reverse()) });
export function outward(faces) {
  const list = faces.map((f) => ({ ...f })), edges = new Map();
  list.forEach((f, i) => [f.outer, ...f.holes].forEach((R) => R.forEach((p, k) => { const a = key(p), b = key(R[(k + 1) % R.length]), e = a < b ? `${a}|${b}` : `${b}|${a}`; if (!edges.has(e)) edges.set(e, []); edges.get(e).push({ i, fwd: a < b }); })));
  const done = new Set();
  for (let start = 0; start < list.length; start++) {
    if (done.has(start)) continue;
    done.add(start);
    const todo = [start];
    while (todo.length) {
      const i = todo.pop();
      for (const uses of edges.values()) {
        const me = uses.find((x) => x.i === i);
        if (!me) continue;
        for (const o of uses) {
          if (o.i === i || done.has(o.i)) continue;
          // the neighbour runs the edge the same way: it is turned the other way round
          if (o.fwd === me.fwd) { list[o.i] = flip(list[o.i]); for (const u2 of edges.values()) for (const x of u2) if (x.i === o.i) x.fwd = !x.fwd; }
          done.add(o.i); todo.push(o.i);
        }
      }
    }
  }
  const vol = list.reduce((t, f) => t + [f.outer, ...f.holes].reduce((v, R) => { let a = 0; for (let k = 1; k + 1 < R.length; k++) { const p = R[0], q = R[k], r = R[k + 1]; a += p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0]); } return v + a / 6; }, 0), 0);
  return vol < 0 ? list.map(flip) : list;
}
