// The Populate sidebar (PLAN.md, Library sidebar): at the left of the views, opened from the ribbon's
// Populate group and open until it is closed (its ×) - a draw command ending (Esc) leaves it open. One
// scrolling library in three tabs: Populate, in sections People, Furniture and Lights; Openings, in
// Windows and Doors; Assemblies, in Walls, Roofs, Floors and Glazing (each section folds), their presets
// as tiles drawn as in a plan (a window as in an elevation, an assembly in section) with their key
// figures. An assembly's tile and its settings (its layers) come from the page (lib() items with pic,
// fig and uses; asmPane(id): the settings' HTML, its fields handled by the page). A click on a tile starts drawing it (or switches to it); on the
// tile being drawn, stops. The preset being drawn (else the one the selection is made from, else the
// last clicked) opens in the pane under the tiles (its height dragged by the divider above it) to be
// renamed, changed (every light or piece made from it follows: presets are linked), duplicated, or
// deleted when it is one made here and nothing uses it. People (Seated, Standing) being drawn or last
// clicked open their settings for the people drawn next (peopleSet(id), onPeopleSet(id, key, value):
// activity, buffer (m), spacing (m, the least between them)); those drawn keep their own.
//
// new ObjLibrary(el, { lib(), people(), uses(id), state() -> { drawing: { cat, id } | null, selected:
//   { cat, id } | null, many?: { n, byCat: { cat: { n, ids } }, same: { cat, id } | null } },
//   onPick(cat, id), onSet(id, key, value), onDuplicate(id), onSave(id), onDelete(id),
//   onFold(folded), onTab(tab), asmPane(id), tabFoot(tab) })  .show() ; .hide() ; .refresh() ;
//   .setTab(tab) ; .setFolded(folded)   (cat: 'people' | 'furniture' | 'light' | 'window' | 'door' | 'asm-facade' | 'asm-partition' |
//   'asm-roof' | 'asm-intfloor' | 'asm-extfloor' | 'asm-ground' | 'asm-glazing' (an assembly's section: its
//   type); tab: 'populate' | 'openings' | 'assemblies')
// With one placed selected (state().selected), a tile of its kind clicked changes it (the page's onPick),
// and Duplicate is Save as new: a copy with the selection's own spacing or size, given to it.
// A window or door type: name, w, h (m), a window's sill (m) and sash, and maxFactor (0 to 1). Each
// kind ends in New (lib() item with isNew): settings from the selected ones without a type (or from
// scratch), saved as a type (onSave). Many selected: each one's type lit, their number and types over
// the settings, and a tile clicked gives it to all of its kind.
// Its header's chevron folds it to a narrow strip at the left (the chevron and its name, turned) and
// opens it again; folded or not, and each section's folding, are remembered in this browser.
// key: name, w, d, h (m), watts, seats, sides, drop, height (m). An array's spacing is its own (its
// pop-up and brackets), starting from the preset's.
// Configurations (Populate, after Lights): a zone's people, furniture and lights saved under a name
// (configs() -> { groups: [{ zone, tiles: [{ id, name, pic, fig, current, changed } | { id: 'new:zone', isNew }] }],
// empty }: the selected zones' (one group each), else every zone's, grouped by zone). A tile clicked
// opens it in its zone (onPick('config', id)); New saves the zone as it is, its name box ready to type.
// The one clicked (or the selected zone's own, or its New: state().selected) opens below (configItem(id)):
// its name (onConfigSet), whether the zone holds it as saved, Open (or Revert), Save over (onConfigSave:
// made what the zone holds now), Save as new (onConfigNew(zone)) and Delete (onConfigDelete). A tile
// right-clicked offers the same without opening it. Save all in view (onConfigSaveAll(name), viewZones():
// how many it would save) saves every zone in the view that is not saved as it is, as new ones.
// Templates (a fourth tab): space uses and assembly sets as rows to search (any words of a name or its
// group), templates(cat) -> { items: [{ key, name, group }], current: [keys of the selected zones'],
// n: zones selected }. A row clicked gives it to the zones selected (onPick); dragged onto a zone in a
// plan or in 3D, to that zone (one of those selected: all of them) (dropAt, onDrop).

import { seatsOf } from '../src/model/occupancy.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const mm = (m) => Math.round(m * 1000);
const COL = { light: '#B8860B', furniture: '#4A4A4A', people: '#1FA39C', window: '#2F6F68', door: '#3A3A3A' };
const TABS = { populate: [['people', 'People'], ['furniture', 'Furniture'], ['light', 'Lights'], ['config', 'Configurations']], openings: [['window', 'Windows'], ['door', 'Doors']], templates: [['space', 'Space uses'], ['zset', 'Assembly sets']], assemblies: [['asm-facade', 'Exterior walls'], ['asm-partition', 'Interior walls'], ['asm-roof', 'Roofs'], ['asm-intfloor', 'Interior floors'], ['asm-extfloor', 'Exposed floors'], ['asm-ground', 'Ground floors'], ['asm-door', 'Doors'], ['asm-glazing', 'Glazing']], materials: [['mat', 'Materials']] };
export const tabOf = (cat) => Object.keys(TABS).find((t) => TABS[t].some(([c]) => c === cat)) || 'populate';
const isAsm = (cat) => String(cat).startsWith('asm-');
const isTpl = (cat) => cat === 'space' || cat === 'zset';
// a template row's words to search: its name and group, lower case
const tplWords = (q) => `${q.name} ${q.group || ''}`.toLowerCase();
const tplHit = (words, query) => String(query || '').toLowerCase().split(/\s+/).filter(Boolean).every((w) => words.includes(w));
// its width: no narrower than two tiles, no wider than half the window
const MIN_W = 190, maxW = () => Math.max(MIN_W, Math.min(640, Math.round(innerWidth / 2)));
const SASHES = [['casement', 'Casement'], ['awning', 'Awning'], ['hopper', 'Hopper']];
// a window type as in an elevation (its sash's opening marked, the point at its hinge, as drawings
// show it) over its sill; a door type in plan, its leaf (two for a wide one) swung open and its arc
function openingIcon(p) {
  const W = 64, H = 44, c = COL[p.cat], f = (n) => n.toFixed(1);
  if (p.cat === 'window') {
    const k = Math.min((W - 10) / p.w, (H - 8) / (p.h + 0.25)), w = p.w * k, h = p.h * k, x = (W - w) / 2, y = (H - h - 0.25 * k) / 2;
    const m = { casement: [[x + w, y], [x, y + h / 2], [x + w, y + h]], awning: [[x, y + h], [x + w / 2, y], [x + w, y + h]], hopper: [[x, y], [x + w / 2, y + h], [x + w, y]] }[p.sash] || [];
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${c}" fill-opacity="0.1" stroke="${c}" stroke-width="1.4"/><polyline points="${m.map((q) => q.map(f).join(',')).join(' ')}" fill="none" stroke="${c}" stroke-dasharray="3 2"/><line x1="${f(x - 3)}" y1="${f(y + h + 0.25 * k)}" x2="${f(x + w + 3)}" y2="${f(y + h + 0.25 * k)}" stroke="var(--ink3)"/></svg>`;
  }
  const two = p.w > 1.3, k = Math.min((W - 14) / p.w, (H - 8) / (two ? p.w / 2 : p.w)), w = p.w * k, x = (W - w) / 2, y = H - 6, r = two ? w / 2 : w;
  const leaf = (hx, s) => `<line x1="${f(hx)}" y1="${f(y)}" x2="${f(hx)}" y2="${f(y - r)}" stroke="${c}" stroke-width="2"/><path d="M${f(hx)},${f(y - r)} A${f(r)},${f(r)} 0 0 ${s} ${f(hx + (s ? r : -r))},${f(y)}" fill="none" stroke="var(--ink3)" stroke-width="0.8" stroke-dasharray="3 2"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><line x1="2" y1="${y}" x2="${f(x)}" y2="${y}" stroke="var(--ink2)" stroke-width="3"/><line x1="${f(x + w)}" y1="${y}" x2="${W - 2}" y2="${y}" stroke="var(--ink2)" stroke-width="3"/>${leaf(x, 1)}${two ? leaf(x + w, 0) : ''}</svg>`;
}
// people drawn as a few of them, seated (with a chair behind) or standing
function peopleIcon(p) {
  const c = COL.people, at = [[16, 14], [32, 22], [48, 13], [22, 32], [42, 32]];
  return `<svg viewBox="0 0 64 44" width="64" height="44" aria-hidden="true">${at.map(([x, y]) => `<rect x="${x - 6}" y="${y - 2.5}" width="12" height="5" rx="2.5" fill="${c}" fill-opacity="${p.id === 'seated' ? 0.45 : 0.7}" stroke="#10302D" stroke-width="0.8"/><circle cx="${x}" cy="${y}" r="2.6" fill="${c}" stroke="#10302D" stroke-width="0.8"/>${p.id === 'seated' ? `<rect x="${x - 5}" y="${y + 5}" width="10" height="3" fill="none" stroke="${c}" stroke-width="1"/>` : ''}`).join('')}</svg>`;
}

// a preset drawn as in a plan, fitted to a 64 x 44 box
function icon(p) {
  const W = 64, H = 44, c = COL[p.cat];
  const seats = p.cat === 'furniture' ? seatsOf(p) : [];
  const xs = [-p.w / 2, p.w / 2, ...seats.map((s) => s.x - 0.25), ...seats.map((s) => s.x + 0.25)], ys = [-p.d / 2, p.d / 2, ...seats.map((s) => s.y - 0.25), ...seats.map((s) => s.y + 0.25)];
  const sw = Math.max(...xs) - Math.min(...xs), sh = Math.max(...ys) - Math.min(...ys), k = Math.min((W - 8) / sw, (H - 8) / sh);
  const X = (x) => W / 2 + x * k, Y = (y) => H / 2 - y * k;
  const rect = (cx, cy, w, d, o) => `<rect x="${(X(cx - w / 2)).toFixed(1)}" y="${(Y(cy + d / 2)).toFixed(1)}" width="${(w * k).toFixed(1)}" height="${(d * k).toFixed(1)}" ${o}/>`;
  let g = '';
  if (p.kind === 'floor') {
    const r = (p.w / 2) * k;
    g += `<circle cx="${W / 2}" cy="${H / 2}" r="${r.toFixed(1)}" fill="none" stroke="${c}" stroke-width="1.4"/><line x1="${W / 2 - r}" y1="${H / 2}" x2="${W / 2 + r}" y2="${H / 2}" stroke="${c}"/><line x1="${W / 2}" y1="${H / 2 - r}" x2="${W / 2}" y2="${H / 2 + r}" stroke="${c}"/>`;
  } else if (p.cat === 'light') {
    g += rect(0, 0, p.w, p.d, `fill="${c}" fill-opacity="0.12" stroke="${c}" stroke-width="1.4"${p.kind === 'suspended' ? ' stroke-dasharray="4 2"' : ''}`);
    if (p.kind === 'ceiling') g += `<line x1="${X(-p.w / 2)}" y1="${Y(-p.d / 2)}" x2="${X(p.w / 2)}" y2="${Y(p.d / 2)}" stroke="${c}"/><line x1="${X(p.w / 2)}" y1="${Y(-p.d / 2)}" x2="${X(-p.w / 2)}" y2="${Y(p.d / 2)}" stroke="${c}"/>`;
  } else {
    if (p.kind === 'table') g += rect(0, 0, p.w, p.d, `fill="none" stroke="${c}" stroke-width="1.2"`);
    for (const s of seats) g += chair(s, p.kind === 'chair' ? p.w : 0.45, X, Y, k, c);
  }
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${g}</svg>`;
}
// a chair in plan: its seat and its back, behind the way the sitter faces
export function chair(s, size, X, Y, k, c) {
  const h = size / 2, f = [Math.cos(s.a), Math.sin(s.a)], n = [-f[1], f[0]], b = (t, m) => [X(s.x - f[0] * t + n[0] * m), Y(s.y - f[1] * t + n[1] * m)];
  const P = [[-h, -h], [-h, h], [h, h], [h, -h]].map(([t, m]) => b(t, m)), B = [b(h, -h), b(h, h)];
  return `<polygon points="${P.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="1"/><line x1="${B[0][0].toFixed(1)}" y1="${B[0][1].toFixed(1)}" x2="${B[1][0].toFixed(1)}" y2="${B[1][1].toFixed(1)}" stroke="${c}" stroke-width="${Math.max(1.6, 0.06 * k).toFixed(1)}"/>`;
}
// its key figures, short
function figures(p) {
  if (isAsm(p.cat)) return p.fig || '';
  if (p.cat === 'window' || p.cat === 'door') return `${mm(p.w)} × ${mm(p.h)} | max ${p.maxFactor.toFixed(2)}`;
  if (p.cat === 'light') return `${mm(p.w)} × ${mm(p.d)} | ${p.watts} W`;
  if (p.kind === 'chair') return `${mm(p.w)} × ${mm(p.d)}`;
  return `${mm(p.w)} × ${mm(p.d)} | ${p.seats} seat${p.seats === 1 ? '' : 's'}`;
}

export class ObjLibrary {
  constructor(el, api) {
    this.el = el; this.api = api; this.focus = null; // the tile last clicked: { cat, id }
    const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* not kept */ } };
    this.keep = keep;
    const load = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
    this.folded = load('nvv.objlib.folded', '0') === '1';
    this.tab = TABS[load('nvv.objlib.tab', 'populate')] ? load('nvv.objlib.tab', 'populate') : 'populate';
    try { this.matSort = JSON.parse(load('nvv.objlib.matsort', 'null')); } catch { this.matSort = null; }
    try { this.asmSort = JSON.parse(load('nvv.objlib.asmsort', 'null')); } catch { this.asmSort = null; }
    try { this.shut = new Set(JSON.parse(load('nvv.objlib.shut', '[]'))); } catch { this.shut = new Set(); }
    // the settings' pane under the tiles: its height (the divider above it dragged), kept in this browser
    this.botH = Number(load('nvv.objlib.split', '300')) || 300;
    // its width (its right edge dragged), kept in this browser; the views beside it follow (--libw)
    this.width = Math.max(MIN_W, Number(load('nvv.objlib.w', '236')) || 236);
    this.applyWidth();
    el.addEventListener('pointerdown', (e) => {
      const edge = e.target.closest('.olgrip');
      if (edge && e.button === 0) {
        e.preventDefault();
        const x0 = e.clientX, w0 = this.width;
        try { edge.setPointerCapture(e.pointerId); } catch { /* not a live pointer */ }
        el.classList.add('sizing');
        const move = (ev) => { this.width = Math.round(Math.max(MIN_W, Math.min(maxW(), w0 + ev.clientX - x0))); this.applyWidth(); };
        const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); el.classList.remove('sizing'); keep('nvv.objlib.w', String(this.width)); };
        addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
        return;
      }
      // a tile dragged starts its command (a click only opens it, or gives it to the selection): over a
      // view its preview follows the pointer, over a thing it would replace that is lit; let go, it is
      // placed there (the command's first click) or replaces the thing
      const tile = e.target.closest('[data-ol-pick]');
      if (tile && e.button === 0 && this.api.onDrop && tile.dataset.olCat !== 'config') {
        const x0 = e.clientX, y0 = e.clientY, cat = tile.dataset.olCat, id = tile.dataset.olPick;
        let ghost = null;
        const move = (ev) => {
          if (!ghost && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
          if (!ghost) { ghost = tile.cloneNode(true); ghost.className = 'oltile olghost'; ghost.removeAttribute('title'); ghost.style.width = `${tile.offsetWidth}px`; document.body.appendChild(ghost); this.api.dragStart?.(cat, id); }
          ghost.style.left = `${ev.clientX + 10}px`; ghost.style.top = `${ev.clientY + 10}px`;
          const at = this.api.dropAt?.(ev.clientX, ev.clientY, cat, id);
          ghost.classList.toggle('olok', !!at); ghost.classList.toggle('olonto', at === 'onto');
        };
        const up = (ev) => {
          removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
          if (!ghost) return;
          ghost.remove();
          this.dragged = true; setTimeout(() => { this.dragged = false; }, 0); // no click after a drag
          if (ev.type === 'pointerup' && this.api.dropAt?.(ev.clientX, ev.clientY, cat, id)) { this.focus = { cat, id }; this.api.onDrop(cat, id, ev.clientX, ev.clientY); }
          else this.api.dropEnd?.(); // let go elsewhere: what the drag started stops
        };
        addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
        return;
      }
      const bar = e.target.closest('.olsplit'), bot = el.querySelector('.olbot');
      if (!bar || !bot || e.button !== 0) return;
      e.preventDefault();
      const y0 = e.clientY, h0 = bot.offsetHeight;
      try { bar.setPointerCapture(e.pointerId); } catch { /* not a live pointer */ }
      const move = (ev) => {
        this.botH = Math.round(Math.max(80, Math.min(el.clientHeight - 90, h0 - (ev.clientY - y0))));
        bot.style.height = `${this.botH}px`;
      };
      const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); keep('nvv.objlib.split', String(this.botH)); };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
    el.addEventListener('input', (e) => {
      if (!e.target.matches('[data-ol-q]')) return;
      this.tplQ = e.target.value;
      this.tplFilter();
    });
    el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-ol-pick]');
      if (t && this.dragged) return;
      if (t) { this.focus = { cat: t.dataset.olCat, id: t.dataset.olPick }; this.api.onPick(t.dataset.olCat, t.dataset.olPick); return; }
      const mr = e.target.closest('.olmatrow[data-m]');
      if (mr && !e.target.closest('input, button')) { mr.querySelector('input')?.focus(); return; }
      const ao = e.target.closest('[data-ol-asmsort]');
      if (ao) { const k = ao.dataset.olAsmsort; this.asmSort = this.asmSort?.key === k ? { key: k, down: !this.asmSort.down } : { key: k, down: k !== 'name' }; this.keep('nvv.objlib.asmsort', JSON.stringify(this.asmSort)); this.refresh(); return; }
      const so = e.target.closest('[data-ol-matsort]');
      if (so) { const k = so.dataset.olMatsort; this.matSort = this.matSort?.key === k ? { key: k, down: !this.matSort.down } : { key: k, down: k !== 'name' }; this.keep('nvv.objlib.matsort', JSON.stringify(this.matSort)); this.refresh(); return; }
      const tb = e.target.closest('[data-ol-tab]');
      if (tb) { this.setTab(tb.dataset.olTab); return; }
      const sec = e.target.closest('[data-ol-sec]');
      if (sec) { const k = sec.dataset.olSec; if (this.shut.has(k)) this.shut.delete(k); else this.shut.add(k); keep('nvv.objlib.shut', JSON.stringify([...this.shut])); this.refresh(); return; }
      const b = e.target.closest('[data-ol-act]');
      if (!b) return;
      if (b.dataset.olAct === 'fold') { this.setFolded(!this.folded); return; } // (whatever is open below)
      const p = this.edited();
      if (b.dataset.olAct === 'cfg-all') { this.allAsk = true; this.refresh(); this.el.querySelector('[data-cfg-allname]')?.select(); return; }
      if (b.dataset.olAct === 'cfg-all-no') { this.allAsk = false; this.refresh(); return; }
      if (b.dataset.olAct === 'cfg-all-go') { this.saveAll(); return; }
      if (b.dataset.olAct === 'key-all') { this.api.onKeyAll?.(); return; }
      if (p?.cat === 'config') {
        const act = b.dataset.olAct;
        if (act === 'save') { if (p.isNew) this.api.onConfigNew?.(p.zone, this.el.querySelector('.olbot input[data-ol="name"]')?.value.trim() || ''); else this.api.onConfigSave?.(p.id); }
        if (act === 'new') this.api.onConfigNew?.(p.zone);
        if (act === 'open') this.api.onPick('config', p.id);
        if (act === 'key') this.api.onConfigKey?.(p.id);
        if (act === 'del') this.api.onConfigDelete?.(p.id);
        return;
      }
      if (b.dataset.olAct === 'dup' && p) this.api.onDuplicate(p.id);
      if (/^sync-/.test(b.dataset.olAct) && p) this.api.onOpenSync?.(p.id, b.dataset.olAct.slice(5));
      if (b.dataset.olAct === 'save' && p) this.api.onSave?.(p.id);
      if (b.dataset.olAct === 'del' && p) this.api.onDelete(p.id);
    });
    // a configuration's tile right-clicked: Open, Save over, Rename, Delete, without opening it first
    el.addEventListener('contextmenu', (e) => {
      const t = e.target.closest('[data-ol-cat="config"][data-ol-pick]');
      if (!t || t.dataset.olPick.startsWith('new:')) return;
      e.preventDefault();
      this.configMenu(t.dataset.olPick, e.clientX, e.clientY);
    });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('[data-cfg-allname]')) { e.preventDefault(); this.saveAll(); } });
    // Esc in one of its fields leaves the field (what was typed kept), and does nothing else
    addEventListener('keydown', (e) => {
      const a = document.activeElement;
      if (e.key !== 'Escape' || !a || !el.contains(a) || !/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      a.blur();
    }, true);
    el.addEventListener('change', (e) => {
      const t = e.target, key = t.dataset.ol, p = this.edited();
      if (t.matches('[data-cfg-allname]')) return;
      if (!key || !p) return;
      let v = t.value;
      if (p.cat === 'config') { if (key === 'name' && v.trim() && !p.isNew) this.api.onConfigSet?.(p.id, 'name', v.trim()); else if (!p.isNew) this.refresh(); return; }
      if (p.cat === 'people') {
        // the people drawn next: buffer and spacing in mm
        const n = Number(String(v).replace(',', '.').trim());
        if (key === 'buffer' || key === 'spacing') { if (!Number.isFinite(n)) { this.refresh(); return; } v = key === 'buffer' ? Math.max(0, n / 1000) : Math.max(0.3, n / 1000); }
        this.api.onPeopleSet?.(p.id, key, v);
        return;
      }
      if (key === 'sash' || key === 'asm' || key === 'activity') { this.api.onSet(p.id, key, v); return; }
      if (key !== 'name') {
        v = Number(String(v).replace(',', '.'));
        if (!Number.isFinite(v)) { this.refresh(); return; }
        if (['w', 'd', 'h', 'spacing', 'spX', 'spY', 'drop', 'height'].includes(key)) v = Math.max(0.05, v / 1000);
        if (key === 'sill') v = Math.max(0, v / 1000);
        if (key === 'maxFactor') v = Math.max(0, Math.min(1, v));
        if (key === 'seats') v = Math.max(0, Math.min(40, Math.round(v)));
        if (key === 'watts') v = Math.max(0, v);
      } else if (!v.trim()) { this.refresh(); return; }
      this.api.onSet(p.id, key, key === 'name' ? v.trim() : v);
    });
  }
  show() { this.el.hidden = false; this.refresh(); }
  // a configuration's own menu at the pointer
  configMenu(id, x, y) {
    document.querySelector('.olmenu')?.remove();
    const q = this.api.configItem?.(id);
    if (!q) return;
    const m = document.createElement('div');
    m.className = 'olmenu';
    const item = (act, word, tip, on = true) => (on ? `<button type="button" data-cfg-menu="${act}" title="${esc(tip)}">${word}</button>` : '');
    m.innerHTML = item('open', q.current && q.changed ? 'Revert' : 'Open', q.current && q.changed ? `Open it as it was saved: what ${q.zone} holds now is replaced` : `Open it in ${q.zone}: what the zone holds now is replaced`, !q.current || q.changed)
      + item('save', `Save ${esc(q.zone)} over it`, `What ${q.zone} holds now saved as this configuration (what it held is replaced)`)
      + item('key', `◆ Keyframe at ${esc(q.when || '')}`, `${q.zone} holds it from ${q.when} until its next keyframe (opened there now)`, !!this.api.onConfigKey && !q.keyNow)
      + item('rename', 'Rename', 'Its name, below')
      + item('del', 'Delete', 'Take this configuration out (what the zone holds now stays)');
    document.body.appendChild(m);
    Object.assign(m.style, { left: `${Math.min(x, innerWidth - m.offsetWidth - 4)}px`, top: `${Math.min(y, innerHeight - m.offsetHeight - 4)}px` });
    const close = () => { m.remove(); removeEventListener('pointerdown', away, true); removeEventListener('keydown', esc1, true); };
    const away = (e) => { if (!m.contains(e.target)) close(); };
    const esc1 = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } };
    addEventListener('pointerdown', away, true); addEventListener('keydown', esc1, true);
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cfg-menu]');
      if (!b) return;
      close();
      const act = b.dataset.cfgMenu;
      if (act === 'open') { this.focus = { cat: 'config', id: String(id) }; this.api.onPick('config', id); }
      if (act === 'save') { this.focus = { cat: 'config', id: String(id) }; this.api.onConfigSave?.(id); }
      if (act === 'rename') this.rename(id);
      if (act === 'key') { this.focus = { cat: 'config', id: String(id) }; this.api.onConfigKey?.(id); }
      if (act === 'del') this.api.onConfigDelete?.(id);
    });
  }
  // a configuration opened below, its name box ready to type (New, Rename)
  rename(id) {
    this.focus = { cat: 'config', id: String(id) };
    this.api.onConfigFocus?.(id);
    this.refresh();
    const i = this.el.querySelector('.olbot input[data-ol="name"]');
    if (i) { i.focus(); i.select(); i.classList.add('olflash'); setTimeout(() => i.classList.remove('olflash'), 900); }
  }
  saveAll() {
    const name = this.el.querySelector('[data-cfg-allname]')?.value.trim() || '';
    this.allAsk = false;
    this.api.onConfigSaveAll?.(name);
  }
  // the templates' rows shown that match the search (a group's name with none of its rows hidden too)
  tplFilter() {
    for (const r of this.el.querySelectorAll('.oltpl')) r.hidden = !tplHit(r.dataset.q, this.tplQ);
    for (const g of this.el.querySelectorAll('.oltplgrp')) { let n = g.nextElementSibling, any = false; while (n && n.classList.contains('oltpl')) { if (!n.hidden) any = true; n = n.nextElementSibling; } g.hidden = !any; }
    const none = this.el.querySelector('.oltplnone');
    if (none) none.hidden = !!this.el.querySelector('.oltpl:not([hidden])');
  }
  setTab(tab) { this.tab = TABS[tab] ? tab : 'populate'; this.keep('nvv.objlib.tab', this.tab); this.refresh(); this.api.onTab?.(this.tab); }
  hide() { this.el.hidden = true; }
  setFolded(folded) {
    if (this.folded === !!folded) return;
    this.folded = !!folded;
    this.keep('nvv.objlib.folded', this.folded ? '1' : '0');
    this.refresh();
    this.api.onFold?.(this.folded);
  }
  applyWidth() { document.documentElement.style.setProperty('--libw', `${this.width}px`); }
  // the preset open for changing: the one being drawn, else the selection's, else the last clicked
  // (people: the settings for the next drawn, not a selected crowd's: that has its own pop-up)
  edited() {
    const st = this.api.state(), lib = this.api.lib();
    const many = !st.drawing && st.many;
    for (const w of [st.drawing, st.selected, many ? many.same : null, many ? null : this.focus]) {
      if (!w) continue;
      if (!TABS[this.tab].some(([c]) => c === w.cat)) continue; // only the tab's own
      if (w.cat === 'people') { if (w !== st.selected) { const q = this.api.peopleSet?.(w.id); if (q) return q; } continue; }
      if (w.cat === 'config') { const q = this.api.configItem?.(w.id); if (q) return q; continue; }
      const p = lib.find((q) => q.id === w.id && q.cat === w.cat);
      if (p) return p;
    }
    return null;
  }
  refresh() {
    if (this.el.hidden) return;
    this.el.classList.toggle('folded', this.folded);
    const fold = `<button type="button" class="olfold" data-ol-act="fold" aria-expanded="${!this.folded}" title="${this.folded ? 'Open the library' : 'Fold the library to the side'}">${this.folded ? '›' : '‹'}</button>`;
    if (this.folded) { this.el.innerHTML = `${fold}<span class="olside">Library</span>`; return; }
    const st = this.api.state(), drawing = st.drawing, p = this.edited(), many = !drawing && st.many ? st.many : null;
    // something newly selected in a view that is in the library: its section opened, scrolled to (below)
    // (only on its own tab: on another, it waits for its tab)
    const selKey = st.selected && TABS[this.tab].some(([c]) => c === st.selected.cat) ? `${st.selected.cat}|${st.selected.id}` : null, selNew = selKey && selKey !== this.selShown;
    if (selNew) this.shut.delete(st.selected.cat);
    if (selKey || !st.selected) this.selShown = selKey;
    const tile = (cat, q, pic, fig) => {
      // outlined: the selection's, the selected's, or the one open below (with nothing selected too)
      const on = drawing?.cat === cat && drawing.id === q.id, sel = !on && ((st.selected?.cat === cat && st.selected.id === q.id) || !!many?.byCat[cat]?.ids.includes(q.id) || (p?.cat === cat && p.id === q.id));
      const n = many?.byCat[cat]?.n || 0;
      if (q.isNew) {
        const tip = q.from ? `New: a ${cat} type from the selected ${cat}${n > 1 ? 's' : ''}, which ${n > 1 ? 'have' : 'has'} none yet (its size, ${cat === 'window' ? 'sill, sash and ' : ''}maximum opening factor): set below, and saved, ${n > 1 ? 'they take' : 'it takes'} it` : `New: a ${cat} type from scratch, set below and saved`;
        return `<button type="button" class="oltile olnew${sel ? ' olsel' : ''}" data-ol-cat="${cat}" data-ol-pick="${esc(q.id)}" aria-pressed="false" title="${esc(tip)}">${pic}<span class="olname">New</span>${q.from ? `<span class="olfig">${esc(fig)}</span>` : ''}</button>`;
      }
      return `<button type="button" class="oltile${sel ? ' olsel' : ''}" data-ol-cat="${cat}" data-ol-pick="${esc(q.id)}" aria-pressed="${on}" title="${esc(q.name)}${fig ? `: ${esc(fig)}` : ''}. ${on ? 'Being drawn: click another to draw that instead (Esc stops)' : n ? `Click to give it to the ${n} selected` : st.selected?.cat === cat && !drawing ? 'Click to give it to the selection' : isAsm(cat) ? (cat === 'asm-glazing' ? 'Click to open it below; with a window selected, click to give it this glazing' : `Click to open it below; with a wall, roof or floor selected, click to give it this assembly; while drawing walls, click to draw them of it${cat === 'asm-facade' || cat === 'asm-partition' ? '; drag it into a view to draw walls of it' : ''}`) : cat === 'window' || cat === 'door' ? 'Click to open it below. Drag it into a view to place it: then point at a wall and click (Esc stops)' : cat === 'people' ? 'Click to open it below. Drag it into a plan to draw it: then draw the boundary they fill (Esc stops)' : 'Click to open it below. Drag it into a plan to draw it: then draw the boundary an array fills, or One for one alone (Esc stops)'}${q.own ? ' (made here)' : ''}">${pic}<span class="olname">${esc(q.name)}</span>${fig ? `<span class="olfig">${esc(fig)}</span>` : ''}</button>`;
    };
    // the one being changed is the selection's own (its Duplicate is Save as new)
    const mine = (q) => !drawing && st.selected?.cat === q.cat && st.selected.id === q.id;
    // what people are doing (EnergyPlus's activity level), from the page's list
    const actSel = (now, tip) => {
      const acts = this.api.activities?.() || [];
      if (!acts.length) return '';
      const grp = [...new Set(acts.map((a) => a.group))].map((g) => `<optgroup label="${esc(g)}">${acts.filter((a) => a.group === g).map((a) => `<option value="${a.key}"${a.key === now ? ' selected' : ''}>${esc(`${a.label} | ${a.met} met`)}</option>`).join('')}</optgroup>`).join('');
      return `<label class="olrow"><span class="tipped" title="${esc(tip)}">Activity</span><select class="popsel" data-ol="activity">${grp}</select></label>`;
    };
    const num = (key, v, unit, tip, step = 50) => `<label class="olrow"><span class="tipped" title="${esc(tip)}">${esc(tip.split(':')[0])}</span><span><input class="popnum short" type="number" data-ol="${key}" value="${v}" step="${step}" min="0"> ${unit}</span></label>`;
    // the people drawn next: what they do, how far in from the boundary, how many to the area
    const peopleOf = (q) => {
      const rows = [actSel(q.activity, "Activity: what the people drawn next are doing, for the heat and CO2 each gives (metabolic rates from ASHRAE 55); how many are there at an hour is their zone's occupancy schedule's")];
      rows.push(num('buffer', mm(q.buffer || 0), 'mm', 'Buffer: how far in from the boundary they are kept (beyond the 600 mm they keep from walls)', 50));
      rows.push(num('spacing', mm(q.spacing), 'mm', "Spacing: the least distance between two people's centres. As many as the zone's density gives are drawn, spread as evenly as the boundary allows", 50));
      rows.push('<span class="muted tipped" title="People already drawn keep their own settings: change them in their pop-up">For the people drawn next</span>');
      return `<div class="oledit"><b class="oleditname">${esc(q.name)} people</b>${rows.join('')}</div>`;
    };
    // a window or door type: its size (a window's sill and sash) and its maximum opening factor
    const openingOf = (q) => {
      const uses = q.isNew ? 0 : this.api.uses(q.id), rows = [`<label class="olrow"><span>Name</span><input class="popname" data-ol="name" value="${esc(q.name)}"></label>`];
      // the selected one changed in its pop-up from its type (its sash): shown here, not saved yet
      const diff = !q.isNew && mine(q) ? this.api.openDiff?.(q) : null, sash = diff?.sash || q.sash;
      rows.push(num('w', mm(q.w), 'mm', 'Width: of the opening'), num('h', mm(q.h), 'mm', 'Height: of the opening'));
      if (q.cat === 'window') {
        rows.push(num('sill', mm(q.sill), 'mm', 'Sill: the opening above the floor'));
        rows.push(`<label class="olrow"><span class="tipped" title="Sash: how it opens. Casement: hinged at one side, out; awning: at the top, out; hopper: at the bottom, in">Sash</span><select class="popsel${diff ? ' changed' : ''}" data-ol="sash">${SASHES.map(([v, l]) => `<option value="${v}"${v === sash ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`);
      }
      const asm = this.api.openAsm?.(q);
      if (asm) rows.push(`<label class="olrow"><span class="tipped" title="${q.cat === 'window' ? 'Glazing: the glazing assembly every window of this type takes (a tested one: bring others in from the library, Assemblies). Zone’s glazing: each keeps the one its zone gives (Zone ▸ Assemblies ▸ Glazing)' : 'Assembly: what every door of this type is made of (any opaque assembly; a door between rooms takes it on both sides). Zone’s door: each keeps the one its zone gives (Zone ▸ Assemblies ▸ Doors)'}">${q.cat === 'window' ? 'Glazing' : 'Assembly'}</span>${asm}</label>`);
      rows.push(`<label class="olrow"><span class="tipped" title="Maximum opening factor: the share of the opening that is open when it is fully open (EnergyPlus's Window/Door Opening Factor). Each one's Opening slider is a share of it, 0 to 1.${q.cat === 'window' ? ' A sash cannot give more than it frees at its hinge&#39;s limit.' : ''}">Max opening</span><span><input class="popnum short" type="number" data-ol="maxFactor" value="${q.maxFactor}" step="0.05" min="0" max="1"></span></label>`);
      if (q.isNew) {
        const n = many?.byCat[q.cat]?.n || (q.from ? 1 : 0);
        rows.push(`<div class="poprow"><button type="button" class="pbtn" data-ol-act="save" title="${n ? `A type of these settings, given to the ${n === 1 ? `selected ${q.cat}` : `${n} selected`} (made its size)` : 'A type of these settings, picked to place next'}">Save</button></div>`);
        return `<div class="oledit"><b class="oleditname tipped" title="${q.from ? `From ${esc(q.from)}${n > 1 ? ` (the first of ${n})` : ''}, which has no type yet` : 'From scratch'}">New ${q.cat} type</b>${rows.join('')}</div>`;
      }
      rows.push(`<span class="muted">${uses ? `${uses} placed: ${uses === 1 ? 'it follows' : 'they follow'} a change here` : 'None placed yet'}</span>`);
      if (diff) {
        const word = (v) => SASHES.find(([k]) => k === v)?.[1] || v;
        rows.push(`<span class="warn tipped" title="${esc(`The selected window's sash was changed in its pop-up to ${word(diff.sash)}; the type's is ${word(q.sash)}. Save over gives the type ${word(diff.sash)} (every window of it follows), Save as new makes a type of its own for it, Revert puts it back to ${word(q.sash)}`)}">Changes not saved</span>`);
        rows.push(`<div class="poprow"><button type="button" class="pbtn" data-ol-act="sync-over" title="The type given this sash: every window of it follows">Save over</button><button type="button" class="pbtn" data-ol-act="dup" title="A copy of this type with the selected window's sash and size, given to it alone (the type stays as it is)">Save as new</button><button type="button" class="pbtn" data-ol-act="sync-revert" title="The selected window back to the type's sash">Revert</button></div>`);
        return `<div class="oledit"><b class="oleditname">${esc(q.name)}</b>${rows.join('')}</div>`;
      }
      rows.push(`<div class="poprow">${mine(q) ? `<button type="button" class="pbtn" data-ol-act="dup" title="A copy of this type with the selected one's own size, given to it alone (the type stays as it is)">Save as new</button>` : '<button type="button" class="pbtn" data-ol-act="dup" title="A copy of this type to change on its own, picked to place next">Duplicate</button>'}${q.own ? `<button type="button" class="pbtn danger" data-ol-act="del" ${uses ? 'disabled title="In use: give those another type first"' : 'title="Take this type out of the library"'}>Delete</button>` : ''}</div>`);
      return `<div class="oledit"><b class="oleditname">${esc(q.name)}</b>${rows.join('')}</div>`;
    };
    // an assembly: its name, its layers (the page's), Duplicate and, unused, Delete
    const asmOf = (q) => {
      const rows = [`<label class="olrow"><span>Name</span><input class="popname" data-ol="name" value="${esc(q.name)}"></label>`, `<div data-c="${esc(q.id)}">${this.api.asmPane?.(q.id) || ''}</div>`];
      rows.push(`<div class="poprow"><button type="button" class="pbtn" data-ol-act="dup" title="${mine(q) ? "A copy of this assembly, with materials of its own, given to the selection alone (others keep this one)" : 'A copy of this assembly, with materials of its own'}">Duplicate</button>${q.uses ? '' : '<button type="button" class="pbtn danger" data-ol-act="del" title="Take this assembly out of the model (nothing uses it)">Delete</button>'}</div>`);
      return `<div class="oledit"><b class="oleditname">${esc(q.name)}</b>${rows.join('')}</div>`;
    };
    // a configuration: its name, its zone, and Save (what the zone holds now) and Delete
    const configOf = (q) => {
      const rows = [`<label class="olrow"><span>Name</span><input class="popname" data-ol="name" value="${esc(q.name)}"></label>`];
      if (q.isNew) {
        rows.push(`<span class="muted">${esc(q.zone)} as it is now | ${esc(q.fig)}</span>`);
        rows.push(`<div class="poprow"><button type="button" class="pbtn" data-ol-act="save" title="What ${esc(q.zone)} holds now (its people, furniture and lights) saved under this name, to open again later">Save as new</button></div>`);
        return `<div class="oledit"><b class="oleditname tipped" title="${esc(q.zone)} is not saved as a configuration yet">New configuration</b>${rows.join('')}</div>`;
      }
      rows.push(`<span class="muted">${esc(q.zone)} | ${esc(q.fig)}</span>`);
      rows.push(q.current ? (q.changed ? `<span class="warn tipped" title="${esc(q.zone)} has changed since this was saved or opened: Save over keeps the changes in it, Save as new keeps them apart, Revert opens it as it was saved">Changes not saved</span>` : `<span class="muted">Open in ${esc(q.zone)}, as saved</span>`) : `<span class="muted">Not open in ${esc(q.zone)}</span>`);
      const btn = (act, word, tip, cls = '') => `<button type="button" class="pbtn${cls}" data-ol-act="${act}" title="${esc(tip)}"${cls.includes('off') ? ' disabled' : ''}>${word}</button>`;
      if (this.api.onConfigKey) {
        const kb = q.keyNow ? btn('key', '◆ Keyframed', `${q.zone} is keyframed to it at ${q.when}`, ' off')
          : q.changed ? btn('key', '◆ Keyframe', `${q.zone} keyframed at ${q.when} as it is now: its changes, not saved, kept with the keyframe (save them to open again elsewhere)`)
          : btn('key', '◆ Keyframe', `${q.zone} holds it from ${q.when} until its next keyframe${q.current ? '' : ' (opened there now)'}`);
        rows.push(`<div class="poprow">${kb}${q.keys?.length ? `<span class="muted tipped" title="${esc(`Its keyframes: ${q.keys.join(', ')}. The calendar, beside the date, moves them`)}">${q.keys.length} keyframe${q.keys.length === 1 ? '' : 's'}: ${esc(q.keys.slice(0, 3).join(', '))}${q.keys.length > 3 ? '…' : ''}</span>` : ''}</div>`);
      }
      rows.push(`<div class="poprow">${!q.current || q.changed ? btn('open', q.current ? 'Revert' : 'Open', q.current ? `Open it as it was saved: what ${q.zone} holds now is replaced` : `Open it in ${q.zone}: what the zone holds now is replaced (save that first to keep it)`) : ''}${!q.current || q.changed ? btn('save', 'Save over', `What ${q.zone} holds now saved as this configuration (what it held is replaced)`) : ''}${q.changed || !q.current ? btn('new', 'Save as new', `What ${q.zone} holds now saved as a new configuration (this one stays as it is)`) : ''}${btn('del', 'Delete', 'Take this configuration out (what the zone holds now stays)', ' danger')}</div>`);
      return `<div class="oledit"><b class="oleditname">${esc(q.name)}</b>${rows.join('')}</div>`;
    };
    const editOf = (q) => {
      if (q.cat === 'config') return configOf(q);
      if (isAsm(q.cat)) return asmOf(q);
      if (q.cat === 'people') return peopleOf(q);
      if (q.cat === 'window' || q.cat === 'door') return openingOf(q);
      const uses = this.api.uses(q.id), rows = [`<label class="olrow"><span>Name</span><input class="popname" data-ol="name" value="${esc(q.name)}"></label>`];
      rows.push(num('w', mm(q.w), 'mm', q.cat === 'furniture' && q.kind === 'table' ? 'Length: along its seats (the table grows as seats are added, until a length is typed here)' : 'Width: along the array'), num('d', mm(q.d), 'mm', 'Depth: across the array'));
      if (q.cat === 'light') {
        rows.push(num('watts', q.watts, 'W', "Wattage: each fitting's electrical power, all of it heat in the end", 5));
        if (q.kind === 'suspended') rows.push(num('drop', mm(q.drop ?? 0.7), 'mm', 'Drop: how far below the ceiling it hangs'));
        if (q.kind === 'floor') rows.push(num('height', mm(q.height ?? 1.6), 'mm', "Height: the lamp's shade above the floor"));
        rows.push(num('spacing', mm(q.spacing ?? 1.8), 'mm', 'Spacing: between fittings, both ways, in an array drawn from this preset (each array keeps its own after: its brackets)', 100));
      } else {
        rows.push(actSel(q.activity || 'seated', `Activity: what those at ${q.kind === 'chair' ? 'these chairs' : 'it'} are doing, for the heat and CO2 each gives (metabolic rates from ASHRAE 55); every array of it follows. For another activity at the same furniture, duplicate it`));
        rows.push(num('h', mm(q.h), 'mm', q.kind === 'chair' ? 'Height: the seat' : 'Height: the top'));
        if (q.kind === 'table') {
          rows.push(num('seats', q.seats, '', 'Seats: the chairs set round it, about 700 mm each along a side', 1));
          rows.push(`<label class="olrow"><span class="tipped" title="Sides: the chairs along one long side, both long sides, or the ends too (four or more seats)">Sides</span><select class="popsel" data-ol="sides">${[[1, 'One'], [2, 'Two'], [4, 'Four']].map(([v, l]) => `<option value="${v}"${v === q.sides ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`);
        }
        rows.push(num('spX', mm(q.spX ?? q.w), 'mm', 'Spacing along: centre to centre along its length, in an array drawn from this preset (each array keeps its own after: its brackets)', 100));
        rows.push(num('spY', mm(q.spY ?? q.d), 'mm', 'Spacing across: centre to centre across it, in an array drawn from this preset', 100));
      }
      rows.push(`<span class="muted">${uses ? `${uses} placed: a change here changes ${uses === 1 ? 'it' : 'them all'}` : 'None placed yet'}</span>`);
      rows.push(`<div class="poprow">${mine(q) ? `<button type="button" class="pbtn" data-ol-act="dup" title="A copy of this preset with the selected array's own spacing, given to it alone (the preset stays as it is)">Save as new</button>` : '<button type="button" class="pbtn" data-ol-act="dup" title="A copy of this preset to change on its own, picked to draw next">Duplicate</button>'}${q.own ? `<button type="button" class="pbtn danger" data-ol-act="del" ${uses ? 'disabled title="In use: delete what is made from it first"' : 'title="Take this preset out of the library"'}>Delete</button>` : ''}</div>`);
      return `<div class="oledit"><b class="oleditname">${esc(q.name)}</b>${rows.join('')}</div>`;
    };
    const lib = this.api.lib();
    // the configurations: a group of tiles for each zone (named over them where there are several)
    const configSec = (word) => {
      const c = this.api.configs?.();
      if (!c) return '';
      const shut = this.shut.has('config');
      const one = (q) => (q.isNew
        ? `<button type="button" class="oltile olnew${p?.cat === 'config' && p.id === q.id ? ' olsel' : ''}" data-ol-cat="config" data-ol-pick="${esc(q.id)}" title="New: what ${esc(q.zone)} holds now (its people, furniture and lights) saved as a configuration, to open again later"><svg viewBox="0 0 64 44" width="64" height="44" aria-hidden="true"></svg><span class="olname">New</span></button>`
        : `<button type="button" class="oltile${p?.cat === 'config' && p.id === String(q.id) ? ' olsel' : ''}${q.current ? ' olcur' : ''}" data-ol-cat="config" data-ol-pick="${q.id}" title="${esc(q.name)}: ${esc(q.fig)}. ${q.current ? (q.changed ? `Open in ${esc(q.zone)}, changed since it was saved (Save, below, keeps the changes; click to open it as saved)` : `Open in ${esc(q.zone)}`) : `Click to open it in ${esc(q.zone)}: what the zone holds now is replaced (save that first to keep it)`}">${q.pic}<span class="olname">${esc(q.name)}${q.current && q.changed ? ' *' : ''}</span><span class="olfig">${esc(q.fig)}</span></button>`);
      const n = this.api.viewZones?.() || 0;
      const all = !this.api.viewZones ? '' : !n ? `<div class="poprow"><button type="button" class="pbtn" disabled title="Every zone in the active view (a plan's on its level; the 3D view's all) that holds people, furniture or lights is saved as it is">Save all in view</button></div>` : this.allAsk
        ? `<div class="poprow olall"><input class="popname" data-cfg-allname placeholder="Name (empty: numbered)" title="Their name: the same for each zone's (a name already in a zone numbered on). Left empty: each its zone's next Configuration n"><button type="button" class="pbtn" data-ol-act="cfg-all-go" title="Save the ${n} zone${n === 1 ? '' : 's'}">Save ${n}</button><button type="button" class="pbtn" data-ol-act="cfg-all-no">Cancel</button></div>`
        : `<div class="poprow"><button type="button" class="pbtn" data-ol-act="cfg-all" title="Every zone in the active view (a plan's on its level; the 3D view's all) that is not saved as it is, saved as a new configuration of its own, under one name: ${n} now">Save all in view (${n})</button></div>`;
      const kn = this.api.viewKeyable?.() ?? null;
      const keyAll = kn == null ? '' : `<div class="poprow"><button type="button" class="pbtn" data-ol-act="key-all"${kn ? '' : ' disabled'} title="${kn ? `Every zone in the active view that holds a configuration as saved, keyframed to it at this date and hour: ${kn} now` : 'Every zone in the active view is keyframed at this hour to what it holds, or is not saved as it is (save first)'}">◆ Keyframe all in view${kn ? ` (${kn})` : ''}</button></div>`;
      const body = c.groups.length ? c.groups.map((g) => `${c.groups.length > 1 || !g.tiles.some((q) => q.isNew) ? `<div class="olgrp">${esc(g.zone)}</div>` : ''}<div class="oltiles">${g.tiles.map(one).join('')}</div>`).join('') : `<div class="muted olempty">${esc(c.empty || '')}</div>`;
      return `<section class="olsec"><button type="button" class="olsechd" data-ol-sec="config" aria-expanded="${!shut}" title="${shut ? 'Show' : 'Hide'} the configurations: each a zone's people, furniture and lights saved under a name. Right-click one for its menu">${shut ? '▸' : '▾'} ${word}</button>${shut ? '' : all + keyAll + body}</section>`;
    };
    // the model's materials: a table for each kind, sorted by a column (its title clicked: again, the
    // other way); each one's name and figures typed in its row, Duplicate (and, in no assembly, Delete)
    // at its end, shown on the row being changed
    const matSec = () => {
      const m = this.api.materials?.();
      if (!m) return '';
      const so = this.matSort || { key: 'name', down: false };
      return m.kinds.map((g) => {
        const cols = g.cols, key = so.key === 'name' || cols.some((c) => c.key === so.key) ? so.key : 'name';
        const rows = [...g.rows].sort((a, b) => (key === 'name' ? a.name.localeCompare(b.name) : (a[key] ?? 0) - (b[key] ?? 0)) * (so.down && key === so.key ? -1 : 1));
        const th = (k, word, tip) => `<button type="button" class="olmath${key === k ? ' on' : ''}" data-ol-matsort="${k}" title="${esc(tip)}: click to sort by it, again for the other way">${esc(word)}${key === k ? (so.down && key === so.key ? ' ▾' : ' ▴') : ''}</button>`;
        const head = `<div class="olmatrow olmathd" style="--n:${cols.length}">${th('name', g.label, 'Name')}${cols.map((c) => th(c.key, c.word, c.tip)).join('')}<span></span></div>`;
        const focus = this.focus?.cat === 'mat' ? this.focus.id : null;
        const body = rows.map((r) => {
          const tip = `${r.name}: ${r.uses ? `in ${r.uses} assembl${r.uses === 1 ? 'y' : 'ies'} (${r.uses === 1 ? 'it follows' : 'they follow'} a change here; each sets its own thickness)` : 'in no assembly'}`;
          return `<div class="olmatrow${focus === r.name ? ' olsel' : ''}" style="--n:${cols.length}" data-m="${esc(r.name)}" title="${esc(tip)}"><input class="libname olmatname" data-act="mat-name" value="${esc(r.name)}" title="${esc(`${tip}. Type a new name`)}">`
            + cols.map((c) => `<input class="popnum" data-act="mat-field" data-f="${c.key}" data-per="1" value="${r[c.key] === undefined ? '' : esc(String(+(+r[c.key]).toFixed(c.dp ?? 4)))}" title="${esc(c.tip)}">`).join('')
            + `<span class="olmatact"><button type="button" class="pbtn x" data-act="mat-dup" data-v="${esc(r.name)}" title="Duplicate: a copy of ${esc(r.name)}, to change on its own" aria-label="Duplicate">⧉</button>${r.uses ? '' : `<button type="button" class="pbtn x" data-act="mat-del" data-v="${esc(r.name)}" title="Delete ${esc(r.name)}: no assembly uses it" aria-label="Delete">×</button>`}</span></div>`;
        }).join('');
        return `<section class="olsec olmats">${head}${body}</section>`;
      }).join('') || `<div class="muted olempty">${esc(m.empty || 'No materials yet')}</div>`;
    };
    // a template's rows, grouped (the library's sets by standard), the selected zones' own outlined
    const tplSec = (cat, word) => {
      const t = this.api.templates?.(cat);
      if (!t) return '';
      const shut = this.shut.has(cat), cur = new Set(t.current || []);
      let body = '', grp = null;
      for (const q of t.items) {
        if (q.group !== grp) { grp = q.group; body += `<div class="olgrp oltplgrp">${esc(grp || '')}</div>`; }
        const on = cur.has(q.key), tip = `${q.name}${q.group ? ` (${q.group})` : ''}${on ? `: ${t.n > 1 ? 'one of the selected zones has it' : 'the selected zone has it'}` : ''}. ${t.n ? `Click to give it to the ${t.n > 1 ? `${t.n} selected zones` : 'selected zone'}; or drag` : 'Drag'} it onto a zone, in a plan or in 3D (onto one of several selected: all of them)`;
        body += `<button type="button" class="oltpl${on ? ' olsel' : ''}" data-ol-cat="${cat}" data-ol-pick="${esc(q.key)}" data-q="${esc(tplWords(q))}" title="${esc(tip)}">${esc(q.name)}</button>`;
      }
      return `<section class="olsec"><button type="button" class="olsechd" data-ol-sec="${cat}" aria-expanded="${!shut}" title="${shut ? 'Show' : 'Hide'} the ${word.toLowerCase()}">${shut ? '▸' : '▾'} ${word}</button>${shut ? '' : `<div class="oltpls">${body}</div>`}</section>`;
    };
    const asmSortRow = () => { const as = this.asmSort || { key: 'name', down: false }, b = (k, word, tip) => `<button type="button" class="seg" data-ol-asmsort="${k}" aria-pressed="${as.key === k}" title="${tip}: click to sort by it, again for the other way">${word}${as.key === k ? (as.down ? ' ▾' : ' ▴') : ''}</button>`; return `<div class="olsort"><span class="muted">Sort</span><span class="segs">${b('name', 'Name', 'By name')}${b('rsi', 'RSI', 'By thermal resistance, RSI (m²·K/W, the layers only; glazing: 1/U)')}${b('thick', 'Thickness', 'By thickness')}</span></div>`; };
    const secs = (this.tab === 'assemblies' ? asmSortRow() : '') + (this.tab === 'templates' ? `<input class="popname olq" data-ol-q value="${esc(this.tplQ || '')}" placeholder="Search space uses and sets" title="Type any words of a space use's or assembly set's name or group (as ASHRAE, NECB, office, climate zone 5) to find it">` : '') + TABS[this.tab].map(([cat, word]) => {
      if (cat === 'config') return configSec(word);
      if (cat === 'mat') return matSec();
      if (isTpl(cat)) return tplSec(cat, word);
      let items = cat === 'people' ? this.api.people() : lib.filter((q) => q.cat === cat);
      const shut = this.shut.has(cat), as = this.asmSort;
      // assemblies: by name, RSI or thickness (the Sort row's choice)
      if (isAsm(cat) && as && as.key !== 'name') items = [...items].sort((a, b) => ((a[as.key] ?? -1) - (b[as.key] ?? -1)) * (as.down ? -1 : 1));
      const tiles = items.map((q) => (cat === 'people' ? tile(cat, q, peopleIcon(q), q.note) : tile(cat, q, isAsm(cat) ? q.pic : cat === 'window' || cat === 'door' ? openingIcon(q) : icon(q), figures(q)))).join('');
      if (!items.length && isAsm(cat)) return '';
      return `<section class="olsec"><button type="button" class="olsechd" data-ol-sec="${cat}" aria-expanded="${!shut}" title="${shut ? 'Show' : 'Hide'} the ${word.toLowerCase()}">${shut ? '▸' : '▾'} ${word}</button>${shut ? '' : `<div class="oltiles">${tiles}</div>`}</section>`;
    }).join('') + (this.tab === 'templates' ? '<div class="muted olempty oltplnone" hidden>None match</div>' : '');
    // each pane keeps its scroll across the redraw (the settings' only while the same preset is open)
    const top0 = this.el.querySelector('.oltop')?.scrollTop || 0, bot0 = p && p.id === this.botId ? this.el.querySelector('.olbot')?.scrollTop || 0 : 0;
    this.botId = p?.id ?? null;
    const tabBtn = (t, word, tip) => `<button type="button" class="oltab" data-ol-tab="${t}" aria-pressed="${this.tab === t}" title="${tip}">${word}</button>`;
    const head = `<div class="olhd"><span class="oltabs">${tabBtn('populate', 'Populate', 'People, furniture and lights to draw in the plans: click a tile to draw it (Esc stops drawing, the library stays open). The preset being drawn, or the selection&#39;s, opens below the tiles to change; everything made from it follows.')}${tabBtn('openings', 'Openings', 'Window and door types to place in walls: click a tile, then a wall. The type being placed, or the selection&#39;s, opens below the tiles to change.')}${tabBtn('templates', 'Templates', 'Space uses (people, lights, equipment, their schedules and outdoor air) and assembly sets (an assembly for each class of surface) to give zones: search, then click one to give it to the selected zones, or drag it onto a zone in a plan or in 3D.')}${tabBtn('assemblies', 'Assemblies', 'The model&#39;s assemblies: walls, roofs, floors and glazing. Click one to open it below with its layers; with a surface selected, click one to give it to it; while drawing walls, click one to draw them of it.')}${tabBtn('materials', 'Materials', 'The model&#39;s materials: what the assemblies&#39; layers are made of. Sort by a column (its title clicked); click one to change it below')}</span>${fold}</div>`;
    // many selected: their number and, for this tab's kinds, how many of each type
    let manyOf = '';
    if (many) {
      const nameOf = (cat, id) => (String(id).startsWith('new-') ? 'New' : cat === 'people' ? this.api.people().find((q) => q.id === id)?.name : lib.find((q) => q.cat === cat && q.id === id)?.name) || id;
      const parts = TABS[this.tab].filter(([c]) => many.byCat[c]).map(([c, word]) => { const b = many.byCat[c]; return `${b.n} ${b.n === 1 ? word.toLowerCase().replace(/s$/, '') : word.toLowerCase()}: ${b.ids.map((id) => esc(nameOf(c, id))).join(', ')}`; });
      manyOf = `<div class="olmany"><b class="oleditname tipped" title="Several things are selected. A tile clicked gives its type to all the selected of its kind; ${many.same ? 'they are all one type: it opens below' : 'their types differ: each is lit'}.">${many.n} selected</b>${parts.map((t) => `<div class="muted">${t}</div>`).join('')}</div>`;
    }
    const bot = p || manyOf ? `<div class="olsplit" title="Drag to give the settings more or less room"></div><div class="olbot" style="height:${this.botH}px">${manyOf}${p ? editOf(p) : ''}</div>` : '';
    const foot = this.api.tabFoot?.(this.tab) || '';
    this.el.innerHTML = `<div class="oltop">${head}${secs}${foot ? `<div class="olfoot">${foot}</div>` : ''}</div>${bot}<div class="olgrip" title="Drag to make the library wider or narrower"></div>`;
    this.el.querySelector('.oltop').scrollTop = top0;
    if (p) this.el.querySelector('.olbot').scrollTop = bot0;
    if (selNew) this.el.querySelector('.oltop .oltile.olsel')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (this.tab === 'templates') this.tplFilter();
  }
}
