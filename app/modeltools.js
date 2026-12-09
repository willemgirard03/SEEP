// The modelling tools for a massing (src/model/massing.js), in the 3D view's toolbar and each plan
// view's. A plan view lends the tools a context (register): its own projection, target under the
// pointer and preview layer, so the same tools work over a plan, where a zone's box is its footprint. One tool is on at
// a time; Esc, or its button again, goes back to selecting. While one is on, a click does that tool's
// work and the view's own selecting and handles wait.
//
//  - Add zone: dragged in from its button, or its button clicked and then the view. Over a zone's face
//    it shows a 3 x 3 m zone against that face on the same levels; over a roof, one standing on it, up
//    to the next level (a new one 3 m up when it is the top). Elsewhere nothing, as a zone may not
//    float or overlap another on its levels. Let go or click to place it, selected; the tool ends.
//  - Split zone: over a zone's face, a vertical cut square to the face through the pointer (to the
//    nearest 50 mm along it, its distances to the face's ends shown); near one of the zone's re-entrant
//    corners, a cut through that corner along either face meeting there or at 45° between them, Space
//    stepping through them; over its roof, a cut along the zone's own x or y through the pointer, Space
//    switching. Click to cut the zone in two (the new part takes the zone's settings); the tool stays on.
//  - Split wall: over a face, a vertical seam through the pointer (to the nearest 50 mm, its distances
//    to the face's ends shown). Click to split the face in two, each keeping the windows wholly on it.
//  - Merge zones: click zones to pick them, the first outlined orange (its settings are kept), the
//    others in glass; a second click lets one go. With Multiple off the second zone picked merges the
//    two; on, Enter merges all picked. The walls between go. With Keep
//    seams on, the faces and floor and roof pieces that met stay pieces; off, they become one.
//  - Merge surfaces: click faces of one zone running in line (or pieces of its roof or floor) to pick
//    them; the second pick (Multiple off) or Enter (on) makes them one, the seams between them going.
//  - Remove seam: over a zone, the seam nearest the pointer (up a wall, or across its roof) outlined
//    orange; click to take it out.
//  - Wall (as Revit's), in a plan view (in 3D the tool asks which plan to draw in): click the wall's
//    start, then its end; with Chain on each end starts the
//    next wall, until Enter or Esc; off, the tool ends with the wall. Its assembly, base and top levels
//    and location line come from the Place wall tab. The pointer snaps to walls' ends and middles, square
//    onto a wall from the start, and along a wall it crosses; Shift holds the wall to 45° steps. Space
//    turns the location line to the other side, for the whole chain. A wall across a zone splits it;
//    walls closing a space make it a zone.
//  - Corner (as Revit's Trim/Extend to Corner): pick two drawn walls; each is extended or trimmed to
//    where their lines cross, the side of each picked kept. Extend: pick the wall to reach, then the
//    wall to extend (or trim) to it.
//  - Align (as Revit's): pick the line to align to - a zone's side, a drawn wall's line or either face
//    of its thickness - then a wall's line or face parallel to it: the wall moves square to itself until
//    that line lies on the first (a zone's side pushed, with the walls on it and those meeting it). With
//    Multiple on, the first line stays for more walls; off, the next pick is a new line to align to. Esc
//    lets the first line go, again stops.
//  - Airflow path: in a plan, press and draw the way the air is meant to go; let go and the stroke is
//    simplified to a smooth curve through a few control points (fewer, the smoother it is set). Where it
//    crosses a zone's side it makes a door (a wall between rooms) or a window (outside), which belong to
//    the path (src/model/airpath.js). The tool stays on for more paths.
//  - Draw zone (an imported model): in a plan, its outline drawn as People's and the arrays' boundaries
//    are (occtools.js: Rectangle, Lines, Pick walls, with Centre, 3 point, Snap and Chain). Before, it was:
//    click the zone's corners (snapping to the model's corners
//    and walls on that level; Shift holds 45° steps); click the first again, or Enter, to make it, from
//    that level up to the next, its walls meeting the model's split and shared. Backspace takes the last
//    corner back; Esc stops.
//  - Roof, in a plan: click the eave boundary's corners (snapping to the zones' corners and walls), then
//    the first again or Enter; then the ridge's two ends (Enter: a ridge) or a deck's corners (the first
//    again: a deck), snapping to the eave boundary (a ridge end on it makes a gable) and its edges'
//    middles. Its eave and ridge levels are the settings at the top of the view. Backspace takes back the
//    last corner, Esc the outline being drawn, again the tool. The roof trims the zones it covers.
//  - People and Light (drafts, PLAN.md sections 2 and 5): in a plan, a boundary for people (a
//    rectangle, ellipse, lines or a room's walls) or a light (a click) or an array of lights (a box
//    dragged): occtools.js. The tool stays on.
//  - Push/pull: over a face, the face outlined; dragged, it moves square to itself by 50 mm steps
//    (100 mm with Shift), stepping out from a seam to make an L or in to make a notch, its neighbours
//    stretching where it meets a corner; a click types how far. The tool stays on.

import { snapTo } from './snap.js';
import * as THREE from 'three';
import { label, line, poly } from './handles.js';
import { addWall, WALL_LINES, cornerWalls, extendWall, sharingFaces, pushWall, moveWall, wallsOn } from '../src/model/massing.js';
import { addZone, splitZone, splitFace, extrudeFace, reentrantCorners, faceAxes, faceLength, zoneLevels, turnPlan, zoneFrame,
  mergeZones, mergeFaces, mergeCells, removeWallSeam, zoneSeams, cellAt, cellsOf, moveRoofEdge } from '../src/model/massing.js';
import { askNumber } from './sections.js';
import { addPath, simplify, toleranceOf, curveOf } from '../src/model/airpath.js';
import { parseLength, lengthChar } from './units.js';
import { roofFaces } from '../src/model/roof.js';
import { OccTools } from './occtools.js';

// A roof's outline drawn as segments: a key for a corner (to the millimetre), and corners lying on the
// line between their neighbours left out
const pk = (p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`;
function straighten(P, closedRing) {
  const out = [...P];
  for (let again = true; again && out.length > (closedRing ? 3 : 2);) {
    again = false;
    for (let i = closedRing ? 0 : 1; i < out.length - (closedRing ? 0 : 1); i++) {
      const a = out[(i - 1 + out.length) % out.length], b = out[i], c = out[(i + 1) % out.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      if (Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / L < 1e-3 && (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) > 0) { out.splice(i, 1); again = true; break; }
    }
  }
  return out;
}
// the segments as one path: { pts, closed }, or null when they branch, part or cross back
function roofPath(segs) {
  const adj = new Map(), at = new Map();
  for (const [a, b] of segs) {
    const ka = pk(a), kb = pk(b);
    if (ka === kb) continue;
    at.set(ka, a); at.set(kb, b);
    for (const [x, y] of [[ka, kb], [kb, ka]]) { if (!adj.has(x)) adj.set(x, []); adj.get(x).push(y); }
  }
  if (!adj.size || [...adj.values()].some((v) => v.length > 2)) return null;
  const ends = [...adj.keys()].filter((k) => adj.get(k).length === 1);
  if (ends.length !== 0 && ends.length !== 2) return null;
  const start = ends[0] || adj.keys().next().value, ring = [start];
  let prev = null, cur = start;
  for (;;) {
    const nx = adj.get(cur).find((k) => k !== prev);
    if (nx === undefined || nx === start) break;
    if (ring.includes(nx)) return null;
    ring.push(nx); prev = cur; cur = nx;
  }
  if (ring.length !== adj.size) return null;
  const closedRing = !ends.length;
  return { pts: straighten(ring.map((k) => at.get(k)), closedRing), closed: closedRing };
}
const roofLoop = (segs) => { const p = segs.length >= 3 && roofPath(segs); return p && p.closed && p.pts.length >= 3 ? p.pts : null; };
const roofRidge = (segs) => {
  const p = roofPath(segs);
  if (!p) return null;
  if (p.closed) return p.pts.length >= 3 ? { poly: p.pts } : null;
  return p.pts.length === 2 ? { line: p.pts } : null;
};

const SNAP = 0.05; // m along a face
const PLAN_ONLY = ['wall', 'cut', 'room', 'path', 'roof', 'crowd', 'light', 'furniture']; // the tools that draw on a level: in a plan view only
const CORNER_PX = 14; // a re-entrant corner this close on screen takes the cut

export class ModelTools {
  // massing() -> the massing; targetAt(e) -> { zone, face, point } under the pointer: a massing's zone,
  // the face hit (an index, 'roof' or 'floor') and the point hit in the plan's own coordinates (before
  // the building's turn), or null; onChange(mutate, what) -> true when made; onAdded(zoneIndex).
  // keepSeams() -> whether Merge zones keeps the seams; onMessage(text) says why a merge is refused.
  // wallProps() -> { asm, base, top, line, chain } for Draw wall.
  // wallThickness(asm) -> the assembly's thickness (m), for the wall drawn.
  // onWallLevels(base, top): a wall begun in a plan takes its level; the Place wall tab shows it.
  constructor(view, { massing, targetAt, onChange, onAdded, onTool = () => {}, keepSeams = () => true, onMessage = () => {}, wallProps = () => ({}), wallThickness = () => 0.2, onWallLevels = () => {}, alignMultiple = () => false, pathSmooth = () => 0.5, roomSnaps = () => ({ pts: [], segs: [] }), onDrawZone = () => {}, imported = null, mergeMultiple = () => false, needPlan = () => {}, onCtx = () => {}, roofSnaps = () => ({ pts: [], segs: [] }), onRoof = () => {}, onRoofLevel = () => {}, roofMode = () => ({ draw: 'line', chain: true }), onRoofState = () => {}, roofLoopAt = () => null }) {
    Object.assign(this, { view, massing, targetAt, onChange, onAdded, onTool, keepSeams, onMessage, wallProps, wallThickness, onWallLevels, alignMultiple, pathSmooth, roomSnaps, onDrawZone, imported, mergeMultiple, needPlan, onCtx, roofSnaps, onRoof, onRoofLevel, roofMode, onRoofState, roofLoopAt });
    this.picked = [];
    this.tool = null;
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('class', 'mhandles');
    view.container.appendChild(this.svg);
    this.dir = 0; // which cut at a corner, stepped by Space
    this.contexts = new Set(); // plan views lending their own drawing: { el, svg, P, px, targetAt }
    this.ctx = null; // the one the pointer is over, or null for the 3D view
  }
  register(ctx) { this.contexts.add(ctx); return () => { this.contexts.delete(ctx); if (this.ctx === ctx) this.ctx = null; }; }
  // the context under the pointer: a plan view's, or the 3D view's (null)
  ctxAt(e) { if (!(e.target instanceof Node)) return this.ctx; for (const c of this.contexts) if (c.el.isConnected && c.el.contains(e.target)) return c; return null; }
  get out() { return this.ctx?.svg || this.svg; }
  // the pointer on the sheet it is over
  px(e) {
    if (this.ctx) return this.ctx.px(e);
    const r = this.view.renderer.domElement.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  tgt(e) { return this.ctx ? this.ctx.targetAt(e) : this.targetAt(e); }

  get active() { return !!this.tool; }

  // A model point (the plan's own coordinates and a height) on the sheet: the plan view's, or the 3D view's.
  P = (p) => (this.ctx ? this.ctx.P(p) : this.P3(p));
  P3 = (p) => {
    const m = this.massing(), o = this.view.origin, [x, y] = turnPlan([p[0], p[1]], m?.rot || 0);
    const s = this.view.sections.screen(new THREE.Vector3(x - o[0], y - o[1], p[2] - o[2]));
    return [s.x, s.y];
  };

  start(tool, dragged = false) {
    this.stop();
    // an imported model: Add zone is Draw zone; Draw wall and Split zone cut its rooms with a line
    const imp = this.imported?.isOn();
    this.asked = tool; // the tool's button (an imported model's tools stand in for some)
    if (imp && tool === 'add') { tool = 'room'; dragged = false; }
    if (imp && (tool === 'wall' || tool === 'split')) tool = 'cut';
    if (imp && !['room', 'cut', 'path', 'push', 'align', 'merge', 'mergefaces', 'seam', 'roof', 'crowd', 'light', 'furniture'].includes(tool)) { this.onMessage(tool === 'corner' || tool === 'extend' ? "Corner and Extend work on drawn walls (a massing's) and on a boundary being edited." : 'That tool works on a massing. ' + 'On an imported model: Draw zone, Draw wall or Split zone (a wall across rooms), Airflow path, Roof, Push/pull, Align, Merge zones, Merge surfaces and Remove seam.'); return; }
    this.tool = tool;
    this.dragged = dragged;
    this.dir = 0;
    this.picked = [];
    this.wall = tool === 'wall' ? { start: null, chain: [], side: 1 } : null;
    this.room = tool === 'room' || tool === 'cut' ? { pts: [], level: null } : null;
    this.roof = null;
    this.crowdLine = null; this.crowdClick = null;
    if (tool === 'roof') this.roofReset();
    this.first = null; // Corner, Extend: the wall picked first
    this.ctx = null; // the plan under the pointer found again, so the tool takes that plan's level
    document.body.classList.add(dragged ? 'placedrag' : 'placing');
    const el = this.view.renderer.domElement;
    const move = (e) => {
      this.last = e;
      if (this.pushing) { if (this.pushing.imported) this.dragPushImported(e); else this.dragPush(e); return; }
      if (this.sketch) { this.sketchTo(e); return; }
      const c = this.ctxAt(e);
      if (c !== this.ctx) {
        this.out.innerHTML = ''; this.ctx = c;
        // Wall over a plan: the wall stands on that plan's level, up to the next
        const L = c?.level?.();
        if ((this.tool === 'wall' && !this.wall?.start) || (this.tool === 'cut' && this.asked === 'wall' && !this.room?.pts.length)) if (Number.isInteger(L)) this.onWallLevels(L, L + 1);
        // Roof over a plan: its eave on that plan's level, its ridge the next (the storey becomes the roof's)
        if (this.tool === 'roof' && Number.isInteger(L) && !this.roof?.eave.segs.length && !this.roof?.eave.run) this.onRoofLevel(L);
        this.onCtx?.(c);
      }
      this.preview(e);
    };
    const down = (e) => {
      if (e.button !== 0 || this.dragged) return;
      e.stopImmediatePropagation();
      this.press(e);
    };
    const up = (e) => {
      if (this.pushing) { if (this.pushing.imported) this.releasePushImported(e); else this.releasePush(e); return; }
      if (this.sketch) { this.sketchDone(e); return; }
      if (this.dragged) { this.commit(e); this.stop(); }
    };
    const key = (e) => {
      // typed into a box, the keys are the box's; a checkbox or slider pressed last keeps no keys from the
      // tool (Space flips the location line rather than ticking Chain again, Esc stops)
      if (e.target.closest?.('select, textarea, input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button])')) return;
      // Draw wall, after its start: a length typed (mm) holds the wall to it, the pointer giving its way
      // in any unit by its suffix (units.js): once a number has begun, letters and quotes go to it too
      if (this.tool === 'wall' && this.wall?.start && ((e.key.length === 1 && lengthChar(e.key, this.wall.typed)) || (e.key === 'Backspace' && this.wall.typed))) {
        e.preventDefault(); e.stopImmediatePropagation();
        this.wall.typed = e.key === 'Backspace' ? this.wall.typed.slice(0, -1) : (this.wall.typed || '') + (e.key === ',' ? '.' : e.key);
        if (this.last) this.preview(this.last);
        return;
      }
      if (e.key === 'Escape' && this.tool === 'wall' && this.wall?.typed) { e.stopImmediatePropagation(); this.wall.typed = ''; if (this.last) this.preview(this.last); return; }
      if (e.key === 'Enter' && this.tool === 'wall' && this.wall?.typed && this.last) { e.preventDefault(); e.stopImmediatePropagation(); this.wallClick(this.last); return; }
      if (this.tool === 'roof' && this.roofKey(e)) {
        e.preventDefault(); e.stopImmediatePropagation();
        if (this.last) this.preview(this.last);
        return;
      }
      if ((this.tool === 'crowd' || this.boundaryOn()) && this.crowdKey(e)) { e.preventDefault(); e.stopImmediatePropagation(); if (this.last) this.preview(this.last); return; }
      if (this.tool === 'cut' && this.room.pts.length && (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'Enter')) {
        e.preventDefault(); e.stopImmediatePropagation();
        if (e.key === 'Escape') this.room.pts = [];
        else if (e.key === 'Backspace') this.room.pts.pop();
        else this.cutDone(true);
        if (this.last) this.preview(this.last);
        return;
      }
      if (this.tool === 'room' && (e.key === 'Enter' || e.key === 'Backspace' || (e.key === 'Escape' && this.room.pts.length))) {
        e.preventDefault(); e.stopImmediatePropagation();
        if (e.key === 'Enter') this.roomDone(); else if (e.key === 'Backspace') this.room.pts.pop(); else this.room.pts = [];
        if (this.last) this.preview(this.last);
        return;
      }
      if (e.key === 'Escape' && this.tool === 'align' && this.alignRef) { e.stopImmediatePropagation(); this.alignRef = null; if (this.last) this.preview(this.last); return; }
      if (e.key === 'Escape') { e.stopImmediatePropagation(); this.stop(); }
      if (e.key === 'Enter' && (this.tool === 'merge' || this.tool === 'mergefaces')) { e.preventDefault(); e.stopImmediatePropagation(); this.mergePicked(); }
      if (e.key === 'Enter' && this.tool === 'wall') { e.preventDefault(); e.stopImmediatePropagation(); this.stop(); }
      // Enter (or a right click) finishes any other tool, as Esc does
      if (e.key === 'Enter' && this.tool && this.tool !== 'merge' && this.tool !== 'mergefaces') { e.preventDefault(); e.stopImmediatePropagation(); this.stop(); }
      if (e.key === ' ' && this.tool === 'wall') { e.preventDefault(); e.stopImmediatePropagation(); this.flipWalls(); }
      if (e.key === ' ' && this.tool === 'split') { e.preventDefault(); e.stopImmediatePropagation(); this.dir++; if (this.last) this.preview(this.last); }
    };
    window.addEventListener('pointermove', move);
    el.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up);
    window.addEventListener('keydown', key, true);
    this.off = () => {
      window.removeEventListener('pointermove', move);
      el.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('keydown', key, true);
    };
    this.onTool(tool);
  }

  // A press over the 3D view or a plan view: the tool's work there.
  press(e) {
    this.ctx = this.ctxAt(e);
    this.last = e;
    // the tools drawn on a level work in a plan view: in 3D, a click asks which plan to draw in
    if (!this.ctx && PLAN_ONLY.includes(this.tool)) { this.needPlan(e, this.tool); return; }
    if (this.tool === 'wall') { this.wallClick(e); return; }
    if (this.tool === 'corner' || this.tool === 'extend') { this.trimClick(e); return; }
    if (this.tool === 'align' && this.imported?.isOn()) { this.alignImportedClick(e); return; }
    if (this.tool === 'align') { this.alignClick(e); return; }
    if (this.tool === 'seam' && this.imported?.isOn()) { this.seamImportedClick(e); return; }
    if (this.tool === 'path') { this.sketchStart(e); return; }
    if (this.tool === 'crowd') { this.crowdPress(e); return; }
    if (this.tool === 'light' || this.tool === 'furniture') { this.lightPress(e); return; }
    if (this.tool === 'room') { this.crowdPress(e); return; }
    if (this.tool === 'cut') { this.cutClick(e); return; }
    if (this.tool === 'roof') { this.roofClick(e); return; }
    if (this.tool === 'push' && this.imported?.isOn()) { this.pressPushImported(e); return; }
    if (this.tool === 'push') { this.pressPush(e); return; }
    if (this.tool === 'merge' || this.tool === 'mergefaces') { this.pick(e); return; }
    this.commit(e);
  }

  stop() {
    if (!this.tool) return;
    this.off?.();
    this.tool = null; this.plan = null; this.alignRef = null; this.sketch = null; this.roof = null;
    document.body.classList.remove('placedrag', 'placing', 'bselect');
    this.svg.innerHTML = '';
    for (const c of this.contexts) c.svg.innerHTML = '';
    this.onTool(null);
    this.view.render();
  }

  // What the tool would do here: { what, mutate, draw } or null.
  planAt(e) {
    if (!this.ctx && PLAN_ONLY.includes(this.tool)) return { what: '', mutate: null, draw: () => (e ? this.noteAt(e, 'drawn in a plan view: click to pick or make one') : '') };
    if (this.tool === 'wall') return this.wallAt(e);
    if (this.tool === 'corner' || this.tool === 'extend') return this.trimAt(e);
    if (this.tool === 'align' && this.imported?.isOn()) return this.alignImportedAt(e);
    if (this.tool === 'align') return this.alignAt(e);
    if (this.tool === 'path') return this.sketchAt(e);
    if (this.tool === 'crowd') return this.crowdAt(e);
    if (this.tool === 'light' || this.tool === 'furniture') return this.lightToolAt(e);
    if (this.tool === 'room') return this.crowdAt(e);
    if (this.tool === 'cut') return this.cutAt(e);
    if (this.tool === 'roof') return this.roofAt(e);
    if (this.tool === 'push' && this.imported?.isOn()) return this.pushImportedAt(e);
    if (this.tool === 'merge' && this.imported?.isOn()) return this.mergeImportedAt(e);
    if (this.tool === 'mergefaces' && this.imported?.isOn()) return this.mergeFacesImportedAt(e);
    if (this.tool === 'seam' && this.imported?.isOn()) return this.seamImportedAt(e);
    const m = this.massing(), t = m && this.tgt(e);
    if (!t) return null;
    if (this.tool === 'add') return this.addAt(m, t);
    if (this.tool === 'face') return this.faceAt(m, t);
    if (this.tool === 'push') return this.pushAt(m, t);
    if (this.tool === 'merge') return this.mergeAt(m, t);
    if (this.tool === 'mergefaces') return this.mergeFacesAt(m, t);
    if (this.tool === 'seam') return this.seamAt(m, t, e);
    return this.splitAt(m, t, e);
  }

  addAt(m, t) {
    if (t.face === 'floor') return null;
    let opts;
    if (t.face === 'roof') opts = { at: t.point.map((x) => Math.round(x / 0.1) * 0.1) };
    else {
      const { A, U } = faceAxes(m, t.zone, t.face);
      opts = { u: Math.round(((t.point[0] - A[0]) * U[0] + (t.point[1] - A[1]) * U[1]) / 0.1) * 0.1 };
    }
    const trial = structuredClone(m), j = addZone(trial, t.zone, t.face, opts);
    if (j < 0) return null;
    const [z0, z1] = zoneLevels(trial, j), plate = trial.zones[j].plate;
    return {
      what: t.face === 'roof' ? 'zone added on a roof' : 'zone added against a face',
      mutate: (x) => addZone(x, t.zone, t.face, opts),
      draw: () => this.box(plate, z0, z1),
    };
  }

  splitAt(m, t, e) {
    const i = t.zone, [z0, z1] = zoneLevels(m, i), px = this.px(e);
    // a re-entrant corner near the pointer (its edge up the walls, or its point on the roof) takes the
    // cut: along either face meeting there or at 45°, the one the pointer leans toward (Space steps
    // through them), running from the corner only as far as the first face it meets
    let best = null;
    for (const c of reentrantCorners(m, i)) {
      const a = this.P([...c.p, z0]), b = this.P([...c.p, z1]), dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
      const s = Math.max(0, Math.min(1, ((px[0] - a[0]) * dx + (px[1] - a[1]) * dy) / l2)), dist = Math.hypot(px[0] - a[0] - s * dx, px[1] - a[1] - s * dy);
      if (dist < CORNER_PX * (t.face === 'roof' ? 2.5 : 1) && (!best || dist < best.dist)) best = { c, dist };
    }
    if (best) return this.splitAtCorner(m, t, best.c);
    if (t.face === 'roof') return this.splitFromRoof(m, t);
    if (!Number.isInteger(t.face)) return null;
    let a, d, note;
    {
      // square to the face through the pointer, to the nearest 50 mm along it
      const { A, U, n } = faceAxes(m, i, t.face), len = faceLength(m, i, t.face);
      const s = Math.min(len - SNAP, Math.max(SNAP, Math.round(((t.point[0] - A[0]) * U[0] + (t.point[1] - A[1]) * U[1]) / SNAP) * SNAP));
      a = [A[0] + U[0] * s, A[1] + U[1] * s];
      d = [-n[0], -n[1]];
      note = `${Math.round(s * 1000)} | ${Math.round((len - s) * 1000)} mm`;
    }
    const b = [a[0] + d[0], a[1] + d[1]], trial = structuredClone(m), j = splitZone(trial, i, a, b, { fromFace: true });
    if (j < 0) return null;
    // the cut drawn where it runs through the zone: the edge the two parts now share
    const shared = this.sharedEdges(trial, i, j);
    return {
      what: 'zone split',
      mutate: (x) => splitZone(x, i, a, b, { fromFace: true }),
      draw: () => this.box(m.zones[i].plate, z0, z1, true) + shared.map(([p, q]) => this.cut(p, q, z0, z1)).join('') + this.note(a, z1, note),
    };
  }

  // A cut from a re-entrant corner: its three ways (along each face meeting there, and at 45° between
  // them) drawn faintly, the one taken in full. The pointer's lean picks it until Space is pressed at
  // that corner; then Space steps through them.
  splitAtCorner(m, t, c) {
    const i = t.zone, [z0, z1] = zoneLevels(m, i), [u, v] = c.dirs, bis = [u[0] + v[0], u[1] + v[1]], lb = Math.hypot(...bis);
    const options = [u, v, [bis[0] / lb, bis[1] / lb]];
    if (this.corner !== `${i}:${c.k}`) { this.corner = `${i}:${c.k}`; this.spaced = this.dir; }
    let pick;
    if (this.dir !== this.spaced) pick = this.dir % 3;
    else {
      const w = [t.point[0] - c.p[0], t.point[1] - c.p[1]], lw = Math.hypot(...w) || 1;
      pick = options.map((o, q) => [q, (o[0] * w[0] + o[1] * w[1]) / lw]).sort((x, y) => y[1] - x[1])[0][0];
      this.dir = this.spaced = pick + 3 * Math.ceil(this.dir / 3);
    }
    const cutOf = (o) => { const trial = structuredClone(m), j = splitZone(trial, i, c.p, [c.p[0] + o[0], c.p[1] + o[1]], { fromCorner: true }); return j < 0 ? null : { trial, j }; };
    const cuts = options.map(cutOf), chosen = cuts[pick];
    if (!chosen) return null;
    const d = options[pick], b = [c.p[0] + d[0], c.p[1] + d[1]];
    const faint = cuts.map((x, q) => (x && q !== pick ? this.sharedEdges(x.trial, i, x.j).map(([p, r]) => { const P0 = this.P([...p, z1]), P1 = this.P([...r, z1]); return line(P0[0], P0[1], P1[0], P1[1], { stroke: 'var(--glass)', w: 1, dash: '3 3' }); }).join('') : '')).join('');
    return {
      what: 'zone split from a corner',
      mutate: (x) => splitZone(x, i, c.p, b, { fromCorner: true }),
      draw: () => this.box(m.zones[i].plate, z0, z1, true) + faint + this.sharedEdges(chosen.trial, i, chosen.j).map(([p, r]) => this.cut(p, r, z0, z1)).join('')
        + this.note(c.p, z1, `${['along one face', 'along the other face', 'at 45°'][pick]} | Space for the next`),
    };
  }

  // A cut seen from above: along the zone's own x or y (Space switches) through the pointer, to 50 mm.
  splitFromRoof(m, t) {
    const i = t.zone, z = m.zones[i], [z0, z1] = zoneLevels(m, i), along = this.dir % 2;
    const d = turnPlan(along ? [0, 1] : [1, 0], z.rot || 0), q = [d[1], -d[0]]; // the cut's run, and square to it
    const off = Math.round((t.point[0] * q[0] + t.point[1] * q[1]) / SNAP) * SNAP, s = t.point[0] * d[0] + t.point[1] * d[1];
    const a = [q[0] * off + d[0] * s, q[1] * off + d[1] * s], b = [a[0] + d[0], a[1] + d[1]];
    const trial = structuredClone(m), j = splitZone(trial, i, a, b, { within: true });
    if (j < 0) return null;
    const shared = this.sharedEdges(trial, i, j);
    return {
      what: 'zone split',
      mutate: (x) => splitZone(x, i, a, b, { within: true }),
      draw: () => this.box(z.plate, z0, z1, true) + shared.map(([p, r]) => this.cut(p, r, z0, z1)).join('') + this.note(a, z1, `along ${along ? 'y' : 'x'} | Space for ${along ? 'x' : 'y'}`),
    };
  }
  // The edges two zones (after a split) share: where the cut runs.
  sharedEdges(trial, i, j) {
    return trial.zones[i].plate.map((p, k, P) => [p, P[(k + 1) % P.length]])
      .filter(([p, q]) => trial.zones[j].plate.some((x, k, P) => Math.hypot(x[0] - q[0], x[1] - q[1]) < 1e-6 && Math.hypot(P[(k + 1) % P.length][0] - p[0], P[(k + 1) % P.length][1] - p[1]) < 1e-6));
  }

  // A seam through the pointer on a face, to 50 mm.
  faceAt(m, t) {
    if (!Number.isInteger(t.face)) return null;
    const i = t.zone, k = t.face, [z0, z1] = zoneLevels(m, i), { A, U } = faceAxes(m, i, k), len = faceLength(m, i, k);
    const raw = (t.point[0] - A[0]) * U[0] + (t.point[1] - A[1]) * U[1];
    let u = Math.round(raw / SNAP) * SNAP, joint = false;
    // where another wall meets this one (another zone's corner, or a drawn wall's end, on its line),
    // close to the pointer: the seam goes there
    const a0 = this.P([A[0], A[1], z0]), a1 = this.P([A[0] + U[0], A[1] + U[1], z0]), pxm = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) || 1;
    const on = (p) => { const r = [p[0] - A[0], p[1] - A[1]], off = r[0] * U[1] - r[1] * U[0], s = r[0] * U[0] + r[1] * U[1]; return Math.abs(off) < 0.02 && s > 0.05 && s < len - 0.05 ? s : null; };
    const over = (b, tp) => Math.min(m.levels[tp].z, z1) - Math.max(m.levels[b].z, z0) > 1e-6;
    const cands = [];
    m.zones.forEach((zz, j) => { if (j !== i && over(zz.base, zz.top)) for (const p of zz.plate) { const s = on(p); if (s !== null) cands.push(s); } });
    for (const w of m.walls || []) if (over(w.base, w.top)) for (const p of [w.a, w.b]) { const s = on(p); if (s !== null) cands.push(s); }
    const near = cands.map((s) => [s, Math.abs(s - raw) * pxm]).filter(([, d]) => d < 12).sort((x, y) => x[1] - y[1])[0];
    if (near) { u = near[0]; joint = true; }
    const trial = structuredClone(m), p = [A[0] + U[0] * u, A[1] + U[1] * u];
    if (!this.splitShared(trial, i, k, u, p)) return null;
    let a = this.P([...p, z0]), b = this.P([...p, z1]);
    // in a plan (looking down the seam) a tick across the wall shows where it goes
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 2) { const n = faceAxes(m, i, k).n, c = this.P([p[0] + n[0] * 0.6, p[1] + n[1] * 0.6, z0]), e2 = this.P([p[0] - n[0] * 0.6, p[1] - n[1] * 0.6, z0]); a = c; b = e2; }
    return {
      what: 'wall split',
      mutate: (x) => this.splitShared(x, i, k, u, p),
      draw: () => this.face(m, i, k, true) + line(a[0], a[1], b[0], b[1], { stroke: 'var(--glass)', w: 2.2 }) + (joint ? this.snapMark(a, 'end') : '') + this.note(p, z1, `${Math.round(u * 1000)} | ${Math.round((len - u) * 1000)} mm${joint ? ' | where a wall meets it' : ''}`),
    };
  }

  // A face split at u, and the faces of other zones sharing it split at the same point p (one wall).
  splitShared(m, i, k, u, p) {
    const share = sharingFaces(m, i, k);
    if (!splitFace(m, i, k, u)) return false;
    for (const [j, q] of share) {
      const { A, U } = faceAxes(m, j, q), len = faceLength(m, j, q), v = (p[0] - A[0]) * U[0] + (p[1] - A[1]) * U[1];
      if (v > 0.05 && v < len - 0.05) splitFace(m, j, q, v);
    }
    return true;
  }

  // ---------- Corner and Extend ----------
  // the drawn wall under the pointer (its line on its base level, on the sheet) and where along it
  wallUnder(e) {
    const m = this.massing(), [x, y] = this.px(e);
    let best = null;
    for (const w of m?.walls || []) {
      if (w.onFace) continue;
      const z = m.levels[w.base].z, a = this.P([...w.a, z]), b = this.P([...w.b, z]), dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)), dd = Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
      if (dd < 10 && (!best || dd < best.dd)) best = { w, t, dd };
    }
    return best;
  }
  trimAt(e) {
    const m = this.massing(), h = this.wallUnder(e);
    if (!m || !h) return null;
    const mark = (w, o) => { const z = m.levels[w.base].z, a = this.P([...w.a, z]), b = this.P([...w.b, z]); return line(a[0], a[1], b[0], b[1], o); };
    let g = (this.first ? mark(this.first.w, { stroke: 'var(--sun)', w: 4, op: 0.6 }) : '') + mark(h.w, { stroke: 'var(--glass)', w: 4, op: 0.5 });
    if (this.first && this.first.w.id !== h.w.id) {
      const trial = structuredClone(m);
      if (this.tool === 'corner') cornerWalls(trial, this.first.w.id, h.w.id, this.first.t, h.t); else extendWall(trial, this.first.w.id, h.w.id, h.t);
      for (const id of [this.first.w.id, h.w.id]) { const w = trial.walls.find((x) => x.id === id); if (w) g += mark(w, { stroke: 'var(--glass)', w: 1.6, dash: '5 3' }); }
    }
    const word = this.tool === 'corner' ? (this.first ? 'the second wall' : 'the first wall') : this.first ? 'the wall to extend' : 'the wall to extend to';
    return { what: '', mutate: null, draw: () => g + this.noteAt(e, `pick ${word}`) };
  }
  noteAt(e, text) { const [x, y] = this.px(e); return label(x + 12, y - 12, text, { size: 9, fill: 'var(--glass)', anchor: 'start' }); }
  trimClick(e) {
    const h = this.wallUnder(e);
    if (!h) return;
    if (!this.first) { this.first = h; this.preview(e); return; }
    if (h.w.id === this.first.w.id) return;
    const f = this.first;
    this.first = null;
    if (this.tool === 'corner') this.onChange((x) => cornerWalls(x, f.w.id, h.w.id, f.t, h.t), 'walls joined at a corner');
    else this.onChange((x) => extendWall(x, f.w.id, h.w.id, h.t), 'wall extended');
    this.preview(e);
  }

  // ---------- Draw zone (an imported model) ----------
  // the corner the pointer gives: a model corner on this level (within 10 px), else on a wall's line
  // there (8 px), else 45° steps from the last corner with Shift, else where it is
  roomPoint(e) {
    const q = this.ctx?.pointAt(e), L = this.ctx?.level?.();
    if (!q || !Number.isInteger(L)) return null;
    const [x, y] = this.px(e), { pts, segs } = this.roomSnaps(L), P = (p) => this.P([p[0], p[1], 0]);
    let best = null;
    for (const p of pts) { const s = P(p), d = Math.hypot(s[0] - x, s[1] - y); if (d < 10 && (!best || d < best.d)) best = { p, d, kind: 'end' }; }
    if (!best) for (const [a, b] of segs) {
      const A = P(a), B = P(b), dx = B[0] - A[0], dy = B[1] - A[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / l2)), d = Math.hypot(A[0] + dx * t - x, A[1] + dy * t - y);
      if (d < 8 && (!best || d < best.d)) best = { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d, kind: 'on' };
    }
    const last = this.room.pts[this.room.pts.length - 1];
    if (!best && e.shiftKey && last) {
      // 45° steps from the plan's right as its north turns it
      const u = this.ctx?.axes?.()?.[0] || [1, 0], base = Math.atan2(u[1], u[0]);
      const ang = base + Math.round((Math.atan2(q[1] - last[1], q[0] - last[0]) - base) / (Math.PI / 4)) * (Math.PI / 4), r = Math.hypot(q[0] - last[0], q[1] - last[1]);
      best = { p: [last[0] + Math.cos(ang) * r, last[1] + Math.sin(ang) * r], kind: 'angle' };
    }
    return best || { p: q, kind: null };
  }
  roomClick(e) {
    const L = this.ctx?.level?.();
    if (!Number.isInteger(L)) { this.onMessage('Draw zones in a plan view: the zone stands on its level.'); return; }
    const r = this.roomPoint(e), pts = this.room.pts;
    if (!r) return;
    if (this.room.level !== null && this.room.level !== L) { pts.length = 0; }
    this.room.level = L;
    // the first corner clicked again: the zone made
    if (pts.length >= 3) { const a = this.P([...pts[0], 0]), b = this.P([...r.p, 0]); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 10) { this.roomDone(); this.preview(e); return; } }
    pts.push(r.p);
    this.preview(e);
  }
  roomDone() {
    const { pts, level } = this.room;
    if (pts.length >= 3) this.onDrawZone(pts.map((p) => [...p]), level);
    this.room = { pts: [], level: null };
  }
  roomAt(e) {
    const r = this.roomPoint(e), pts = this.room.pts;
    return {
      what: '', mutate: null,
      draw: () => {
        if (!r) return e ? this.noteAt(e, 'draw zones in a plan view') : '';
        const all = [...pts, r.p].map((p) => this.P([p[0], p[1], 0]));
        let g = all.length > 2 ? poly(all, { fill: 'var(--glass)', op: 0.1 }) : '';
        for (let i = 0; i + 1 < all.length; i++) g += line(all[i][0], all[i][1], all[i + 1][0], all[i + 1][1], { stroke: 'var(--glass)', w: i + 2 === all.length ? 1.2 : 2, dash: i + 2 === all.length ? '5 3' : undefined });
        if (all.length > 2) g += line(all[all.length - 1][0], all[all.length - 1][1], all[0][0], all[0][1], { stroke: 'var(--glass)', w: 1, dash: '2 3' });
        const at = all[all.length - 1];
        return g + this.snapMark(at, r.kind === 'angle' ? 'align' : r.kind) + (e ? this.noteAt(e, pts.length < 3 ? 'click the corners of the zone' : 'click the first corner, or Enter, to make it') : '');
      },
    };
  }

  // ---------- Roof (a capped loft trimming the zones it covers) ----------
  // Two outlines drawn in a plan, each a set of segments: the eave boundary, then the ridge (one segment)
  // or a deck (a closed outline). The settings bar picks how a click draws (Line, with Chain; Rectangle;
  // Select walls, Tab offering the loop of walls through the one under the pointer) and, once the eave
  // is closed, which outline is drawn. Ctrl+Z or Backspace takes back the last step; Esc clears both, Esc
  // again ends the tool; Enter ends the line being drawn, Enter again makes the roof.
  static roofPart() { return { segs: [], run: null, hist: [] }; }
  roofReset(level = null) { this.roof = { level, part: 'eave', eave: ModelTools.roofPart(), ridge: ModelTools.roofPart(), offer: null }; this.roofState(); }
  // Edit boundaries (a roof's pop-up): its eave boundary and ridge or deck as segments to draw over;
  // Enter twice puts them back in the roof (`editing`), Esc leaves it as it was
  roofLoad(r) {
    const segs = (P, closedRing) => P.map((a, i) => [[...a], [...P[(i + 1) % P.length]]]).slice(0, closedRing ? P.length : P.length - 1);
    this.roofReset();
    Object.assign(this.roof, { editing: r.id, part: 'eave' });
    this.roof.eave.segs = segs(r.eave, true);
    this.roof.ridge.segs = r.ridge.line ? segs(r.ridge.line, false) : segs(r.ridge.poly, true);
    this.roofState();
  }
  roofState() { const r = this.roof; if (r) this.onRoofState({ part: r.part, eaveClosed: !!roofLoop(r.eave.segs), drawn: !!(r.eave.segs.length || r.ridge.segs.length || r.eave.run || r.ridge.run) }); }
  // which outline the clicks draw (the settings bar's Drawing)
  roofPartSet(part) { if (!this.roof) return; this.roof.part = part; this.roof.offer = null; this.roofState(); if (this.last) this.preview(this.last); }
  // the corner the pointer gives: a zone's corner or a corner drawn (10 px), else a point on a wall or
  // on a segment drawn (8 px); drawing the ridge, also the eave boundary's middles; else Shift's 45°
  // steps from the line's start; else where it is
  roofPoint(e) {
    const q = this.ctx?.pointAt(e), L = this.ctx?.level?.(), r = this.roof;
    if (!q || !Number.isInteger(L)) return null;
    const [x, y] = this.px(e), P = (p) => this.P([p[0], p[1], 0]), { pts, segs } = this.roofSnaps(L);
    const allPts = [...pts], allSegs = [...segs];
    for (const part of [r.eave, r.ridge]) for (const [a, b] of part.segs) { allPts.push(a, b); allSegs.push([a, b]); }
    for (const part of [r.eave, r.ridge]) if (part.run) allPts.push(part.run);
    if (r.part === 'ridge') for (const [a, b] of r.eave.segs) allPts.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    let best = null;
    for (const p of allPts) { const sp = P(p), d = Math.hypot(sp[0] - x, sp[1] - y); if (d < 10 && (!best || d < best.d)) best = { p, d, kind: 'end' }; }
    if (!best) for (const [a, b] of allSegs) {
      const A = P(a), B = P(b), dx = B[0] - A[0], dy = B[1] - A[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / l2)), d = Math.hypot(A[0] + dx * t - x, A[1] + dy * t - y);
      if (d < 8 && (!best || d < best.d)) best = { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d, kind: 'on' };
    }
    const from = r[r.part].run;
    if (!best && e.shiftKey && from) {
      const ang = Math.round(Math.atan2(q[1] - from[1], q[0] - from[0]) / (Math.PI / 4)) * (Math.PI / 4), len = Math.hypot(q[0] - from[0], q[1] - from[1]);
      best = { p: [from[0] + Math.cos(ang) * len, from[1] + Math.sin(ang) * len], kind: 'angle' };
    }
    return best || { p: q, kind: null };
  }
  // Select walls: the wall under the pointer (8 px), as a segment
  roofWallAt(e) {
    const L = this.ctx?.level?.();
    if (!Number.isInteger(L)) return null;
    const [x, y] = this.px(e), P = (p) => this.P([p[0], p[1], 0]);
    let best = null;
    for (const s of this.roofSnaps(L).segs) {
      const A = P(s[0]), B = P(s[1]), dx = B[0] - A[0], dy = B[1] - A[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / l2)), d = Math.hypot(A[0] + dx * t - x, A[1] + dy * t - y);
      if (d < 8 && (!best || d < best.d)) best = { s, d };
    }
    return best?.s || null;
  }
  // a rectangle from corner a to the opposite corner c, square to the plan as drawn (the north chosen
  // for it up: the building's or true north); null when it has no width or depth
  rectOf(a, c) {
    const [u, v] = this.ctx?.axes?.() || [[1, 0], [0, 1]], d = [c[0] - a[0], c[1] - a[1]], du = d[0] * u[0] + d[1] * u[1], dv = d[0] * v[0] + d[1] * v[1];
    if (Math.abs(du) < 1e-3 || Math.abs(dv) < 1e-3) return null;
    const b = [a[0] + u[0] * du, a[1] + u[1] * du], e = [a[0] + v[0] * dv, a[1] + v[1] * dv];
    return [[...a], b, [...c], e];
  }
  roofSave(S) { S.hist.push({ segs: S.segs.map((s) => s.map((p) => [...p])), run: S.run && [...S.run] }); }
  roofClick(e) {
    const L = this.ctx?.level?.();
    if (!Number.isInteger(L)) { this.onMessage('Draw the roof in a plan view.'); return; }
    if (this.roof.level !== null && this.roof.level !== L) this.roofReset();
    this.roof.level = L;
    const r = this.roof, S = r[r.part], mode = this.roofMode();
    // an outline already whole (the eave boundary closed; a ridge or deck made) drawn again: a new one
    // (Ctrl+Z brings the old back)
    if (!S.run && (r.part === 'eave' ? roofLoop(S.segs) : roofRidge(S.segs))) { this.roofSave(S); S.segs = []; }
    if (mode.draw === 'walls') {
      const take = r.offer || (this.roofWallAt(e) && [this.roofWallAt(e)]);
      if (!take) return;
      this.roofSave(S);
      const k = (p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`, has = new Set(S.segs.map(([a, b]) => [k(a), k(b)].sort().join('|')));
      for (const [a, b] of take) if (!has.has([k(a), k(b)].sort().join('|'))) S.segs.push([[...a], [...b]]);
      r.offer = null;
    } else {
      const pt = this.roofPoint(e);
      if (!pt) return;
      this.roofSave(S);
      if (!S.run) S.run = [...pt.p];
      else if (mode.draw === 'rect') {
        const [a, c] = [S.run, pt.p], q = this.rectOf(a, c);
        if (q) S.segs.push([q[0], q[1]], [q[1], q[2]], [q[2], q[3]], [q[3], q[0]]);
        S.run = null;
      } else {
        if (Math.hypot(pt.p[0] - S.run[0], pt.p[1] - S.run[1]) > 1e-3) S.segs.push([S.run, [...pt.p]]);
        S.run = mode.chain && !roofLoop(S.segs) ? [...pt.p] : null;
      }
    }
    // the eave boundary just closed: on to the ridge
    if (r.part === 'eave' && !S.run && roofLoop(S.segs)) r.part = 'ridge';
    this.roofState();
    this.preview(e);
  }
  roofUndo() {
    const r = this.roof;
    let S = r[r.part];
    if (!S.hist.length && r.part === 'ridge') { r.part = 'eave'; S = r.eave; }
    const h = S.hist.pop();
    if (h) { S.segs = h.segs; S.run = h.run; }
    r.offer = null;
    this.roofState();
  }
  // Enter: the line being drawn ended; with none, the roof made
  roofEnter() {
    const r = this.roof, S = r[r.part];
    if (S.run) { this.roofSave(S); S.run = null; if (r.part === 'eave' && roofLoop(S.segs)) r.part = 'ridge'; this.roofState(); return; }
    const eave = roofLoop(r.eave.segs);
    if (eave && r.part === 'eave' && !r.ridge.segs.length) { r.part = 'ridge'; this.roofState(); return; }
    if (!eave) { this.onMessage('Close the eave boundary first: its segments must make one loop.'); return; }
    const ridge = roofRidge(r.ridge.segs);
    if (!ridge) { this.onMessage(r.ridge.segs.length ? 'The ridge must be one straight line, or a deck one closed outline.' : 'Draw the ridge (a line) or a deck (a closed outline) inside the eave boundary.'); return; }
    this.onRoof({ eave, ridge, level: r.level, replace: r.editing ?? null });
    if (r.editing !== undefined && r.editing !== null) { this.stop(); return; }
    this.roofReset();
  }
  roofKey(e) {
    const r = this.roof, ctrlZ = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey;
    if (ctrlZ || e.key === 'Backspace') { this.roofUndo(); return true; }
    if (e.key === 'Enter') { this.roofEnter(); return true; }
    if (e.key === 'Escape') {
      if (r.eave.segs.length || r.ridge.segs.length || r.eave.run || r.ridge.run || r.offer) { this.roofReset(r.level); return true; }
      return false; // nothing drawn: Esc ends the tool
    }
    // Select walls: Tab offers the loop of walls through the one under the pointer (again: none)
    if (e.key === 'Tab' && this.roofMode().draw === 'walls' && this.last) {
      const s = this.roofWallAt(this.last), L = this.ctx?.level?.();
      r.offer = r.offer || !s ? null : this.roofLoopAt(L, s);
      return true;
    }
    return false;
  }
  roofAt(e) {
    const r = this.roof, mode = this.roofMode(), walls = mode.draw === 'walls', pt = walls ? null : this.roofPoint(e), wall = walls && e ? this.roofWallAt(e) : null;
    return {
      what: '', mutate: null,
      draw: () => {
        if (!Number.isInteger(this.ctx?.level?.())) return e ? this.noteAt(e, 'draw the roof in a plan view') : '';
        const P = (p) => this.P([p[0], p[1], 0]), seg = (a, b, o) => { const A = P(a), B = P(b); return line(A[0], A[1], B[0], B[1], o); };
        let g = '';
        const eave = roofLoop(r.eave.segs), ridge = roofRidge(r.ridge.segs), on = (part) => r.part === part;
        if (eave) g += poly(eave.map(P), { fill: 'var(--glass)', op: 0.08 });
        // the faces it would make: their edges in plan
        if (eave && ridge) try { for (const f of roofFaces(eave, 0, ridge, 1)) if (!f.upright) f.pts.forEach((a, i) => { g += seg(a, f.pts[(i + 1) % f.pts.length], { stroke: '#D9822B', w: 0.8, op: 0.7 }); }); } catch { /* not yet a roof */ }
        for (const [a, b] of r.eave.segs) g += seg(a, b, { stroke: 'var(--glass)', w: on('eave') ? 2.4 : 1.6, dash: '10 3 2 3' });
        for (const [a, b] of r.ridge.segs) g += seg(a, b, { stroke: '#D9822B', w: on('ridge') ? 2.6 : 1.8 });
        const S = r[r.part], col = r.part === 'eave' ? 'var(--glass)' : '#D9822B';
        if (S.run && pt) {
          if (mode.draw === 'rect') { const q = this.rectOf(S.run, pt.p); if (q) g += poly(q.map(P), { fill: 'none', stroke: col, w: 1.4, dash: '4 3' }); }
          else g += seg(S.run, pt.p, { stroke: col, w: 1.4, dash: '4 3' });
        }
        if (r.offer) for (const [a, b] of r.offer) g += seg(a, b, { stroke: col, w: 4, op: 0.6 });
        else if (wall) g += seg(wall[0], wall[1], { stroke: col, w: 4, op: 0.6 });
        const what = r.part === 'eave' ? 'eave boundary' : 'ridge or deck';
        const note = walls ? (r.offer ? 'click to take the loop offered (Tab: none)' : `click walls for the ${what} (Tab: the loop through this one)`)
          : S.run ? (mode.draw === 'rect' ? 'click the opposite corner' : 'click the next corner (Enter: end the line)')
          : r.part === 'eave' ? (eave ? 'Enter: on to the ridge; or draw the eave again' : "click the eave boundary's first corner")
          : ridge ? 'Enter: make the roof' : 'draw the ridge (on the boundary: a gable) or a deck';
        return g + (pt ? this.snapMark(P(pt.p), pt.kind === 'angle' ? 'align' : pt.kind) : '') + (e ? this.noteAt(e, note) : '');
      },
    };
  }

  // ---------- Cut rooms with a wall (an imported model: Draw wall, Split zone) ----------
  // in a plan, the wall's corners clicked (snapping as Draw zone does), as a polyline: once it has run
  // right across a room (in through one side, out through another) and the last click is not inside a
  // room, each room it crossed is cut in two along it. A click inside a room goes on drawing (a wall
  // with corners); Enter cuts what it crosses so far, Backspace takes the last corner back, Esc lets it
  // go. With Chain on, the next wall starts where this one ended.
  // The wall's end: snapped as a massing's wall is (the model's corners and walls on this level, their
  // middles, square onto one from the start, in line with an end along the plan's right and up as its
  // north turns them; Shift: 45° steps from those).
  cutPoint(e) {
    const q = this.ctx?.pointAt(e), L = this.ctx?.level?.();
    if (!q || !Number.isInteger(L)) return null;
    const P = (p) => this.P([p[0], p[1], 0]), d = (p, s) => { const a = P(p), b = P(s); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    // from the last corner: square onto a wall from it (perp), Shift held at 45° steps from it
    const start = this.room.level === L ? this.room.pts.at(-1) ?? null : null;
    return snapTo(this.roomSnaps(L).segs, q, e.shiftKey, start, d, { axes: this.ctx?.axes?.() });
  }
  cutClick(e) {
    const L = this.ctx?.level?.();
    if (!Number.isInteger(L)) { this.onMessage('Draw the wall in a plan view: it cuts the rooms on that level.'); return; }
    const r = this.cutPoint(e), pts = this.room.pts;
    if (!r) return;
    if (this.room.level !== null && this.room.level !== L) pts.length = 0;
    this.room.level = L;
    if (!pts.length) { pts.push(r.p); this.preview(e); return; }
    const a = pts.at(-1), b = r.p;
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) <= 0.05) return;
    pts.push(b);
    // across a room and ended outside one (on a wall, or beyond): cut; else a corner, drawing on
    if (this.imported.cutAlongPreview(pts, L).length && !this.imported.insideRoom(b, L)) this.cutDone(false);
    this.preview(e);
  }
  // the wall drawn so far made (enter: asked for, so a wall crossing nothing says so); Chain on: the
  // next starts at its end
  cutDone(enter) {
    const pts = this.room.pts, L = this.room.level;
    if (pts.length < 2) return;
    if (!this.imported.cutAlongPreview(pts, L).length && !enter) return;
    const end = pts.at(-1);
    this.room = this.wallProps().chain ? { pts: [end], level: L } : { pts: [], level: null };
    this.imported.cutAlong(pts, L);
  }
  cutAt(e) {
    const r = this.cutPoint(e), pts = this.room.pts;
    return {
      what: '', mutate: null,
      draw: () => {
        if (!r) return e ? this.noteAt(e, 'draw the wall in a plan view') : '';
        const at = this.P([r.p[0], r.p[1], 0]);
        let g = '';
        // the ends it lines up with, traced to it
        for (const q of r.kind === 'align' ? r.refs || [] : []) { const s = this.P([q[0], q[1], 0]); g += line(s[0], s[1], at[0], at[1], { stroke: 'var(--sun)', w: 1, dash: '3 3' }); }
        let note = "click the wall's start";
        if (pts.length) {
          const all = [...pts, r.p], crossed = this.imported.cutAlongPreview(all, this.room.level);
          // the part each room crossed gives the new room
          for (const x of crossed) for (const P of x.part) g += poly(P.map((p) => this.P([p[0], p[1], 0])), { fill: 'var(--glass)', op: 0.12 });
          // the wall as it will stand: its assembly's thickness either side of each run (the surface
          // the rooms then share is its middle); the last run dashed, its length and bearing on it
          const h = (this.wallThickness(this.wallProps().asm) || 0.2) / 2;
          for (let k = 0; k + 1 < all.length; k++) {
            const s0 = all[k], s1 = all[k + 1], len = Math.hypot(s1[0] - s0[0], s1[1] - s0[1]);
            if (len <= 0.01) continue;
            const u = [(s1[0] - s0[0]) / len, (s1[1] - s0[1]) / len], n = [-u[1], u[0]];
            const C = [[s0, -h], [s1, -h], [s1, h], [s0, h]].map(([q, kk]) => this.P([q[0] + n[0] * kk, q[1] + n[1] * kk, 0]));
            g += poly(C, { fill: 'var(--glass)', op: 0.25 }) + poly(C, { stroke: 'var(--glass)', w: 1.2 });
            const a = this.P([s0[0], s0[1], 0]), b = this.P([s1[0], s1[1], 0]);
            g += line(a[0], a[1], b[0], b[1], { stroke: 'var(--glass)', w: 1.2, dash: k + 2 === all.length ? '6 3' : null });
            if (k + 2 === all.length) {
              const ang = (Math.atan2(s1[1] - s0[1], s1[0] - s0[0]) * 180) / Math.PI;
              g += label((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 12, `${Math.round(len * 1000)} mm | ${Math.round(((ang % 360) + 360) % 360)}°`, { size: 9, fill: 'var(--glass)' });
            }
          }
          note = crossed.length && !this.imported.insideRoom(r.p, this.room.level) ? `click to cut ${crossed.map((x) => x.zone).join(', ')} along it` : crossed.length ? 'click a corner, or on a wall to end it (Enter: cut now)' : pts.length > 1 ? 'click a corner, or on the far wall to cut (Backspace: back one)' : 'click a corner, or on the far wall to cut';
        }
        return g + this.snapMark(at, r.kind) + (e ? this.noteAt(e, note) : '');
      },
    };
  }

  // ---------- Push/pull on an imported model's wall ----------
  // the wall under the pointer: { name, poly (its corners, building coordinates), n (outward, in plan) }
  pushImportedAt(e) {
    const w = this.imported.wallAt(e, this.ctx);
    if (!w) return null;
    return { what: '', mutate: null, wall: w, draw: () => this.importedWall(w.poly, 0, w.n) };
  }
  // the wall drawn d (m) out along n: in a plan its foot as a thick line, in 3D the face
  importedWall(P, d, n, quiet = false, col = 'var(--glass)') {
    const at = (p) => this.P([p[0] + n[0] * d, p[1] + n[1] * d, p[2]]);
    if (this.ctx) {
      const lo = Math.min(...P.map((p) => p[2])), base = P.filter((p) => p[2] - lo < 0.01).map(at);
      const [a, b] = base.length >= 2 ? [base[0], base[base.length - 1]] : [at(P[0]), at(P[1])];
      return line(a[0], a[1], b[0], b[1], { stroke: col, w: quiet ? 1.2 : 4, dash: quiet ? '4 3' : undefined });
    }
    const pts = P.map(at);
    return (quiet ? '' : poly(pts, { fill: col, op: 0.18 })) + poly(pts, { stroke: col, w: quiet ? 1.2 : 2, dash: quiet ? '4 3' : undefined });
  }
  // A surface of an imported model: a wall as importedWall draws it, a floor or roof by its outline
  importedFace(f, picked, col = 'var(--glass)') {
    if (f.type === 'Wall') return this.importedWall(f.poly, 0, [0, 0], !picked, col);
    const pts = f.poly.map((p) => this.P(p));
    return (picked ? poly(pts, { fill: col, op: 0.18 }) : '') + poly(pts, { stroke: col, w: picked ? 2 : 1.2, dash: picked ? undefined : '4 3' });
  }
  // A zone of an imported model: in a plan its floors, in 3D all its surfaces
  importedZone(name, col, quiet = false) {
    const fs = this.imported.zoneSurfaces(name).filter((f) => !this.ctx || f.type === 'Floor');
    return fs.map((f) => { const pts = f.poly.map((p) => this.P(p)); return (quiet || !this.ctx ? '' : poly(pts, { fill: col, op: 0.12 })) + poly(pts, { stroke: col, w: quiet ? 1.2 : 2, dash: quiet ? '4 3' : undefined }); }).join('');
  }

  // ---------- Align, Merge zones, Merge surfaces and Remove seam on an imported model ----------
  // Align: the wall to align to, then a wall parallel to it, pushed onto its plane (as Push/pull)
  alignImportedAt(e) {
    const h = this.imported.wallAt(e, this.ctx), ref = this.alignRef;
    let g = ref ? this.importedWall(ref.poly, 0, ref.n, false, 'var(--sun)') : '', note = ref ? 'pick the wall to align' : 'pick the wall to align to';
    if (h && h.name !== ref?.name) {
      const d = ref ? this.alignDistImported(ref, h) : 0;
      g += this.importedWall(h.poly, 0, h.n, !!ref);
      if (d === null) note = 'not parallel to the wall picked';
      else if (d) g += this.importedWall(h.poly, d, h.n);
    }
    return { what: '', mutate: null, draw: () => g + (e ? this.noteAt(e, note) : '') };
  }
  // how far wall w goes out along its own normal to stand in ref's plane; null when not parallel
  alignDistImported(ref, w) {
    if (Math.abs(ref.n[0] * w.n[1] - ref.n[1] * w.n[0]) > Math.sin(Math.PI / 360)) return null;
    return (ref.poly[0][0] - w.poly[0][0]) * w.n[0] + (ref.poly[0][1] - w.poly[0][1]) * w.n[1];
  }
  alignImportedClick(e) {
    const h = this.imported.wallAt(e, this.ctx);
    if (!h) return;
    if (!this.alignRef) { this.alignRef = h; this.preview(e); return; }
    if (h.name === this.alignRef.name) return;
    const d = this.alignDistImported(this.alignRef, h);
    if (d === null) { this.onMessage('Align: pick a wall parallel to the wall picked.'); return; }
    if (Math.abs(d) > 1e-6) this.imported.push(h.name, d);
    if (!this.alignMultiple()) this.alignRef = null;
    this.preview(e);
  }
  // Merge zones: the zones picked (the first orange: its settings kept) and the one under the pointer
  mergeImportedAt(e) {
    const z = this.imported.zoneAt(e, this.ctx), n = this.picked.length;
    const note = n > 1 ? `Enter to merge ${n} zones` : n ? (this.mergeMultiple() ? 'click the zones to merge with it' : 'click the zone to merge with it') : 'click the zone whose settings to keep';
    return {
      what: '', mutate: null, target: z ? { zone: z } : null,
      draw: () => this.picked.map((x, q) => this.importedZone(x, q ? 'var(--glass)' : 'var(--sun)')).join('') + (z && !this.picked.includes(z) ? this.importedZone(z, 'var(--glass)', true) : '') + (e ? this.noteAt(e, note) : ''),
    };
  }
  // Merge surfaces: the surfaces picked and the one under the pointer
  mergeFacesImportedAt(e) {
    const s = this.imported.surfaceAt(e, this.ctx);
    return {
      what: '', mutate: null, target: s,
      draw: () => this.picked.map((x) => this.importedFace(x, true)).join('') + (s && !this.picked.some((x) => x.name === s.name) ? this.importedFace(s, false) : '') + (e && this.picked.length > 1 ? this.noteAt(e, `Enter to merge ${this.picked.length}`) : ''),
    };
  }
  // Remove seam: of the surface under the pointer, the seam nearest it
  seamImportedAt(e) {
    const s = this.imported.surfaceAt(e, this.ctx);
    if (!s) return null;
    const [x, y] = this.px(e);
    let best = null;
    for (const m of this.imported.seamsOf(s.name)) {
      const a = this.P(m.a), b = this.P(m.b), dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)), d = Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
      if (!best || d < best.d) best = { ...m, d, A: a, B: b };
    }
    return {
      what: '', mutate: null, seam: best && { names: [s.name, best.with] },
      draw: () => this.importedFace(s, false) + (best ? line(best.A[0], best.A[1], best.B[0], best.B[1], { stroke: 'var(--sun)', w: 3 }) + (Math.hypot(best.B[0] - best.A[0], best.B[1] - best.A[1]) < 3 ? this.snapMark(best.A, 'end') : '') : '') + (e ? this.noteAt(e, best ? 'click to take out the seam' : 'no seam on this surface') : ''),
    };
  }
  seamImportedClick(e) {
    const plan = this.planAt(e);
    if (plan?.seam) this.imported.mergeSurfaces(plan.seam.names);
    if (this.last) this.preview(this.last);
  }
  pressPushImported(e) {
    const plan = this.planAt(e), w = plan?.wall;
    if (!w) return;
    const c = [0, 1, 2].map((k) => w.poly.reduce((t, p) => t + p[k], 0) / w.poly.length), a = this.P(c), b = this.P([c[0] + w.n[0], c[1] + w.n[1], c[2]]);
    this.pushing = { imported: w, x0: e.clientX, y0: e.clientY, dir: [b[0] - a[0], b[1] - a[1]], d: 0, moved: false, at: c, el: this.ctx?.el || this.view.renderer.domElement };
    this.pushing.el.setPointerCapture?.(e.pointerId);
  }
  dragPushImported(e) {
    const p = this.pushing, dx = e.clientX - p.x0, dy = e.clientY - p.y0;
    if (!p.moved && Math.hypot(dx, dy) < 3) return;
    p.moved = true;
    const l2 = p.dir[0] ** 2 + p.dir[1] ** 2 || 1, step = e.shiftKey ? 0.1 : SNAP, w = p.imported;
    p.d = Math.round(((dx * p.dir[0] + dy * p.dir[1]) / l2) / step) * step;
    this.out.innerHTML = this.importedWall(w.poly, 0, w.n, true) + this.importedWall(w.poly, p.d, w.n) + this.note([p.at[0] + w.n[0] * p.d, p.at[1] + w.n[1] * p.d], p.at[2], `${p.d > 0 ? '+' : ''}${Math.round(p.d * 1000)} mm`);
  }
  releasePushImported(e) {
    const p = this.pushing;
    this.pushing = null;
    p.el.releasePointerCapture?.(e.pointerId);
    if (!p.moved) { askNumber(this.ctx?.el || this.view.container, e, 'push out (+) or in (−), mm', (x) => this.imported.push(p.imported.name, x / 1000), true); return; }
    if (p.d) this.imported.push(p.imported.name, p.d);
    if (this.last) this.preview(this.last);
  }

  // ---------- Airflow path ----------
  // pressed in a plan: the stroke begins (on that plan's level)
  sketchStart(e) {
    const L = this.ctx?.level?.();
    if (!Number.isInteger(L)) { this.onMessage(this.tool === 'crowd' ? 'Draw people in a plan view.' : this.tool === 'room' ? 'Draw zones in a plan view: the zone stands on its level.' : 'Draw airflow paths in a plan view.'); return; }
    this.sketch = { raw: [this.ctx.pointAt(e)], level: L, el: this.ctx.el };
    this.sketch.el.setPointerCapture?.(e.pointerId);
    this.preview(e);
  }
  sketchTo(e) {
    const s = this.sketch, q = this.ctx?.pointAt(e), last = s.raw.at(-1);
    if (this.tool === 'crowd' || this.tool === 'light' || this.tool === 'furniture' || this.tool === 'room') { if (q) s.raw[1] = q; this.preview(e); return; }
    if (q && Math.hypot(q[0] - last[0], q[1] - last[1]) > 0.05) s.raw.push(q);
    this.preview(e);
  }
  sketchDone(e) {
    const s = this.sketch;
    this.sketch = null;
    s.el.releasePointerCapture?.(e.pointerId);
    if (this.tool === 'crowd' || this.tool === 'light' || this.tool === 'furniture' || this.tool === 'room') { this.sketch = s; this.dragDone(e); this.sketch = null; this.preview(e); return; }
    const len = s.raw.reduce((t, p, i) => (i ? t + Math.hypot(p[0] - s.raw[i - 1][0], p[1] - s.raw[i - 1][1]) : 0), 0);
    if (len < 0.5) { this.preview(e); return; }
    // an imported model: the openings placed where the curve crosses its walls (the path not kept)
    if (this.imported?.isOn()) { this.imported.path(curveOf(simplify(s.raw, toleranceOf(this.pathSmooth()))), s.level); this.preview(e); return; }
    this.onChange((x) => (addPath(x, { raw: s.raw, level: s.level, smooth: this.pathSmooth() }) ? undefined : false), 'airflow path drawn');
    this.preview(e);
  }
  // the stroke as drawn, and the curve it will be
  sketchAt(e) {
    const s = this.sketch;
    if (!s) return { what: '', mutate: null, draw: () => (e ? this.noteAt(e, 'press and draw the way the air goes') : '') };
    return {
      what: '', mutate: null,
      draw: () => {
        const raw = s.raw.map((q) => this.P(q)), curve = s.raw.length > 1 ? curveOf(simplify(s.raw, toleranceOf(this.pathSmooth()))).map((q) => this.P(q)) : [];
        const pl = (pts, o) => `<polyline points="${pts.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" ${o}/>`;
        return pl(raw, 'stroke="#2E86AB" stroke-width="1" stroke-dasharray="3 3" opacity="0.7"') + (curve.length > 1 ? pl(curve, 'stroke="#2E86AB" stroke-width="2.4" stroke-linecap="round"') : '');
      },
    };
  }

  // ---------- Align ----------
  // The lines a wall may be aligned by, on this plan's level (in 3D, all): each zone's sides, each drawn
  // wall's line and the two faces of its thickness. { kind: 'face', zone, face } or { kind: 'wall', id },
  // with a, b (plan) and z (its base level's height).
  alignLines(m) {
    const L = this.ctx?.level?.(), on = (x) => !Number.isInteger(L) || (x.base <= L && x.top > L), out = [];
    m.zones.forEach((z, i) => { if (on(z)) z.plate.forEach((a, k) => out.push({ kind: 'face', zone: i, face: k, a, b: z.plate[(k + 1) % z.plate.length], z: m.levels[z.base].z })); });
    for (const r of m.roofs || []) {
      if (Number.isInteger(L) && (L < r.base - 1 || L >= r.top)) continue; // a roof shows in the plans of the storeys it caps and those it spans
      const z = m.levels[r.base]?.z ?? 0;
      r.eave.forEach((a, k) => out.push({ kind: 'roof', id: r.id, which: 'eave', k, a, b: r.eave[(k + 1) % r.eave.length], z }));
      const R = r.ridge.line || r.ridge.poly;
      for (let k = 0; k < (r.ridge.line ? 1 : R.length); k++) out.push({ kind: 'roof', id: r.id, which: 'ridge', k, a: R[k], b: R[(k + 1) % R.length], z });
    }
    for (const w of m.walls || []) {
      const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
      if (!on(w) || len < 1e-6) continue;
      const n = [-(w.b[1] - w.a[1]) / len, (w.b[0] - w.a[0]) / len], t = this.wallThickness(w.asm) || 0.2, side = w.side || 1;
      const off = w.line === 'exterior' ? -side * t / 2 : w.line === 'interior' ? side * t / 2 : 0;
      for (const k of [0, off - t / 2, off + t / 2]) {
        if (k !== 0 && Math.abs(k) < 1e-4) continue;
        out.push({ kind: 'wall', id: w.id, a: [w.a[0] + n[0] * k, w.a[1] + n[1] * k], b: [w.b[0] + n[0] * k, w.b[1] + n[1] * k], z: m.levels[w.base].z });
      }
    }
    return out;
  }
  // the line under the pointer (within 10 px), nearest first
  alignUnder(e, m) {
    const [x, y] = this.px(e);
    let best = null;
    for (const l of this.alignLines(m)) {
      const a = this.P([...l.a, l.z]), b = this.P([...l.b, l.z]), dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)), dd = Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
      if (dd < 10 && (!best || dd < best.dd)) best = { ...l, dd };
    }
    return best;
  }
  // The move that puts line `tgt` on line `ref`: the vector square to tgt (plan), or null when they are
  // not parallel (within half a degree).
  alignMove(ref, tgt) {
    const u = (l) => { const d = [l.b[0] - l.a[0], l.b[1] - l.a[1]], n = Math.hypot(...d) || 1; return [d[0] / n, d[1] / n]; };
    const ur = u(ref), ut = u(tgt);
    if (Math.abs(ur[0] * ut[1] - ur[1] * ut[0]) > Math.sin(Math.PI / 360)) return null;
    const n = [-ut[1], ut[0]], d = (ref.a[0] - tgt.a[0]) * n[0] + (ref.a[1] - tgt.a[1]) * n[1];
    return [n[0] * d, n[1] * d];
  }
  // The move made: a zone's side pushed (with every zone sharing it, the walls on it and meeting it); a
  // drawn wall on a zone's side pushes that side; a drawn wall standing free moves.
  alignApply(m, tgt, v) {
    if (tgt.kind === 'roof') return moveRoofEdge(m, tgt.id, tgt.which, tgt.k, v) !== false;
    let face = tgt.kind === 'face' ? [tgt.zone, tgt.face] : null;
    if (!face) {
      const j = m.walls.findIndex((w) => w.id === tgt.id);
      m.zones.some((z, i) => z.plate.some((_, k) => (wallsOn(m, i, k).includes(j) ? ((face = [i, k]), true) : false)));
      if (!face) return moveWall(m, tgt.id, v) !== false;
    }
    const [i, k] = face, P = m.zones[i].plate, a = P[k], b = P[(k + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const N = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], d = v[0] * N[0] + v[1] * N[1]; // outward: the plate runs counterclockwise
    if (Math.abs(d) < 1e-6) return false;
    const took = pushWall(m, i, k, d);
    if (Math.abs(took - d) > 1e-3) this.onMessage(Math.abs(took) < 1e-6 ? 'That wall cannot move there: a zone would overlap another or cross itself.' : `That wall could only move ${Math.round(Math.abs(took) * 1000)} mm of the ${Math.round(Math.abs(d) * 1000)} mm.`);
    return Math.abs(took) > 1e-6;
  }
  alignAt(e) {
    const m = this.massing(), h = m && this.alignUnder(e, m);
    const mark = (l, o) => { const a = this.P([...l.a, l.z]), b = this.P([...l.b, l.z]); return line(a[0], a[1], b[0], b[1], o); };
    let g = this.alignRef ? mark(this.alignRef, { stroke: 'var(--sun)', w: 3 }) : '';
    let note = this.alignRef ? 'pick the wall to align' : 'pick the line to align to';
    if (h) {
      const v = this.alignRef && this.alignMove(this.alignRef, h);
      g += mark(h, { stroke: 'var(--glass)', w: 3, op: 0.6 });
      if (this.alignRef && !v) note = 'not parallel to the line picked';
      else if (v) g += mark({ ...h, a: [h.a[0] + v[0], h.a[1] + v[1]], b: [h.b[0] + v[0], h.b[1] + v[1]] }, { stroke: 'var(--glass)', w: 1.6, dash: '5 3' });
    }
    return { what: '', mutate: null, draw: () => g + (e ? this.noteAt(e, note) : '') };
  }
  alignClick(e) {
    const m = this.massing(), h = m && this.alignUnder(e, m);
    if (!h) return;
    if (!this.alignRef) { this.alignRef = h; this.preview(e); return; }
    const v = this.alignMove(this.alignRef, h);
    if (!v) { this.onMessage('Align: pick a wall parallel to the line picked.'); return; }
    if (Math.hypot(...v) > 1e-6) this.onChange((x) => (this.alignApply(x, h, v) ? undefined : false), 'wall aligned');
    if (!this.alignMultiple()) this.alignRef = null;
    this.preview(e);
  }

  // A face outlined, to push or pull; dragging draws the zone as it will be.
  pushAt(m, t) {
    if (!Number.isInteger(t.face)) return null;
    return { what: '', mutate: null, target: t, draw: () => this.face(m, t.zone, t.face) };
  }
  pressPush(e) {
    const m = this.massing(), plan = this.planAt(e);
    if (!plan?.target) return;
    const { zone: i, face: k } = plan.target, { A, U, n } = faceAxes(m, i, k), len = faceLength(m, i, k), [z0, z1] = zoneLevels(m, i);
    // the face's normal on the sheet: pixels per metre (the plan's own axes, drawn turned with the building)
    const mid = [A[0] + U[0] * len / 2, A[1] + U[1] * len / 2], zm = (z0 + z1) / 2, a = this.P([...mid, zm]), b = this.P([mid[0] + n[0], mid[1] + n[1], zm]);
    this.pushing = { i, k, x0: e.clientX, y0: e.clientY, dir: [b[0] - a[0], b[1] - a[1]], d: 0, moved: false, el: this.ctx?.el || this.view.renderer.domElement };
    this.pushing.el.setPointerCapture?.(e.pointerId);
  }
  dragPush(e) {
    const p = this.pushing, dx = e.clientX - p.x0, dy = e.clientY - p.y0;
    if (!p.moved && Math.hypot(dx, dy) < 3) return;
    p.moved = true;
    const l2 = p.dir[0] ** 2 + p.dir[1] ** 2 || 1, step = e.shiftKey ? 0.1 : SNAP, m = this.massing();
    p.d = Math.round(((dx * p.dir[0] + dy * p.dir[1]) / l2) / step) * step;
    const trial = structuredClone(m), taken = extrudeFace(trial, p.i, p.k, p.d), ok = Math.abs(taken) > 1e-6, [z0, z1] = zoneLevels(m, p.i);
    p.ok = ok; p.d = taken; // as far as it may go
    this.out.innerHTML = (ok ? this.box(trial.zones[p.i].plate, z0, z1) : this.face(m, p.i, p.k)) + this.note(m.zones[p.i].plate[p.k], z1, `${p.d > 0 ? '+' : ''}${Math.round(p.d * 1000)} mm`);
  }
  releasePush(e) {
    const p = this.pushing;
    this.pushing = null;
    p.el.releasePointerCapture?.(e.pointerId);
    if (!p.moved) {
      askNumber(this.ctx?.el || this.view.container, e, 'push out (+) or in (−), mm', (x) => this.onChange((m) => extrudeFace(m, p.i, p.k, x / 1000), 'face pushed or pulled'), true);
      return;
    }
    if (p.ok && p.d) this.onChange((m) => extrudeFace(m, p.i, p.k, p.d), `face ${p.d > 0 ? 'pushed out' : 'pulled in'} ${Math.round(Math.abs(p.d) * 1000)} mm`);
    if (this.last) this.preview(this.last);
  }

  // A face of a zone outlined, filled when it is the one acted on.
  face(m, i, k, quiet = false) {
    const [z0, z1] = zoneLevels(m, i), P = m.zones[i].plate, a = P[k], b = P[(k + 1) % P.length];
    const c = [this.P([...a, z0]), this.P([...b, z0]), this.P([...b, z1]), this.P([...a, z1])];
    return (quiet ? '' : poly(c, { fill: 'var(--glass)', op: 0.18 })) + poly(c, { stroke: 'var(--glass)', w: quiet ? 1.2 : 2, dash: quiet ? '4 3' : undefined });
  }

  // A zone as a box outlined in glass, its footprint at both levels and its corners.
  box(plate, z0, z1, quiet = false, color = 'var(--glass)') {
    const lo = plate.map((p) => this.P([...p, z0])), hi = plate.map((p) => this.P([...p, z1])), o = { stroke: color, w: quiet ? 1 : 1.6, dash: quiet ? '4 3' : undefined };
    return poly(lo, o) + poly(hi, o) + lo.map((p, k) => line(p[0], p[1], hi[k][0], hi[k][1], o)).join('');
  }
  // ---------- drawing walls ----------

  // The point under the pointer on the level plane at height z (the plan's own axes): a plan view's, or
  // where the pointer's ray meets that plane in 3D.
  pointAt(e, z) {
    if (this.ctx) return this.ctx.pointAt?.(e) || null;
    const v = this.view, r = v.renderer.domElement.getBoundingClientRect(), o = v.origin || [0, 0, 0], m = this.massing();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), v.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -(z - o[2])), new THREE.Vector3());
    return hit ? turnPlan([hit.x + o[0], hit.y + o[1]], -(m?.rot || 0)) : null;
  }
  // The point a wall would take: snapped to walls' (and zones' edges') ends and middles, square onto one
  // from the start, along one it crosses; with Shift, held to 45° steps from the start.
  // start: where the wall starts (the snaps square onto a wall from it, and Shift steps from it); skip:
  // a wall not to snap to (the one whose end is dragged)
  wallSnap(m, raw, e, base, top, start = this.wall?.start, skip = null) {
    const z = m.levels[base].z, P = (p) => this.P([p[0], p[1], z]), d = (p, q) => { const a = P(p), b = P(q); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    // the walls and zones on these levels, and those of the storey below (seen under the plan)
    const lvz = (L) => m.levels[L].z, over = (x) => Math.min(lvz(x.top), lvz(top)) - Math.max(lvz(x.base), lvz(base)) > 1e-6 || x.top === base;
    const segs = [...(m.walls || []).filter((w) => w.id !== skip && over(w)).map((w) => [w.a, w.b])];
    for (const zz of m.zones) if (over(zz)) zz.plate.forEach((p, k) => segs.push([p, zz.plate[(k + 1) % zz.plate.length]]));
    // a drawn wall's two finish faces too (its line is all the model has; the faces are where it is drawn)
    for (const w of m.walls || []) {
      if (w.id === skip || !over(w)) continue;
      const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
      if (L < 1e-6) continue;
      const n = [-(w.b[1] - w.a[1]) / L, (w.b[0] - w.a[0]) / L], t = this.wallThickness(w.asm) || 0.2, side = w.side || 1;
      const off = w.line === 'exterior' ? -side * t / 2 : w.line === 'interior' ? side * t / 2 : 0;
      for (const k of [off - t / 2, off + t / 2]) if (Math.abs(k) > 1e-4) segs.push([w.a, w.b].map((p) => [p[0] + n[0] * k, p[1] + n[1] * k]));
    }
    return snapTo(segs, raw, e.shiftKey, start, d, { axes: this.ctx?.axes?.() });
  }
  // A drawn wall's end dragged (a plan view's ctx, or null for 3D): the point it snaps to, as Draw wall's
  // end does from the wall's other end. { p, kind }
  snapEnd(ctx, e, m, raw, w, other) {
    const keep = this.ctx;
    this.ctx = ctx;
    try { return this.wallSnap(m, raw, e, w.base, w.top, other, w.id); } finally { this.ctx = keep; }
  }
  // the snap's mark: a square at an end, a triangle at a middle, a square-to mark, a cross on a wall
  snapMark(q, kind) {
    const [x, y] = q, o = { stroke: 'var(--sun)', w: 1.6 };
    if (kind === 'end') return poly([[x - 5, y - 5], [x + 5, y - 5], [x + 5, y + 5], [x - 5, y + 5]], o);
    if (kind === 'mid') return poly([[x, y - 6], [x + 6, y + 4], [x - 6, y + 4]], o);
    if (kind === 'perp') return line(x - 6, y + 5, x + 6, y + 5, o) + line(x, y + 5, x, y - 6, o);
    if (kind === 'align') return line(x - 4, y - 4, x + 4, y + 4, o) + line(x - 4, y + 4, x + 4, y - 4, o);
    if (kind === 'on' || kind === 'cross') return line(x - 5, y - 5, x + 5, y + 5, o) + line(x - 5, y + 5, x + 5, y - 5, o);
    return '';
  }
  // The wall's settings: the Place wall tab's, but drawn in a plan, from that plan's level to the next.
  wprops() {
    const pr = { ...this.wallProps() }, m = this.massing(), L = this.ctx?.level?.();
    if (m && Number.isInteger(L) && m.levels[L + 1]) { pr.base = L; pr.top = L + 1; }
    return pr;
  }
  wallAt(e) {
    const m = this.massing(), pr = this.wprops();
    if (!m || !m.levels[pr.base] || !m.levels[pr.top]) return null;
    const z0 = m.levels[pr.base].z, z1 = m.levels[pr.top].z, raw = this.pointAt(e, z0);
    if (!raw) return null;
    let { p, kind, refs } = this.wallSnap(m, raw, e, pr.base, pr.top);
    const s0 = this.wall.start, len = s0 && this.wall.typed ? parseLength(this.wall.typed) : null, typed = len > 0 ? len : 0;
    // a length typed: the wall runs that far the way the pointer (snapped) points
    if (typed) {
      const d = [p[0] - s0[0], p[1] - s0[1]], l = Math.hypot(...d), u = l > 1e-6 ? [d[0] / l, d[1] / l] : [1, 0];
      p = [s0[0] + u[0] * typed, s0[1] + u[1] * typed]; kind = null;
    }
    const at = this.P([p[0], p[1], z0]);
    return {
      what: '', mutate: null, point: p,
      draw: () => {
        let g = this.snapMark(at, kind);
        // the ends it lines up with, traced to it
        for (const q of kind === 'align' ? refs : []) { const r = this.P([q[0], q[1], z0]); g += line(r[0], r[1], at[0], at[1], { stroke: 'var(--sun)', w: 1, dash: '3 3' }); }
        if (s0) {
          const len = Math.hypot(p[0] - s0[0], p[1] - s0[1]), ang = (Math.atan2(p[1] - s0[1], p[0] - s0[0]) * 180) / Math.PI;
          // the wall as it will stand: its footprint at its assembly's thickness, to the side its
          // location line puts it, and up to its top level
          if (len > 0.01) {
            const u = [(p[0] - s0[0]) / len, (p[1] - s0[1]) / len], n = [-u[1], u[0]], t = this.wallThickness(pr.asm) || 0.2, side = this.wall.side;
            const off = pr.line === 'exterior' ? -side * t / 2 : pr.line === 'interior' ? side * t / 2 : 0, lo = off - t / 2, hi = off + t / 2;
            const C = [[s0, lo], [p, lo], [p, hi], [s0, hi]].map(([q, k]) => [q[0] + n[0] * k, q[1] + n[1] * k]);
            g += poly(C.map((q) => this.P([q[0], q[1], z1])), { fill: 'var(--glass)', op: 0.18 });
            g += poly(C.map((q) => this.P([q[0], q[1], z0])), { fill: 'var(--glass)', op: 0.12 });
            g += this.box(C, z0, z1, false);
          }
          const a = this.P([s0[0], s0[1], z0]);
          g += line(a[0], a[1], at[0], at[1], { stroke: 'var(--glass)', w: 1.2, dash: '6 3' });
          g += label((a[0] + at[0]) / 2, (a[1] + at[1]) / 2 - 12, `${typed ? `${this.wall.typed}${/[a-z'"″′]/i.test(this.wall.typed) ? '' : ' mm'} typed = ${Math.round(typed * 1000)} mm` : `${Math.round(len * 1000)} mm`} | ${Math.round(((ang % 360) + 360) % 360)}°`, { size: 9, fill: 'var(--glass)' });
        }
        return g;
      },
    };
  }
  wallClick(e) {
    const plan = this.wallAt(e);
    if (!plan) return;
    const w = this.wall, p = plan.point;
    if (!w.start) { const pr = this.wprops(); this.onWallLevels?.(pr.base, pr.top); w.start = p; w.typed = ''; this.preview(e); return; }
    if (Math.hypot(p[0] - w.start[0], p[1] - w.start[1]) < 0.05) return;
    const pr = this.wprops(), a = w.start;
    w.typed = '';
    let made = null;
    this.onChange((x) => { made = addWall(x, { a, b: p, base: pr.base, top: pr.top, asm: pr.asm, line: pr.line, side: w.side }); if (!made) return false; }, 'wall drawn');
    if (made) w.chain.push(made.id);
    if (pr.chain) { w.start = p; this.preview(e); } else this.stop();
  }
  // Space: the location line to the other side, for the walls of this chain and those to come
  flipWalls() {
    const w = this.wall;
    w.side = -w.side;
    const ids = [...w.chain];
    if (ids.length) this.onChange((x) => { for (const y of x.walls || []) if (ids.includes(y.id)) y.side = -(y.side || 1); }, 'location line flipped');
    if (this.last) this.preview(this.last);
  }

  // ---------- merging and seams ----------

  // The zones picked so far (the first orange: its settings are kept; the others in glass), and the one
  // under the pointer.
  mergeAt(m, t) {
    const hover = t.zone;
    return {
      what: '', mutate: null, target: { zone: hover },
      draw: () => this.picked.map((i, q) => { const [z0, z1] = zoneLevels(m, i); return this.box(m.zones[i].plate, z0, z1, false, q ? 'var(--glass)' : 'var(--sun)'); }).join('')
        + (this.picked.includes(hover) ? '' : (() => { const [z0, z1] = zoneLevels(m, hover); return this.box(m.zones[hover].plate, z0, z1, true); })())
        + this.note(m.zones[hover].plate[0], zoneLevels(m, hover)[1], this.picked.length > 1 ? `Enter to merge ${this.picked.length} zones` : this.picked.length ? (this.mergeMultiple() ? 'click the zones to merge with it' : 'click the zone to merge with it') : 'click the zone whose settings to keep'),
    };
  }
  // A face of a zone, or a piece of its roof or floor, picked or under the pointer.
  mergeFacesAt(m, t) {
    const item = Number.isInteger(t.face) ? { zone: t.zone, face: t.face } : { zone: t.zone, cell: cellAt(m, t.zone, t.point), at: t.face };
    if (item.cell !== undefined && item.cell < 0) return null;
    return {
      what: '', mutate: null, target: item,
      draw: () => [...this.picked, item].map((x, q) => this.part(m, x, q < this.picked.length)).join('')
        + (this.picked.length > 1 ? this.note(m.zones[t.zone].plate[0], zoneLevels(m, t.zone)[1], `Enter to merge ${this.picked.length}`) : ''),
    };
  }
  part(m, x, picked) {
    const [z0, z1] = zoneLevels(m, x.zone);
    if (x.face !== undefined) return this.face(m, x.zone, x.face, !picked);
    const c = cellsOf(m.zones[x.zone])[x.cell], z = x.at === 'floor' ? z0 : z1, pts = c.map((p) => this.P([...p, z]));
    return poly(pts, { fill: picked ? 'var(--glass)' : 'none', op: picked ? 0.18 : undefined }) + poly(pts, { stroke: 'var(--glass)', w: picked ? 2 : 1.2, dash: picked ? undefined : '4 3' });
  }
  pick(e) {
    const m = this.massing(), plan = this.planAt(e);
    if (!plan?.target) return;
    const t = plan.target, same = (a) => (this.tool === 'merge' ? a === t.zone : a.name ? a.name === t.name : JSON.stringify(a) === JSON.stringify(t)), at = this.picked.findIndex(same);
    if (at >= 0) this.picked.splice(at, 1);
    else if (this.tool === 'mergefaces' && this.picked.length && (this.picked[0].zone !== t.zone || ('face' in this.picked[0]) !== ('face' in t))) this.picked = [t]; // another zone, or faces and pieces mixed: start again
    else this.picked.push(this.tool === 'merge' ? t.zone : t);
    // Multiple off: the second pick merges the two
    if (!this.mergeMultiple() && this.picked.length >= 2) { this.mergePicked(); return; }
    this.preview(e);
  }
  mergePicked() {
    const list = this.picked;
    if (list.length < 2) return;
    // an imported model: its own surfaces merged (a message says why not)
    if (this.imported?.isOn()) {
      this.picked = [];
      if (this.tool === 'merge') this.imported.mergeZones(list[0], list.slice(1)); else this.imported.mergeSurfaces(list.map((x) => x.name));
      if (this.last) this.preview(this.last);
      return;
    }
    let why = null;
    if (this.tool === 'merge') {
      this.onChange((x) => { const r = mergeZones(x, list, this.keepSeams()); if (typeof r === 'string') { why = r; return false; } return r; }, `${list.length} zones merged`);
    } else if ('face' in list[0]) {
      this.onChange((x) => { if (!mergeFaces(x, list[0].zone, list.map((y) => y.face))) { why = 'Only faces in line, one after another, can be merged.'; return false; } }, `${list.length} walls merged`);
    } else {
      this.onChange((x) => { if (!mergeCells(x, list[0].zone, list.map((y) => y.cell))) { why = 'Only pieces that meet can be merged.'; return false; } }, `${list.length} roof or floor pieces merged`);
    }
    this.picked = [];
    if (why) this.flashMessage(why); else if (this.last) this.preview(this.last);
  }

  // Why something could not be done, shown beside the pointer for a moment.
  flashMessage(text) {
    const e = this.last;
    if (!e) return;
    const [x, y] = this.px(e);
    this.out.innerHTML = label(x, y - 16, text, { size: 9.5, fill: 'var(--bad, #C0442B)' });
    clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => { if (this.last && this.tool) this.preview(this.last); }, 2200);
  }

  // The seam of the zone under the pointer nearest it: up a wall (a corner between two faces in line),
  // or across its roof (where two of its pieces meet).
  seamAt(m, t, e) {
    const i = t.zone, [z0, z1] = zoneLevels(m, i), px = this.px(e);
    const { walls, cells } = zoneSeams(m, i), P = m.zones[i].plate, near = [];
    const dist = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((px[0] - a[0]) * dx + (px[1] - a[1]) * dy) / l2)); return Math.hypot(px[0] - a[0] - u * dx, px[1] - a[1] - u * dy); };
    for (const v of walls) { const a = this.P([...P[v], z0]), b = this.P([...P[v], z1]); near.push({ d: dist(a, b), a, b, wall: v }); }
    for (const c of cells) for (const z of [z1, z0]) { const a = this.P([...c.p, z]), b = this.P([...c.q, z]); near.push({ d: dist(a, b), a, b, cells: c.cells }); }
    const best = near.sort((x, y) => x.d - y.d)[0];
    if (!best || best.d > 14) return null;
    return {
      what: best.wall !== undefined ? 'seam removed' : 'roof and floor seam removed',
      mutate: (x) => (best.wall !== undefined ? removeWallSeam(x, i, best.wall) : mergeCells(x, i, best.cells)),
      draw: () => line(best.a[0], best.a[1], best.b[0], best.b[1], { stroke: 'var(--sun)', w: 3 }),
    };
  }

  // The cut: a vertical rectangle, filled.
  cut(p, q, z0, z1) {
    const c = [this.P([...p, z0]), this.P([...q, z0]), this.P([...q, z1]), this.P([...p, z1])];
    return poly(c, { fill: 'var(--glass)', op: 0.18 }) + poly(c, { stroke: 'var(--glass)', w: 2 });
  }
  note(p, z, text) { const q = this.P([...p, z]); return label(q[0], q[1] - 12, text, { size: 9, fill: 'var(--glass)' }); }

  preview(e) {
    if (!this.tool) return;
    if (this.ctx) { this.plan = this.planAt(e); this.ctx.svg.innerHTML = this.plan ? this.plan.draw() : ''; return; }
    const canvas = this.view.renderer.domElement, cr = canvas.getBoundingClientRect(), kr = this.view.container.getBoundingClientRect();
    Object.assign(this.svg.style, { left: `${cr.left - kr.left}px`, top: `${cr.top - kr.top}px`, width: `${cr.width}px`, height: `${cr.height}px` });
    this.plan = this.planAt(e);
    this.svg.innerHTML = this.plan ? this.plan.draw() : '';
  }

  commit(e) {
    const plan = this.planAt(e);
    if (!plan?.mutate) return;
    let made = -1;
    if (this.onChange((x) => { made = plan.mutate(x); }, plan.what) && this.tool === 'add' && made >= 0) this.onAdded(made);
    if (this.tool === 'add') this.stop();
    else if (this.last) this.preview(this.last);
  }

  // Redrawn with the view (the camera moves under a preview).
  beforeRender() { if (this.tool && this.last && this.plan && !this.pushing && !this.ctx) this.svg.innerHTML = this.plan.draw(); }
  // a plan view zoomed or panned under a preview: drawn again there
  redrawIn(ctx) { if (this.tool && this.ctx === ctx && this.plan && !this.pushing) ctx.svg.innerHTML = this.plan.draw(); }
}

Object.assign(ModelTools.prototype, OccTools);
