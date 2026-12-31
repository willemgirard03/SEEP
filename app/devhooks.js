// Test hooks: window.__seep, for checking a change in the browser in a few calls (a background tab
// included) instead of hunting for pixels. Installed only on this computer's server (localhost) or
// with ?dev in the address; the published tool has none.
//
// Points are model plan coordinates [x, y] (m) in the active plan view (an imported model: its own;
// a massing: its plan's own axes), turned into the pointer's place on screen. A point { px: [x, y] }
// is a screen point as it is. Every action waits for the drawing to settle and returns what is on the
// tools' layer then (its notes and labels), so one call shows what the user would see.
//
//   await __seep.open('Emmenweid')          an example model (by part of its name); 'massing': a new one
//   await __seep.view('Level 1 plan')       the active view's kind, by its name in the view's list
//   await __seep.tool('wall')               a ribbon tool by its data-tool (again: stops it)
//   await __seep.lib('furniture', 'desk')   a library tile dragged into a view (its command started; { click: true }: clicked)
//   await __seep.move(p) / click(p, { shift }) / drag(a, b) / key('Escape', { ctrl })
//   __seep.state()                          tool, selection, undo count and last edit, message shown
//   __seep.notes()                          the texts on the tools' layer and the plan's own layer
//   __seep.cursor()                         the plan's pointer (e.g. 'pointer' over something to pick)
//   __seep.zones() / centre('2F_Office_8') / wallMid('2F_Office_8:f0') / surfaces({ zone, type })
//   __seep.undo() / redo() ; __seep.app     the app's own objects (tools, view, model, massing, occ)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function installDevHooks(app) {
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || /[?&]dev\b/.test(location.search);
  if (!local) return;
  // a hidden tab, or a background tab of the browser pane (which says it is visible), is given no
  // animation frames, and the drawings wait on them: a frame not given within 100 ms (16 ms hidden) is
  // run on a timer instead, once either way
  const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
  let nid = 0;
  const live = new Map();
  window.requestAnimationFrame = (f) => {
    const id = ++nid;
    let a = 0, b = 0;
    const end = () => { live.delete(id); if (a) caf(a); clearTimeout(b); };
    const run = (t) => { if (!live.has(id)) return; end(); f(t); };
    live.set(id, end);
    if (!document.hidden) a = raf(run);
    b = setTimeout(() => run(performance.now()), document.hidden ? 16 : 100);
    return id;
  };
  window.cancelAnimationFrame = (id) => live.get(id)?.();

  const $ = (id) => document.getElementById(id);
  const settle = async (ms = 60) => { await sleep(ms); await new Promise((r) => window.requestAnimationFrame(() => r())); };
  // the plan view the hooks act in: the active view's, else the first plan showing
  const plan = () => {
    const shown = [...app.tools.contexts].filter((c) => c.el.isConnected && c.el.getClientRects().length);
    const act = app.ws.active?.();
    return shown.find((c) => act?.contains(c.el)) || shown[0] || null;
  };
  const needPlan = () => { const c = plan(); if (!c) throw new Error('No plan view showing: __seep.view("Level 1 plan") first.'); return c; };
  // a point to the screen
  const screen = (p) => {
    if (p?.px) return p.px;
    const c = needPlan(), r = c.el.getBoundingClientRect(), [x, y] = c.P([p[0], p[1], p[2] ?? 0]);
    return [r.left + x, r.top + y];
  };
  // a pointer event where the user's pointer would be: on what is drawn there (it bubbles up to the
  // view and the window, as a real one does). Covered by something outside the plan (a pop-up, the
  // library): an error naming it, unless { any: true }.
  const fire = (type, p, o = {}) => {
    const [x, y] = screen(p), el = document.elementFromPoint(x, y);
    if (!el) throw new Error(`Nothing at screen ${Math.round(x)}, ${Math.round(y)} (off the window?)`);
    const c = plan();
    if (!o.any && c && !p?.px && !c.el.contains(el)) throw new Error(`The point is covered by ${el.id ? '#' + el.id : el.className || el.tagName} (pass { any: true } to press it anyway).`);
    const buttons = type === 'pointerup' || (type === 'pointermove' && !o.held) ? 0 : 1;
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, buttons, pointerId: 1, pointerType: 'mouse', isPrimary: true, shiftKey: !!o.shift, ctrlKey: !!o.ctrl, altKey: !!o.alt }));
    if (type === 'pointerup') el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y, shiftKey: !!o.shift, ctrlKey: !!o.ctrl }));
    return el;
  };
  const layerTexts = (svg) => (svg ? [...svg.querySelectorAll('text')].map((t) => t.textContent.trim()).filter(Boolean) : []);
  const notes = () => { const c = plan(); return c ? layerTexts(c.svg) : layerTexts(app.tools.svg); };
  const after = async (ms) => { await settle(ms); return { notes: notes(), ...brief() }; };
  const brief = () => ({ tool: app.tools.tool || null, notice: noticeNow() });
  const noticeNow = () => { const n = document.querySelector('.notice'); const pm = document.querySelector('#info .popmsg'); return (pm?.textContent || (n && n.getClientRects().length && getComputedStyle(n).opacity !== '0' ? n.textContent : '') || '').trim() || null; };
  const floorsOf = (name) => (app.model?.zones[name]?.surfaces || []).map((n) => app.model.surfaces[n]).filter((s) => s?.surfaceType === 'Floor');

  window.__seep = {
    app,
    screen,
    sleep,
    async open(name) {
      if (/^massing$/i.test(name)) { document.querySelector('[data-land="massing"]')?.click(); return after(1500); }
      const b = [...document.querySelectorAll('#land-examples [data-land]')].find((x) => x.textContent.toLowerCase().includes(name.toLowerCase()));
      if (!b) throw new Error(`No example named like "${name}": ${[...document.querySelectorAll('#land-examples [data-land]')].map((x) => x.textContent).join(', ')}`);
      const was = app.model;
      b.click();
      for (let t = 0; t < 100 && (app.model === was || !app.model); t++) await sleep(100);
      return after(500);
    },
    async view(name) {
      const host = app.ws.active?.() || document.querySelector('.view');
      const sel = host?.querySelector('select.vtype') || document.querySelector('select.vtype');
      const opt = [...sel.options].find((o) => o.textContent.trim().toLowerCase() === name.toLowerCase()) || [...sel.options].find((o) => o.textContent.toLowerCase().includes(name.toLowerCase()));
      if (!opt) throw new Error(`No view named like "${name}": ${[...sel.options].map((o) => o.textContent).join(', ')}`);
      if (sel.value !== opt.value) { sel.value = opt.value; sel.dispatchEvent(new Event('change', { bubbles: true })); }
      return after(800);
    },
    async tool(name) {
      const b = document.querySelector(`[data-tool="${name}"]`);
      if (b && b.getClientRects().length) b.click(); else app.tools.start(name);
      return after();
    },
    async lib(cat, id, o = {}) {
      const tab = cat === 'window' || cat === 'door' ? 'openings' : String(cat).startsWith('asm-') ? 'assemblies' : 'populate';
      app.occLib.setFolded(false);
      if (app.occLib.tab !== tab) app.occLib.setTab(tab);
      await settle();
      const t = $('objlib').querySelector(`[data-ol-cat="${cat}"][data-ol-pick="${id}"]`);
      if (!t) throw new Error(`No ${cat} tile "${id}": ${[...$('objlib').querySelectorAll('[data-ol-pick]')].map((x) => `${x.dataset.olCat}:${x.dataset.olPick}`).join(', ')}`);
      // { click: true }: a click (opens it, or gives it to the selection); { at: p }: let go at that point
      // of the active plan view (onto what is there, else its command started there); else as dragged
      // into a view (its command started: the next click places it)
      if (o.click) t.click();
      else if (o.at) {
        // dragged: its command started, moved to the point (its preview, or what it would replace, lit), let go
        const [x, y] = screen(o.at), api = app.occLib.api;
        app.occLib.focus = { cat, id }; api.dragStart(cat, id); await settle();
        fire('pointermove', o.at, { held: true }); o.lit = api.dropAt(x, y, cat, id); await settle();
        if (o.lit) api.onDrop(cat, id, x, y); else api.dropEnd();
      }
      else { app.occLib.focus = { cat, id }; app.occLib.api.onDrop(cat, id); }
      return after();
    },
    async move(p, o = {}) { fire('pointermove', p, o); return after(o.wait); },
    async click(p, o = {}) { fire('pointermove', p, o); await settle(20); fire('pointerdown', p, o); fire('pointerup', p, o); return after(o.wait ?? 150); },
    async drag(a, b, o = {}) {
      const steps = o.steps || 8;
      fire('pointermove', a, o); await settle(20);
      fire('pointerdown', a, o);
      const A = screen(a), B = screen(b);
      for (let k = 1; k <= steps; k++) { fire('pointermove', { px: [A[0] + (B[0] - A[0]) * k / steps, A[1] + (B[1] - A[1]) * k / steps] }, { ...o, held: true, any: true }); await settle(20); }
      const mid = { notes: notes() }; // what showed while dragging (counts, figures)
      fire('pointerup', { px: B }, { ...o, any: true });
      return { during: mid.notes, ...(await after(o.wait ?? 300)) };
    },
    async key(k, o = {}) {
      const ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ctrlKey: !!o.ctrl, shiftKey: !!o.shift, altKey: !!o.alt, metaKey: !!o.meta });
      (document.activeElement && document.activeElement !== document.body ? document.activeElement : window).dispatchEvent(ev);
      return after(o.wait);
    },
    notes,
    cursor: () => plan()?.el.style.cursor || '',
    state: () => ({
      tool: app.tools.tool || null, asked: app.tools.asked || null,
      selected: app.selected(), selection: [...app.selection()],
      undo: app.undoStack.length, last: app.undoStack.at(-1)?.what || null,
      notice: noticeNow(),
      model: app.massing ? 'massing' : app.model ? 'imported' : null,
      zones: app.model ? Object.keys(app.model.zones).length : 0,
      level: plan()?.level?.() ?? null,
      body: [...document.body.classList].join(' '),
    }),
    zones: () => Object.keys(app.model?.zones || {}),
    surfaces: ({ zone, type } = {}) => Object.values(app.model?.surfaces || {}).filter((s) => (!zone || s.zone === zone) && (!type || s.surfaceType === type)).map((s) => s.name),
    // a zone's middle (its lowest floor's corners averaged), to point into it
    centre(name) {
      const f = floorsOf(name).sort((a, b) => Math.min(...a.vertices.map((p) => p[2])) - Math.min(...b.vertices.map((p) => p[2])))[0];
      if (!f) throw new Error(`No floor for zone "${name}"`);
      const V = f.vertices;
      return [V.reduce((t, p) => t + p[0], 0) / V.length, V.reduce((t, p) => t + p[1], 0) / V.length];
    },
    // the middle of a wall's foot
    wallMid(name) {
      const s = app.model?.surfaces[name];
      if (!s) throw new Error(`No surface "${name}"`);
      const lo = Math.min(...s.vertices.map((p) => p[2])), foot = s.vertices.filter((p) => p[2] - lo < 0.01);
      return [foot.reduce((t, p) => t + p[0], 0) / foot.length, foot.reduce((t, p) => t + p[1], 0) / foot.length];
    },
    // select by name ('Room A', 'furniture:1', 'crowd:8', 'light:2'...), as a click or box would
    select: async (names) => { app.select([names].flat()); return after(); },
    // the pop-ups hidden (false) or shown again (true): in a small window they cover the plan
    pops(on) { let st = $('seep-nopop'); if (on) st?.remove(); else if (!st) { st = document.createElement('style'); st.id = 'seep-nopop'; st.textContent = '#info, .pick-info{visibility:hidden !important}'; document.head.append(st); } },
    undo: async () => { app.undo(); return after(300); },
    redo: async () => { app.redo(); return after(300); },
  };
  // ?demo: a scripted demo played with a drawn cursor (demo.js, kept on the author's computer, not in the repository)
  if (/[?&]demo(=|&|$)/.test(location.search)) import('./demo.js').then((m) => m.startDemo(window.__seep)).catch((err) => console.warn('[demo] not played:', err));
}
