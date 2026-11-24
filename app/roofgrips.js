// A roof selected in the 3D view (Tab steps to it from the roof's surfaces): a grip on each corner of its
// eave boundary, at the eave's height, and of its ridge or deck, at the ridge's. A grip dragged moves
// that corner across its own height, snapping to the zones' corners and the roof's own (10 px); let go,
// the roof is made again (roofMove) and the zones under it trimmed to it.

import * as THREE from 'three';
import { gripMark, line, CLICK_PX } from './handles.js';
import { turnPlan } from '../src/model/massing.js';

export class RoofGrips3D {
  // view: the View3D; massing() -> the massing or null; roofs() -> the roofs (app/import.js roofList);
  // selected() -> the selection's name; roofMove(id, which, k, p); snaps(z) -> plan points to snap to;
  // tools: the ModelTools (P3, snapMark)
  constructor(view, { massing, roofs, selected, roofMove, snaps, tools }) {
    Object.assign(this, { view, massing, roofs, selected, roofMove, snaps, tools });
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('class', 'mhandles roofgrips');
    view.container.appendChild(this.svg);
    this.svg.addEventListener('pointerdown', (e) => this.down(e));
    this.drag = null;
  }
  roof() {
    const n = String(this.selected() || '');
    if (!n.startsWith('roof:')) return null;
    const r = this.roofs().find((x) => x.id === Number(n.slice(5)));
    return r && r.fits !== false ? r : null;
  }
  // the point under the pointer on the level plane at height z (the plan's own axes)
  pointAt(e, z) {
    const v = this.view, r = v.renderer.domElement.getBoundingClientRect(), o = v.origin || [0, 0, 0], m = this.massing();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), v.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -(z - o[2])), new THREE.Vector3());
    return hit ? turnPlan([hit.x + o[0], hit.y + o[1]], -(m?.rot || 0)) : null;
  }
  corners(r) { return [...r.eave.map((p, i) => ({ which: 'eave', idx: i, p, z: r.z0 })), ...(r.ridge.line || r.ridge.poly).map((p, i) => ({ which: 'ridge', idx: i, p, z: r.z1 }))]; }
  draw() {
    const r = this.roof(), v = this.view;
    const canvas = v.renderer.domElement, cr = canvas.getBoundingClientRect(), kr = v.container.getBoundingClientRect();
    Object.assign(this.svg.style, { left: `${cr.left - kr.left}px`, top: `${cr.top - kr.top}px`, width: `${cr.width}px`, height: `${cr.height}px` });
    if (!r || this.tools.tool) { this.svg.innerHTML = ''; return; }
    const d = this.drag, P = (p, z) => this.tools.P3([p[0], p[1], z]);
    let g = '';
    if (d?.q) {
      // the corner's edges to its neighbours, drawn where they go
      const list = d.which === 'eave' ? r.eave : r.ridge.line || r.ridge.poly, z = d.which === 'eave' ? r.z0 : r.z1, A = P(d.q, z), n = list.length;
      for (const j of r.ridge.line && d.which === 'ridge' ? [1 - d.idx] : [(d.idx + 1) % n, (d.idx - 1 + n) % n]) { const B = P(list[j], z); g += line(A[0], A[1], B[0], B[1], { stroke: 'var(--glass)', w: 2 }); }
      if (d.kind) g += this.tools.snapMark(A, d.kind);
    }
    this.corners(r).forEach((c, i) => { const A = P(c.p, c.z); g += `<g data-k="${i}" style="pointer-events:auto;cursor:move">${gripMark(A[0], A[1], 5)}</g>`; });
    this.svg.innerHTML = g;
  }
  down(e) {
    const el = e.target.closest('[data-k]'), r = this.roof();
    if (!el || !r || e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    const c = this.corners(r)[Number(el.dataset.k)], x0 = e.clientX, y0 = e.clientY;
    this.drag = { which: c.which, idx: c.idx, q: null, kind: null };
    const move = (ev) => {
      if (!this.drag.q && Math.hypot(ev.clientX - x0, ev.clientY - y0) < CLICK_PX) return;
      const raw = this.pointAt(ev, c.z);
      if (!raw) return;
      const rect = this.view.renderer.domElement.getBoundingClientRect(), px = [ev.clientX - rect.left, ev.clientY - rect.top];
      let best = null;
      for (const q of [...this.snaps(c.z), ...this.corners(r).map((x) => x.p)]) { const A = this.tools.P3([q[0], q[1], c.z]), dd = Math.hypot(A[0] - px[0], A[1] - px[1]); if (dd < 10 && (!best || dd < best.dd)) best = { q, dd }; }
      Object.assign(this.drag, best ? { q: [...best.q], kind: 'end' } : { q: raw.map((t) => Math.round(t / 0.01) * 0.01), kind: null });
      this.draw();
    };
    const up = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      const d = this.drag;
      this.drag = null;
      if (d.q) this.roofMove(r.id, d.which, d.idx, d.q);
      this.draw();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  }
}
