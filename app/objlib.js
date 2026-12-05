// The Populate sidebar (PLAN.md, Library sidebar): at the left of the views, opened from the ribbon's
// Populate group and open until it is closed (its ×) - a draw command ending (Esc) leaves it open. One
// scrolling library in sections, People, Furniture and Lights (each folds), their presets as tiles drawn
// as in a plan with their key figures. A click on a tile starts drawing it (or switches to it); on the
// tile being drawn, stops. The preset being drawn (else the one the selection is made from, else the
// last clicked) opens under its section to be renamed, changed (every light or piece made from it
// follows: presets are linked), duplicated, or deleted when it is one made here and nothing uses it.
//
// new ObjLibrary(el, { lib(), people(), uses(id), state() -> { drawing: { cat, id } | null, selected:
//   { cat, id } | null }, onPick(cat, id), onSet(id, key, value), onDuplicate(id), onDelete(id),
//   onClose(), onFold(folded) })  .show() ; .hide() ; .refresh()   (cat: 'people' | 'furniture' | 'light')
// Its header's chevron folds it to a narrow strip at the left (the chevron and its name, turned) and
// opens it again; folded or not, and each section's folding, are remembered in this browser.
// key: name, w, d, h (m), watts, seats, sides, drop, height (m). An array's spacing is its own (its
// pop-up and brackets), starting from the preset's.

import { seatsOf } from '../src/model/occupancy.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const mm = (m) => Math.round(m * 1000);
const COL = { light: '#B8860B', furniture: '#7A6A58', people: '#C65D3B' };
const SECTIONS = [['people', 'People'], ['furniture', 'Furniture'], ['light', 'Lights']];
// people drawn as a few of them, seated (with a chair behind) or standing
function peopleIcon(p) {
  const c = COL.people, at = [[16, 14], [32, 22], [48, 13], [22, 32], [42, 32]];
  return `<svg viewBox="0 0 64 44" width="64" height="44" aria-hidden="true">${at.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="${c}" fill-opacity="0.75"/>${p.id === 'seated' ? `<rect x="${x - 5}" y="${y + 5}" width="10" height="3" fill="none" stroke="${c}" stroke-width="1"/>` : ''}`).join('')}</svg>`;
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
    if (p.kind === 'table') g += rect(0, 0, p.w, p.d, `fill="${c}" fill-opacity="0.12" stroke="${c}" stroke-width="1.4"`);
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
  if (p.cat === 'light') return `${mm(p.w)} × ${mm(p.d)} · ${p.watts} W`;
  if (p.kind === 'chair') return `${mm(p.w)} × ${mm(p.d)}`;
  return `${mm(p.w)} × ${mm(p.d)} · ${p.seats} seat${p.seats === 1 ? '' : 's'}`;
}

export class ObjLibrary {
  constructor(el, api) {
    this.el = el; this.api = api; this.focus = null; // the tile last clicked: { cat, id }
    const load = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
    this.folded = load('nvv.objlib.folded', '0') === '1';
    try { this.shut = new Set(JSON.parse(load('nvv.objlib.shut', '[]'))); } catch { this.shut = new Set(); }
    const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* not kept */ } };
    el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-ol-pick]');
      if (t) { this.focus = { cat: t.dataset.olCat, id: t.dataset.olPick }; this.api.onPick(t.dataset.olCat, t.dataset.olPick); return; }
      const sec = e.target.closest('[data-ol-sec]');
      if (sec) { const k = sec.dataset.olSec; if (this.shut.has(k)) this.shut.delete(k); else this.shut.add(k); keep('nvv.objlib.shut', JSON.stringify([...this.shut])); this.refresh(); return; }
      const b = e.target.closest('[data-ol-act]');
      if (!b) return;
      const p = this.edited();
      if (b.dataset.olAct === 'dup' && p) this.api.onDuplicate(p.id);
      if (b.dataset.olAct === 'del' && p) this.api.onDelete(p.id);
      if (b.dataset.olAct === 'close') this.api.onClose?.();
      if (b.dataset.olAct === 'fold') {
        this.folded = !this.folded;
        keep('nvv.objlib.folded', this.folded ? '1' : '0');
        this.refresh();
        this.api.onFold?.(this.folded);
      }
    });
    el.addEventListener('change', (e) => {
      const t = e.target, key = t.dataset.ol, p = this.edited();
      if (!key || !p) return;
      let v = t.value;
      if (key !== 'name') {
        v = Number(String(v).replace(',', '.'));
        if (!Number.isFinite(v)) { this.refresh(); return; }
        if (['w', 'd', 'h', 'spacing', 'spX', 'spY', 'drop', 'height'].includes(key)) v = Math.max(0.05, v / 1000);
        if (key === 'seats') v = Math.max(0, Math.min(40, Math.round(v)));
        if (key === 'watts') v = Math.max(0, v);
      } else if (!v.trim()) { this.refresh(); return; }
      this.api.onSet(p.id, key, key === 'name' ? v.trim() : v);
    });
  }
  show() { this.el.hidden = false; this.refresh(); }
  hide() { this.el.hidden = true; }
  // the preset open for changing: the one being drawn, else the selection's, else the last clicked
  edited() {
    const st = this.api.state(), lib = this.api.lib();
    for (const w of [st.drawing, st.selected, this.focus]) { const p = w && w.cat !== 'people' && lib.find((q) => q.id === w.id && q.cat === w.cat); if (p) return p; }
    return null;
  }
  refresh() {
    if (this.el.hidden) return;
    this.el.classList.toggle('folded', this.folded);
    const fold = `<button type="button" class="olfold" data-ol-act="fold" aria-expanded="${!this.folded}" title="${this.folded ? 'Open the library' : 'Fold the library to the side'}">${this.folded ? '›' : '‹'}</button>`;
    if (this.folded) { this.el.innerHTML = `${fold}<span class="olside">Populate</span>`; return; }
    const st = this.api.state(), drawing = st.drawing, p = this.edited();
    const tile = (cat, q, pic, fig) => {
      const on = drawing?.cat === cat && drawing.id === q.id, sel = !on && st.selected?.cat === cat && st.selected.id === q.id;
      return `<button type="button" class="oltile${sel ? ' olsel' : ''}" data-ol-cat="${cat}" data-ol-pick="${esc(q.id)}" aria-pressed="${on}" title="${esc(q.name)}${fig ? `: ${esc(fig)}` : ''}. ${on ? 'Being drawn: click to stop' : 'Click to draw it: in a plan, click for one or drag a box for an array (people: draw the boundary they fill)'}${q.own ? ' (made here)' : ''}">${pic}<span class="olname">${esc(q.name)}</span>${fig ? `<span class="olfig">${esc(fig)}</span>` : ''}</button>`;
    };
    const num = (key, v, unit, tip, step = 50) => `<label class="olrow"><span class="tipped" title="${esc(tip)}">${esc(tip.split(':')[0])}</span><span><input class="popnum short" type="number" data-ol="${key}" value="${v}" step="${step}" min="0"> ${unit}</span></label>`;
    const editOf = (q) => {
      const uses = this.api.uses(q.id), rows = [`<label class="olrow"><span>Name</span><input class="popname" data-ol="name" value="${esc(q.name)}"></label>`];
      rows.push(num('w', mm(q.w), 'mm', q.cat === 'furniture' && q.kind === 'table' ? 'Length: along its seats (the table grows as seats are added, until a length is typed here)' : 'Width: along the array'), num('d', mm(q.d), 'mm', 'Depth: across the array'));
      if (q.cat === 'light') {
        rows.push(num('watts', q.watts, 'W', "Wattage: each fitting's electrical power, all of it heat in the end", 5));
        if (q.kind === 'suspended') rows.push(num('drop', mm(q.drop ?? 0.7), 'mm', 'Drop: how far below the ceiling it hangs'));
        if (q.kind === 'floor') rows.push(num('height', mm(q.height ?? 1.6), 'mm', "Height: the lamp's shade above the floor"));
        rows.push(num('spacing', mm(q.spacing ?? 1.8), 'mm', 'Spacing: between fittings, both ways, in an array drawn from this preset (each array keeps its own after: its brackets)', 100));
      } else {
        rows.push(num('h', mm(q.h), 'mm', q.kind === 'chair' ? 'Height: the seat' : 'Height: the top'));
        if (q.kind === 'table') {
          rows.push(num('seats', q.seats, '', 'Seats: the chairs set round it, about 700 mm each along a side', 1));
          rows.push(`<label class="olrow"><span class="tipped" title="Sides: the chairs along one long side, both long sides, or the ends too (four or more seats)">Sides</span><select class="popsel" data-ol="sides">${[[1, 'One'], [2, 'Two'], [4, 'Four']].map(([v, l]) => `<option value="${v}"${v === q.sides ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`);
        }
        rows.push(num('spX', mm(q.spX ?? q.w), 'mm', 'Spacing along: centre to centre along its length, in an array drawn from this preset (each array keeps its own after: its brackets)', 100));
        rows.push(num('spY', mm(q.spY ?? q.d), 'mm', 'Spacing across: centre to centre across it, in an array drawn from this preset', 100));
      }
      rows.push(`<span class="muted">${uses ? `${uses} placed: a change here changes ${uses === 1 ? 'it' : 'them all'}` : 'None placed yet'}</span>`);
      rows.push(`<div class="poprow"><button type="button" class="pbtn" data-ol-act="dup" title="A copy of this preset to change on its own, picked to draw next">Duplicate</button>${q.own ? `<button type="button" class="pbtn danger" data-ol-act="del" ${uses ? 'disabled title="In use: delete what is made from it first"' : 'title="Take this preset out of the library"'}>Delete</button>` : ''}</div>`);
      return `<div class="oledit"><b class="oleditname">${esc(q.name)}</b>${rows.join('')}</div>`;
    };
    const lib = this.api.lib();
    const secs = SECTIONS.map(([cat, word]) => {
      const items = cat === 'people' ? this.api.people() : lib.filter((q) => q.cat === cat), shut = this.shut.has(cat);
      const tiles = items.map((q) => (cat === 'people' ? tile(cat, q, peopleIcon(q), q.note) : tile(cat, q, icon(q), figures(q)))).join('');
      return `<section class="olsec"><button type="button" class="olsechd" data-ol-sec="${cat}" aria-expanded="${!shut}" title="${shut ? 'Show' : 'Hide'} the ${word.toLowerCase()}">${shut ? '▸' : '▾'} ${word}</button>${shut ? '' : `<div class="oltiles">${tiles}</div>${p && p.cat === cat ? editOf(p) : ''}`}</section>`;
    }).join('');
    this.el.innerHTML = `<div class="olhd"><b class="tipped" title="What to place in the plans: click a tile to draw it (Esc stops drawing, the library stays open). The preset being drawn, or the selection's, opens under its section to change; everything made from it follows.">Populate</b>${fold}<button type="button" class="olfold olx" data-ol-act="close" title="Close the library (Populate in the ribbon opens it again)">×</button></div>${secs}`;
  }
}
