// The storyboard's beats (STORYBOARD.md) for demo.js: each { n, name, caption, run(D) }. Each runs
// from where the one before left the page and, fast-forwarded (D.fast), must leave the same state: it
// waits on conditions (D.until), never on time alone. D's actions: to, click, drag, type, choose, key,
// wheel, wait, until; targets are elements, selectors, { text, within, sel }, screen points,
// { plan: [x, y] } (the active plan) or { model: [x, y, z] } (the 3D view).

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// the event's first day (the date slider's day of the year): Monday 14 August, so the week runs on
// its regular schedule round it; it and Tuesday are among the hottest days in the Vancouver weather
// file (28.6 and 29.2 °C), so that the room's comfort shows
const EVENT = 226;

// a file carried in from outside the window (as from the Explorer), dropped onto a target
async function dropFile(D, url, name, target) {
  const blob = await (await fetch(url)).blob(), file = new File([blob], name);
  const chip = document.createElement('div');
  chip.innerHTML = `<svg width="34" height="40" viewBox="0 0 34 40"><path d="M3 2h20l8 8v28H3z" fill="#fff" stroke="#555" stroke-width="1.5"/><path d="M23 2v8h8" fill="none" stroke="#555" stroke-width="1.5"/><text x="17" y="30" font-size="8" font-family="sans-serif" text-anchor="middle" fill="#333">3DM</text></svg><span>${name}</span>`;
  Object.assign(chip.style, { position: 'fixed', zIndex: 2147483646, pointerEvents: 'none', display: 'flex', alignItems: 'center', gap: '6px', font: '13px sans-serif', color: '#222', background: 'rgba(255,255,255,.92)', padding: '4px 8px 4px 4px', borderRadius: '6px', boxShadow: '0 2px 8px rgba(0,0,0,.25)' });
  const follow = () => { chip.style.left = `${D.pos[0] + 14}px`; chip.style.top = `${D.pos[1] + 14}px`; };
  // from beyond the right edge
  D.pos = [window.innerWidth + 40, window.innerHeight * 0.62];
  if (!D.fast) document.body.appendChild(chip);
  const dt = new DataTransfer();
  dt.items.add(file);
  const tgt = D.el(target), steps = D.fast ? 1 : 60, A = [...D.pos], B = D.at(target);
  D.held = true;
  for (let k = 1; k <= steps; k++) {
    const s = k / steps, e = s < 0.5 ? 4 * s * s * s : 1 - (-2 * s + 2) ** 3 / 2;
    D.pos = [A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e - Math.sin(Math.PI * e) * 60];
    follow(); D.fire('pointermove', ...D.pos);
    const over = document.elementFromPoint(...D.pos);
    if (over && tgt.contains(over)) over.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, clientX: D.pos[0], clientY: D.pos[1], dataTransfer: dt }));
    await sleep(16);
  }
  await D.wait(400);
  D.held = false;
  chip.remove();
  const on = document.elementFromPoint(...D.pos) || tgt;
  on.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, clientX: D.pos[0], clientY: D.pos[1], dataTransfer: dt }));
}

// the zone pop-up's places short of the most its calendar (or event) expects today: 0 when enough
function placesShort() {
  const b = [...document.querySelectorAll('#info .bbox')].find((x) => x.querySelector('.bcap')?.textContent === 'Places');
  const most = b && /([\d.]+) most today/.exec(b.querySelector('.bsub')?.textContent || '');
  return most ? Math.max(0, Number(most[1]) - Number(b.querySelector('.bfig').textContent)) : 0;
}
// a toggle of the calendar (aria-pressed) set as wanted, clicked only if it is not (the page remembers them)
async function setTo(D, sel, on = true) {
  const b = D.el(sel);
  if ((b.getAttribute('aria-pressed') === 'true') !== on) { await D.click(b); await D.wait(400); }
}

export const BEATS = [
  {
    n: 2, name: 'Open the Rhino model', caption: 'A Rhino model, dropped onto the page',
    async run(D) {
      const app = D.app;
      await D.until(() => D.visible('#land-drop'), 8000, 'the landing page');
      await D.wait(600);
      await dropFile(D, '../data/rhino/pancake-slab.3dm', 'pancake-slab.3dm', '#land-drop');
      await D.until(() => app.model && Object.keys(app.model.zones).length >= 4, 30000, 'the model to open');
      await D.settle(800);
      await D.wait(1500);
    },
  },
  {
    n: 3, name: 'Space uses and assemblies', caption: 'A space use and an assembly set, dropped onto the rooms selected',
    async run(D) {
      const S = D.S;
      const roof = (z) => { const c = S.centre(z); return { model: [c[0], c[1], 7] }; };
      const sel = () => S.state().selection;
      // closer in on the building
      await D.wheel({ model: [12, 5, 3] }, -3, { every: 180 });
      await D.click({ text: 'Templates', within: '#objlib', sel: '[data-ol-tab]' });
      await D.type('#objlib [data-ol-q]', 'open office');
      // the four rooms: the roofs above, the walls below, Shift held for each after the first
      await D.click(roof('Upper floor 2'));
      await D.click(roof('Upper floor'), { mods: { shift: true } });
      await D.click({ model: [20.5, 0, 1.5] }, { mods: { shift: true } });
      await D.click({ model: [8.5, 0, 1.5] }, { mods: { shift: true } });
      await D.until(() => ['Room A', 'Room B', 'Upper floor', 'Upper floor 2'].every((z) => sel().includes(z)), 3000, 'the four rooms selected');
      await D.wait(500);
      let n = S.state().undo;
      await D.drag({ text: '90.1-2019 MediumOffice - OpenOffice', within: '#objlib', sel: '.oltpl' }, roof('Upper floor 2'), { hold: 400 });
      await D.until(() => S.state().undo > n, 5000, 'the space use given');
      await D.wait(900);
      await D.type('#objlib [data-ol-q]', 'nonresidential cz 5');
      n = S.state().undo;
      await D.drag({ text: '90.1-2019 Nonresidential CZ 5', within: '#objlib', sel: '.oltpl' }, roof('Upper floor 2'), { hold: 400 });
      await D.until(() => S.state().undo > n, 5000, 'the assembly set given');
      await D.wait(1500);
    },
  },
  {
    n: 4, name: 'Desks for the people expected', caption: 'Desks drawn until the seats meet the people the space use expects',
    async run(D) {
      const S = D.S;
      await D.choose('select.vtype', /Level 1 plan/);
      await D.until(() => S.state().level === 0, 5000, 'the Level 1 plan');
      await D.settle(500);
      await D.click({ text: 'Populate', within: '#objlib', sel: '[data-ol-tab]' });
      const [cx, cy] = S.centre('Room A'), a = [cx - 4.5, cy + 3.5];
      // the desk dragged in: let go, its boundary's first corner
      await D.drag({ text: /^Desk/, within: '#objlib', sel: '[data-ol-pick]' }, { plan: a }, { hold: 300 });
      await D.until(() => S.state().tool === 'furniture', 3000, 'the furniture tool');
      // the far corner drawn out until the seats reach the people expected (the note: "n of m seats")
      const seats = () => { const t = S.notes().find((x) => /of \d+ seats/.test(x)); const m = t && /(\d+) of (\d+) seats/.exec(t); return m ? [Number(m[1]), Number(m[2])] : null; };
      let b = [a[0] + 1.5, a[1] - 1.5];
      await D.to({ plan: b }, { ms: 700 });
      for (let k = 0; k < 40; k++) {
        const s = seats();
        if (s && s[0] >= s[1]) break;
        b = [b[0] + 0.35, b[1] - (k % 3 === 0 ? 0.3 : 0.12)];
        await D.to({ plan: b }, { ms: 160, bend: 0 });
      }
      await D.wait(900);
      const n = S.state().undo;
      await D.click({ plan: b });
      await D.until(() => S.state().undo > n, 3000, 'the desks placed');
      await D.key('Escape');
      await D.wait(1200);
    },
  },
  {
    n: 5, name: 'Save it and keyframe it', caption: 'The layout saved as a configuration, and keyframed',
    async run(D) {
      const S = D.S, occ = () => D.app.occ;
      const [cx, cy] = S.centre('Room A');
      await D.click({ plan: [cx + 4, cy - 4] });
      await D.until(() => S.state().selection.includes('Room A'), 3000, 'Room A selected');
      await D.click('[data-ol-cat=config][data-ol-pick="new:Room A"]');
      await D.until(() => occ().configs?.length, 3000, 'the configuration saved');
      await D.type('#objlib .olbot input[data-ol=name]', 'Workday', { enter: true });
      await D.until(() => occ().configs.some((c) => c.name === 'Workday'), 3000, 'the configuration named');
      await D.wait(400);
      await D.click('#objlib [data-ol-act=key]');
      await D.until(() => occ().keys?.length, 3000, 'the keyframe');
      // the calendar opened beside the date, to stay open
      await D.click('[data-rib=env]');
      await D.click('#kcal-dd summary');
      await D.until(() => D.visible('#kcal [data-kc=mode]'), 2000, 'the calendar');
      await setTo(D, '#kcal [data-kc=mode][data-m=week]');
      await setTo(D, '#kcal [data-kc=tog][data-t=events]');
      await setTo(D, '#kcal [data-kc=tog][data-t=people]', false);
      await D.wait(1200);
    },
  },
  {
    n: 6, name: 'An event in the schedule', caption: 'An open house: an event in the room\'s occupancy schedule',
    async run(D) {
      const S = D.S;
      await D.slide('#day', EVENT);
      await D.wait(500);
      // the most the room can hold: 40 (2 on the schedule)
      await D.type('#info [data-zmaxn=people]', '40', { enter: true });
      await D.until(() => /max 40/.test(S.state().last || ''), 3000, 'the Max set');
      await D.wait(400);
      const card = '#info .schedcard.on';
      await D.click({ text: '+ Event', within: '#info' });
      await D.until(() => D.visible(card)?.textContent.includes('Event'), 3000, 'the event');
      await D.type(`${card} [data-sf=name]`, 'Open house', { enter: true });
      await D.until(() => D.visible(card)?.textContent.includes('Open house'), 3000, 'the event named');
      // the next day too
      await D.click(`${card} [data-sx=pickdates]`);
      const next = `.schedpick [data-pd="${EVENT}"]`; // (0-based: the day after)
      await D.until(() => D.visible(next), 3000, 'the calendar of days');
      await D.click(next);
      await D.click(next);
      await D.until(() => D.visible(card)?.textContent.includes('2 days'), 3000, 'two days');
      // its own profile, raised through the afternoon
      await D.click(`${card} [data-sx=copyprof]`);
      await D.wait(300);
      const raise = async (h, v) => {
        const svg = D.el(`${card} .schedsvg`), ax = (f) => [...svg.querySelectorAll('text.schedax')].find((t) => t.textContent === f).getBoundingClientRect();
        const y = (a, b, s) => a.top + a.height / 2 + (b.top - a.top) * s, lo = ax('1.50'), hi = ax('2.00');
        const bar = svg.querySelector(`rect.schedbar[data-h="${h}"]`).getBoundingClientRect(), x = bar.left + bar.width / 2;
        await D.drag([x, bar.top + 2], [x, y(lo, hi, (v - 1.5) / 0.5)], { ms: 420 }); // (pressed on what is there then: the hover redraws the bars)
      };
      for (const [h, v] of [[12, 1.3], [13, 1.6], [14, 1.8], [15, 1.8], [16, 1.8], [17, 1.4]]) await raise(h, v);
      await D.wait(1800);
    },
  },
  {
    n: 7, name: 'A layout for the event', caption: 'Desks out, meeting tables and a standing crowd in, until the places meet the people expected',
    async run(D) {
      const S = D.S, occ = () => D.app.occ;
      // the desks taken out
      const desks = occ().furniture.find((f) => f.zone === 'Room A');
      await D.click({ plan: [desks.box.c[0] - 1.8, desks.box.c[1] - 0.9] });
      await D.until(() => S.state().selected === `furn:${desks.id}`, 3000, 'the desks selected');
      await D.wait(500);
      await D.key('Delete');
      await D.until(() => !occ().furniture.includes(desks), 3000, 'the desks deleted');
      await D.wait(700);
      // two meeting tables down the left
      let n = S.state().undo;
      await D.drag({ text: /^Meeting table/, within: '#objlib', sel: '[data-ol-pick]' }, { plan: [1.2, 8] }, { hold: 300 });
      await D.until(() => S.state().tool === 'furniture', 3000, 'the furniture tool');
      await D.to({ plan: [4.8, 0.6] }, { ms: 1100 });
      await D.wait(600);
      await D.click({ plan: [4.8, 0.6] });
      await D.until(() => S.state().undo > n, 3000, 'the tables placed');
      await D.key('Escape');
      await D.wait(600);
      // a standing crowd beside them
      n = S.state().undo;
      await D.drag({ text: /^Standing/, within: '#objlib', sel: '[data-ol-pick]' }, { plan: [6, 8] }, { hold: 300 });
      await D.until(() => S.state().tool === 'crowd', 3000, 'the people tool');
      await D.to({ plan: [10.5, 2.8] }, { ms: 1100 });
      await D.wait(400);
      await D.click({ plan: [10.5, 2.8] });
      await D.until(() => S.state().undo > n && /^crowd:/.test(S.state().selected || ''), 3000, 'the crowd placed');
      await D.wait(700);
      // as many as the places still short of the day's most (the Places box: its figure, its "n most today")
      const short = placesShort(), cnt = '#info [data-occ=count]';
      const want = Number(D.el(cnt).value) + Math.ceil(short - 1e-6);
      const r = D.el(cnt).getBoundingClientRect(), y = r.top + r.height / 2, x = r.left + r.width / 2;
      await D.drag([x, y], [x + (want - Number(D.el(cnt).value)) / Number(D.el(cnt).dataset.per || 0.25), y], { ms: 1400 });
      await D.wait(300);
      if (Number(D.el(cnt).value) !== want) await D.type(cnt, String(want), { enter: true });
      await D.until(() => placesShort() < 0.5, 3000, 'the places enough');
      await D.wait(1400);
      // saved as a new configuration of Room A
      await D.key('Escape');
      await D.click({ plan: [10.5, 1.4] });
      await D.until(() => S.state().selected === 'Room A', 3000, 'Room A selected');
      const k = occ().configs.length;
      await D.click('[data-ol-cat=config][data-ol-pick="new:Room A"]');
      await D.until(() => occ().configs.length > k, 3000, 'the configuration saved');
      await D.type('#objlib .olbot input[data-ol=name]', 'Open house', { enter: true });
      await D.until(() => occ().configs.some((c) => c.name === 'Open house'), 3000, 'the configuration named');
      await D.wait(600);
      await D.click('#kcal-dd summary');
      await D.until(() => document.querySelector('#kcal-dd')?.open, 2000, 'the calendar');
      await D.wait(1200);
    },
  },
  {
    n: 8, name: 'Layouts following the program', caption: 'Keyframed to the event: Open house over its two days, Workday again after',
    async run(D) {
      const S = D.S, occ = () => D.app.occ;
      await setTo(D, '#kcal [data-kc=tog][data-t=people]');
      await D.wait(300);
      const n = occ().keys.length;
      await D.click('#kcal .kev rect');
      await D.until(() => D.visible('.kevmenu'), 2000, 'the event menu');
      await D.wait(500);
      await D.click({ text: /Open house$/, within: '.kevmenu', sel: 'button' });
      await D.until(() => occ().keys.length >= n + 2, 3000, 'the event keyframed');
      await D.wait(1200);
      // the hours scrubbed with the wheel over the calendar: back to the evening before, on through the event
      const hr = () => Number(document.querySelector('#day').value) * 24 + Number(document.querySelector('#time, #hour').value) / 60;
      const step = async (d) => D.fire('wheel', ...D.pos, { deltaY: d * 100, deltaMode: 0 });
      await D.to('#kcal svg', { ms: 500 });
      for (let k = 0; k < 60 && hr() > (EVENT - 1) * 24 + 17; k++) { await step(-1); await D.wait(35); }
      await D.wait(700);
      for (let k = 0; k < 120 && hr() < (EVENT + 2) * 24 + 10; k++) { await step(1); await D.wait(D.fast ? 0 : 110); }
      await D.wait(1500);
    },
  },
  {
    n: 9, name: 'Layouts side by side', caption: 'The configurations and when each holds',
    async run(D) {
      await setTo(D, '#kcal [data-kc=mode][data-m=month]');
      await D.wait(800);
      await D.click({ text: /^Open house/, within: '#objlib', sel: '[data-ol-cat=config]' });
      await D.wait(1300);
      await D.click({ text: /^Workday/, within: '#objlib', sel: '[data-ol-cat=config]' });
      await D.wait(1300);
      for (const b of ['#kf-prev', '#kf-prev', '#kf-next']) { await D.click(b); await D.wait(1300); }
    },
  },
  {
    n: 10, name: 'Run EnergyPlus', caption: 'EnergyPlus, run on the model with each keyframe\'s people and lights',
    async run(D) {
      const stale = () => document.querySelector('#stale');
      await D.click('#kcal-dd summary'); // (the calendar put away)
      await D.click('[data-rib=run]');
      await D.wait(600);
      if (!document.querySelector('#run-period option[value=week]:not([disabled])') || document.querySelector('#run-period').value !== 'week') await D.choose('#run-period', /Whole year/);
      await D.click('#run-eplus');
      await D.until(() => !stale().hidden && /Running EnergyPlus/.test(stale().textContent), 5000, 'EnergyPlus to start');
      await D.wait(1500);
      D.cut(true); // (the wait, shortened in the video)
      await D.until(() => stale().hidden || /did not finish/.test(stale().textContent), 600000, 'EnergyPlus to finish');
      D.cut(false);
      if (!stale().hidden) throw new Error(stale().textContent);
      await D.wait(2500);
    },
  },
  {
    n: 11, name: 'The air through a day', caption: 'The room air on the plan, through the event\'s first day',
    async run(D) {
      await D.key('Escape'); // (the zone's pop-up put away)
      await D.click('[data-rib=env]');
      await D.wait(500);
      // the event's first day, at 08:00
      await D.slide('#day', EVENT);
      await D.slide('#hour', 480);
      await D.wait(800);
      // the plan's data: the air's temperature, its fill and its particles on one range
      await D.click({ text: /Display settings/, within: 'main#results', sel: 'summary' });
      const menu = 'details.vlayers[open]';
      await D.until(() => D.visible(menu), 2000, 'the display settings');
      await D.click({ text: 'Show data', within: menu, sel: 'label' });
      await D.until(() => D.visible(`${menu} [data-air=fillLo]`), 3000, 'the data settings');
      // 19 °C is the default's low end already: only the high ends typed over, 23 -> 26
      for (const k of ['fillHi', 'partHi']) { await D.type(`${menu} [data-air=${k}]`, '26', { enter: true }); await D.wait(300); }
      await D.wait(500);
      // another gradient, for the fill and then the particles
      for (const which of ['fill', 'part']) {
        const dd = [...document.querySelectorAll(`${menu} details.rampdd`)].find((d) => d.querySelector(`[data-which=${which}]`));
        if (!dd) continue;
        await D.click(dd.querySelector('summary'));
        await D.until(() => D.visible(`${menu} [data-ramp-pick=spectral][data-which=${which}]`), 2000, 'the gradients');
        await D.wait(400);
        await D.click(`${menu} [data-ramp-pick=spectral][data-which=${which}]`);
        await D.wait(600);
      }
      await D.wait(800);
      await D.click({ text: /Display settings/, within: 'main#results', sel: 'summary' });
      // the day played fast, from 08:00
      await D.click('#play-dd summary');
      await D.until(() => D.visible('#play-speed'), 2000, 'the play settings');
      await D.slide('#play-speed', 1000);
      await D.wait(400);
      await D.click('#play-dd summary');
      await D.wait(1200);
      await D.click('#play');
      await D.until(() => /Pause/.test(document.querySelector('#play').textContent), 3000, 'the day playing');
      await D.to([1300, 760], { ms: 900 }); // (the cursor out of the way)
      await D.until(() => /Play day/.test(document.querySelector('#play').textContent), 300000, 'the day played');
      await D.wait(2000);
    },
  },
  {
    n: 12, name: 'Who is uncomfortable, where', caption: "Clipped at the plan's cut, in 3D: the people tinted by their comfort",
    async run(D) {
      const S = D.S, settings = { text: /Display settings/, within: 'main#results', sel: 'summary' };
      const menu = () => [...document.querySelectorAll('main#results details[open]')].find((d) => /Display settings/.test(d.querySelector('summary')?.textContent));
      // the plan's cut clips the 3D view
      await D.click(settings);
      await D.until(menu, 2000, 'the display settings');
      await D.click({ text: 'Clip in 3D', within: menu(), sel: 'label' });
      await D.wait(500);
      await D.click(settings);
      await D.choose('select.vtype', /Building in 3D/);
      await D.until(() => document.querySelector('select.vtype').value === '3d', 3000, 'the 3D view');
      await D.settle(800);
      // in close on Room A, in the event's afternoon
      await D.slide('#hour', 900);
      await D.wait(600);
      const c = S.centre('Room A');
      await D.click({ model: [c[0] + 3, c[1] - 3, 0] });
      await D.until(() => S.state().selection.includes('Room A'), 3000, 'Room A selected');
      await D.click('#zoom-sel');
      await D.wait(1200);
      await D.key('Escape');
      await D.wait(600);
      // its people by their comfort
      await D.click(settings);
      await D.until(menu, 2000, 'the display settings');
      await D.click({ text: 'Colour by comfort', within: menu(), sel: 'label' });
      await D.wait(500);
      await D.click({ text: 'Comfort signs', within: menu(), sel: 'label' });
      // its range synced to the people now (once their comfort is worked out)
      await D.until(() => { const b = menu()?.querySelector('[data-cf-sync]'); return b && !b.disabled && D.visible(b); }, 5000, 'the comfort range');
      await D.wait(700);
      await D.click(menu().querySelector('[data-cf-sync]'));
      await D.wait(900);
      await D.click(settings);
      // turned about the room, down into it
      await D.drag([1500, 420], [1380, 432], { right: true, ms: 1800 });
      await D.wait(3500);
    },
  },
  {
    n: 13, name: "The designer's change", caption: 'Fewer people at the event: its Max dragged down',
    async run(D) {
      const S = D.S;
      const c = S.centre('Room A');
      await D.click({ model: [c[0] + 3, c[1] - 3, 0] });
      await D.until(() => S.state().selected === 'Room A' && D.visible('#info [data-zmaxn=people]'), 3000, "Room A's pop-up");
      await D.wait(600);
      const box = D.el('#info [data-zmaxn=people]'), per = Number(box.dataset.per || 0.1), r = box.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2, want = 20;
      await D.drag([x, y], [x - (Number(box.value) - want) / per, y], { ms: 1600 });
      await D.wait(300);
      if (Math.abs(Number(D.el('#info [data-zmaxn=people]').value) - want) > 0.05) await D.type('#info [data-zmaxn=people]', String(want), { enter: true });
      await D.until(() => /max 20/.test(S.state().last || ''), 3000, 'the Max lowered');
      await D.wait(1800);
    },
  },
  {
    n: 14, name: 'Run again', caption: 'Run again with fewer people',
    async run(D) {
      const stale = () => document.querySelector('#stale');
      await D.key('Escape');
      await D.until(() => D.visible('#stale #rerun'), 5000, 'the rerun line');
      await D.wait(600);
      await D.click('#stale #rerun');
      await D.until(() => /Running EnergyPlus/.test(stale().textContent), 5000, 'EnergyPlus to start');
      await D.wait(1200);
      D.cut(true);
      await D.until(() => stale().hidden || /did not finish/.test(stale().textContent), 600000, 'EnergyPlus to finish');
      D.cut(false);
      if (!stale().hidden) throw new Error(stale().textContent);
      await D.wait(3000);
      await D.drag([1380, 432], [1480, 432], { right: true, ms: 2200 });
      await D.wait(3000);
    },
  },
];
