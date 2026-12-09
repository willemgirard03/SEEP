// The People and Light tools' drawing in a plan (a draft; PLAN.md, Designing with people, sections 2
// and 5), added to the modelling tools (modeltools.js). Everything is drawn along the plan's own right
// and up, so with world north up a box runs north-south, with building north up along the building.
//
// People: the boundary people are scattered in, by the shape asked (crowdMode()):
//  - Rectangle: click a corner, then the opposite corner (or press and drag); Shift: a square.
//  - Ellipse: the same for its bounding box; Shift: a circle.
//  - 3 point (Rectangle, Ellipse): a corner, the next corner (its first side, at any angle), then a
//    point on the far side for its width. With Centre: the middle, the middle of a side, the width.
//  - Snap (crowdMode().snap): every click and drag snaps as Draw wall's do (snap.js) to the walls and
//    the lines drawn; off, the pointer itself (Shift still holds 45° steps from the last click).
//  - Lines: click its corners; with Chain on each click goes on from the last (the first corner again
//    closes that loop, and another can be drawn: a loop inside one is a hole); with Chain off each two
//    clicks are a line.
//  - Pick walls: the wall under the pointer lit; a click puts a line on it (again: takes it off). Tab
//    offers more for the click: the wall's run (walls in line with it through any junction, and around
//    a corner where no other wall meets: an L is followed, a T stops it), then the walls of the zone on
//    the pointer's side, then the wall alone again.
//  - Delete takes off the line under the pointer. Edit boundary (a crowd's pop-up) opens the tool with
//    the crowd's own lines (crowdLine.editing: its id), selecting them (crowdLine.select), and Enter
//    makes its boundary again: a click selects a line (Shift: adds or takes away), a selected line
//    dragged is pushed or pulled square to itself (the lines meeting its ends stretch with it),
//    clicked it takes a typed distance (out from the area positive), and Delete takes the selected
//    lines off. Lines or Pick walls draw; Esc there turns back to selecting, and Esc selecting leaves
//    the boundary as it was. Throughout, the crowd or array is previewed as the lines would leave it.
//    Ctrl+Z and Ctrl+Y (Ctrl+Shift+Z) undo and redo the changes to its lines while it is edited
//    (crowdLine.hist: each state after a change; boundHist), not the model's.
//    Selecting, no drawing shape is on and the pointer is a hand; a gumball at the boundary's middle
//    moves the whole boundary (its arrows along the plan's right and up, its square anywhere, 50 mm
//    steps) or turns it (its arc, 5° steps, Shift 15°); an arrow or the arc clicked takes a typed figure.
//    An array laid in it follows it when Enter makes the boundary again (its box is the boundary's extent).
//    Trim/Extend (Corner, Extend) and Align (the Modify tools) work on its lines too (crowdLine.op):
//    Corner: two lines, each trimmed or extended to where they meet (the part clicked kept); Extend:
//    the line (or wall) to reach, then the line to extend or trim to it; Align: the line or wall to
//    align to, then a parallel line moved onto it (the lines meeting its ends stretching). Esc ends it.
//  - Zone: a click on a zone takes it (again: lets it go); Enter makes the boundary its floor's outline
//    (the zones taken joined, holes kept).
//  Light and Furniture draw a boundary the same ways (boundaryOn()), and onCrowd hands it to the page,
//  which lays the array in it; or, with One (arrayMode() 'one'), a click places one alone. Draw zone (an
//  imported model's, tool 'room') draws its outline the same ways (Rectangle, Lines, Pick walls), and
//  onDrawZone makes each loop a zone (boundaryDone; a loop with a hole refused).
//  Lines and picked walls go together, in any order, and Enter makes the boundary of the area they
//  enclose (regionOf: lines across it or left hanging change nothing). Backspace takes back the last
//  line, Esc all of them. Ends snap as Draw wall's do (snap.js): to the walls' and the lines' ends and
//  middles, square onto a wall from the line's start, onto a wall, in line with an end; Shift holds
//  45° steps from the start.
//  - Centre on (Rectangle, Ellipse): two clicks, the middle and then a corner (Shift: a square, or a
//    circle through the second click). Clicks so far: crowdClick { level, pts }.
// onCrowd({ shape, level }) in the plan's own axes (a massing's, before its turn); wallEdges(level): the
// rooms' walls on a level as [a, b] lines in those axes.
// Light and Furniture with One: a click places one (onLight({ box, level }), its box empty); the preset
// placed is the library's, named by placeName(cat).
// While a box or boundary is drawn, what it would place is drawn in it as it goes, and counted: the
// array's members at the preset's spacing (arrayPreview: in red where it would overlap another), or the
// people scattered (crowdPreview), so its size can be judged by what it holds.

import { label, floorGumball, handlesOn, setHandlesOn } from './handles.js';
import { snapTo } from './snap.js';
import { outline, regionOf, insidePoly, seatsOf, shapeArea } from '../src/model/occupancy.js';

const COL = '#C65D3B', LCOL = '#B8860B', FCOL = '#4A4A4A', PCOL = '#1FA39C', PEDGE = '#10302D'; // PCOL: people themselves
const fillPath = (loops, P) => `<path d="${loops.map((L) => 'M' + L.map((q) => P(q).map((v) => v.toFixed(1)).join(',')).join('L') + 'Z').join('')}" fill="${COL}" fill-opacity="0.1" fill-rule="evenodd" stroke="none"/>`;
const pl = (pts, closed, o) => `<${closed ? 'polygon' : 'polyline'} points="${pts.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="${closed ? COL : 'none'}" fill-opacity="0.07" ${o}/>`;

export const OccTools = {
  // the plan's right and up in its own axes
  axesNow() { return this.ctx?.axes?.() || [[1, 0], [0, 1]]; },
  // a box from a to b along the plan's right and up: { c, u, hw, hh } (square with Shift)
  boxOf(a, b, square) {
    const [u, v] = this.axesNow(), d = [b[0] - a[0], b[1] - a[1]];
    let du = d[0] * u[0] + d[1] * u[1], dv = d[0] * v[0] + d[1] * v[1];
    if (square) { const s = Math.max(Math.abs(du), Math.abs(dv)); du = Math.sign(du || 1) * s; dv = Math.sign(dv || 1) * s; }
    return { c: [a[0] + (du * u[0] + dv * v[0]) / 2, a[1] + (du * u[1] + dv * v[1]) / 2], u: [...u], hw: Math.abs(du) / 2, hh: Math.abs(dv) / 2 };
  },
  // the point a boundary line's end takes, snapped as Draw wall's (snap.js) to the walls and the lines
  // gathered (ends, middles, square onto, on), and in line with what is drawn along the plan's axes;
  // start: the line's start. { p, kind }
  // a click or drag's point: snapped (lineSnap) with Snap on, else the pointer (Shift: 45° steps from start)
  boundSnap(e, start = null) {
    if (this.crowdMode?.().snap !== false) return this.lineSnap(e, start);
    let p = this.ctx.pointAt(e);
    if (e.shiftKey && start) { const u = this.axesNow()[0], base = Math.atan2(u[1], u[0]), a = base + Math.round((Math.atan2(p[1] - start[1], p[0] - start[0]) - base) / (Math.PI / 4)) * (Math.PI / 4), r = Math.hypot(p[0] - start[0], p[1] - start[1]); p = [start[0] + Math.cos(a) * r, start[1] + Math.sin(a) * r]; }
    return { p, kind: null };
  },
  // A rectangle or ellipse from its clicks P and the point q now (see the header); null while only a
  // 3 point's first corner is down.
  shapeFromClicks(P, q, mode, shift) {
    const kind = mode.shape === 'ellipse' ? 'ellipse' : 'rect';
    if (!mode.three) return mode.centre ? this.fromCentre(P[0], q, mode.shape, shift) : { kind, ...this.boxOf(P[0], q, shift) };
    if (P.length < 2) return null;
    const [a, b] = P, d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(d[0], d[1]);
    if (L < 1e-6) return null;
    const u = [d[0] / L, d[1] / L], v = [-u[1], u[0]], w = (q[0] - a[0]) * v[0] + (q[1] - a[1]) * v[1];
    if (mode.centre) return { kind, c: [...a], u, hw: L, hh: Math.abs(w) };
    return { kind, c: [a[0] + (u[0] * L) / 2 + (v[0] * w) / 2, a[1] + (u[1] * L) / 2 + (v[1] * w) / 2], u, hw: L / 2, hh: Math.abs(w) / 2 };
  },
  lineSnap(e, start) {
    const c = this.crowdLine, segs = [...this.wallsNow(), ...(c?.segs || [])];
    for (let i = 1; i < (c?.pts.length || 0); i++) segs.push([c.pts[i - 1], c.pts[i]]);
    if (c?.pts.length === 1) segs.push([c.pts[0], c.pts[0]]);
    if (c?.open) segs.push([c.open, c.open]);
    const d = (p, q) => { const a = this.P(p), b = this.P(q); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    // lined up only with what is drawn (not every wall end), along the plan's right and up as shown
    const own = [...(c?.pts || []), ...(c?.segs || []).flat(), ...(this.crowdClick?.pts || [])];
    const r = snapTo(segs, this.ctx.pointAt(e), e.shiftKey, start, d, { axes: this.axesNow(), alignTo: own });
    return { p: [...r.p], kind: r.kind };
  },
  // the rooms' walls on the plan's level, and the one under the pointer
  wallsNow() { const L = this.ctx?.level?.(); return Number.isInteger(L) ? this.wallEdges?.(L) || [] : []; },
  wallAt(e) {
    const [x, y] = this.px(e);
    let best = null;
    for (const w of this.wallsNow()) {
      const a = this.P(w[0]), b = this.P(w[1]), r = [b[0] - a[0], b[1] - a[1]], L2 = r[0] * r[0] + r[1] * r[1] || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * r[0] + (y - a[1]) * r[1]) / L2)), d = Math.hypot(a[0] + t * r[0] - x, a[1] + t * r[1] - y);
      if (d < 8 && (!best || d < best.d)) best = { w, d };
    }
    return best?.w || null;
  },
  // A wall's run: on from each end through walls in line with it (a wall meeting there or not), and
  // around a corner where exactly one other wall meets it and none passes through.
  wallRun(w) {
    const walls = this.wallsNow(), tol = 0.05, near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < tol;
    const unit = (a, b) => { const d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(d[0], d[1]) || 1; return [d[0] / L, d[1] / L]; };
    const passes = (p, s) => { const r = [s[1][0] - s[0][0], s[1][1] - s[0][1]], L2 = r[0] * r[0] + r[1] * r[1], t = ((p[0] - s[0][0]) * r[0] + (p[1] - s[0][1]) * r[1]) / L2, m = tol / Math.sqrt(L2); return t > m && t < 1 - m && Math.hypot(s[0][0] + t * r[0] - p[0], s[0][1] + t * r[1] - p[1]) < tol; };
    const used = new Set([w]), out = [w];
    for (const from of [0, 1]) {
      let cur = w, end = from;
      for (let guard = 0; guard < walls.length; guard++) {
        const p = cur[end], out0 = unit(cur[1 - end], p);
        const meet = walls.filter((s) => s !== cur && (near(s[0], p) || near(s[1], p)));
        const away = (s) => unit(p, near(s[0], p) ? s[1] : s[0]);
        let next = meet.find((s) => { const d = away(s); return d[0] * out0[0] + d[1] * out0[1] > 0.999; });
        if (!next && meet.length === 1 && !walls.some((s) => s !== cur && s !== meet[0] && passes(p, s))) next = meet[0];
        if (!next || used.has(next)) break;
        used.add(next); out.push(next);
        end = near(next[0], p) ? 1 : 0; cur = next;
      }
    }
    return out;
  },
  // What a click in Pick walls takes: the wall under the pointer, or what Tab offered for it.
  pickSet(e) {
    const w = this.wallAt(e);
    if (!w) { this.pickTab = null; return { w: null, set: [], n: 0 }; }
    const t = this.pickTab && this.sameSeg(this.pickTab.w, w) ? this.pickTab : (this.pickTab = { w, n: 0 });
    if (t.n === 1) return { w, set: this.wallRun(w), n: 1 };
    if (t.n === 2) {
      const L = this.ctx?.level?.(), zn = this.zoneAt?.(L, this.ctx.pointAt(e));
      const set = zn ? this.wallsNow().filter((s) => s.zones?.includes(zn)) : [];
      if (set.length) return { w, set, n: 2, zone: zn };
    }
    return { w, set: [w], n: 0 };
  },
  // the gathered line under the pointer (8 px)
  lineAt(e, c) {
    const [x, y] = this.px(e);
    let best = -1, bd = 8;
    (c?.segs || []).forEach((s, k) => {
      const a = this.P(s[0]), b = this.P(s[1]), r = [b[0] - a[0], b[1] - a[1]], L2 = r[0] * r[0] + r[1] * r[1] || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * r[0] + (y - a[1]) * r[1]) / L2)), d = Math.hypot(a[0] + t * r[0] - x, a[1] + t * r[1] - y);
      if (d < bd) { bd = d; best = k; }
    });
    return best;
  },
  // the lines being gathered for a boundary on level L (kept across Lines and Pick walls)
  crowdLines(L) { return this.crowdLine && this.crowdLine.level === L ? this.crowdLine : (this.crowdLine = { level: L, pts: [], segs: [], open: null }); },
  sameSeg(s, w) {
    const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
    return (near(s[0], w[0]) && near(s[1], w[1])) || (near(s[0], w[1]) && near(s[1], w[0]));
  },

  // Edit boundary, selecting: a line clicked (selected; Shift: toggled), or a selected one pressed and
  // dragged square to itself (its ends' lines stretching), or clicked again (a distance typed).
  crowdSelectPress(e) {
    const c = this.crowdLine;
    if (this.boundGumPress(e, c)) return;
    const k = this.lineAt(e, c);
    c.sel ||= [];
    if (k < 0) { if (!e.shiftKey) c.sel = []; this.preview(e); return; }
    if (e.shiftKey) { c.sel = c.sel.includes(k) ? c.sel.filter((i) => i !== k) : [...c.sel, k]; this.preview(e); return; }
    const was = c.sel.includes(k);
    if (!was) c.sel = [k];
    const s = c.segs[k], d = [s[1][0] - s[0][0], s[1][1] - s[0][1]], len = Math.hypot(d[0], d[1]) || 1;
    let n = [-d[1] / len, d[0] / len];
    // out from the area is positive
    const loops = regionOf(c.segs), mid = [(s[0][0] + s[1][0]) / 2 + n[0] * 0.05, (s[0][1] + s[1][1]) / 2 + n[1] * 0.05];
    if (loops && loops.reduce((m, P) => m + (insidePoly(P, mid) ? 1 : 0), 0) % 2) n = [-n[0], -n[1]];
    const segs0 = c.segs.map((x) => x.map((p) => [...p])), ends = c.sel.flatMap((i) => segs0[i]), q0 = this.ctx.pointAt(e), x0 = e.clientX, y0 = e.clientY;
    const shift = (t) => {
      const m = [n[0] * t, n[1] * t], at = (p) => ends.some((r) => Math.hypot(r[0] - p[0], r[1] - p[1]) < 1e-6);
      c.segs = segs0.map((x) => x.map((p) => (at(p) ? [p[0] + m[0], p[1] + m[1]] : [...p])));
    };
    let moved = false;
    const move = (ev) => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
      moved = true;
      const q = this.ctx.pointAt(ev), t = Math.round((((q[0] - q0[0]) * n[0] + (q[1] - q0[1]) * n[1])) / 0.05) * 0.05;
      shift(t);
      c.push = { k, t };
      this.preview(ev);
    };
    const up = (ev) => {
      removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true);
      c.push = null;
      // a selected line clicked: the distance typed
      if (!moved && was) this.askAt?.(e, 'Push or pull (mm, out from the area positive), now 0', (x) => { shift(x / 1000); this.preview(ev); });
      this.preview(ev);
    };
    addEventListener('pointermove', move, true); addEventListener('pointerup', up, true);
    this.preview(e);
  },
  // Light or Furniture drawing a boundary to lay an array in (not One: one placed alone)
  boundaryOn() { return this.tool === 'room' || ((this.tool === 'light' || this.tool === 'furniture') && this.arrayMode?.() !== 'one'); },
  // a boundary made: People's crowd, Light's or Furniture's array (onCrowd), or Draw zone's zones, each
  // loop one (a loop inside another refused: a zone has no holes)
  boundaryDone(spec) {
    if (this.tool !== 'room') { this.onCrowd?.(spec); return; }
    const sh = spec.shape, loops = sh.kind === 'region' ? sh.loops : [outline(sh)];
    if (loops.some((L, i) => loops.some((M, k) => k !== i && insidePoly(M, L[0])))) { this.onMessage('A zone has no holes: draw each zone as one loop.'); return; }
    for (const L of loops) this.onDrawZone(L.map((p) => [...p]), spec.level);
  },
  crowdPress(e) {
    const L = this.ctx?.level?.();
    if (!Number.isInteger(L)) { this.onMessage('Draw the boundary in a plan view.'); return; }
    if (this.crowdLine?.op && this.crowdLine.level === L) { this.boundOpPress(e); return; }
    if (this.crowdLine?.select && this.crowdLine.level === L) { this.crowdSelectPress(e); return; }
    const mode = this.crowdMode?.() || { shape: 'rect', chain: true };
    if (mode.shape === 'zone') {
      // a zone taken, or let go
      const zn = this.zoneAt?.(L, this.ctx.pointAt(e));
      if (!zn) { this.onMessage('Click in a zone to take it.'); return; }
      const c = this.crowdLines(L);
      c.zones ||= [];
      if (c.zones.includes(zn)) c.zones = c.zones.filter((z) => z !== zn); else c.zones.push(zn);
      this.preview(e);
      return;
    }
    if (mode.shape === 'pick') {
      const { set } = this.pickSet(e);
      if (!set.length) { this.onMessage('Click on a wall: a line goes on it.'); return; }
      // all of them on already: taken off; else the ones missing put on
      const c = this.crowdLines(L), on = (w) => c.segs.findIndex((s) => this.sameSeg(s, w));
      if (set.every((w) => on(w) >= 0)) for (const w of set) c.segs.splice(on(w), 1);
      else for (const w of set) if (on(w) < 0) c.segs.push(w.map((p) => [...p]));
      this.pickTab = null;
      this.preview(e);
      return;
    }
    if (mode.shape === 'rect' || mode.shape === 'ellipse') {
      const k = this.crowdClick?.level === L ? this.crowdClick : null, q = this.boundSnap(e, k?.pts.at(-1) ?? null).p;
      if (!k) {
        if (mode.centre || mode.three) { this.crowdClick = { level: L, pts: [q] }; this.preview(e); return; }
        // a corner: pressed and dragged, a box; clicked, the first of two clicks (dragDone)
        this.sketchStart(e);
        if (this.sketch) this.sketch.raw[0] = q;
        return;
      }
      if (mode.three && k.pts.length < 2) { k.pts.push(q); this.preview(e); return; }
      const sh = this.shapeFromClicks(k.pts, q, mode, e.shiftKey);
      this.crowdClick = null;
      if (sh && sh.hw > 0.3 && sh.hh > 0.3) this.boundaryDone({ shape: sh, level: L });
      else this.onMessage('A boundary at least 0.6 m each way.');
      this.preview(e);
      return;
    }
    if (mode.shape === 'line') {
      const c = this.crowdLines(L), q = this.boundSnap(e, mode.chain ? c.pts[c.pts.length - 1] : c.open).p;
      if (mode.chain) {
        // the first corner again: that loop closed, its lines kept
        if (c.pts.length >= 3 && Math.hypot(q[0] - c.pts[0][0], q[1] - c.pts[0][1]) < 1e-9) { this.chainOff(c, true); this.preview(e); return; }
        c.pts.push(q);
      } else if (!c.open) c.open = q;
      else { c.segs.push([c.open, q]); c.open = null; }
      this.preview(e);
      return;
    }
    this.sketchStart(e);
  },
  // a box or an ellipse from its middle c through q, along the plan's right and up (Shift: a square,
  // or a circle through q)
  fromCentre(c, q, shape, even) {
    const [u, v] = this.axesNow(), d = [q[0] - c[0], q[1] - c[1]];
    let hw = Math.abs(d[0] * u[0] + d[1] * u[1]), hh = Math.abs(d[0] * v[0] + d[1] * v[1]);
    if (even) { const r = shape === 'ellipse' ? Math.hypot(hw, hh) : Math.max(hw, hh); hw = hh = r; }
    return { kind: shape === 'ellipse' ? 'ellipse' : 'rect', c: [...c], u: [...u], hw, hh };
  },
  // a chain's corners made lines (closed: back to its first corner too)
  chainOff(c, closed) {
    const P = c.pts;
    for (let i = 1; i < P.length; i++) c.segs.push([P[i - 1], P[i]]);
    if (closed && P.length >= 3) c.segs.push([P[P.length - 1], P[0]]);
    c.pts = [];
  },
  // the area the lines enclose made the boundary (an open chain of three or more closed if nothing else is)
  crowdClose() {
    const c = this.crowdLine;
    if (!c) return false;
    // zones taken: their floors' outline
    if (c.zones?.length) {
      const loops = this.zoneLoops?.(c.level, c.zones);
      if (!loops?.length) return false;
      this.crowdLine = null;
      this.boundaryDone({ shape: { kind: 'region', loops }, level: c.level, edit: c.editing ?? null });
      return true;
    }
    const segs = [...c.segs], P = c.pts;
    for (let i = 1; i < P.length; i++) segs.push([P[i - 1], P[i]]);
    let loops = regionOf(segs);
    if (!loops && P.length >= 3) loops = regionOf([...segs, [P[P.length - 1], P[0]]]);
    if (!loops) return false;
    this.crowdLine = null;
    this.boundaryDone({ shape: { kind: 'region', loops, segs: segs.map((s) => s.map((p) => [...p])) }, level: c.level, edit: c.editing ?? null });
    return true;
  },
  // Edit boundary's own undo: the lines' state kept after each change (a drag's once, at its end)
  boundState(c) { return JSON.stringify([c.segs, c.pts, c.open, c.zones || []]); },
  boundHist() {
    const c = this.crowdLine;
    if (c?.editing == null || c.push || c.moving) return;
    c.hist ||= []; c.redo ||= [];
    const st = this.boundState(c);
    if (c.hist.at(-1) !== st) { c.hist.push(st); c.redo = []; }
  },
  boundUndo(c, redo) {
    c.hist ||= []; c.redo ||= [];
    const put = (st) => { const [segs, pts, open, zones] = JSON.parse(st); Object.assign(c, { segs, pts, open, zones, sel: [], first: null }); };
    if (!redo && c.hist.length > 1) { c.redo.push(c.hist.pop()); put(c.hist.at(-1)); }
    else if (redo && c.redo.length) { const st = c.redo.pop(); c.hist.push(st); put(st); }
    else this.onMessage(redo ? 'Nothing to redo in this boundary.' : 'Nothing to undo in this boundary (Esc leaves it as it was).');
  },
  // Enter, Backspace and Esc while lines are being drawn; true when taken
  crowdKey(e) {
    const k = e.key.toLowerCase();
    // editing a boundary: Ctrl+Z / Ctrl+Y on its lines, never the model's under it
    if (this.crowdLine?.editing != null && (e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { this.boundUndo(this.crowdLine, k === 'y' || e.shiftKey); return true; }
    if (this.crowdClick && (e.key === 'Escape' || e.key === 'Backspace')) { if (e.key === 'Backspace' && this.crowdClick.pts.length > 1) this.crowdClick.pts.pop(); else this.crowdClick = null; return true; }
    const c = this.crowdLine, mode = this.crowdMode?.() || {};
    // Pick walls: Tab offers the wall's run, then its zone's walls, then the wall alone
    if (e.key === 'Tab' && mode.shape === 'pick') {
      const w = this.last && this.wallAt(this.last);
      if (w) {
        const t = this.pickTab && this.sameSeg(this.pickTab.w, w) ? this.pickTab : (this.pickTab = { w, n: 0 });
        t.n = (t.n + 1) % 3;
        if (t.n === 2 && this.pickSet(this.last).n !== 2) t.n = 0; // outside the rooms: no zone to offer
      }
      return true;
    }
    if (c?.select && e.key === 'Delete') { const gone = new Set(c.sel || []); c.segs = c.segs.filter((_, i) => !gone.has(i)); c.sel = []; return true; }
    if (c && (e.key === 'Delete') && this.last) { const k = this.lineAt(this.last, c); if (k >= 0) c.segs.splice(k, 1); return true; }
    // Edit boundary: Esc turns from drawing to selecting; again, leaves the boundary as it was
    if (c?.op && e.key === 'Escape') { if (c.first) c.first = null; else { c.op = null; c.select = true; c.sel = []; this.onBoundSelect?.(c); } return true; }
    if (c?.editing != null && e.key === 'Escape') {
      if (!c.select) { c.select = true; c.sel = []; c.pts = []; c.open = null; this.onBoundSelect?.(c); return true; }
      this.crowdLine = null; this.stop(); return true;
    }
    if (c?.select && e.key === 'Enter') { if (!this.crowdClose()) this.onMessage('The lines do not enclose an area yet: their ends must meet.'); return true; }
    if (!c || !(c.pts.length || c.segs.length || c.open || c.zones?.length)) return false;
    if (e.key === 'Enter') { if (!this.crowdClose()) this.onMessage(c.zones?.length ? 'Those zones have no floor on this level.' : 'The lines do not enclose an area yet: their ends must meet.'); return true; }
    if (e.key === 'Backspace') { if (c.zones?.length && mode.shape === 'zone') c.zones.pop(); else if (c.open) c.open = null; else if (c.pts.length) c.pts.pop(); else c.segs.pop(); return true; }
    if (e.key === 'Escape') { this.crowdLine = null; return true; }
    return false;
  },
  // a drag (Rectangle, Ellipse; Light's array box) as it goes, and let go
  dragShape(e) {
    const s = this.sketch, arr = (this.tool === 'light' || this.tool === 'furniture') && !this.boundaryOn();
    let b = s?.raw[1];
    if (!b) return null;
    if (!arr && e && this.ctx) b = this.boundSnap(e, s.raw[0]).p;
    const mode = arr ? { shape: 'rect' } : this.crowdMode?.() || { shape: 'rect' };
    return { kind: mode.shape === 'ellipse' ? 'ellipse' : 'rect', ...this.boxOf(s.raw[0], b, !!e?.shiftKey) };
  },
  dragDone(e) {
    const s = this.sketch, sh = this.dragShape(e);
    if ((this.tool === 'light' || this.tool === 'furniture') && !this.boundaryOn()) {
      this.onLight?.({ box: { c: s.raw[0], u: this.axesNow()[0], bw: 0, bh: 0 }, level: s.level });
      return;
    }
    if (sh && sh.hw > 0.3 && sh.hh > 0.3) this.boundaryDone({ shape: sh, level: s.level });
    else if (!sh || (sh.hw < 0.3 && sh.hh < 0.3)) this.crowdClick = { level: s.level, pts: [s.raw[0]] }; // a click: the first corner
    else this.onMessage('A boundary at least 0.6 m each way.');
  },

  // What a box or boundary being drawn would hold, drawn faint, and a word for it: the array's members
  // (Light, Furniture) or the people (People), with the parent zone they would belong to lit (they are
  // kept within it). level: the plan's.
  fillOf(spec, level) {
    if (!spec || !Number.isInteger(level)) return { g: '', word: '' };
    if (this.tool === 'room') return { g: '', word: spec.shape ? `${shapeArea(spec.shape).toFixed(1)} m²` : '' };
    if (this.tool === 'crowd') {
      const r = this.crowdPreview?.(spec.shape, level);
      if (!r) return { g: '', word: '' };
      const g = this.parentLit(r.zoneLoops) + r.pts.map((q) => { const s = this.P(q); return `<rect x="${(s[0] - 4).toFixed(1)}" y="${(s[1] - 2).toFixed(1)}" width="8" height="4" rx="2" fill="${PCOL}" fill-opacity="0.5" stroke="${PEDGE}" stroke-width="0.8"/><circle cx="${s[0].toFixed(1)}" cy="${s[1].toFixed(1)}" r="2" fill="${PCOL}" stroke="${PEDGE}" stroke-width="0.8"/>`; }).join('');
      return { g, word: `${r.pts.length < r.count ? `${r.pts.length} of ${r.count} people fit` : `${r.count} people`}${r.zone ? ` in ${r.zone}` : ''}` };
    }
    const furn = this.tool === 'furniture', r = this.arrayPreview?.(furn ? 'furniture' : 'light', spec, level);
    if (!r) return { g: '', word: '' };
    const col = r.overlaps ? COL : furn ? FCOL : LCOL, shown = r.pts.slice(0, 800);
    const g = this.parentLit(r.zoneLoops) + `<g opacity="0.6">${shown.map((q) => this.pieceAt(q, r.spec, col, r.u)).join('')}</g>`;
    const name = (r.spec?.name || (furn ? 'piece' : 'light')).toLowerCase(), n = r.pts.length;
    return { g, word: `${n} ${n === 1 ? name : name.endsWith('s') ? name : `${name}s`}${r.zone ? ` in ${r.zone}` : ''}${r.seats ? ` | ${r.seats}` : ''}${r.overlaps ? ': overlaps another array' : ''}` };
  },
  // a parent zone's floor outline (the tools' axes), lit while what belongs to it is drawn
  parentLit(loops) {
    if (!loops?.length) return '';
    return `<path d="${loops.map((L) => `M${L.map((q) => this.P(q).map((v) => v.toFixed(1)).join(',')).join('L')}Z`).join('')}" fill="${COL}" fill-opacity="0.07" fill-rule="evenodd" stroke="${COL}" stroke-width="2" stroke-opacity="0.7" stroke-dasharray="8 4"/>`;
  },
  // ----- Edit boundary: the gumball moving or turning the whole boundary -----
  // its middle (the lines' extent along the plan's right and up), axes, and grips on the sheet
  boundGum(c) {
    const [u, v] = this.axesNow(), P = c.segs.flat();
    if (!P.length) return null;
    const a = P.map((q) => q[0] * u[0] + q[1] * u[1]), b = P.map((q) => q[0] * v[0] + q[1] * v[1]);
    const ac = (Math.min(...a) + Math.max(...a)) / 2, bc = (Math.min(...b) + Math.max(...b)) / 2, C = [ac * u[0] + bc * v[0], ac * u[1] + bc * v[1]];
    const o = this.P(C), x1 = this.P([C[0] + u[0], C[1] + u[1]]), pxm = Math.hypot(x1[0] - o[0], x1[1] - o[1]) || 1;
    const grips = [], was = handlesOn();
    setHandlesOn(true); // the boundary's own handles: shown while it is edited, whatever the selection's say
    const g = floorGumball(grips, (q) => this.P(q), [C[0], C[1], 0], u, v, 46 / pxm, { x: 'x', y: 'y', rot: 'rot' });
    setHandlesOn(was);
    return { g, C, u, v, grips };
  },
  // a press on the gumball: the boundary moved or turned as the pointer goes (true when taken)
  boundGumPress(e, c) {
    const gum = c.segs.length ? this.boundGum(c) : null;
    if (!gum) return false;
    const [x, y] = this.px(e), near = (p, r) => Math.hypot(p[0] - x, p[1] - y) < r;
    const inside = (Q) => { let k = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][1] > y) !== (Q[j][1] > y) && x < ((Q[j][0] - Q[i][0]) * (y - Q[i][1])) / (Q[j][1] - Q[i][1]) + Q[i][0]) k = !k; return k; };
    const hit = gum.grips.find((t) => (t.arrow && near(t.p, 10)) || (t.rot && t.arc.some((p) => near(p, 8))) || (t.move && inside(t.plane)));
    if (!hit) return false;
    const key = hit.rot ? 'rot' : hit.arrow ? hit.key : 'move', segs0 = c.segs.map((s) => s.map((p) => [...p])), q0 = this.ctx.pointAt(e), C = gum.C, x0 = e.clientX, y0 = e.clientY;
    const ax = key === 'x' ? gum.u : key === 'y' ? gum.v : null, snap = (t, s = 0.05) => Math.round(t / s) * s;
    const apply = (d, a) => {
      if (key === 'rot') { const cs = Math.cos(a), sn = Math.sin(a); c.segs = segs0.map((sg) => sg.map((p) => [C[0] + (p[0] - C[0]) * cs - (p[1] - C[1]) * sn, C[1] + (p[0] - C[0]) * sn + (p[1] - C[1]) * cs])); return; }
      c.segs = segs0.map((sg) => sg.map((p) => [p[0] + d[0], p[1] + d[1]]));
    };
    let moved = false;
    const move = (ev) => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
      moved = true;
      const q = this.ctx.pointAt(ev);
      if (key === 'rot') {
        const step = ((ev.shiftKey ? 15 : 5) * Math.PI) / 180, a = Math.round((Math.atan2(q[1] - C[1], q[0] - C[0]) - Math.atan2(q0[1] - C[1], q0[0] - C[0])) / step) * step;
        apply(null, a);
        c.moving = { at: C, text: `${Math.round((a * 180) / Math.PI)}°` };
      } else {
        let d = [q[0] - q0[0], q[1] - q0[1]];
        if (ax) { const t = snap(d[0] * ax[0] + d[1] * ax[1]); d = [t * ax[0], t * ax[1]]; c.moving = { at: C, text: `${t >= 0 ? '+' : ''}${Math.round(t * 1000)} mm` }; }
        else { d = [snap(d[0]), snap(d[1])]; c.moving = { at: C, text: `${Math.round(Math.hypot(...d) * 1000)} mm` }; }
        apply(d);
      }
      this.preview(ev);
    };
    const up = (ev) => {
      removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true);
      c.moving = null;
      // an arrow or the arc clicked: its figure typed
      if (!moved && key === 'rot') this.askAt?.(e, 'Turn the boundary (degrees, anticlockwise), now 0', (t) => { apply(null, (t * Math.PI) / 180); this.preview(ev); });
      else if (!moved && ax) this.askAt?.(e, 'Move the boundary along this arrow (mm), now 0', (t) => { apply([(ax[0] * t) / 1000, (ax[1] * t) / 1000]); this.preview(ev); });
      this.preview(ev);
    };
    addEventListener('pointermove', move, true); addEventListener('pointerup', up, true);
    return true;
  },

  // ----- Edit boundary: Corner, Extend and Align on its lines (crowdLine.op) -----
  // the line under the pointer: one of the boundary's ({ k, t }: its index, where along it), or for the
  // line to reach or align to, a wall's too ({ w })
  boundLineAt(e, walls) {
    const c = this.crowdLine, [x, y] = this.px(e);
    let best = null;
    const test = (s, o) => {
      const a = this.P(s[0]), b = this.P(s[1]), r = [b[0] - a[0], b[1] - a[1]], L2 = r[0] * r[0] + r[1] * r[1] || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * r[0] + (y - a[1]) * r[1]) / L2)), d = Math.hypot(a[0] + t * r[0] - x, a[1] + t * r[1] - y);
      if (d < 9 && (!best || d < best.d)) best = { ...o, t, d, s };
    };
    c.segs.forEach((s, k) => test(s, { k }));
    if (walls) for (const w of this.wallsNow()) test(w, { w }); // the nearer of the two
    return best;
  },
  // where two lines (as infinite lines) meet: the parameter along the first, or null when parallel
  meetOn(s, r) {
    const d = [s[1][0] - s[0][0], s[1][1] - s[0][1]], e = [r[1][0] - r[0][0], r[1][1] - r[0][1]], den = d[0] * e[1] - d[1] * e[0];
    if (Math.abs(den) < 1e-9 * (Math.hypot(...d) * Math.hypot(...e) || 1)) return null;
    return ((r[0][0] - s[0][0]) * e[1] - (r[0][1] - s[0][1]) * e[0]) / den;
  },
  // a line trimmed or extended to t (the part on the clicked side, at tc, kept)
  cutTo(s, t, tc) { const X = [s[0][0] + t * (s[1][0] - s[0][0]), s[0][1] + t * (s[1][1] - s[0][1])]; return tc <= t ? [[...s[0]], X] : [X, [...s[1]]]; },
  // Align: the move putting line s on reference r (parallel, within 0.5°), or null
  alignBy(r, s) {
    const d = [r[1][0] - r[0][0], r[1][1] - r[0][1]], e = [s[1][0] - s[0][0], s[1][1] - s[0][1]], L = Math.hypot(...d) || 1, M = Math.hypot(...e) || 1;
    if (Math.abs((d[0] * e[1] - d[1] * e[0]) / (L * M)) > Math.sin(Math.PI / 360)) return null;
    const n = [-d[1] / L, d[0] / L], off = (r[0][0] - s[0][0]) * n[0] + (r[0][1] - s[0][1]) * n[1];
    return [n[0] * off, n[1] * off];
  },
  // the lines as an op would leave them, given its first pick and the line under the pointer (null: no change)
  boundOpResult(c, h) {
    const f = c.first, segs = c.segs.map((s) => s.map((p) => [...p]));
    if (!f || !h || h.k === undefined || (f.k !== undefined && f.k === h.k)) return null;
    if (c.op === 'align') {
      const v = this.alignBy(f.s, h.s);
      if (!v) return { segs: null, why: 'not parallel to the line picked' };
      const ends = h.s.map((p) => [...p]), at = (p) => ends.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6);
      return { segs: segs.map((s) => s.map((p) => (at(p) ? [p[0] + v[0], p[1] + v[1]] : p))) };
    }
    const tB = this.meetOn(h.s, f.s);
    if (tB === null) return { segs: null, why: 'parallel: they do not meet' };
    segs[h.k] = this.cutTo(h.s, tB, h.t);
    if (c.op === 'corner') { const tA = this.meetOn(f.s, h.s); segs[f.k] = this.cutTo(f.s, tA, f.t); }
    return { segs };
  },
  boundOpAt(e) {
    const c = this.crowdLine, h = this.boundLineAt(e, !c.first && c.op !== 'corner');
    const mark = (s, o) => pl(s.map((p) => this.P(p)), false, o), r = this.boundOpResult(c, h);
    // what it holds as the lines are, or as this click would leave them
    const segs = r?.segs || c.segs, loops = segs.length >= 3 ? regionOf(segs) : null, f = loops ? this.fillOf({ shape: { kind: 'region', loops } }, c.level) : { g: '', word: '' };
    let g = (loops ? fillPath(loops, (p) => this.P(p)) + f.g : '') + c.segs.map((s) => mark(s, `stroke="${COL}" stroke-width="2"`)).join('');
    if (c.first) g += mark(c.first.s, 'stroke="var(--sun)" stroke-width="4" stroke-opacity="0.7"');
    if (h) g += mark(h.s, 'stroke="var(--glass)" stroke-width="6" stroke-opacity="0.35" stroke-linecap="round"');
    if (r?.segs) r.segs.forEach((s, k) => { if (s.some((p, i) => Math.hypot(p[0] - c.segs[k][i][0], p[1] - c.segs[k][i][1]) > 1e-6)) g += mark(s, 'stroke="var(--glass)" stroke-width="1.6" stroke-dasharray="5 3"'); });
    const word = { corner: c.first ? 'the second line' : 'the first line (the part clicked is kept)', extend: c.first ? 'the boundary line to extend or trim to it' : 'the line or wall to reach', align: c.first ? 'the parallel boundary line to move onto it' : 'the line or wall to align to' }[c.op];
    return { what: '', mutate: null, draw: () => g + this.noteAt(e, `${r?.why || `pick ${word}`}${f.word ? ` (${f.word})` : ''}; Esc to select lines`) };
  },
  boundOpPress(e) {
    const c = this.crowdLine, h = this.boundLineAt(e, !c.first && c.op !== 'corner');
    if (!h) return;
    if (!c.first) { if (c.op === 'corner' && h.k === undefined) return; c.first = h; this.preview(e); return; }
    const r = this.boundOpResult(c, h);
    if (!r?.segs) { if (r?.why) this.onMessage(r.why[0].toUpperCase() + r.why.slice(1) + '.'); return; }
    c.segs = r.segs;
    c.first = null;
    this.preview(e);
  },

  // a box or boundary's shape (the tools' own axes) as the previews take it
  fillSpec(sh) { return this.tool === 'crowd' || this.boundaryOn() ? { shape: sh } : { box: { c: sh.c, u: sh.u, bw: 2 * sh.hw, bh: 2 * sh.hh } }; },

  // what the People tool shows under the pointer
  crowdAt(e) {
    this.boundHist(); // a change to an edited boundary's lines kept for its undo (every change is previewed)
    const mode = this.crowdMode?.() || { shape: 'rect', chain: true }, note = (t) => (e ? this.noteAt(e, t) : '');
    // selecting an edited boundary's lines: a hand, not the cross hairs of drawing
    const cl = this.crowdLine, onLevel = cl && this.ctx && cl.level === this.ctx.level?.();
    document.body.classList.toggle('bselect', !!(onLevel && cl.select && !cl.op));
    if (onLevel && cl.op && e) return this.boundOpAt(e);
    if (this.sketch) {
      const sh = this.dragShape(e);
      if (!sh) return { what: '', mutate: null, draw: () => '' };
      const P = outline(sh).map((q) => this.P(q)), f = sh.hw > 0.15 && sh.hh > 0.15 ? this.fillOf(this.fillSpec(sh), this.sketch.level) : { g: '', word: '' };
      return { what: '', mutate: null, draw: () => f.g + pl(P, true, `stroke="${COL}" stroke-width="1.6" stroke-dasharray="6 4"`) + label((P[0][0] + P[Math.floor(P.length / 2)][0]) / 2, (P[0][1] + P[Math.floor(P.length / 2)][1]) / 2, `${(2 * sh.hw).toFixed(1)} × ${(2 * sh.hh).toFixed(1)} m${f.word ? ` | ${f.word}` : ''}`, { size: 10, fill: COL, bg: 0.9 }) };
    }
    if ((mode.shape === 'rect' || mode.shape === 'ellipse') && this.ctx && e) {
      const k = this.crowdClick?.level === this.ctx.level?.() ? this.crowdClick : null, sn = this.boundSnap(e, k?.pts.at(-1) ?? null), mark = sn.kind ? this.snapMark(this.P(sn.p), sn.kind === 'angle' ? 'align' : sn.kind) : '';
      if (k) {
        const sh = this.shapeFromClicks(k.pts, sn.p, mode, e.shiftKey), dots = k.pts.map((p) => { const s = this.P(p); return `<circle cx="${s[0].toFixed(1)}" cy="${s[1].toFixed(1)}" r="3" fill="${COL}"/>`; }).join('');
        if (!sh) { const a = this.P(k.pts[0]), b = this.P(sn.p); return { what: '', mutate: null, draw: () => pl([a, b], false, `stroke="${COL}" stroke-width="1.6" stroke-dasharray="6 4"`) + dots + mark + note(`${Math.hypot(sn.p[0] - k.pts[0][0], sn.p[1] - k.pts[0][1]).toFixed(2)} m: click the next corner (the first side)`) }; }
        const P = outline(sh).map((q) => this.P(q)), f = sh.hw > 0.15 && sh.hh > 0.15 ? this.fillOf({ shape: sh }, k.level) : { g: '', word: '' };
        const next = mode.three ? 'click the far side' : mode.centre ? 'click the corner' : 'click the opposite corner';
        return { what: '', mutate: null, draw: () => f.g + pl(P, true, `stroke="${COL}" stroke-width="1.6" stroke-dasharray="6 4"`) + dots + mark + note(`${(2 * sh.hw).toFixed(1)} × ${(2 * sh.hh).toFixed(1)} m${f.word ? ` | ${f.word}` : ''}: ${next}`) };
      }
      if (!this.sketch) {
        const first = mode.three ? (mode.centre ? 'click the middle, then the middle of a side, then the far side' : 'click a corner, the next corner, then the far side') : mode.centre ? 'click the middle, then a corner' : 'click a corner, then the opposite corner (or press and drag)';
        return { what: '', mutate: null, draw: () => mark + note(first) };
      }
    }
    if (this.crowdLine?.select && this.ctx && e && this.crowdLine.level === this.ctx.level?.()) {
      // Edit boundary, selecting: the lines, the selected ones heavier, the one under the pointer lit
      const c = this.crowdLine, under = this.lineAt(e, c), sel = new Set(c.sel || []);
      return { what: '', mutate: null, draw: () => {
        const loops = c.segs.length >= 3 ? regionOf(c.segs) : null, f = loops ? this.fillOf({ shape: { kind: 'region', loops } }, c.level) : { g: '', word: '' };
        let g = loops ? fillPath(loops, (p) => this.P(p)) + f.g : '';
        c.segs.forEach((s, i) => { g += pl(s.map((p) => this.P(p)), false, sel.has(i) ? `stroke="var(--glass)" stroke-width="3.2"` : `stroke="${COL}" stroke-width="2"`); });
        if (under >= 0 && !sel.has(under)) g += pl(c.segs[under].map((p) => this.P(p)), false, `stroke="var(--glass)" stroke-width="6" stroke-opacity="0.35" stroke-linecap="round"`);
        if (c.push) { const s = c.segs[c.push.k], m = this.P([(s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2]); g += label(m[0], m[1] - 8, `${c.push.t >= 0 ? '+' : ''}${Math.round(c.push.t * 1000)} mm`, { size: 10, fill: 'var(--glass)', bg: 0.94 }); }
        const gum = c.segs.length && !c.push ? this.boundGum(c) : null;
        if (gum) g += gum.g;
        if (c.moving) { const m = this.P(c.moving.at); g += label(m[0], m[1] - 10, c.moving.text, { size: 10, fill: 'var(--glass)', bg: 0.94 }); }
        const lead = c.moving ? 'let go to keep it' : c.push ? 'let go to keep it' : under >= 0 ? (sel.has(under) ? 'drag to push or pull, click to type a distance' : 'click to select (Shift: add)') : sel.size ? 'Delete takes the selected lines off' : 'click a line to select it; the gumball moves the whole boundary';
        return g + note(`${lead}; Lines or Pick walls to draw; Enter makes the boundary${f.word ? ` (${f.word})` : ''}; Esc leaves it as it was`);
      } };
    }
    if (mode.shape === 'zone' && this.ctx && e) {
      // the zones taken, filled; the one under the pointer outlined
      const L = this.ctx.level?.(), c = this.crowdLine?.level === L ? this.crowdLine : null, taken = c?.zones || [], under = this.zoneAt?.(L, this.ctx.pointAt(e));
      return { what: '', mutate: null, draw: () => {
        // each drawn as its floor's outline (a floor in pieces joined: their seams are not walls)
        const path = (loops, o) => `<path d="${loops.map((Lp) => `M${Lp.map((q) => this.P(q).map((v) => v.toFixed(1)).join(',')).join('L')}Z`).join('')}" fill-rule="evenodd" ${o}/>`;
        let g = '';
        const tl = taken.length ? this.zoneLoops?.(L, taken) || [] : [], f = tl.length ? this.fillOf({ shape: { kind: 'region', loops: tl } }, L) : { g: '', word: '' };
        if (taken.length) g += path(tl, `fill="${COL}" fill-opacity="0.18" stroke="${COL}" stroke-width="1" stroke-opacity="0.5"`) + f.g;
        if (under) g += path(this.zoneLoops?.(L, [under]) || [], `fill="none" stroke="${COL}" stroke-width="2.2" stroke-dasharray="6 4"`);
        const lead = under ? `click to ${taken.includes(under) ? 'let go of' : 'take'} ${under}` : 'point at a zone';
        return g + note(`${lead}${taken.length ? `; Enter makes the boundary (${taken.length} zone${taken.length === 1 ? '' : 's'}${f.word ? `: ${f.word}` : ''})` : ''}`);
      } };
    }
    if ((mode.shape === 'line' || mode.shape === 'pick') && this.ctx && e) {
      const L = this.ctx.level?.(), c = this.crowdLine?.level === L ? this.crowdLine : null;
      const pick = mode.shape === 'pick', offer = pick ? this.pickSet(e) : null, w = offer?.w, sn = pick ? null : this.boundSnap(e, mode.chain ? c?.pts[c.pts.length - 1] : c?.open), q = sn?.p;
      const under = !pick && !c?.open && !(c?.pts.length) ? this.lineAt(e, c) : -1;
      return { what: '', mutate: null, draw: () => {
        let g = '';
        const segs = [...(c?.segs || [])];
        for (let i = 1; i < (c?.pts.length || 0); i++) segs.push([c.pts[i - 1], c.pts[i]]);
        const loops = segs.length >= 3 ? regionOf(segs) : null, f = loops ? this.fillOf({ shape: { kind: 'region', loops } }, L) : { g: '', word: '' };
        if (loops) g += fillPath(loops, (p) => this.P(p)) + f.g;
        for (const [a, b] of segs) g += pl([a, b].map((p) => this.P(p)), false, `stroke="${COL}" stroke-width="2"`);
        if (!pick && mode.chain && c?.pts.length) g += pl([c.pts[c.pts.length - 1], q].map((p) => this.P(p)), false, `stroke="${COL}" stroke-width="1.6" stroke-dasharray="4 3"`);
        if (!pick && !mode.chain && c?.open) g += pl([c.open, q].map((p) => this.P(p)), false, `stroke="${COL}" stroke-width="1.6" stroke-dasharray="4 3"`);
        if (q) g += sn.kind ? this.snapMark(this.P(q), sn.kind === 'angle' ? 'align' : sn.kind) : `<circle cx="${this.P(q)[0].toFixed(1)}" cy="${this.P(q)[1].toFixed(1)}" r="3" fill="none" stroke="${COL}" stroke-width="1.2"/>`;
        const on = !!w && offer.set.every((x) => c?.segs.some((s) => this.sameSeg(s, x)));
        if (w) for (const x of offer.set) g += pl(x.map((p) => this.P(p)), false, `stroke="${COL}" stroke-width="6" stroke-opacity="${on ? 0.25 : 0.5}" stroke-linecap="round"`);
        if (under >= 0) g += pl(c.segs[under].map((p) => this.P(p)), false, `stroke="${COL}" stroke-width="6" stroke-opacity="0.35" stroke-linecap="round"`);
        const tail = loops ? `; Enter makes the boundary${f.word ? ` (${f.word})` : ''}` : segs.length ? '; ends must meet to enclose an area' : '';
        const what = !w ? '' : offer.n === 1 ? `its run (${offer.set.length} walls)` : offer.n === 2 ? `${offer.zone}'s walls` : 'this wall';
        const tab = !w ? '' : ` (Tab: ${offer.n === 0 ? 'its run' : offer.n === 1 ? "the zone's walls" : 'this wall alone'})`;
        const lead = pick ? (w ? `click to ${on ? 'take off' : 'put a line on'} ${what}${tab}` : 'point at a wall')
          : under >= 0 ? 'Delete: take this line off'
          : mode.chain ? (c?.pts.length >= 3 ? 'click the first corner to close this loop' : 'click the corners') : (c?.open ? "click the line's other end" : "click a line's two ends");
        return g + note(lead + tail);
      } };
    }
    const whom = this.tool === 'room' ? 'the zone' : this.boundaryOn() ? 'the array' : 'people';
    return { what: '', mutate: null, draw: () => note({ rect: `press and drag a box for ${whom} (Shift: square)`, ellipse: 'press and drag an ellipse (Shift: circle)' }[mode.shape] || `press and drag a box for ${whom}`) };
  },
  // what the Light tool shows: drawing a boundary, as People's; with One, the fitting at the pointer
  lightToolAt(e) {
    if (this.boundaryOn()) return this.crowdAt(e);
    const furn = this.tool === 'furniture', col = furn ? FCOL : LCOL, word = furn ? (this.placeName?.('furniture') || 'piece').toLowerCase() : 'light';
    const q = e && this.ctx?.pointAt(e);
    if (!q) return { what: '', mutate: null, draw: () => '' };
    const mark = this.pieceAt(q, this.placeSpec?.(furn ? 'furniture' : 'light'), col), par = furn ? this.parentAt?.(this.ctx.level?.(), q) : null;
    return { what: '', mutate: null, draw: () => this.parentLit(par?.loops) + mark + this.noteAt(e, `click to place one ${word}${par ? ` (in ${par.zone})` : ''}`) };
  },
  // A light or piece of furniture as it would be placed at q: at its own size and the plan's right and up,
  // drawn as in the plan (a ceiling panel crossed, a suspended one dashed, a floor lamp a crossed circle;
  // a table's top with a chair at each seat, a chair its seat and back).
  pieceAt(q, p, col, dir = null) {
    if (!p) return '';
    const [u, v] = dir ? [dir, [-dir[1], dir[0]]] : this.axesNow(), at = (a, b) => this.P([q[0] + a * u[0] + b * v[0], q[1] + a * u[1] + b * v[1]]);
    const poly = (P, o) => `<polygon points="${P.map((x) => x.map((n) => n.toFixed(1)).join(',')).join(' ')}" ${o}/>`;
    const box = (cx, cy, w, d) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(cx + (a * w) / 2, cy + (b * d) / 2));
    const ln = (a, b, o = '') => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${col}" ${o}/>`;
    let g = '';
    if (p.kind === 'floor') {
      const c = at(0, 0), e = at(p.w / 2, 0), r = Math.hypot(e[0] - c[0], e[1] - c[1]);
      return `<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="${r.toFixed(1)}" fill="none" stroke="${col}" stroke-width="1.4"/>` + ln(at(-p.w / 2, 0), at(p.w / 2, 0)) + ln(at(0, -p.w / 2), at(0, p.w / 2));
    }
    if (p.cat === 'light') {
      const B = box(0, 0, p.w, p.d);
      g += poly(B, `fill="${col}" fill-opacity="0.12" stroke="${col}" stroke-width="1.4"${p.kind === 'suspended' ? ' stroke-dasharray="4 2"' : ''}`);
      if (p.kind === 'ceiling') g += ln(B[0], B[2]) + ln(B[1], B[3]);
      return g;
    }
    if (p.kind === 'table') g += poly(box(0, 0, p.w, p.d), `fill="none" stroke="${col}" stroke-width="1.2"`);
    for (const s of seatsOf(p)) {
      const h = (p.kind === 'chair' ? p.w : 0.45) / 2, f = [Math.cos(s.a), Math.sin(s.a)], n = [-f[1], f[0]], B = (t, m) => at(s.x - f[0] * t + n[0] * m, s.y - f[1] * t + n[1] * m);
      g += poly([[-h, -h], [-h, h], [h, h], [h, -h]].map(([t, m]) => B(t, m)), `fill="none" stroke="${col}" stroke-width="1"`) + ln(B(h, -h), B(h, h), 'stroke-width="2"');
    }
    return g;
  },
  lightPress(e) {
    if (this.boundaryOn()) { this.crowdPress(e); return; }
    const L = this.ctx?.level?.();
    if (!Number.isInteger(L)) { this.onMessage('Place lights in a plan view.'); return; }
    this.sketchStart(e);
  },
};
