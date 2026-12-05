// Draw wall's snapping, for any lines in a plan (the plan's own axes, m): used by Draw wall
// (modeltools.js wallSnap) and the People tool's boundary lines (occtools.js).
//
// snapTo(segs, raw, shift, start, d, opts) -> { p, kind, refs? }
//  segs: the lines to snap to ([[a, b]]); raw: the point under the pointer; shift: Shift held; start:
//  where the line being drawn starts (or null); d(p, q): two points' distance in pixels on the sheet.
//  - With Shift and a start: held to 45° steps from the start, onto a line it crosses near the pointer
//    ('cross'), else in line with a line's end across the plan's x or y ('align'), else 'angle'.
//  - Else the nearest of: a line's end ('end', 10 px), its middle ('mid', 10 px), square onto it from
//    the start ('perp', 10 px), on it ('on', 8 px), in that order of preference.
//  - Else in line with a line's end (or the start) across x or y, or both ('align', 8 px).
//  - Else the pointer itself (kind null).
//  opts.axes: the directions "across x or y" and Shift's steps are taken along ([u, v], unit; the
//  plan's right and up as drawn, so they follow the north it shows; default the model's x and y);
//  opts.alignTo: the points lined up with (default every line's ends; the start always).

const foot = (p, [a, b]) => { const ab = [b[0] - a[0], b[1] - a[1]], l2 = ab[0] ** 2 + ab[1] ** 2 || 1, t = ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / l2; return [t, [a[0] + ab[0] * t, a[1] + ab[1] * t]]; };

export function snapTo(segs, raw, shift, start, d, opts = {}) {
  const [ax, ay] = opts.axes || [[1, 0], [0, 1]], A = [ax, ay], dot = (p, a) => p[0] * a[0] + p[1] * a[1];
  const at = (s, t) => [ax[0] * s + ay[0] * t, ax[1] * s + ay[1] * t]; // a point from its distances along the axes
  if (shift && start) {
    const base = Math.atan2(ax[1], ax[0]), ang = base + Math.round((Math.atan2(raw[1] - start[1], raw[0] - start[0]) - base) / (Math.PI / 4)) * (Math.PI / 4), u = [Math.cos(ang), Math.sin(ang)];
    const t = (raw[0] - start[0]) * u[0] + (raw[1] - start[1]) * u[1];
    let p = [start[0] + u[0] * t, start[1] + u[1] * t], kind = 'angle';
    // where that line crosses a wall near the pointer
    for (const [a, b] of segs) {
      const r = [b[0] - a[0], b[1] - a[1]], den = u[0] * r[1] - u[1] * r[0];
      if (Math.abs(den) < 1e-9) continue;
      const s2 = ((a[0] - start[0]) * r[1] - (a[1] - start[1]) * r[0]) / den, w = ((a[0] - start[0]) * u[1] - (a[1] - start[1]) * u[0]) / den;
      if (w < 0 || w > 1 || s2 <= 0) continue;
      const q = [start[0] + u[0] * s2, start[1] + u[1] * s2];
      if (d(q, p) < 10) { p = q; kind = 'cross'; break; }
    }
    // else in line with a wall's end across x or y of the plan, along the held angle
    if (kind === 'angle') {
      let best = null;
      for (const q of opts.alignTo || segs.flatMap(([a, b]) => [a, b])) {
        for (const a of A) {
          const ua = dot(u, a);
          if (Math.abs(ua) < 1e-6) continue;
          const t2 = (dot(q, a) - dot(start, a)) / ua, c = [start[0] + u[0] * t2, start[1] + u[1] * t2], dd = d(c, p);
          if (t2 > 0 && dd < 8 && (!best || dd < best.dd)) best = { c, q, dd };
        }
      }
      if (best) return { p: best.c, kind: 'align', refs: [best.q] };
    }
    return { p, kind };
  }
  let best = null;
  const offer = (p, kind, px, rank) => { const dd = d(p, raw); if (dd < px && (!best || rank < best.rank || (rank === best.rank && dd < best.dd))) best = { p, kind, rank, dd }; };
  for (const [a, b] of segs) {
    offer(a, 'end', 10, 0); offer(b, 'end', 10, 0);
    offer([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 'mid', 10, 1);
    if (start) { const [t, q] = foot(start, [a, b]); if (t > 0 && t < 1 && d(q, start) > 4) offer(q, 'perp', 10, 2); }
    const [t, q] = foot(raw, [a, b]);
    if (t >= 0 && t <= 1) offer(q, 'on', 8, 3);
  }
  if (best) return { p: best.p, kind: best.kind };
  // in line with a wall's end (across x or y of the plan, or both): the pointer tracks along it
  const ends = [...(opts.alignTo || segs.flatMap(([a, b]) => [a, b]))];
  if (start) ends.push(start);
  let bx = null, by = null;
  const rs = dot(raw, ax), rt = dot(raw, ay);
  for (const q of ends) {
    const dx = d(at(dot(q, ax), rt), raw), dy = d(at(rs, dot(q, ay)), raw);
    if (dx < 8 && (!bx || dx < bx.dd)) bx = { q, dd: dx };
    if (dy < 8 && (!by || dy < by.dd)) by = { q, dd: dy };
  }
  if (bx || by) return { p: at(bx ? dot(bx.q, ax) : rs, by ? dot(by.q, ay) : rt), kind: 'align', refs: [bx?.q, by?.q].filter(Boolean) };
  return { p: raw, kind: null };
}
