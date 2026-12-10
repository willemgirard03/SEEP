// The views workspace (the view-layout skill): the building in 3D and any number of plan and section
// views, in rows. A + in any margin adds a view; a view's grip moves it; its – takes it off (Undo puts
// it back); the margins between views resize them. There is one 3D view, so the + offers it only
// while it is off the page.
//
// A plan or section view shows one of the building's named views (massing.views, made in the Views
// tab or from a clipping plane's pop-up), picked from its name in the bar. It owns its cut: a plan is
// a level and a height above it (or, made from a plane, an elevation of its own); a section, the frame
// of the plane it came from. While linked to a clipping plane (Cut 3D here, or made from one) the two
// follow each other. The wheel zooms about the pointer; a right (or Shift + right, or middle) drag
// pans; a double click fits. A plan is edited as the 3D view is (planedit.js): its zones, walls and
// windows picked and pushed, and the modelling tools at work on it.
//
// Every view's name is a menu of what it can show: the building in 3D, and every plan and section.
// Picked, the view shows it in place; what is shown elsewhere trades places with it. The 3D view is one
// view: off the page it waits, kept, for its name to be picked again. A plan or section made takes the
// 3D view's place (swapIn).
//
// The rows scroll: one row fills the space; with more, each takes most of it, and a row's lower margin
// dragged gives it a height of its own (a double click gives back the default). A single view fills
// the space alone: no scrolling and no full screen.
//
// Under the views, a tab for each view on the page (as Rhino's viewport tabs): a click lays that view
// over the others, full screen (its tab marked); a double click on its tab again gives back the tiles.
// The + at the end of the tabs opens a list of views to add - the 3D view or Model details while off
// the page, and every plan and section (again, if shown already: a second view of it, panned and zoomed
// on its own, its settings shared) - then a white box follows the pointer, where it would go shown as
// for a view moved, until a click puts it there (Esc: none). The view last pressed is the active one,
// outlined (where there are several); the tools' settings show at its top.
//
// Model details (the model's summary, checks and tables) is a view as the others.

import * as THREE from 'three';
import { createLayout, viewShell, settle, RECENTRE, FS_IN, FS_OUT } from './views.js';
import { cutGeometry, drawSVG, seenRuns } from './drawings.js';
import { ViewAir } from './viewair.js';
import { askNumber } from './sections.js';
import { VIEW_ONLY } from './viewonly.js';

const KIND_LABEL = { '3d': 'Building in 3D', plan: 'Plan', section: 'Section', details: 'Model details' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = (x, d = 2) => String(+Number(x).toFixed(d));

// opts:
//   host, view3dEl     the .views element, and the 3D view's element (kept, never rebuilt)
//   view               the View3D, whose geometry and clipping planes the drawings come from
//   views()            the named plan and section views ([] when none)
//   levels()           the building's levels [{ name, z }] (model z), or null
//   planeOf(id)        the clipping plane linked to a named view, if it still stands
//   setCut(id, cut, live) a plan's cut height above its level typed or dragged (m); live: while dragging, no undo
//   onTake(record)     a view taken off the page: keep the record so Undo can put it back
//   editorFor(drawing) a plan's editor (planedit.js), or null; toolsHTML: the modelling tools' buttons
//   hasTools()         whether the tools apply (a massing is open)
//   slices             the planes' air (slices.js): a view shows its linked plane's cut (viewair.js)
//   busy()             whether a tool or a placing is at work (the air's probe waits)
//   norths()           { true, building }: each north's angle (degrees, anticlockwise from the model's
//                      y, as the view cube's), for a plan turned to put one up
//   defaultNorth()     the north up a plan that has not chosen one ('true' or 'building')
//   wind()             the wind now: { speed (m/s), dir (degrees from true north, where it comes from) }
//   zoneNote(name)     a line under a zone's name in plans (its peak occupancy), or ''
//   airKey(plane, view) a view's legend: the keys of the plane linked to it (its fill and particles), and
//                      a plan's own comfort key, as HTML
//   planComfort        a plan's own comfort settings in its Display settings: { rows(view) HTML, on(view, event) changed? }
//   planAir            a plan's or section's Display settings ▸ Data plane, its linked clipping plane's:
//                      { rows(view) HTML, on(view, event) to fill it again? }
const EMPTY_CAM = { cx: 0, cy: 0, s: 30 };
// The convex hull of points [x, y] (Andrew's monotone chain), counter-clockwise.
function hull2(P) {
  const p = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  if (p.length < 3) return p;
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && x(lo[lo.length - 2], lo[lo.length - 1], q) <= 1e-12) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && x(up[up.length - 2], up[up.length - 1], q) <= 1e-12) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
export function workspace({ host, view3dEl, detailsEl = null, onFull = () => {}, view, views, levels, planeOf, setCut = () => {}, onTake, editorFor = () => null, toolsHTML = '', hasTools = () => false, slices = null, busy = () => false, norths = () => null, defaultNorth = () => 'true', wind = () => null, zoneNote = () => '', airKey = () => '', planComfort = null, planAir = null, occGroup = () => null }) {
  const turn = (a, b, r) => [a * Math.cos(r) - b * Math.sin(r), a * Math.sin(r) + b * Math.cos(r)];
  const kinds = { ...KIND_LABEL };
  if (!detailsEl) delete kinds.details;
  const drawings = new Set();
  let version = 0; // bumped when the geometry or a cut changes: the drawings cut again
  const target = document.createElement('div');
  target.className = 'droptarget'; target.hidden = true;
  document.body.appendChild(target);
  // the 3D view off the page waits here, kept in the document (its pop-ups and lists are looked up there)
  const park = document.createElement('div');
  park.className = 'vpark'; park.hidden = true;
  document.body.appendChild(park);
  // the 3D view's name: a menu of what it can show, as every view's
  const t3 = view3dEl.querySelector('.vtitle');
  const sel3d = document.createElement('select');
  sel3d.className = 'vtype'; sel3d.title = 'Show a plan or section here';
  t3.replaceWith(sel3d);
  sel3d.addEventListener('change', () => { const id = Number(sel3d.value); sel3d.value = '3d'; if (Number.isFinite(id)) showIn(view3dEl, id); });
  // the views to pick from; each plan also as its reflected ceiling plan (value rcp:<id>)
  const menuOf = (pin, rcp = false) => {
    const list = views(), group = (kind, label) => {
      const of = list.filter((v) => v.kind === kind);
      return of.length ? `<optgroup label="${label}">${of.map((v) => `<option value="${v.id}"${v.id === pin && !rcp ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</optgroup>` : '';
    };
    const plans = list.filter((v) => v.kind === 'plan'), ceilings = plans.length ? `<optgroup label="Ceiling plans">${plans.map((v) => `<option value="rcp:${v.id}"${v.id === pin && rcp ? ' selected' : ''}>${esc(rcpName(v.name))}</option>`).join('')}</optgroup>` : '';
    return `<option value="3d"${pin === '3d' ? ' selected' : ''}>${KIND_LABEL['3d']}</option>` + group('plan', 'Plans') + ceilings + group('section', 'Sections');
  };
  const fill3d = () => { sel3d.innerHTML = menuOf('3d'); };
  fill3d();
  // a view's element and another's trade places (and widths)
  const trade = (a, b) => {
    const ph = document.createElement('div'), ga = a.style.flexGrow, gb = b.style.flexGrow;
    a.replaceWith(ph); b.replaceWith(a); ph.replaceWith(b);
    a.style.flexGrow = gb; b.style.flexGrow = ga;
  };
  // the view in element el shows the named view id ('3d': the building in 3D): one shown elsewhere
  // trades places with it; else it is made here, in el's place
  function showIn(el, id, rcp = false) {
    levelsRef?.select(null); // a level's pop-up belongs to the view it was picked in
    if (id === '3d') {
      if (el === view3dEl) return;
      if (host.contains(view3dEl)) trade(el, view3dEl);
      else { view3dEl.style.flexGrow = el.style.flexGrow; el.replaceWith(view3dEl); }
    } else {
      const v = views().find((x) => x.id === id);
      if (!v) return;
      // shown in this view, whether or not another shows it too (each its own pan and zoom); the 3D view
      // makes way for it
      const here = [...drawings].find((d) => d.el === el);
      if (here) here.show(id, rcp);
      else if (el === view3dEl || el === detailsView) { const d = new Drawing(v.kind, id); d.setRcp(rcp); d.el.style.flexGrow = el.style.flexGrow; el.replaceWith(d.el); if (active === el) setActive(d.el); }
    }
    layout.margins(); changed(); repaint(); view.resize();
  }

  // Model details: a view of its own, its content moved into it
  let detailsView = null;
  if (detailsEl) {
    const sh = viewShell('details', { details: KIND_LABEL.details }, {});
    detailsView = sh.el;
    sh.el.querySelector('.vtype').disabled = true;
    sh.host.classList.add('vdetails');
    sh.host.appendChild(detailsEl);
    detailsView.querySelector('[data-vfull]').addEventListener('click', () => setFull(detailsView, !detailsView.classList.contains('full')));
  }
  // the 3D view's bar takes the layout's grip and –
  const bar3d = view3dEl.querySelector('.vbarrow');
  if (!bar3d.querySelector('.grip')) {
    bar3d.insertAdjacentHTML('afterbegin', '<span class="grip" title="Drag to move this view: to a row\'s top or bottom edge for a row of its own, to a view\'s side to sit beside it, onto a view to swap">⠿</span>');
    bar3d.querySelector('.vbtns').insertAdjacentHTML('afterbegin', '<button type="button" class="minibtn vb" data-vclose title="Remove this view - the others in its row take its place; add one back with the + in any margin">–</button>');
  }

  const layout = createLayout({
    host, dropTarget: target, kinds,
    initial: [{ views: [{ type: '3d' }] }],
    key: null,
    make: (type, saved) => (type === '3d' ? { el: view3dEl } : type === 'details' ? { el: detailsView } : new Drawing(type, saved?.pin ?? firstOf(type))),
    onChange: (inst) => { changed(); if (inst?.el) setActive(inst.el); view.resize(); }, onResize: sizeRows,
  });
  // each row its height: its own where dragged; else all the space for a single row, most of it for each of several
  function sizeRows() {
    const rows = [...host.querySelectorAll(':scope > .vrow')], H = host.clientHeight;
    if (!H) return;
    for (const r of rows) r.style.height = `${r.dataset.h ? +r.dataset.h : rows.length === 1 ? Math.max(300, H - 14) : Math.max(300, Math.round(H * 0.62))}px`;
  }
  addEventListener('resize', sizeRows);
  // (and as the space itself changes: the settings bar folded or opened, the page around it)
  let hostH = 0;
  new ResizeObserver(() => { if (host.clientHeight !== hostH) { hostH = host.clientHeight; sizeRows(); } }).observe(host);
  function changed() {
    if (host.contains(view3dEl)) delete kinds['3d']; else { kinds['3d'] = KIND_LABEL['3d']; park.appendChild(view3dEl); }
    if (detailsView) { if (host.contains(detailsView)) delete kinds.details; else { kinds.details = KIND_LABEL.details; park.appendChild(detailsView); } }
    for (const d of drawings) if (!d.el.isConnected) drawings.delete(d);
    // one view alone fills the space: no scrolling, no full screen
    const n = host.querySelectorAll('.view').length;
    host.classList.toggle('single', n === 1);
    if (n === 1) for (const el of host.querySelectorAll('.view.full')) setFull(el, false);
    if (active && !host.contains(active)) active = null;
    if (!active) setActive(host.querySelector('.view'));
    sizeRows();
    renderTabs();
  }
  layout.build(true);
  changed();

  host.addEventListener('click', (e) => {
    const b = e.target.closest('[data-vclose]');
    if (!b) return;
    const el = b.closest('.view');
    if (el.classList.contains('full')) setFull(el, false);
    onTake?.(layout.take(el));
  });

  // the first view of a kind not shown already (else the first of it)
  const firstOf = (type) => {
    const shown = new Set([...drawings].filter((d) => d.el.isConnected).map((d) => d.pin)), of = views().filter((v) => v.kind === type);
    return (of.find((v) => !shown.has(v.id)) || of[0])?.id ?? null;
  };

  // ---------- a plan or section view ----------
  class Drawing {
    constructor(type, pin) {
      const shell = viewShell(type, { [type]: KIND_LABEL[type] }, {
        controls: '<details class="dd vlayers keep" data-plan-layers><summary title="What the view shows over its drawing: for a plan, its compass, wind, zone names and which north is up, and the people\'s comfort; and the air on its cut (Data plane)">Display settings</summary><div class="ddmenu"><div data-plan-only>'
          + '<label class="chk" title="A compass in the corner: true north (N) and the building\'s own north (B); click it to put the other up"><input type="checkbox" data-pl="compass"> Compass</label>'
          + '<label class="chk" title="The wind now (at the time picked): an arrow at the compass blowing the way it blows, its speed beside it"><input type="checkbox" data-pl="wind"> Wind</label>'
          + '<div class="layrow"><label class="chk" title="The names of the zones, at the middle of each zone the plan cuts"><input type="checkbox" data-pl="names"> Zone names</label><span class="lop" data-plop="namesOp" title="Opacity: drag left or right; click to type">100%</span></div>'
          + '<div class="layrow"><span>Up</span><span class="seg mini"><button type="button" data-pl-north="true" title="True north up the view">True north</button><button type="button" data-pl-north="building" title="The building\'s own north up the view: its walls square to the view">Building</button></span></div>'
          + '<div data-plan-cf></div></div>'
          + '<div data-plan-air></div>'
          + '</div></details>'
          + `<button type="button" class="minibtn vb iconbtn" data-fit title="Fit the drawing in the view">${RECENTRE}</button>`,
        info: type === 'plan'
          ? ['Plan', '<p>The building cut across at a height above a level, looking down. What the cut passes through is hatched; floors and walls below it, down to the level, are dotted.</p><p>Point at a room, a wall or a window and click to select it, as in 3D. A wall pressed and dragged moves, for every zone sharing it; a wall standing free moves whole. A selected zone has a grip on each wall: dragged, the wall moves for this zone alone (a wall it shares becomes two). A selected window shows its array: drag its ends, slide or type its number and spacing, or drag the window along the wall. The modelling tools work here too; walls drawn here stand on the level of this plan.</p><p>Wheel: zoom; right drag (or middle): pan; double click on nothing: fit.</p>']
          : ['Section', '<p>The building cut by a clipping plane, seen from the side the plane removes. What the cut passes through is hatched (floors and roofs solid); what lies beyond is dotted, finer further away. The levels are marked.</p><p>Wheel: zoom; right drag (or middle): pan; double click: fit.</p>'],
      });
      Object.assign(this, shell, { pin, cam: null, geo: null, at: -1, key: '' });
      this.type ??= type;
      this.el.dataset.pin = pin ?? '';
      // the modelling tools, on a second row of the bar (plans only)
      if (toolsHTML) this.bar.insertAdjacentHTML('beforeend', `<div class="vbarrow vtools mtools">${toolsHTML}</div>`);
      // over the drawing: the editor's layer (hover, selection, grips) and the tools' previews
      this.host.insertAdjacentHTML('beforeend', '<svg class="planov" xmlns="http://www.w3.org/2000/svg"></svg><svg class="planov" xmlns="http://www.w3.org/2000/svg"></svg>');
      [this.ov, this.tv] = this.host.querySelectorAll('svg.planov');
      // its legend, over its title block: the linked plane's keys (keys())
      this.lgd = document.createElement('div');
      this.lgd.className = 'legend tblock vlegend';
      this.foot.before(this.lgd);
      // the room air's state in its corner (airStatus), while its plane's data is drawn
      this.airNote = document.createElement('div');
      this.airNote.className = 'fpsbox planair';
      this.airNote.hidden = true;
      this.host.appendChild(this.airNote);
      this.sel = this.el.querySelector('.vtype');
      this.sel.title = 'Show another plan or section here';
      this.sel.addEventListener('change', () => { const v = this.sel.value; if (v === '3d') showIn(this.el, '3d'); else if (v.startsWith('rcp:')) showIn(this.el, Number(v.slice(4)), true); else showIn(this.el, Number(v)); this.options(); });
      // the cut height, dragged sideways (its label or figure: 1 cm a pixel, the plan and its plane
      // following live, one undo on letting go) or typed over (its figure clicked)
      this.foot.addEventListener('pointerdown', (e) => {
        const f = e.target.closest('[data-cutfig],[data-cutscrub]'), v = this.item;
        if (!f || e.button !== 0 || !v || v.kind !== 'plan' || !Number.isInteger(v.level)) return;
        e.preventDefault();
        const x0 = e.clientX, c0 = v.cut, id = v.id;
        let cut = c0, moved = false, raf = 0;
        const move = (m) => {
          if (!moved && Math.abs(m.clientX - x0) < 3) return;
          moved = true;
          cut = Math.min(20, Math.max(0.05, Math.round((c0 + (m.clientX - x0) * 0.01) * 100) / 100));
          if (!raf) raf = requestAnimationFrame(() => { raf = 0; setCut(id, cut, true); });
        };
        const up = () => {
          removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
          cancelAnimationFrame(raf); document.body.classList.remove('cutscrub');
          if (!moved) return;
          this.scrubbed = true; setTimeout(() => { this.scrubbed = false; }, 0);
          setCut(id, c0, true);
          if (cut !== c0) setCut(id, cut);
        };
        addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
        document.body.classList.add('cutscrub');
      });
      this.foot.addEventListener('click', (e) => {
        if (this.scrubbed) return;
        const f = e.target.closest('[data-cutfig]'), v = this.item;
        if (!f || !v || v.kind !== 'plan' || !Number.isInteger(v.level)) return;
        askNumber(this.el, { clientX: e.clientX, clientY: e.clientY, target: f }, `cut height m, now ${fmt(v.cut)}`, (x) => { if (x > 0) setCut(v.id, x); }, false);
      });
      this.el.querySelector('[data-fit]').addEventListener('click', () => { this.cam = null; this.paint(); });
      // the plan's layers and which north is up, kept on the view
      const lay = this.el.querySelector('[data-plan-layers]');
      lay.addEventListener('change', (e) => { const k = e.target.dataset.pl, v = this.item; if (!k || !v) return; v.layers = { ...this.layers(), [k]: e.target.checked }; this.paint(); });
      lay.addEventListener('click', (e) => { const b = e.target.closest('[data-pl-north]'), v = this.item; if (!b || !v) return; this.setNorth(b.dataset.plNorth); });
      // its own comfort settings (the people's colours), filled as the menu opens and after each change
      const cfBox = lay.querySelector('[data-plan-cf]');
      this.fillCf = () => { if (planComfort && this.item && this.type === 'plan') cfBox.innerHTML = planComfort.rows(this.item); };
      // the data plane: its linked clipping plane's settings, as its pop-up has them in 3D
      const airBox = lay.querySelector('[data-plan-air]');
      this.fillAir = () => { if (planAir && this.item) airBox.innerHTML = planAir.rows(this.item); };
      lay.addEventListener('toggle', () => { if (lay.open) { this.fillCf(); this.fillAir(); } });
      // (its rows filled as it opens, after the page has sized it: sized again, to scroll within the window)
      const fit = () => { const m = lay.querySelector(':scope > .ddmenu'); if (!lay.open || !m) return; m.style.maxHeight = `${Math.max(160, innerHeight - m.getBoundingClientRect().top - 12)}px`; m.style.overflowY = 'auto'; };
      for (const k of ['fillCf', 'fillAir']) { const f = this[k]; this[k] = () => { f(); fit(); }; }
      const airOn = (e) => { if (planAir && this.item && planAir.on(this.item, e)) { this.fillAir(); this.keys(); } };
      for (const k of ['change', 'input', 'click', 'pointerdown']) airBox.addEventListener(k, airOn);
      airBox.addEventListener('keydown', (e) => { if (e.target.matches('input') && e.key === 'Enter') e.target.blur(); if (e.target.matches('input, select')) e.stopPropagation(); });
      const cfOn = (e) => { if (planComfort && this.item && planComfort.on(this.item, e)) { this.fillCf(); this.keys(); } };
      cfBox.addEventListener('change', cfOn);
      cfBox.addEventListener('input', (e) => { if (planComfort && this.item && e.target.matches('[data-pcf-size]')) planComfort.on(this.item, e); });
      cfBox.addEventListener('click', (e) => { if (e.target.closest('[data-pcf-ramp], [data-pcf-flip], [data-pcf-sync]')) cfOn(e); });
      // a layer's opacity: its figure dragged left or right (1% a pixel), or clicked and typed
      lay.addEventListener('pointerdown', (e) => {
        const f = e.target.closest('[data-plop]'), v = this.item;
        if (!f || !v || e.button !== 0) return;
        e.preventDefault();
        const k = f.dataset.plop, x0 = e.clientX, v0 = this.layers()[k] ?? 1;
        let moved = false;
        const set = (x) => { v.layers = { ...this.layers(), [k]: Math.max(0, Math.min(1, x)) }; this.paint(); };
        const move = (m) => { if (Math.abs(m.clientX - x0) > 2) moved = true; if (moved) set(v0 + (m.clientX - x0) / 100); };
        const up = () => {
          removeEventListener('pointermove', move); removeEventListener('pointerup', up);
          if (!moved) askNumber(this.el, { clientX: e.clientX, clientY: e.clientY, target: f }, `opacity %, now ${Math.round(v0 * 100)}`, (x) => set(x / 100), true);
        };
        addEventListener('pointermove', move); addEventListener('pointerup', up);
      });
      this.lay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      this.lay.setAttribute('class', 'planlayers');
      this.host.appendChild(this.lay);
      this.lay.addEventListener('click', (e) => { const n = e.target.closest('[data-north]'); if (n) this.setNorth(n.dataset.north); else if (e.target.closest('[data-compass]')) this.setNorth(this.northUp() === 'true' ? 'building' : 'true'); });
      this.airLayer = new ViewAir(this, { slices, plane: () => (this.item ? planeOf(this.item.id) : null), origin: () => view.origin || [0, 0, 0], busy: () => busy() || !!this.editor?.drag || !!this.editor?.box });
      this.el.querySelector('[data-vfull]').addEventListener('click', () => setFull(this.el, !this.el.classList.contains('full')));
      this.host.classList.add('draw2d');
      this.wire();
      this.setEditor();
      new ResizeObserver(() => this.paint()).observe(this.host);
      drawings.add(this);
      this.options();
      this.follow();
      settle(this);
    }
    get item() { return views().find((v) => v.id === this.pin) || null; }
    // its kind, its editor and its bar follow the view it shows (a view kept from before, its id now
    // another kind's)
    follow() {
      const v = this.item;
      if (!v || v.kind === this.type) return;
      this.el.dataset.type = this.type = v.kind;
      this.setEditor();
      this.options();
    }
    // a reflected ceiling plan: the plan's drawing halftoned, its ceiling lights drawn (import.js)
    setRcp(on) { this.rcp = !!on && this.type === 'plan'; this.el.classList.toggle('rcp', this.rcp); }
    show(id, rcp = false) {
      this.setRcp(rcp);
      queueMicrotask(renderTabs);
      if (id !== this.pin) levelsRef?.select(null);
      this.pin = id; this.el.dataset.pin = id ?? ''; this.cam = null; this.at = -1;
      const v = this.item;
      if (v) this.el.dataset.type = this.type = v.kind;
      this.setEditor();
      this.options(); this.paint();
    }
    // a plan is edited as the 3D view is; a section's levels are picked, dragged and typed over
    setEditor() {
      const want = this.type === 'plan' ? 'plan' : levelsRef ? 'section' : null;
      if (this.editor && this.editor.kind !== want) { this.editor.dispose(); this.editor = null; this.ov.innerHTML = ''; this.tv.innerHTML = ''; }
      if (want === 'plan' && !this.editor) { this.editor = editorFor(this); if (this.editor) this.editor.kind = 'plan'; }
      if (want === 'section' && !this.editor) this.editor = new SectionLevels(this);
      const vt = this.el.querySelector('.vtools'); if (vt) vt.hidden = !(want && hasTools());
    }
    // plan coordinates (m) to the drawing's pixels and back, turned (rot, radians anticlockwise) to put
    // the north chosen up the view (an empty plan, before anything is drawn to frame: the plan's origin
    // in the middle, 30 px a metre)
    toPx(u, v) { const c = this.cam || EMPTY_CAM, w = this.host.clientWidth, h = this.host.clientHeight, [a, b] = turn(u - c.cx, v - c.cy, this.rot); return [w / 2 + a * c.s, h / 2 - b * c.s]; }
    fromPx(x, y) { const c = this.cam || EMPTY_CAM, w = this.host.clientWidth, h = this.host.clientHeight, [a, b] = turn((x - w / 2) / c.s, -(y - h / 2) / c.s, -this.rot); return [a + c.cx, b + c.cy]; }
    // which north is up a plan ('true' or 'building'), and the turn that puts it up (0 for a section)
    northUp() { return this.item?.north || defaultNorth(); }
    get rot() {
      if (this.type !== 'plan' || !this.item) return 0;
      const a = norths()?.[this.northUp()];
      return Number.isFinite(a) ? -(a * Math.PI) / 180 : 0;
    }
    layers() { return { compass: true, wind: true, names: true, namesOp: 1, ...(this.item?.layers || {}) }; }
    setNorth(which) { const v = this.item; if (!v) return; v.north = which; this.cam = null; this.paint(); }
    frameNow() { return this.frame(); }
    // the bar's name: every plan and section by name
    options() {
      const list = views(), group = (kind, label) => {
        const of = list.filter((v) => v.kind === kind);
        return of.length ? `<optgroup label="${label}">${of.map((v) => `<option value="${v.id}"${v.id === this.pin ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</optgroup>` : '';
      };
      void group;
      this.sel.innerHTML = menuOf(this.pin, this.rcp);
      if (!this.item) this.sel.insertAdjacentHTML('beforeend', `<option selected disabled>${KIND_LABEL[this.type]}: none</option>`);
      const vt = this.el.querySelector('.vtools'); if (vt) vt.hidden = !(this.type === 'plan' && hasTools());
      this.bar3d();
    }
    // the plane's settings changed (or the view shown): its Display settings filled again where open
    bar3d() { if (this.el.querySelector('[data-plan-layers]')?.open) { this.fillCf?.(); this.fillAir?.(); } }
    // the cut, as a frame in view coordinates, with how deep to draw beyond it
    frame() {
      const v = this.item, o3 = view.origin || [0, 0, 0];
      if (!v) return null;
      if (v.kind === 'plan') {
        const lv = levels(), z = Number.isInteger(v.level) && lv?.[v.level] ? lv[v.level].z + v.cut : v.elev;
        if (!Number.isFinite(z)) return null;
        const f = { o: new THREE.Vector3(0, 0, z - o3[2]), u: new THREE.Vector3(1, 0, 0), v: new THREE.Vector3(0, 1, 0), n: new THREE.Vector3(0, 0, 1) };
        return { f, depth: Number.isInteger(v.level) ? v.cut + 0.05 : 3.05 };
      }
      const s = v.frame;
      if (!s) return null;
      const q = new THREE.Quaternion().fromArray(s.q);
      const u = new THREE.Vector3(1, 0, 0).applyQuaternion(q), vv = new THREE.Vector3(0, 1, 0).applyQuaternion(q), n = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
      if (s.flip) n.negate();
      return { f: { o: new THREE.Vector3(s.o[0] - o3[0], s.o[1] - o3[1], s.o[2] - o3[2]), u, v: vv, n }, depth: Infinity };
    }
    // the cut made again when the building or the cut changed
    cut() {
      const fr = this.frame();
      if (!fr) { this.geo = null; return; }
      const key = JSON.stringify([version, fr.f.o, fr.f.u, fr.f.v, fr.f.n]);
      if (this.geo && this.key === key) return;
      this.key = key;
      this.geo = cutGeometry(view, fr.f, { depth: fr.depth, sashes: this.item.kind !== 'plan' });
      this.marks = this.item.kind === 'plan' ? { labels: zoneLabels(fr.f, fr.depth) } : { levels: levelMarks(this.geo) };
    }
    paint() {
      const w = Math.floor(this.host.clientWidth), h = Math.floor(this.host.clientHeight);
      if (!w || !h || !this.el.isConnected) return;
      const v = this.item;
      this.foot.className = 'vtitle tblock';
      if (!v) {
        const none = !views().some((x) => x.kind === this.type);
        this.host.querySelector('svg.dwg')?.remove();
        this.ov.innerHTML = ''; this.tv.innerHTML = '';
        this.empty(none ? (this.type === 'plan' ? 'No plan views yet: make one with Create plan on the View tab.' : 'No section views yet: add a clipping plane, then make one with Create section on the View tab.') : 'Pick a view from the name in the bar.');
        this.foot.innerHTML = '';
        this.keys();
        return;
      }
      this.empty(null);
      // the model rebuilt about another origin: a plan's camera kept on the same place
      const o3 = view.origin || [0, 0, 0];
      if (this.cam && this.o3 && v.kind === 'plan' && (o3[0] !== this.o3[0] || o3[1] !== this.o3[1])) { this.cam.cx -= o3[0] - this.o3[0]; this.cam.cy -= o3[1] - this.o3[1]; }
      this.o3 = [...o3];
      this.cut();
      if (!this.geo) return;
      const b = this.geo.box;
      if (!this.cam) {
        if (b) {
          // the box as the plan is turned: its corners turned, their bounds; its middle turned back
          const R = this.rot, cs = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(([u, v]) => turn(u, v, R));
          const x0 = Math.min(...cs.map((q) => q[0])), x1 = Math.max(...cs.map((q) => q[0])), y0 = Math.min(...cs.map((q) => q[1])), y1 = Math.max(...cs.map((q) => q[1]));
          const [cx, cy] = turn((x0 + x1) / 2, (y0 + y1) / 2, -R);
          this.cam = { cx, cy, s: Math.min((w - 48) / Math.max(1, x1 - x0), (h - 48) / Math.max(1, y1 - y0)) };
        } else this.cam = { cx: 0, cy: 0, s: 20 };
      }
      let marks = this.marks;
      if (marks?.levels) {
        const dl = this.dragLevel, sgn = Math.sign(this.geo.frame.v.z) || 1;
        marks = { ...marks, sel: levelsRef?.selected ?? null, levels: marks.levels.map((x) => (dl && x[3] === dl.L ? [x[0] + dl.dz * sgn, x[1], `${dl.dz > 0 ? '+' : ''}${Math.round(dl.dz * 1000)} mm`, x[3], null] : x)) };
      }
      // the plan's Zone names layer: shown or not, and how strongly
      // upright for the north put up (the drawing's turn undone), each with its peak occupancy under it
      if (v.kind === 'plan' && marks?.labels) { const L = this.layers(); marks = L.names ? { ...marks, labelOpacity: L.namesOp ?? 1, labelTurn: (this.rot * 180) / Math.PI, labels: marks.labels.map(([u, vv, n]) => [u, vv, n, zoneNote(n)]) } : { ...marks, labels: [] }; }
      let svg = drawSVG(this.geo, { w, h, ...this.cam }, marks).replace('<svg ', '<svg class="dwg" ');
      if (v.kind !== 'plan') svg = svg.replace(/<\/svg>$/, `${this.people(w, h)}</svg>`);
      // a plan turned to put a north up: the drawing turned about the view's middle, as toPx turns
      // (the view's frame, drawn last, stays square to the view)
      if (this.rot) {
        svg = svg.replace('</defs>', `</defs><g transform="rotate(${(-this.rot * 180) / Math.PI} ${w / 2} ${h / 2})">`);
        const k = svg.lastIndexOf('<rect x="0.5" y="0.5"');
        svg = k >= 0 ? `${svg.slice(0, k)}</g>${svg.slice(k)}` : svg.replace(/<\/svg>$/, '</g></svg>');
      }
      const old = this.host.querySelector('svg.dwg');
      if (old) old.outerHTML = svg; else this.ov.insertAdjacentHTML('beforebegin', svg);
      for (const o of [this.ov, this.tv]) { o.setAttribute('width', w); o.setAttribute('height', h); }
      this.editor?.paint();
      this.editor && tools()?.redrawIn(this.editor.ctx);
      // the linked plane's cut of the air, drawn where it lies now (the same slice: nothing sampled again)
      this.airLayer.draw(); this.airLayer.frame(); this.airLayer.hideProbe(); // the probe shows again as the pointer moves
      this.drawLayers();
      settle(this);
      const lv = levels(), p = planeOf(v.id);
      const where = v.kind === 'plan'
        ? (Number.isInteger(v.level) && lv?.[v.level] ? `<span class="m" title="How high above ${esc(lv[v.level].name)} the plan is cut: drag sideways to move it, or click the figure to type another"><span class="cutscrub" data-cutscrub>Cut height</span> <b class="editable cutscrub" data-cutfig>${fmt(v.cut)}</b> m</span>` : `<span class="m">cut at <b>${fmt(v.elev)} m</b></span>`)
        : '<span class="m">section</span>';
      this.keys();
      this.foot.innerHTML = `<h3>${esc(this.rcp ? rcpName(v.name) : v.name)}</h3>${where}${p ? `<span class="m">linked to <b>${esc(p.name)}</b></span>` : ''}${scaleBar(this.cam.s)}`;
    }
    // A section's people, furniture and lights, as 3D draws them (occupancy3d.js): each part (head,
    // torso, hands, feet, a chair's seat and legs, a table's top...) of each object behind the cut (to
    // 15 m) that no wall or floor hides from it, seen along the cut: the outline of its corners as seen
    // (its convex hull), in its 3D colour, the farthest drawn first. The 3D figures' pose at the time.
    people(w, h) {
      const g = this.geo, f = g?.frame, root = f ? occGroup() : null;
      if (!root?.visible) return '';
      root.updateMatrixWorld(true);
      const { cx, cy, s } = this.cam, X = (u) => w / 2 + (u - cx) * s, Y = (vv) => h / 2 - (vv - cy) * s;
      const box = new THREE.Box3(), c = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), q = new THREE.Vector3();
      const parts = [];
      for (const top of root.children) {
        if (!top.visible) continue;
        box.makeEmpty();
        top.traverseVisible((o) => { if (o.isMesh && o.userData.part) box.expandByObject(o); });
        if (box.isEmpty()) continue;
        box.getCenter(c);
        const dn = c.clone().sub(f.o).dot(f.n);
        if (dn > -0.02 || dn < -15) continue;
        A.set(c.x, c.y, box.min.z + 0.1); B.set(c.x, c.y, Math.max(box.min.z + 0.2, box.max.z - 0.1));
        if (!seenRuns(view, f, A, B).length) continue;
        top.traverseVisible((o) => {
          const m = o.material;
          if (!o.isMesh || !o.userData.part || !m?.visible || !m.color || (m.opacity ?? 1) < 0.02) return;
          const pos = o.geometry.getAttribute('position'), pts = [];
          let depth = 0;
          for (let k = 0; k < pos.count; k++) {
            q.fromBufferAttribute(pos, k).applyMatrix4(o.matrixWorld).sub(f.o);
            pts.push([g.mirror * q.dot(f.u), q.dot(f.v)]);
            depth += q.dot(f.n);
          }
          const hull = hull2(pts);
          if (hull.length >= 3) parts.push({ d: depth / pos.count, hull, col: `#${m.color.getHexString()}`, op: m.opacity ?? 1 });
        });
      }
      parts.sort((a, b) => a.d - b.d);
      return parts.length ? `<g class="secobj" stroke="#2B2B2B" stroke-width="0.6" stroke-linejoin="round">${parts.map((p) => `<path d="M${p.hull.map(([u, vv]) => `${X(u).toFixed(1)} ${Y(vv).toFixed(1)}`).join('L')}Z" fill="${p.col}"${p.op < 1 ? ` fill-opacity="${p.op.toFixed(2)}" stroke-opacity="${p.op.toFixed(2)}"` : ''}/>`).join('')}</g>` : '';
    }
    // the legend, drawn again only when it changes (a bar pointed at stays under the pointer)
    keys() {
      const html = this.item ? airKey(planeOf(this.item.id), this.item) : '';
      if (html !== this.lgdHTML) { this.lgdHTML = html; this.lgd.innerHTML = html; }
    }
    // The plan's layers over its drawing: the compass in a corner (true north and the building's north;
    // a click puts the other up) and the wind now, blowing past it.
    drawLayers() {
      const w = this.host.clientWidth, h = this.host.clientHeight, L = this.layers(), plan = this.type === 'plan' && this.item;
      this.lay.setAttribute('width', w); this.lay.setAttribute('height', h);
      const lay = this.el.querySelector('[data-plan-layers]');
      lay.hidden = !this.item;
      lay.querySelector('[data-plan-only]').hidden = !plan; // (a section: its data plane alone)
      for (const cb of lay.querySelectorAll('[data-pl]')) cb.checked = !!L[cb.dataset.pl];
      for (const f of lay.querySelectorAll('[data-plop]')) f.textContent = `${Math.round(100 * (L[f.dataset.plop] ?? 1))}%`;
      for (const b of lay.querySelectorAll('[data-pl-north]')) b.setAttribute('aria-pressed', String(b.dataset.plNorth === this.northUp()));
      const ns = norths();
      if (!plan || !ns || (!L.compass && !L.wind)) { this.lay.innerHTML = ''; return; }
      // a model direction (anticlockwise angle from y, degrees) as a direction on the view (y down)
      const dirOf = (deg) => { const a = (deg * Math.PI) / 180, [x, y] = turn(-Math.sin(a), Math.cos(a), this.rot); return [x, -y]; };
      const cx = w - 52, cy = 78, r = 20, N = dirOf(ns.true), B = dirOf(ns.building);
      let g = '';
      if (L.compass) {
        // a ring; true (project) north a black line inside it, from its middle to its rim; the building's north
        // an orange tick outside the rim; each named in its tooltip; a click on either puts it up the view
        // a line from r0 to r1 out from the middle along D
        const tick = (D, r0, r1, col, w, title, which) => `<g data-north="${which}"><title>${title}</title><line x1="${cx + D[0] * r0}" y1="${cy + D[1] * r0}" x2="${cx + D[0] * r1}" y2="${cy + D[1] * r1}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/><line x1="${cx + D[0] * r0}" y1="${cy + D[1] * r0}" x2="${cx + D[0] * r1}" y2="${cy + D[1] * r1}" stroke="transparent" stroke-width="10"/></g>`;
        const on = this.northUp();
        g += `<g data-compass style="cursor:pointer;pointer-events:all">`
          + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="var(--panel)" fill-opacity="0.85" stroke="var(--ink3)" stroke-width="1"><title>The compass: click a north to put it up the view</title></circle>`
          + tick(B, r + 2, r + 10, '#D9822B', on === 'building' ? 2.6 : 1.8, `The building's north (its walls' axis nearest true north)${on === 'building' ? ': up the view' : ': click to put it up the view'}`, 'building')
          + tick(N, 0, r, 'var(--ink)', on === 'true' ? 2.4 : 1.6, `Project north (true north)${on === 'true' ? ': up the view' : ': click to put it up the view'}`, 'true')
          + '</g>';
      }
      const wv = L.wind ? wind() : null;
      if (wv && wv.speed > 0) {
        // where it comes from: true north turned clockwise by its direction; it blows the other way
        const F = dirOf(ns.true - wv.dir), len = 14 + Math.min(26, wv.speed * 4), x0 = cx + F[0] * (r + 30), y0 = cy + F[1] * (r + 30), x1 = x0 - F[0] * len, y1 = y0 - F[1] * len;
        g += `<g><title>Wind ${wv.speed.toFixed(1)} m/s from ${Math.round(wv.dir)}°</title><line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="#C0442B" stroke-width="2.4"/>`
          + `<path d="M${x1 - F[0] * 7},${y1 - F[1] * 7} L${x1 + F[1] * 4.5},${y1 - F[0] * 4.5} L${x1 - F[1] * 4.5},${y1 + F[0] * 4.5} Z" fill="#C0442B"/>`
          + `<text x="${x0 + F[0] * 8}" y="${y0 + F[1] * 8 + 3}" text-anchor="middle" font-size="9" fill="#C0442B" font-family="var(--mono)">${wv.speed.toFixed(1)} m/s</text></g>`;
      }
      this.lay.innerHTML = g;
    }
    empty(text) {
      let e = this.host.querySelector('.vempty');
      if (!text) { e?.remove(); return; }
      if (!e) { e = document.createElement('div'); e.className = 'vempty'; this.host.appendChild(e); }
      e.textContent = text;
    }
    // wheel zooms about the pointer, a drag pans, a double click fits
    wire() {
      const h = this.host;
      h.addEventListener('wheel', (e) => {
        if (!this.cam) return;
        e.preventDefault();
        // zoomed about the pointer: the plan point under it stays under it (as the plan is turned)
        const r = h.getBoundingClientRect(), k = Math.exp(-e.deltaY * 0.0015), c = this.cam, x = e.clientX - r.left, y = e.clientY - r.top;
        const m0 = this.fromPx(x, y);
        this.cam = { ...c, s: Math.max(0.5, Math.min(2000, c.s * k)) };
        const m1 = this.fromPx(x, y);
        this.cam = { ...this.cam, cx: this.cam.cx + m0[0] - m1[0], cy: this.cam.cy + m0[1] - m1[1] };
        this.paint();
      }, { passive: false });
      h.addEventListener('contextmenu', (e) => e.preventDefault());
      h.addEventListener('dblclick', (e) => { if (!this.editor?.pickAt(e) && !this.editor?.sectionAt(e) && !tools()?.tool) { this.cam = null; this.paint(); } });
      if (VIEW_ONLY) { this.wireTouch(); return; }
      h.addEventListener('pointerdown', (e) => {
        if (!this.cam || e.target.closest('.vfloat, .vtoolset, input, select, button')) return;
        if (e.button === 0) { this.editor?.down(e); return; }
        if (e.button !== 1 && e.button !== 2) return;
        e.preventDefault();
        const x0 = e.clientX, y0 = e.clientY, c0 = { ...this.cam };
        h.setPointerCapture(e.pointerId);
        h.classList.add('panning');
        // panned: the plan point pressed kept under the pointer (as the plan is turned)
        const r0 = h.getBoundingClientRect(), p0 = this.fromPx(x0 - r0.left, y0 - r0.top);
        const move = (m) => { this.cam = c0; const p1 = this.fromPx(m.clientX - r0.left, m.clientY - r0.top); this.cam = { ...c0, cx: c0.cx - (p1[0] - p0[0]), cy: c0.cy - (p1[1] - p0[1]) }; this.paint(); };
        const up = () => { h.classList.remove('panning'); h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); };
        h.addEventListener('pointermove', move); h.addEventListener('pointerup', up);
      });
      h.addEventListener('pointermove', (e) => { if (!h.classList.contains('panning')) this.editor?.move(e); });
      h.addEventListener('pointerup', (e) => { if (e.button === 0) this.editor?.up(e); });
      h.addEventListener('pointerleave', () => this.editor?.leave());
    }
    // On a touch device (viewonly.js): one finger pans, two pinch to zoom (about the point between
    // them, which they carry), and a tap is a click. Nothing is boxed. One finger on the people,
    // furniture or lights selected (or their grips) drags them (the editor's touchDown). While a tool
    // draws (Populate), one finger draws: dragged, a box from where it was pressed; tapped, a click.
    wireTouch() {
      const h = this.host, pts = new Map(), taken = new Set();
      let tap = null, pan = null, pinch = null, drawing = false;
      const rel = (x, y) => { const r = h.getBoundingClientRect(); return [x - r.left, y - r.top]; };
      const startPan = ([x, y]) => { pan = { c0: { ...this.cam }, p0: this.fromPx(...rel(x, y)) }; pinch = null; };
      const mid = () => { const [a, b] = [...pts.values()]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])]; };
      // a press handed on (a tap's, once the finger has lifted): what it starts may not take the
      // pointer, which is gone, and goes on without it
      const late = (f) => {
        const E = Element.prototype, cap = E.setPointerCapture, rel = E.releasePointerCapture;
        E.setPointerCapture = function (id) { try { cap.call(this, id); } catch { /* (the finger lifted) */ } };
        E.releasePointerCapture = function (id) { try { rel.call(this, id); } catch { /* (the finger lifted) */ } };
        try { return f(); } catch (err) { console.warn(err); return false; } finally { E.setPointerCapture = cap; E.releasePointerCapture = rel; }
      };
      h.addEventListener('pointerdown', (e) => {
        if (!this.cam || e.target.closest('.vfloat, .vtoolset, input, select, button')) return;
        e.preventDefault();
        if (!pts.size && late(() => this.editor?.touchDown?.(e))) { taken.add(e.pointerId); return; }
        try { h.setPointerCapture(e.pointerId); } catch { /* (no such pointer) */ }
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        if (pts.size === 1) { tap = e; drawing = !!tools()?.tool; if (drawing) pan = null; else startPan([e.clientX, e.clientY]); }
        else if (pts.size === 2) { tap = null; pan = null; drawing = false; const [mx, my, d] = mid(); pinch = { c0: { ...this.cam }, d0: Math.max(d, 1), m0: this.fromPx(...rel(mx, my)) }; }
      });
      h.addEventListener('pointermove', (e) => {
        if (!pts.has(e.pointerId) || !this.cam) return;
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        if (tap && Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) < 6) return;
        // a tool's drag: the tool takes the press where it was made, and the finger from then on
        if (tap && drawing) { const d = tap; tap = null; pts.delete(e.pointerId); taken.add(e.pointerId); late(() => this.editor?.down(d)); return; }
        tap = null;
        if (pan) {
          // the plan point pressed kept under the finger (as the plan is turned)
          this.cam = pan.c0;
          const p1 = this.fromPx(...rel(e.clientX, e.clientY));
          this.cam = { ...pan.c0, cx: pan.c0.cx - (p1[0] - pan.p0[0]), cy: pan.c0.cy - (p1[1] - pan.p0[1]) };
        } else if (pinch && pts.size >= 2) {
          const [mx, my, d] = mid();
          this.cam = { ...pinch.c0, s: Math.max(0.5, Math.min(2000, pinch.c0.s * (d / pinch.d0))) };
          const m1 = this.fromPx(...rel(mx, my));
          this.cam = { ...this.cam, cx: this.cam.cx + pinch.m0[0] - m1[0], cy: this.cam.cy + pinch.m0[1] - m1[1] };
        } else return;
        this.paint();
      });
      const end = (e) => {
        taken.delete(e.pointerId);
        if (!pts.delete(e.pointerId)) return;
        // a tap: the press and its release, as a click brings them (those waiting for the release on
        // the window, as the tools and the people's grips do, given one there too)
        if (tap && e.type === 'pointerup' && this.editor) {
          const t = tap;
          late(() => {
            this.editor.down(t);
            this.editor.up(e);
            window.dispatchEvent(new PointerEvent('pointerup', { clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: true, button: 0, buttons: 0 }));
          });
        }
        tap = null; drawing = false;
        if (pts.size === 1) startPan([...pts.values()][0]); // one finger left after a pinch pans on from where it is
        else if (!pts.size) pan = pinch = null;
      };
      h.addEventListener('pointerup', end);
      h.addEventListener('pointercancel', end);
    }
  }

  // A section's levels: a line pressed is picked (its pop-up opens), dragged it moves; its figure (or
  // the storey height between two levels) clicked is typed over.
  class SectionLevels {
    constructor(d) { this.d = d; this.kind = 'section'; }
    // what is under the pointer: a level's figure (its elevation or its storey's height), its name, or
    // its line
    near(e) {
      const d = this.d, r = d.host.getBoundingClientRect(), y = e.clientY - r.top;
      const under = document.elementsFromPoint(e.clientX, e.clientY).filter((x) => d.host.contains(x));
      const f = under.find((x) => x.dataset?.fig), n = under.find((x) => x.dataset?.lvn !== undefined);
      if (f) return { L: Number(f.dataset.lv), fig: f.dataset.fig === 'z', height: f.dataset.fig === 'h', el: f };
      if (n) return { L: Number(n.dataset.lvn) };
      for (const [v, , , L] of d.marks?.levels || []) if (Math.abs(y - d.toPx(0, v)[1]) < 6) return { L };
      return null;
    }
    move(e) {
      const g = this.drag;
      if (g) {
        if (!g.moved && Math.abs(e.clientY - g.y0) < 3) return;
        g.moved = true;
        const step = e.shiftKey ? 0.01 : 0.05;
        this.d.dragLevel = { L: g.L, dz: Math.round(((g.y0 - e.clientY) / this.d.cam.s) / step) * step };
        this.d.paint();
        return;
      }
      const n = this.near(e);
      this.d.host.style.cursor = n ? (n.fig || n.height ? 'text' : n.L === levelsRef?.selected && n.L > 0 ? 'ns-resize' : 'default') : '';
    }
    down(e) {
      const n = this.near(e);
      if (!n || !levelsRef) return;
      // a figure typed over in place
      const at = { clientX: e.clientX, clientY: e.clientY, target: n.el };
      if (n.height) { levelsRef.ask(at, n.L, 'h'); return; }
      if (n.fig && n.L > 0) { levelsRef.ask(at, n.L, 'z'); return; }
      this.drag = { L: n.L, y0: e.clientY, moved: false };
      this.d.host.setPointerCapture?.(e.pointerId);
    }
    up(e) {
      const g = this.drag;
      if (!g) return;
      this.drag = null;
      this.d.host.releasePointerCapture?.(e.pointerId);
      const dl = this.d.dragLevel;
      this.d.dragLevel = null;
      if (g.moved && dl && g.L > 0) levelsRef.move(g.L, dl.dz);
      else levelsRef.select(g.L, [e.clientX, e.clientY]);
      this.d.paint();
    }
    leave() {}
    paint() {}
    pickAt() { return null; }
    dispose() {}
  }

  // a plan's name as its reflected ceiling plan's ("Level 2 plan" -> "Level 2 ceiling plan")
  function rcpName(name) { return /plan$/i.test(name) ? name.replace(/plan$/i, 'ceiling plan') : `${name} (ceiling)`; }
  // A scale bar for s px a metre: a round length (1, 2 or 5 times a power of ten) about 100 px long, in
  // blocks black and white from 0 to a fifth, a half and the whole, each end figured.
  function scaleBar(s) {
    const want = 110 / s, p = 10 ** Math.floor(Math.log10(want)), L = [5, 2, 1].map((k) => k * p).find((x) => x <= want) || p;
    const W = L * s, xs = [0, L / 5, L / 2, L], h = 5, pad = 4;
    let g = '';
    for (let i = 0; i + 1 < xs.length; i++) g += `<rect x="${pad + xs[i] * s}" y="${i % 2 ? 6 + h : 6}" width="${(xs[i + 1] - xs[i]) * s}" height="${h}" fill="${i % 2 ? 'var(--panel)' : 'var(--ink2)'}" stroke="var(--ink2)" stroke-width="0.8"/>`;
    g += xs.map((x) => `<text x="${pad + x * s}" y="27" text-anchor="middle" font-size="8.5" fill="var(--ink2)" font-family="var(--mono)">${+x.toFixed(2)}</text>`).join('');
    return `<span class="m scalebar" title="Scale: the bar is ${+L.toFixed(2)} m long"><svg width="${W + pad * 2 + 10}" height="30" aria-hidden="true">${g}</svg><span class="unit">m</span></span>`;
  }
  // the zones a plan cuts, named at the middle of their floor (not those below, seen or not)
  function zoneLabels(f, depth) {
    const o3 = view.origin || [0, 0, 0], best = new Map(), extent = new Map();
    for (const s of view.surfaces || []) {
      if (!s.zone) continue;
      const e = extent.get(s.zone) || [Infinity, -Infinity];
      for (const p of s.vertices) { e[0] = Math.min(e[0], p[2] - o3[2]); e[1] = Math.max(e[1], p[2] - o3[2]); }
      extent.set(s.zone, e);
    }
    for (const s of view.surfaces || []) {
      if (!s.zone || s.vertices.length < 3) continue;
      const zs = s.vertices.map((p) => p[2] - o3[2]), [z0, z1] = extent.get(s.zone);
      if (Math.max(...zs) - Math.min(...zs) > 0.01) continue; // level only
      if (!(z0 <= f.o.z + 1e-6 && z1 > f.o.z + 1e-6) || Math.abs(zs[0] - z0) > 0.01) continue; // the floor of a zone the cut passes through
      const z = zs[0], dz = f.o.z - z;
      if (dz < 0 || dz > depth) continue;
      const a = Math.abs(area2(s.vertices));
      if ((best.get(s.zone)?.a || 0) >= a) continue;
      const cx = s.vertices.reduce((t, p) => t + p[0], 0) / s.vertices.length - o3[0], cy = s.vertices.reduce((t, p) => t + p[1], 0) / s.vertices.length - o3[1];
      best.set(s.zone, { a, at: [cx, cy] });
    }
    return [...best].map(([name, { at }]) => [at[0], at[1], name]);
  }
  const area2 = (P) => P.reduce((t, p, i) => { const q = P[(i + 1) % P.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
  // a section's levels: each a line at its height, where the section stands upright
  function levelMarks(g) {
    const lv = levels(), f = g.frame, o3 = view.origin || [0, 0, 0];
    if (!lv || Math.abs(f.v.z) < 0.99) return [];
    return lv.map((l, L) => [(l.z - o3[2] - f.o.z) * Math.sign(f.v.z), l.name, `${fmt(l.z)} m`, L, lv[L + 1] ? `↕ ${fmt(lv[L + 1].z - l.z)} m` : null]);
  }

  // ---------- full screen ----------
  // (it fills the views' area, the ribbon kept: the area scrolled to its top first, as it is laid over it)
  // one view at a time; the 3D view's button is its own (#full), the others' [data-vfull]
  function setFull(el, on) {
    if (on) { host.scrollTop = 0; for (const o of host.querySelectorAll('.view.full')) if (o !== el) setFull(o, false); setActive(el); }
    el.classList.toggle('full', on);
    const b = el.querySelector('[data-vfull]') || (el === view3dEl ? el.querySelector('#full') : null);
    if (b) { b.innerHTML = on ? FS_OUT : FS_IN; b.title = on ? 'Leave full screen (or double-click its tab)' : 'Full screen'; }
    document.body.classList.toggle('hasfull', !!host.querySelector('.view.full'));
    renderTabs();
    onFull(el, on);
    view.resize();
    repaint();
  }

  // ---------- the active view, and the tabs under the views ----------
  // (var: changed() asks for them while the layout is first built, before these lines run)
  var active = null; // eslint-disable-line no-var
  function setActive(el) {
    if (el === active || !el) return;
    active?.classList.remove('active');
    active = el;
    el.classList.add('active');
    renderTabs();
  }
  host.addEventListener('pointerdown', (e) => { const v = e.target.closest?.('.view'); if (v && host.contains(v)) setActive(v); }, true);
  var tabs = document.createElement('div'); // eslint-disable-line no-var
  tabs.className = 'vtabs';
  tabs.setAttribute('role', 'tablist');
  host.after(tabs);
  const nameOf = (el) => (el === view3dEl ? '3D' : el === detailsView ? 'Model details' : [...drawings].find((d) => d.el === el)?.item?.name || KIND_LABEL[el.dataset.type] || 'View');
  function renderTabs() {
    if (!tabs) return;
    const list = [...host.querySelectorAll('.view')], full = host.querySelector('.view.full');
    const n = new Map();
    for (const el of list) n.set(nameOf(el), (n.get(nameOf(el)) || 0) + 1);
    const seen = new Map();
    tabs.innerHTML = list.map((el, i) => {
      const nm = nameOf(el), k = (seen.get(nm) || 0) + 1;
      seen.set(nm, k);
      const label = n.get(nm) > 1 ? `${nm} (${k})` : nm;
      return `<button type="button" role="tab" data-tab="${i}" aria-selected="${el === full}" class="${el === active ? 'act' : ''}" title="${el === full ? 'Full screen: double-click to give back the tiles' : full ? 'Click to show this view full screen instead' : 'Click to make this view the active one; double-click to show it full screen'}">${esc(label)}</button>`;
    }).join('') + '<button type="button" class="vtabplus" data-tabplus title="Add a view: pick one, then click where it goes">+</button>';
  }
  tabs.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (b) {
      const el = [...host.querySelectorAll('.view')][Number(b.dataset.tab)];
      // one full screen already: the view shown full screen is this one instead; else this one is active
      if (el && host.querySelector('.view.full') && !el.classList.contains('full')) setFull(el, true); else if (el) setActive(el);
      return;
    }
    const p = e.target.closest('[data-tabplus]');
    if (p) addMenu(p);
  });
  tabs.addEventListener('dblclick', (e) => {
    const b = e.target.closest('[data-tab]'), el = b && [...host.querySelectorAll('.view')][Number(b.dataset.tab)];
    if (!el) return;
    if (el.classList.contains('full')) setFull(el, false);
    else if (host.querySelectorAll('.view').length > 1) setFull(el, true);
  });
  // the + of the tabs: every view that can be added; picked, placed with the pointer
  function addMenu(btn) {
    const items = [];
    if (!host.contains(view3dEl)) items.push(['3d', KIND_LABEL['3d']]);
    if (detailsView && !host.contains(detailsView)) items.push(['details', KIND_LABEL.details]);
    for (const v of views()) items.push([`v${v.id}`, v.name, v.kind === 'plan' ? 'Plans' : 'Sections']);
    if (!views().some((v) => v.kind === 'plan')) items.push(['plan', 'Plan (none yet)']);
    layout.menu(btn, (key) => {
      for (const el of host.querySelectorAll('.view.full')) setFull(el, false);
      if (key === '3d') layout.place('3D', () => ({ el: view3dEl }));
      else if (key === 'details') layout.place('Model details', () => ({ el: detailsView }));
      else if (key === 'plan') layout.place('Plan', () => new Drawing('plan', null));
      else { const v = views().find((x) => `v${x.id}` === key); if (v) layout.place(v.name, () => new Drawing(v.kind, v.id)); }
    }, items);
  }

  const tools = () => toolsRef;
  let toolsRef = null;
  let levelsRef = null; // the level edits (levels.js), once a massing's levels are shown
  let queued = false;
  const repaint = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; for (const d of drawings) d.paint(); }); };
  renderTabs();
  return {
    setFull, toggleFull: (el) => setFull(el, !el.classList.contains('full')), active: () => active,
    // A named view just made: shown in the 3D view's place (the 3D view kept, to pick from any view's
    // name); with the 3D view off the page, opened as open() does.
    // a new model: the 3D view alone again
    reset() { levelsRef?.select(null); layout.build(true); changed(); view.resize(); },
    swapIn(id) {
      // shown in the active view's place (else the 3D view's); a view full screen other than that one
      // gives the area back first, so the one shown is seen
      const el = active && host.contains(active) ? active : host.contains(view3dEl) ? view3dEl : null;
      if (!el) { this.open(id); return; }
      const full = el.classList.contains('full');
      for (const o of host.querySelectorAll('.view.full')) if (o !== el) setFull(o, false);
      showIn(el, id);
      if (full && active && !active.classList.contains('full')) setFull(active, true);
    },
    // the planes' data now shown (values on a cut just made): the open data planes filled again
    dataShown() { for (const d of drawings) if (d.el.isConnected) d.bar3d(); },
    // A named view shown, its Display settings open at its data plane.
    openData(id) {
      this.open(id);
      const d = [...drawings].find((x) => x.pin === id && x.el.isConnected), lay = d?.el.querySelector('[data-plan-layers]');
      if (!lay) return;
      lay.open = true; d.fillCf?.(); d.fillAir?.();
      lay.querySelector('[data-plan-air]')?.scrollIntoView({ block: 'nearest' });
    },
    // The 3D view brought forward (full screen in another's place, where one is), as its tab would.
    // Where a plan or section had taken its place, it is shown again beside the active view (or in a
    // row of its own under it, where that row is full).
    show3d() {
      if (!host.contains(view3dEl)) {
        const by = active && host.contains(active) ? active : host.querySelector('.view'), row = by?.closest('.vrow');
        view3dEl.style.flexGrow = '';
        if (row && row.querySelectorAll(':scope > .view').length < 2) row.appendChild(view3dEl);
        else { const r = document.createElement('div'); r.className = 'vrow'; host.insertBefore(r, row?.nextSibling || null); r.appendChild(view3dEl); }
        layout.margins(); changed(); repaint(); view.resize();
      }
      const full = host.querySelector('.view.full');
      if (full && full !== view3dEl) setFull(view3dEl, true); else setActive(view3dEl);
      return true;
    },
    // A named view shown: brought forward where it already is, else put beside the 3D view (or in a
    // row of its own under it, where its row is full).
    open(id) {
      const v = views().find((x) => x.id === id);
      if (!v) return;
      // (another view full screen: this one shown full screen in its place, as its tab would)
      const front = (el) => { const full = host.querySelector('.view.full'); if (full && full !== el) setFull(el, true); else setActive(el); };
      const at = [...drawings].find((d) => d.pin === id && d.el.isConnected);
      if (at) { front(at.el); at.el.classList.remove('flash'); void at.el.offsetWidth; at.el.classList.add('flash'); return; }
      const d = new Drawing(v.kind, id), row3 = view3dEl.closest('.vrow');
      const row = row3 && row3.querySelectorAll(':scope > .view').length < 2 ? row3 : null;
      if (row) row.appendChild(d.el);
      else { const r = document.createElement('div'); r.className = 'vrow'; host.insertBefore(r, row3?.nextSibling || null); r.appendChild(d.el); }
      layout.margins(); changed();
      repaint();
      front(d.el);
    },
    // the list of named views changed: each view's name list, and a deleted one's view shows none
    listChanged() { fill3d(); for (const d of drawings) { if (d.pin !== null && !d.item) d.show(firstOf(d.type)); else d.options(); } repaint(); renderTabs(); },
    // the building or a cut changed: every drawing cut again
    // the plans drawn again as they are (their zones' notes: the people there now)
    relabel() { repaint(); },
    redraw() { version++; for (const d of drawings) { d.bar3d(); d.setEditor(); } repaint(); },
    // the plan editor under a point of the page (a library tile dragged over it), or null
    editorAt(x, y) {
      for (const d of drawings) {
        const ed = d.editor;
        if (!d.el.isConnected || ed?.kind !== 'plan') continue;
        const r = ed.d.host.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return ed;
      }
      return null;
    },
    // the selection changed: drawn again over each plan
    selection() { for (const d of drawings) d.editor?.paint(); },
    // the air sampled again (null: none to show): every view showing it draws it
    // the planes' air drawn again (a new slice), and moved on a frame (their particles)
    airDrawn() { for (const d of drawings) if (d.el.isConnected) d.airLayer.draw(); },
    airFrame() { for (const d of drawings) if (d.el.isConnected) d.airLayer.frame(); },
    keys() { for (const d of drawings) if (d.el.isConnected) d.keys(); },
    // The room air's state (how it is worked out, settling or settled) in the corner of each plan or
    // section whose linked plane shows data (shows(plane)); hidden in the rest.
    airStatus(text, title, shows) {
      for (const d of drawings) {
        const on = !!text && d.el.isConnected && !!d.item && shows(planeOf(d.item.id));
        d.airNote.hidden = !on;
        if (on && d.airNote.textContent !== text) d.airNote.textContent = text;
        if (on) d.airNote.title = title;
      }
    },
    layersChanged() { for (const d of drawings) if (d.el.isConnected) d.drawLayers(); },
    setTools(t) { toolsRef = t; },
    setLevels(l) { levelsRef = l; for (const d of drawings) d.setEditor(); },
    drawings: () => [...drawings],
    put: (rec) => layout.put(rec), take: (el) => layout.take(el),
    layout,
  };
}
