// The Visualize tab's Views menu: the views made (each renamed, re-cut, opened in the workspace or
// deleted), a new plan (a level, a cut height above it and a name), and a section view from any upright
// clipping plane, or a new clipping plane placed.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = (x, d = 2) => String(+Number(x).toFixed(d));
const CUT0 = 1.2; // a plan's cut height above its level, as drawn by convention

// box: the ribbon group; views() -> the named views; levels() -> the levels [{ name, z }] or null;
// changeViews(mutate(host), what); onOpen(id); planes() -> the clipping planes [{ id, kind, name }];
// fromPlane(id, show) makes a view of a plane's cut, linked to it (returns it); relink(viewId, planeId)
// turns a section view to another plane; onNewPlane() starts placing a clipping plane
export function viewsBar(box, { views, levels, changeViews, onOpen, planes = () => [], fromPlane = () => {}, onCreated = () => {}, onNewPlane = () => {}, relink = () => {} }) {
  const make = { level: 0, cut: CUT0 }; // (a new plan: Level 1, at the usual cut)
  const open = { list: false, plan: false, section: false }; // the menus folded out

  const suggest = () => {
    const lv = levels(), base = `${lv?.[make.level]?.name || `Level ${make.level + 1}`} plan`, taken = new Set(views().map((v) => v.name));
    let name = base;
    for (let k = 2; taken.has(name); k++) name = `${base} ${k}`;
    return name;
  };
  const opts = (now) => (levels() || []).map((l, L) => `<option value="${L}"${L === now ? ' selected' : ''}>${esc(l.name)}</option>`).join('');

  function render() {
    if (box.contains(document.activeElement) && document.activeElement.matches('input, select')) return;
    const lv = levels(), list = views();
    const pl = planes().filter((p) => p.kind !== 'plan');
    // one menu: the views (each on one line, its cut or its clipping plane changed there), then New plan,
    // New section (a line each) and New clipping plane
    let h = `<details class="dd" data-vb="list"${open.list ? ' open' : ''}><summary title="The plan and section views: each renamed, re-cut, opened or deleted; New plan, New section and New clipping plane add more">Views (${list.length})</summary><div class="ddmenu vblist">`;
    if (!list.length) h += '<div class="layrow muted">None yet.</div>';
    for (const v of list) {
      h += `<div class="layrow" data-view="${v.id}"><span class="vbkind">${v.kind === 'plan' ? 'Plan' : 'Section'}</span><input class="libname" data-vb="vname" value="${esc(v.name)}" title="Its name">`;
      if (v.kind === 'plan' && Number.isInteger(v.level) && lv) h += `<span class="vbcut"><select class="popsel" data-vb="vlevel" title="The level it is cut above">${opts(v.level)}</select> + <input class="popnum" data-vb="vcut" value="${fmt(v.cut)}" title="Cut height above the level (m)"> m</span>`;
      else if (v.kind !== 'plan' && pl.length) h += `<span class="vbcut"><select class="popsel" data-vb="vplane" title="The clipping plane it shows the cut of (linked: moving either moves the other)">${pl.map((p) => `<option value="${p.id}"${p.id === v.plane ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}${pl.some((p) => p.id === v.plane) ? '' : '<option value="" selected>its own cut</option>'}</select></span>`;
      else h += `<span class="muted vbcut">${v.plane !== undefined && v.plane !== null ? 'from a clipping plane' : 'its own cut'}</span>`;
      h += '<button type="button" class="minibtn" data-vb="open" title="Show it in a view">Open</button><button type="button" class="pbtn x" data-vb="del" title="Delete this view">×</button></div>';
    }
    h += '<div class="layrow vbnew">'
      + `<button type="button" class="minibtn" data-vb="create"${lv ? '' : ' disabled'} title="${lv ? 'A new plan view on a line above: of Level 1, cut 1.2 m above it; set its level, cut and name there' : 'Plans need levels (a massing\'s, or a plan clipping plane)'}">New plan</button>`
      + `<button type="button" class="minibtn" data-vb="newsection" title="${pl.length ? 'A new section view on a line above, of a clipping plane (one with no view yet, else the first); pick its plane there' : 'No upright clipping planes yet: place one, and its section view is made'}">New section</button>`
      + '<button type="button" class="minibtn" data-vb="newplane" title="Place a new clipping plane (in 3D or in a plan: Space turns it); its section view is made with it">New clipping plane +</button></div>';
    box.innerHTML = h + '</div></details>';
  }

  const idOf = (el) => Number(el.closest('[data-view]').dataset.view);
  const find = (x, id) => x.views.find((v) => v.id === id);
  box.addEventListener('toggle', (e) => {
    const k = e.target.dataset?.vb;
    if (!(k in open)) return;
    open[k] = e.target.open;
    // one menu at a time
    if (e.target.open) for (const d of box.querySelectorAll('details[data-vb]')) if (d !== e.target) d.open = false;
  }, true);
  box.addEventListener('change', (e) => {
    const t = e.target, k = t.dataset.vb, num = Number(String(t.value).replace(',', '.'));
    if (k === 'vname') { const id = idOf(t), v = t.value.trim(); if (v) changeViews((x) => { find(x, id).name = v; }, 'view renamed'); render(); }
    else if (k === 'vlevel') { const id = idOf(t); changeViews((x) => { find(x, id).level = Number(t.value); }, 'plan level set'); }
    else if (k === 'vplane') { const id = idOf(t); if (t.value !== '') relink(id, Number(t.value)); render(); }
    else if (k === 'vcut') { const id = idOf(t); if (Number.isFinite(num)) changeViews((x) => { find(x, id).cut = num; }, 'plan cut height set'); render(); }
  });
  box.addEventListener('keydown', (e) => {
    const t = e.target;
    if (e.key === 'Enter') t.blur();
    e.stopPropagation();
  });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-vb]');
    if (!b) return;
    if (b.dataset.vb === 'create') {
      make.level = 0; make.cut = CUT0;
      const name = suggest(), L = make.level, cut = make.cut;
      let made = null;
      changeViews((x) => { x.views ||= []; made = Math.max(0, ...x.views.map((v) => v.id + 1)); x.views.push({ id: made, kind: 'plan', name, level: L, cut }); }, `plan view ${name} created`);
      render();
      if (made !== null) box.querySelector(`[data-view="${made}"] [data-vb=vname]`)?.select();
    } else if (b.dataset.vb === 'newsection') {
      const pl = planes().filter((p) => p.kind !== 'plan'), list = views();
      if (!pl.length) { open.list = false; render(); onNewPlane(); return; }
      const p = pl.find((q) => !list.some((v) => v.plane === q.id)) || pl[0], made = fromPlane(p.id, false);
      render();
      if (made) box.querySelector(`[data-view="${made.id}"] [data-vb=vname]`)?.select();
    }
    else if (b.dataset.vb === 'newplane') { open.list = false; render(); onNewPlane(); }
    else if (b.dataset.vb === 'open') onOpen(idOf(b));
    else if (b.dataset.vb === 'del') { const id = idOf(b); changeViews((x) => { x.views = x.views.filter((v) => v.id !== id); }, 'view deleted'); render(); }
  });
  return { render };
}
