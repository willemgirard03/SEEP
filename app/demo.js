// Demo mode: the storyboard's beats (STORYBOARD.md) played through the page as a user would, with a
// drawn cursor, at an even pace, the same every take. Only on this computer's server (it needs the test
// hooks, devhooks.js), and only with ?demo in the address:
//
//   import.html?demo            a panel to pick the beats to play (hidden while they play)
//   import.html?demo=4          beat 4: the beats before it run first at once (fast-forwarded, no cursor),
//                               then a pause, then beat 4 at its pace
//   import.html?demo=2-14       beats 2 to 14 in one take
//   &hold                       wait for Space before playing (time to start a screen recorder)
//   &captions                   a line under each beat saying what it shows
//   &pace=0.8                   slower (under 1) or faster (over 1)
//   &rec                        wait for the recorder: __demo.go()
//
// Every action dispatches the pointer and key events a user's would, at the place the cursor is drawn:
// the page cannot tell them apart. window.__demo.state is 'setup', 'ready', 'playing' or 'done', and
// __demo.marks the time (ms from the start of play) each beat began: the recorder (tools/record-demo.mjs)
// films from 'playing' to 'done' and names the beats' times; __demo.cuts the waits it shortens (D.cut).

import { BEATS } from './demobeats.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function startDemo(S) {
  const q = new URLSearchParams(location.search), arg = q.get('demo') || '';
  const D = makeDriver(S, { pace: Number(q.get('pace')) || 1, captions: q.has('captions') });
  window.__demo = D.pub;
  Object.defineProperty(D.pub, 'driver', { value: D }); // (for trying actions by hand: __demo.driver)
  const m = /^(\d+)(?:-(\d+))?$/.exec(arg);
  if (!m) { panel(D); return; }
  const from = Number(m[1]), to = Number(m[2] || m[1]);
  play(D, from, to, q.has('hold'), q.has('rec'));
}

// beats from..to: those before from fast-forwarded first (no cursor, no pauses), then played
async function play(D, from, to, hold, rec) {
  D.pub.state = 'setup';
  try {
    for (const b of BEATS.filter((x) => x.n < from)) { D.fast = true; await b.run(D); }
    D.fast = false;
    await D.settle(1200);
    D.pub.state = 'ready';
    if (hold) await D.waitKey(' ');
    if (rec) await new Promise((r) => { D.pub.go = r; }); // (the recorder filming: __demo.go())
    D.cursorShow(true);
    D.pub.state = 'playing';
    D.pub.playAt = Date.now();
    D.t0 = performance.now();
    await sleep(800);
    for (const b of BEATS.filter((x) => x.n >= from && x.n <= to)) {
      D.pub.marks.push({ n: b.n, name: b.name, t: Math.round(performance.now() - D.t0) });
      if (D.captions) D.caption(b.caption || b.name);
      await b.run(D);
      await D.wait(900);
    }
    D.caption(null);
    await sleep(600);
  } catch (err) {
    D.pub.error = String(err?.stack || err);
    console.error('[demo]', err);
  }
  D.pub.doneAt = Date.now();
  D.pub.state = 'done';
}

function panel(D) {
  const el = document.createElement('div');
  el.className = 'demopanel';
  el.innerHTML = `<b>Demo</b> ${BEATS.map((b) => `<button type="button" data-b="${b.n}" title="${b.name}">${b.n}</button>`).join('')} <button type="button" data-b="all">All</button>`;
  Object.assign(el.style, { position: 'fixed', right: '12px', bottom: '12px', zIndex: 2147483646, background: '#fff', border: '1px solid #ccc', borderRadius: '8px', padding: '6px 8px', font: '12px sans-serif', display: 'flex', gap: '4px', alignItems: 'center' });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-b]');
    if (!b) return;
    const n = b.dataset.b === 'all' ? `${BEATS[0].n}-${BEATS.at(-1).n}` : b.dataset.b;
    location.href = `${location.pathname}?demo=${n}&hold`;
  });
  document.body.appendChild(el);
}

// ----- the driver: a cursor drawn over the page, moved and pressed as a hand would -----
function makeDriver(S, o) {
  const app = S.app;
  const cur = document.createElement('div');
  cur.innerHTML = `<svg width="26" height="30" viewBox="0 0 26 30"><path d="M3 2 L3 23 L8.4 18.2 L12.2 27 L16 25.4 L12.3 16.8 L19.6 16.6 Z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg><i></i>`;
  Object.assign(cur.style, { position: 'fixed', left: '0', top: '0', width: '26px', height: '30px', zIndex: 2147483647, pointerEvents: 'none', transformOrigin: '3px 2px', display: 'none', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.35))' });
  const dot = cur.querySelector('i');
  Object.assign(dot.style, { position: 'absolute', left: '-6px', top: '-7px', width: '18px', height: '18px', borderRadius: '50%', background: 'rgba(242,140,40,.45)', transform: 'scale(0)', transition: 'transform .12s' });
  const cap = document.createElement('div');
  Object.assign(cap.style, { position: 'fixed', left: '50%', bottom: '28px', transform: 'translateX(-50%)', zIndex: 2147483646, pointerEvents: 'none', background: 'rgba(20,28,27,.82)', color: '#fff', font: '500 20px/1.3 "IBM Plex Sans", sans-serif', padding: '8px 18px', borderRadius: '6px', display: 'none', maxWidth: '70vw', textAlign: 'center' });
  document.body.append(cur, cap);

  const D = {
    S, app, fast: false, pace: o.pace, captions: o.captions, t0: 0,
    pos: [window.innerWidth * 0.6, window.innerHeight * 0.55], held: false, mods: {},
    pub: { state: 'setup', marks: [], cuts: [], error: null, version: 1 },
  };
  const place = () => { cur.style.transform = `translate(${D.pos[0] - 3}px, ${D.pos[1] - 2}px)${D.held ? ' scale(0.9)' : ''}`; };
  D.cursorShow = (on) => { cur.style.display = on ? 'block' : 'none'; place(); };
  // a wait to shorten in the video (the recorder plays it as a time-lapse of a couple of seconds): on, then off
  D.cut = (on) => {
    if (D.fast) return;
    const t = Math.round(performance.now() - D.t0), c = D.pub.cuts.at(-1);
    if (on) D.pub.cuts.push([t, null]); else if (c && c[1] == null) c[1] = t;
  };
  D.caption = (t) => { cap.style.display = t ? 'block' : 'none'; if (t) cap.textContent = t; };
  // a pause (none when fast-forwarding)
  D.wait = (ms) => (D.fast ? Promise.resolve() : sleep(ms / D.pace));
  // the drawing settled: a frame or two after a pause
  D.settle = async (ms = 80) => { await sleep(D.fast ? Math.min(ms, 80) : ms); await new Promise((r) => requestAnimationFrame(() => r())); };
  // a condition met, checked every 50 ms, up to ms
  D.until = async (fn, ms = 8000, what = 'a condition') => {
    const t = performance.now();
    for (;;) {
      let v; try { v = fn(); } catch { v = null; }
      if (v) return v;
      if (performance.now() - t > ms) throw new Error(`Timed out waiting for ${what}`);
      await sleep(50);
    }
  };
  D.waitKey = (k) => new Promise((r) => { const f = (e) => { if (e.key === k) { removeEventListener('keydown', f, true); e.preventDefault(); e.stopPropagation(); r(); } }; addEventListener('keydown', f, true); });

  // ----- where a target is on screen -----
  // an element (or a selector, or a button's text: { text, within, sel }), a screen point [x, y], a point
  // of the active plan { plan: [x, y] }, or a model point in the 3D view { model: [x, y, z] }
  D.el = (t) => {
    if (t instanceof Element) return t;
    if (typeof t === 'string') { const e = document.querySelector(t); if (!e) throw new Error(`No element ${t}`); return e; }
    if (t?.text != null) {
      const root = typeof t.within === 'string' ? document.querySelector(t.within) : t.within || document;
      const want = (s) => (t.text instanceof RegExp ? t.text.test(s) : s === t.text);
      const e = [...root.querySelectorAll(t.sel || 'button, summary, label, a, .schedcard, [data-ol-pick]')].filter((x) => x.getClientRects().length).find((x) => want(x.textContent.trim()));
      if (!e) throw new Error(`No "${t.text}" ${t.sel || 'button'} showing`);
      return e;
    }
    return null;
  };
  D.at = (t) => {
    if (Array.isArray(t)) return t;
    if (t?.plan) return S.screen(t.plan);
    if (t?.model) return project(app, t.model);
    const e = D.el(t), r = e.getBoundingClientRect();
    if (!r.width && !r.height) throw new Error(`${t?.text || t} is not showing`);
    const fx = t?.fx ?? 0.5, fy = t?.fy ?? 0.5;
    return [r.left + r.width * fx, r.top + r.height * fy];
  };
  D.visible = (t) => { try { const e = D.el(t); return e && e.getClientRects().length ? e : null; } catch { return null; } };
  // an element brought into view in its scrolling box (as a user's scroll would), when it is not
  D.reveal = async (t) => {
    const e = D.el(t), r = e.getBoundingClientRect();
    let box = e.parentElement;
    while (box && !(box.scrollHeight > box.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    if (!box) return e;
    const b = box.getBoundingClientRect();
    if (r.top >= b.top + 4 && r.bottom <= b.bottom - 4) return e;
    const to = box.scrollTop + (r.top - b.top) - b.height * 0.35, from = box.scrollTop, n = D.fast ? 1 : 14;
    for (let k = 1; k <= n; k++) { box.scrollTop = from + (to - from) * ease(k / n); await sleep(16); }
    await D.settle(60);
    return e;
  };

  // ----- events where the cursor is -----
  const opts = (x, y, extra = {}) => ({ bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, screenX: x, screenY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: D.right ? 2 : 0, buttons: D.held ? (D.right ? 2 : 1) : 0, shiftKey: !!D.mods.shift, ctrlKey: !!D.mods.ctrl, altKey: !!D.mods.alt, ...extra });
  const under = (x, y) => document.elementFromPoint(x, y) || document.body;
  D.fire = (type, x, y, extra = {}, target = null) => {
    const el = target || under(x, y), Ev = type.startsWith('pointer') ? PointerEvent : type === 'wheel' ? WheelEvent : MouseEvent;
    el.dispatchEvent(new Ev(type, opts(x, y, extra)));
    return el;
  };

  // the cursor moved to a target along a gentle curve, the pointer moving over what is under it
  D.to = async (t, o2 = {}) => {
    if (o2.reveal !== false && !(Array.isArray(t) || t?.plan || t?.model)) await D.reveal(t);
    const B = D.at(t), A = [...D.pos], d = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (D.fast || d < 1) { D.pos = B; place(); D.fire('pointermove', B[0], B[1]); D.fire('mousemove', B[0], B[1]); return B; }
    const ms = (o2.ms ?? Math.min(1100, Math.max(320, 260 + d * 0.75))) / D.pace;
    const bend = (o2.bend ?? 0.08) * d, n = [-(B[1] - A[1]) / d, (B[0] - A[0]) / d];
    const t0 = performance.now();
    for (;;) {
      const s = Math.min(1, (performance.now() - t0) / ms), e = ease(s), arc = Math.sin(Math.PI * e) * bend;
      D.pos = [A[0] + (B[0] - A[0]) * e + n[0] * arc, A[1] + (B[1] - A[1]) * e + n[1] * arc];
      place();
      D.fire('pointermove', D.pos[0], D.pos[1]);
      if (!D.held) D.fire('mousemove', D.pos[0], D.pos[1]);
      if (s >= 1) break;
      await sleep(16);
    }
    return B;
  };
  const press = async () => { dot.style.transform = 'scale(1)'; D.held = true; place(); };
  const release = async () => { D.held = false; place(); setTimeout(() => { dot.style.transform = 'scale(0)'; }, 140); };
  // a click: on an element (its own events, so a covered corner still reaches it) or at a point
  D.click = async (t, o2 = {}) => {
    await D.to(t, o2);
    await D.settle(30); // (what the pointer is over is worked out on the next frame: a 3D view's offer)
    await D.wait(o2.before ?? 120);
    const [x, y] = D.pos, el = o2.exact === false || Array.isArray(t) || t?.plan || t?.model ? under(x, y) : D.el(t);
    D.mods = o2.mods || {};
    await press();
    D.fire('pointerdown', x, y, { buttons: 1 }, el); D.fire('mousedown', x, y, { buttons: 1 }, el);
    if (el.focus && /^(INPUT|SELECT|TEXTAREA|BUTTON|SUMMARY)$/.test(el.tagName)) el.focus({ preventScroll: true });
    await D.wait(90);
    await release();
    D.fire('pointerup', x, y, { buttons: 0 }, el); D.fire('mouseup', x, y, { buttons: 0 }, el);
    D.fire('click', x, y, { buttons: 0, detail: 1 }, el);
    if (o2.double) { D.fire('click', x, y, { detail: 2 }, el); D.fire('dblclick', x, y, { detail: 2 }, el); }
    D.mods = {};
    await D.settle(o2.after ?? 160);
    return el;
  };
  // pressed at a, carried to b (the pointer moving over what is under it, buttons held), let go there;
  // { right: true } with the right button (a 3D view's orbit)
  D.drag = async (a, b, o2 = {}) => {
    await D.to(a);
    await D.settle(30);
    await D.wait(o2.before ?? 160);
    D.mods = o2.mods || {};
    let [x, y] = D.pos;
    const down = o2.on ? D.el(o2.on) : under(x, y);
    D.right = !!o2.right;
    await press();
    D.fire('pointerdown', x, y, {}, down); D.fire('mousedown', x, y, {}, down);
    await D.wait(120);
    await D.to(b, { ms: o2.ms, bend: o2.bend ?? 0.04, reveal: false });
    if (o2.hold) await D.wait(o2.hold);
    [x, y] = D.pos;
    await release();
    const upOn = under(x, y);
    D.fire('pointerup', x, y, { buttons: 0 }, upOn); D.fire('mouseup', x, y, { buttons: 0 }, upOn);
    if (o2.click) D.fire('click', x, y, {}, upOn);
    D.mods = {}; D.right = false;
    await D.settle(o2.after ?? 250);
  };
  // text typed into a field, a key at a time (its input events), then its change (Enter with { enter })
  D.type = async (t, text, o2 = {}) => {
    const el = await D.click(t);
    if (o2.clear !== false) { el.select?.(); if (!D.fast) await D.wait(120); el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); }
    for (const ch of text) {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true }));
      el.value += ch;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new KeyboardEvent('keyup', { key: ch, bubbles: true }));
      if (!D.fast) await sleep((55 + Math.random() * 35) / D.pace);
    }
    await D.wait(200);
    if (o2.enter) el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    if (o2.change !== false) el.dispatchEvent(new Event('change', { bubbles: true }));
    await D.settle(150);
    return el;
  };
  // a list's choice: the list clicked, then its option set (a native list draws no menu to film)
  D.choose = async (t, pick, o2 = {}) => {
    const el = await D.click(t, o2);
    const opt = [...el.options].find((x) => x.value === pick || x.textContent.trim() === pick || (pick instanceof RegExp && pick.test(x.textContent)));
    if (!opt) throw new Error(`No option ${pick} in the list`);
    await D.wait(350);
    el.value = opt.value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.blur?.();
    await D.settle(250);
    return el;
  };
  D.key = async (k, o2 = {}) => {
    const t = document.activeElement && document.activeElement !== document.body ? document.activeElement : document.body;
    t.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ctrlKey: !!o2.ctrl, shiftKey: !!o2.shift, altKey: !!o2.alt }));
    t.dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true, cancelable: true }));
    await D.settle(o2.after ?? 150);
  };
  // a slider dragged to a value: the cursor on its thumb, carried along the track as the value follows
  // (a native slider does not follow made-up pointer events, so its value is set as the cursor goes)
  D.slide = async (t, to, o2 = {}) => {
    const el = D.el(t), lo = Number(el.min || 0), hi = Number(el.max || 100), v0 = Number(el.value);
    const xAt = (v) => { const r = el.getBoundingClientRect(), th = 14; return [r.left + th / 2 + ((v - lo) / (hi - lo)) * (r.width - th), r.top + r.height / 2]; };
    await D.to(xAt(v0));
    await D.wait(150);
    await press();
    const ms = (o2.ms ?? Math.min(2200, 500 + Math.abs(to - v0) * 25)) / D.pace, t0 = performance.now(), step = Number(el.step) || 1;
    for (let last = v0; ;) {
      const s = D.fast ? 1 : Math.min(1, (performance.now() - t0) / ms), v = Math.round((v0 + (to - v0) * ease(s)) / step) * step;
      D.pos = xAt(v); place();
      if (v !== last) { el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); last = v; }
      if (s >= 1) break;
      await sleep(30);
    }
    el.dispatchEvent(new Event('change', { bubbles: true }));
    await release();
    await D.settle(250);
  };
  // the wheel turned over a target, n notches (down: positive)
  D.wheel = async (t, n, o2 = {}) => {
    await D.to(t);
    const [x, y] = D.pos;
    for (let k = 0; k < Math.abs(n); k++) { D.fire('wheel', x, y, { deltaY: Math.sign(n) * 100, deltaMode: 0 }); await D.wait(o2.every ?? 260); }
    await D.settle(150);
  };
  return D;
}

// a model point on the 3D view's screen
function project(app, p) {
  const v = app.view, cam = v.camera, r = v.renderer.domElement.getBoundingClientRect();
  const o = v.origin || [0, 0, 0], P = cam.position.clone().set(p[0] - o[0], p[1] - o[1], (p[2] ?? 0) - o[2]); // (the scene is the model less its origin)
  if (v.group) { v.group.updateMatrixWorld(); P.applyMatrix4(v.group.matrixWorld); }
  P.project(cam);
  return [r.left + ((P.x + 1) / 2) * r.width, r.top + ((1 - P.y) / 2) * r.height];
}

