// People and lights in the 3D view (src/model/occupancy.js): each person a floating torso (a rounded
// box) and a head (a sphere), white, at a seated or standing height (on a simple chair where a crowd
// sits), with small idle movements so a held hour is not frozen (a slow sway, leaning, weight shifting,
// each at its own pace); light fittings - a ceiling panel, a suspended fitting on its cables, a floor
// lamp - glowing; and furniture, white: a table's top on four legs, a chair at each of its seats.
//
// Outlined as drawings are: a part's edges (where its faces meet at 40 degrees or more) drawn as dark
// lines; the rounded torso and the head, which have none, a dark silhouette (a shell a little larger,
// seen from inside).
//
// Over the cuts: a clipping plane does not cut them. Each person or fitting shows whole until all of it
// lies beyond a plane (within the plane's bounds), and then goes. They are drawn over the air on the
// cuts: each part is drawn twice, first as usual (behind walls where walls are in front, and marking
// the stencil where it is seen), then again after the cuts' fills, without the depth test, only where
// it was marked - so a fill in front of a person does not hide them, a wall still does.
//
// new OccupancyView(view) ; .update(state, peopleOf(crowd), selected, ghost, lit) ; .dispose()

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fittings, LIGHT_TYPES, seatsOf } from '../src/model/occupancy.js';
import { removes } from './sections.js';

const WHITE = '#FFFFFF', LIT = '#FFF4C8', METAL = '#6E6A66', UNLIT = '#D8D6D0';
const LEVELS = 4; // a fitting's lit level drawn in quarters
const SEL = '#2F6F68', GHOST = '#8FB3AE', EDGE = '#2B2B2B';

// shared parts (m): a person is a torso (shoulders across x, facing +y) and a head
const G = {
  head: new THREE.SphereGeometry(0.1, 16, 12),
  torso: new RoundedBoxGeometry(0.44, 0.24, 0.55, 4, 0.1),
  seat: new THREE.BoxGeometry(0.44, 0.44, 0.05),
  back: new THREE.BoxGeometry(0.44, 0.05, 0.42),
  chairLeg: new THREE.BoxGeometry(0.035, 0.035, 0.42),
  pole: new THREE.CylinderGeometry(0.012, 0.012, 1, 6),
  base: new THREE.CylinderGeometry(0.15, 0.15, 0.03, 10),
};
const shared = new Set(Object.values(G));
// the parts outlined by a silhouette, each with its shell's scale (about 12 mm out all round)
const SHELL = new Map([G.head, G.torso].map((g) => { g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()); return [g, new THREE.Vector3(1 + 0.024 / s.x, 1 + 0.024 / s.y, 1 + 0.024 / s.z)]; }));
// the edges of the shared parts, made once
const edgesOf = new Map();

// the first drawing: as usual, marking the stencil where it is seen
const firstPass = (m) => Object.assign(m, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
// the second: over the cuts' fills, only where the first was seen
const secondPass = (m) => {
  const t = m.clone();
  return Object.assign(t, { depthTest: false, depthWrite: false, transparent: true, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.KeepStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp });
};

export class OccupancyView {
  constructor(view) {
    this.view = view;
    this.group = new THREE.Group();
    this.group.userData.noPick = true;
    view.scene.add(this.group);
    // pushed back a little in depth, so their edges draw over their faces
    const lam = (color, o = {}) => firstPass(new THREE.MeshLambertMaterial({ color, flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...o }));
    this.mat = {
      white: lam(WHITE, { flatShading: false }), metal: lam(METAL), sel: lam(SEL, { flatShading: false }), ghost: lam(GHOST, { transparent: true, opacity: 0.55, flatShading: false }),
      lit: firstPass(new THREE.MeshBasicMaterial({ color: LIT, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })), shade: firstPass(new THREE.MeshBasicMaterial({ color: LIT, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })),
      // a fitting dimmed or off: between unlit and lit, in quarters
      ...Object.fromEntries(Array.from({ length: LEVELS + 1 }, (_, i) => [`lv${i}`, firstPass(new THREE.MeshBasicMaterial({ color: new THREE.Color(UNLIT).lerp(new THREE.Color(LIT), i / LEVELS), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }))])),
      cable: firstPass(new THREE.LineBasicMaterial({ color: METAL })),
      edge: firstPass(new THREE.LineBasicMaterial({ color: EDGE })),
      shell: firstPass(new THREE.MeshBasicMaterial({ color: EDGE, side: THREE.BackSide })),
    };
    this.twin = new Map(Object.values(this.mat).map((m) => [m, secondPass(m)]));
    // the edges' second drawing keeps the depth test (drawn after the faces' second, which would cover
    // them, it shows only the edges in front: none from behind the part)
    Object.assign(this.twin.get(this.mat.edge), { depthTest: true });
    this.objects = []; // { g, box (view coordinates, unmoved), figure? }
    this.timer = 0;
  }

  // a part drawn twice (see above), the second a child of the first so it follows it
  part(geo, mat, x, y, z, parent) {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.renderOrder = 1;
    o.castShadow = !mat.transparent;
    const t = new THREE.Mesh(geo, this.twin.get(mat));
    t.renderOrder = 4;
    o.add(t);
    // its outline: a silhouette shell for a rounded part, else its edges (drawn twice, as the part)
    const sh = SHELL.get(geo);
    if (sh) { const h = new THREE.Mesh(geo, this.mat.shell); h.scale.copy(sh); h.renderOrder = 1; o.add(h); }
    else {
      let eg = edgesOf.get(geo);
      if (!eg) { eg = new THREE.EdgesGeometry(geo, 40); if (shared.has(geo)) { edgesOf.set(geo, eg); shared.add(eg); } }
      const l = new THREE.LineSegments(eg, this.mat.edge), l2 = new THREE.LineSegments(eg, this.twin.get(this.mat.edge));
      l.renderOrder = 1; l2.renderOrder = 5; l.add(l2); o.add(l);
    }
    parent.add(o);
    return o;
  }

  // A figure: a group whose upper part the idle movement turns: a torso floating from 0.95 m standing
  // (0.5 m seated, on a chair facing +y where it brings its own) and a head just above it.
  figure(seated, look, withChair = true) {
    const m = this.mat, body = look === 'sel' ? m.sel : look === 'ghost' ? m.ghost : m.white, chair = look === 'ghost' ? m.ghost : m.white;
    const g = new THREE.Group(), upper = new THREE.Group(), add = (geo, mat, x, y, z, parent = g) => this.part(geo, mat, x, y, z, parent);
    g.add(upper);
    if (seated && withChair) {
      add(G.seat, chair, 0, 0, 0.43); add(G.back, chair, 0, -0.2, 0.67);
      for (const [x, y] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) add(G.chairLeg, chair, x, y, 0.21);
    }
    upper.position.set(0, seated ? -0.04 : 0, seated ? 0.5 : 0.95);
    add(G.torso, body, 0, 0, 0.275, upper);
    return { g, upper, head: add(G.head, body, 0, 0.02, 0.69, upper), seated };
  }

  // Fittings: a ceiling panel just under the ceiling; a suspended one hung on two cables; a floor lamp.
  fitting(L, x, y, look, level = null) {
    const o = this.view.origin || [0, 0, 0], g = new THREE.Group(), t = LIGHT_TYPES[L.type] || LIGHT_TYPES.ceiling;
    g.position.set(x - o[0], y - o[1], L.z - o[2]);
    g.rotation.z = Math.atan2(L.box.u[1], L.box.u[0]);
    const dim = level == null ? null : this.mat[`lv${Math.round(Math.max(0, Math.min(1, level)) * LEVELS)}`];
    const glow = look === 'sel' ? this.mat.sel : look === 'ghost' ? this.mat.ghost : dim || this.mat.lit;
    if (L.type === 'floor') {
      const h = L.height ?? t.height, pole = this.part(G.pole, this.mat.metal, 0, 0, h / 2, g);
      pole.rotation.x = Math.PI / 2; pole.scale.y = h;
      this.part(G.base, this.mat.metal, 0, 0, 0.015, g).rotation.x = Math.PI / 2;
      this.part(new THREE.CylinderGeometry(0.12, Math.max(0.15, L.w / 2), 0.25, 10, 1, true), look || dim ? glow : this.mat.shade, 0, 0, h, g).rotation.x = Math.PI / 2;
      return g;
    }
    const zc = L.ceiling - L.z, drop = L.type === 'suspended' ? L.drop ?? t.drop : 0.03;
    this.part(new THREE.BoxGeometry(L.w, L.d, 0.04), glow, 0, 0, zc - drop, g);
    if (L.type === 'suspended') {
      const pts = [];
      for (const s of [-1, 1]) pts.push(new THREE.Vector3(s * L.w * 0.4, 0, zc - drop), new THREE.Vector3(s * L.w * 0.4, 0, zc));
      const geo = new THREE.BufferGeometry().setFromPoints(pts), c = new THREE.LineSegments(geo, this.mat.cable), c2 = new THREE.LineSegments(geo, this.twin.get(this.mat.cable));
      c.renderOrder = 1; c2.renderOrder = 4; c.add(c2); g.add(c);
    }
    return g;
  }

  // A piece of furniture at (x, y): a table's top and legs, and a chair at each seat facing its way (a
  // chair alone is its own seat, sized to its preset).
  piece(F, x, y, look) {
    const o = this.view.origin || [0, 0, 0], g = new THREE.Group();
    g.position.set(x - o[0], y - o[1], F.z - o[2]);
    g.rotation.z = Math.atan2(F.box.u[1], F.box.u[0]);
    const wood = look === 'sel' ? this.mat.sel : look === 'ghost' ? this.mat.ghost : this.mat.white, chair = wood;
    if (F.kind === 'table') {
      const h = F.h || 0.74;
      this.part(new THREE.BoxGeometry(F.w, F.d, 0.03), wood, 0, 0, h - 0.015, g);
      const leg = new THREE.BoxGeometry(0.04, 0.04, h - 0.03);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.part(leg, wood, a * (F.w / 2 - 0.06), b * (F.d / 2 - 0.06), (h - 0.03) / 2, g);
    }
    for (const s of seatsOf(F)) {
      // the chair faces +y as drawn (its back at -y): turned to face the seat's way
      const c = new THREE.Group(), k = F.kind === 'chair' ? F.w / 0.44 : 1, sh = F.kind === 'chair' ? (F.h || 0.45) / 0.45 : 1;
      c.position.set(s.x, s.y, 0); c.rotation.z = s.a - Math.PI / 2; c.scale.set(k, k, sh);
      this.part(G.seat, chair, 0, 0, 0.43, c); this.part(G.back, chair, 0, -0.2, 0.67, c);
      for (const [a, b] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) this.part(G.chairLeg, chair, a, b, 0.21, c);
      g.add(c);
    }
    return g;
  }

  // state: what is drawn; figures(state): the people present ({ x, y, z, yaw, seated, chair, phase,
  // name }); ghost: { crowds, lights } shown pale (a paste being placed), or null
  // lit: how lit each fitting is (occupancy.js lightsAt: 'l<id>.<k>' -> 0..1), or null: all lit
  update(state, figures, selected = null, ghost = null, lit = null) {
    for (const c of [...this.group.children]) { this.group.remove(c); c.traverse((x) => { if (x.geometry && !shared.has(x.geometry)) x.geometry.dispose(); }); }
    this.objects = [];
    const o = this.view.origin || [0, 0, 0];
    const put = (g, figure = null) => { this.group.add(g); g.updateMatrixWorld(true); this.objects.push({ g, box: new THREE.Box3().setFromObject(g), figure }); };
    const draw = (st, lookOf) => {
      for (const p of figures(st)) {
        const f = this.figure(p.seated, lookOf(p.name), p.chair !== false);
        f.g.position.set(p.x - o[0], p.y - o[1], p.z - o[2]);
        f.g.rotation.z = p.yaw;
        f.yaw = p.yaw; f.phase = p.phase;
        put(f.g, f);
      }
      for (const L of st.lights) { const look = lookOf(`light:${L.id}`); fittings(L).forEach(([x, y], k) => put(this.fitting(L, x, y, look, st === state ? lit?.get(`l${L.id}.${k}`) ?? null : null))); }
      for (const F of st.furniture || []) { const look = lookOf(`furn:${F.id}`); for (const [x, y] of fittings(F)) put(this.piece(F, x, y, look)); }
    };
    draw(state, (n) => (n === selected ? 'sel' : null));
    if (ghost) draw(ghost, () => 'ghost');
    this.clip();
    this.animate(this.objects.length > 0);
    this.view.render();
  }

  // Each person or fitting hidden once all of it lies beyond a clipping plane (within its bounds).
  clip() {
    const planes = (this.view.sections?.planes || []).filter((p) => !p.off);
    const corner = new THREE.Vector3();
    for (const ob of this.objects) {
      let gone = false;
      for (const p of planes) {
        let all = true;
        for (let k = 0; k < 8 && all; k++) {
          corner.set(k & 1 ? ob.box.max.x : ob.box.min.x, k & 2 ? ob.box.max.y : ob.box.min.y, k & 4 ? ob.box.max.z : ob.box.min.z);
          if (!removes(p, corner)) all = false;
        }
        if (all) { gone = true; break; }
      }
      ob.g.visible = !gone;
    }
  }

  // Idle movement, about 12 frames a second while anything is shown, each person at their own pace; the
  // clipping test again about four times a second (planes move).
  animate(on) {
    if (!on) { cancelAnimationFrame(this.timer); this.timer = 0; return; }
    if (this.timer) return;
    let last = 0, lastClip = 0;
    const frame = (now) => {
      this.timer = requestAnimationFrame(frame);
      if (now - last < 80 || document.hidden || !this.group.visible) return;
      last = now;
      if (now - lastClip > 250) { lastClip = now; this.clip(); }
      const t = now / 1000;
      for (const { figure: f } of this.objects) {
        if (!f) continue;
        const p = f.phase;
        f.upper.rotation.y = 0.04 * Math.sin(t * 0.8 + p); // a slow sway
        if (f.seated) f.upper.rotation.x = 0.06 * Math.sin(t * 0.23 + p); // leaning in and back
        else { f.upper.position.x = 0.02 * Math.sin(t * 0.3 + p); f.g.rotation.z = f.yaw + 0.08 * Math.sin(t * 0.07 + p); } // weight shifting
      }
      this.view.render();
    };
    this.timer = requestAnimationFrame(frame);
  }

  setVisible(on) { this.group.visible = on; this.view.render(); }
  dispose() { this.animate(false); this.view.scene.remove(this.group); }
}
