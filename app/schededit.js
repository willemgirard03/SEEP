// The occupancy schedule editor (PLAN.md, Occupancy schedule editor, stage 2), in the zone's pop-up and
// the Zones window under a schedule picker (occupancy, lighting or equipment). The words: a schedule is
// what a zone's people, lights or equipment follow (a Schedule:Year); it is made of calendars (the
// cards: when) each giving a profile (the 24 hours of a day: how much). It is edited as the tool's own
// calendars (schedrules.js), written back as EnergyPlus's year, week and day schedules at every change
// (one undo step each):
//  - Calendars as cards, highest first, each named (renamable; a name is suggested from its days) and
//    giving a day profile either on repeat (on the days ticked in its circles, every N weeks, From and
//    To) or as an event (runs of dates). A higher card takes the days it shares with those below; each
//    says on how many days it applies and how many a card above covers. Drag a card by its grip to
//    reorder; the Default card, last, takes every day no card does. New events go to the top, new
//    repeating schedules just under the events.
//  - The chosen card's profile as 24 bars, 0.00-1.00 (occupancy 0.00-2.00: 1 is the zone's Typical,
//    2 its Max, the part above 1 drawn shorter): drag a bar up or down (0.05 steps; 0.01 with Shift)
//    or click it to type; every card and occupancy schedule using the profile follows (Copy gives a
//    card a profile of its own). On the day picked, the hour now is darker with a dot above it. Beside
//    the bars, the people each value gives the zone (lighting and equipment: the watts at the target
//    and as drawn).
//  - Dates are picked on a month calendar that opens from a card (From / to, + Dates): a month at a
//    time (‹ › the months, round the year; Year ‹ › the years), each day tinted by the schedule that takes it. Click the first day; the range then
//    follows the pointer until the last day is clicked (Esc starts again). Its Year ‹ › changes the
//    calendar year (calendarYear), and with it the weekdays every schedule falls on.
// Duplicate copies the occupancy schedule (its schedules too) and gives the copy to the zone; New
// makes one from the profile shown. A constant schedule is one profile; Duplicate turns it into one by
// the hour.
//
// mountScheduleEditor(el, { epjson(), zone, name, now (hour 0-23 picked), day (day of the year picked,
//   0-based), counts() -> { target, measured, unit ('' people, 'W') } or, for occupancy, { people(v),
//   typical, max, top (the highest value, 2) }, or { at(v, axis) (what v gives, as text), head, top },
//   label ('occupancy', 'lighting', 'activity',
//   'equipment': its undo steps' word), commit(fn(tx), what), freeName(types, name), setZoneSchedule(tx,
//   name) }) ; refreshScheduleEditor()
// Profiles with no names of their own (ClimateStudio gives each a random id) are shown by a name
// suggested from the schedule using them (profileLabels); Rename names one.
// Templates are kept: a schedule or profile not made in the tool (from the model, ClimateStudio or a
// library) is not changed. The first edit to a schedule's calendars gives the zone a copy of it ("...
// custom"), and an edit to a profile's bars or name makes a copy of the profile for this schedule; the
// zones still using the template keep it.

import { startWeekday, dayOfYear, dateOfDay } from '../src/model/schedules.js';
import { prototypeProfiles, findPrototypeProfile, addPrototypeProfile } from '../src/model/prototypes.js';
import { YEAR_DAYS, profileLabels, loadProfiles, renameProfile, isOwn, markOwn, applies, winnerOf, coverage, rulesOf, writeRules, runsOf, ruleId, calendarYear, setCalendarYear, isLeap, weekdayKey } from '../src/model/schedrules.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const SHORT = { sunday: 'Sun', monday: 'Mon', tuesday: 'Tue', wednesday: 'Wed', thursday: 'Thu', friday: 'Fri', saturday: 'Sat' };
const PLURAL = { sunday: 'Sundays', monday: 'Mondays', tuesday: 'Tuesdays', wednesday: 'Wednesdays', thursday: 'Thursdays', friday: 'Fridays', saturday: 'Saturdays' };
const LETTER = { sunday: 'S', monday: 'M', tuesday: 'T', wednesday: 'W', thursday: 'T', friday: 'F', saturday: 'S' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const SCHEDULE_TYPES = ['Schedule:Year', 'Schedule:Compact', 'Schedule:Constant', 'Schedule:File'];
const DEF_COLOR = '#CBD3D0', PALETTE = ['#2F6F68', '#C98A2B', '#5B76B0', '#B5586A', '#6F9A3F', '#8A6BB0', '#3E9BB5', '#A0704A'];
const mounted = new Set(); // the editors mounted (a zone's pop-up, the Zones window)
const selOf = new Map(); // schedule name -> { sel: the card last chosen, day: the day it was chosen on } (kept as the pop-up is redrawn on that day; another day: the card in force then)

const hoursOf = (o) => (o ? Array.from({ length: 24 }, (_, h) => Number(o[`hour_${h + 1}`]) || 0) : null);
const dayLabel = (d) => { const [m, dd] = dateOfDay(d); return `${dd} ${MONTHS[m - 1]}`; };
const runLabel = ([a, b]) => (a === b ? dayLabel(a) : `${dayLabel(a)} – ${dayLabel(b)}`);
function daysLabel(ks) {
  const s = new Set(ks);
  if (s.size === 7) return 'every day';
  if (s.size === 5 && !s.has('saturday') && !s.has('sunday')) return 'Mon–Fri';
  if (s.size === 2 && s.has('saturday') && s.has('sunday')) return 'Sat, Sun';
  return WEEKDAYS.filter((k) => s.has(k)).map((k) => SHORT[k]).join(', ') || 'no days';
}
function summary(r) {
  if (!r.repeats) return r.dates?.length ? r.dates.map(runLabel).join(', ') : 'no dates yet';
  const every = Math.max(1, r.every || 1);
  return `${daysLabel(r.days || [])} | ${every === 1 ? 'weekly' : `every ${every} weeks`} | ${r.from === 0 && r.to === YEAR_DAYS - 1 ? 'all year' : `${dayLabel(r.from)} – ${dayLabel(r.to)}`}`;
}
// a schedule's name: its own, else one suggested from its days
function suggested(r) {
  if (!r.repeats) return 'Event';
  const s = new Set(r.days || []), every = Math.max(1, r.every || 1);
  const base = s.size === 7 ? 'Every day' : s.size === 5 && !s.has('saturday') && !s.has('sunday') ? 'Weekdays' : s.size === 2 && s.has('saturday') && s.has('sunday') ? 'Weekends' : s.size === 1 ? PLURAL[[...s][0]] : daysLabel([...s]);
  return every > 1 ? `${base}, every ${every} weeks` : base;
}
const nameOf = (r) => r.name || suggested(r);
// the profiles' colours: the default grey, the others in the order the cards name them
function colours(rs) {
  const m = new Map([[rs.def, DEF_COLOR]]);
  for (const r of rs.rules) if (!m.has(r.profile)) m.set(r.profile, PALETTE[(m.size - 1) % PALETTE.length]);
  return m;
}
// how many other yearly schedules name a day profile
function otherUses(ep, name, prof) {
  return Object.entries(ep['Schedule:Year'] || {}).filter(([n, y]) => n !== name && (y.schedule_weeks || []).some((w) => Object.entries(ep['Schedule:Week:Daily']?.[w.schedule_week_name] || {}).some(([k, v]) => k.endsWith('_schedule_day_name') && v === prof))).length;
}

// What the editor shows: { constant, values } for a constant schedule; else the schedules and the chosen
// card ({ rs, wd0, year, sel: index or -1 for the default, profile, values }); null where unreadable.
function view(st) {
  const ep = st.epjson();
  const c = ep['Schedule:Constant']?.[st.name];
  if (c) return { constant: true, values: new Array(24).fill(c.hourly_value ?? 0), profile: null };
  const rs = rulesOf(ep, st.name);
  if (!rs) return null;
  let sel = rs.rules.findIndex((r) => r.id === st.sel);
  if (st.sel !== 'def' && sel < 0) { const w = winnerOf(rs, st.dayIdx, startWeekday(ep)); sel = w; st.sel = w < 0 ? 'def' : rs.rules[w].id; }
  const profile = sel < 0 ? rs.def : rs.rules[sel].profile, values = hoursOf(ep['Schedule:Day:Hourly']?.[profile]);
  return values ? { rs, wd0: startWeekday(ep), year: calendarYear(ep), sel, profile, values } : null;
}

export function mountScheduleEditor(el, o) {
  // the element's editor before (drawn again), and any no longer on the page, let go
  for (const x of mounted) if (x.el === el || !x.el.isConnected) { x.ro.disconnect(); mounted.delete(x); }
  el.classList.add('schedpop');
  // Duplicate and New: on the bar given (beside the schedule's list), else under the editor
  const dupNew = `<button type="button" class="pbtn" data-sx="dup" title="A copy of this schedule (its calendars too), given to the zone">Duplicate</button><button type="button" class="pbtn" data-sx="new" title="A new schedule from the profile shown, every day alike, given to the zone">New</button>`;
  el.innerHTML = `<div class="schedcards"></div><div class="poprow schedadd"><button type="button" class="pbtn" data-sx="addrule" title="A repeating calendar: a profile on the days ticked, every week (or every few), between two dates. It goes under the events, over the other calendars.">+ Calendar</button><button type="button" class="pbtn" data-sx="addevent" title="An event: a profile on runs of dates, such as holidays or a week-long workshop, starting on the day shown. It goes to the top, over everything.">+ Event</button></div>
    <div class="schedprof"><div class="schedplot"></div><div class="schedread"></div></div><div class="muted schednote"></div>${o.bar ? '' : `<div class="poprow">${dupNew}</div>`}`;
  if (o.bar) o.bar.innerHTML = dupNew;
  const was = selOf.get(o.name), dayIdx = o.day ?? 0;
  const st = { label: 'occupancy', ...o, el, dayIdx, sel: was && was.day === dayIdx ? was.sel : null, drag: null, hover: -1, pw: 0, ph: 0 };
  mounted.add(st);
  // the profile (its bars and reading), kept as the cards are drawn again: under the card chosen
  st.prof = el.querySelector('.schedprof');
  const plot = st.prof.querySelector('.schedplot');
  st.ro = new ResizeObserver(() => { const w = plot.clientWidth, h = plot.clientHeight; if (w !== st.pw || h !== st.ph) { st.pw = w; st.ph = h; render(st); } });
  st.ro.observe(plot);
  st.pw = plot.clientWidth; st.ph = plot.clientHeight;
  render(st);
  el.addEventListener('click', (e) => onClick(st, e));
  o.bar?.addEventListener('click', (e) => onClick(st, e));
  el.addEventListener('change', (e) => onField(st, e));
  // a name box: Tab takes the name suggested
  el.addEventListener('keydown', (e) => { const t = e.target; if (e.key === 'Tab' && t.dataset?.sf === 'name' && !t.value.trim() && t.placeholder) { e.preventDefault(); t.value = t.placeholder; t.dispatchEvent(new Event('change', { bubbles: true })); } });
  el.addEventListener('pointerdown', (e) => { if (!gripDown(st, e)) onDown(st, e); });
  el.addEventListener('pointermove', (e) => onHover(st, e));
  el.addEventListener('pointerleave', () => { if (!st.drag && st.hover >= 0) { st.hover = -1; render(st); } });
  return st;
}
// The editor shown again (after an edit, or the model changed): its schedule may have been renamed away.
export function refreshScheduleEditor() { for (const st of mounted) if (st.el.isConnected) render(st); if (picker) drawPicker(); }

// A change to the schedules: made on a copy, written to the model (one undo step), drawn again.
function change(st, what, fn) {
  const ep = st.epjson(), rs = rulesOf(ep, st.name);
  if (!rs) return;
  // a template: the change is made to a copy, given to this zone; the template stays as it is
  const copy = !isOwn(ep, 'Schedule:Year', st.name), name = copy ? st.freeName(SCHEDULE_TYPES, `${st.name} custom`) : st.name;
  const limits = ep['Schedule:Year']?.[st.name]?.schedule_type_limits_name || 'Fraction';
  remember(st, name); // (the pop-up is drawn again in the commit: the same card open)
  st.commit((tx) => {
    if (copy) { Object.assign(tx.get('Schedule:Year', name, true), { schedule_type_limits_name: limits, schedule_weeks: [] }); markOwn(tx, 'Schedule:Year', name); st.setZoneSchedule(tx, name); }
    fn(rs, tx);
    writeRules(tx, name, rs, st.freeName);
  }, copy ? `${what} (in a copy, ${name})` : what);
  st.name = name;
  remember(st);
  render(st);
}
const remember = (st, name = st.name) => selOf.set(name, { sel: st.sel, day: st.dayIdx });
// A profile to change: its own, or (a template) a copy of it ("... custom") put in its place in this
// schedule's calendars. Within a change; returns the profile to change.
function ownProfile(st, rs, tx, prof, as = null) {
  if (isOwn(tx.epjson, 'Schedule:Day:Hourly', prof)) return prof;
  const n = as || st.freeName(['Schedule:Day:Hourly'], `${profileLabels(tx.epjson).get(prof) || prof} custom`);
  Object.assign(tx.get('Schedule:Day:Hourly', n, true), structuredClone(tx.epjson['Schedule:Day:Hourly'][prof]));
  markOwn(tx, 'Schedule:Day:Hourly', n);
  if (rs.def === prof) rs.def = n;
  for (const r of rs.rules) if (r.profile === prof) r.profile = n;
  return n;
}

// The bars' frame: the left axis, 24 bars filling the width, the people axis at the right
const PAD = 30, TOP = 16, RIGHT = 58;
// The plot's scale: 0 to 1 over the lower part; where values go to top (occupancy: 2, Max) 1 to top over
// the rest, UPPER of the height. hOf: a value's height; vOf: the value at a height.
const UPPER = 0.32;
const hOf = (H, top, v) => { if (top <= 1) return v * H; const H1 = H * (1 - UPPER); return v <= 1 ? v * H1 : H1 + ((v - 1) / (top - 1)) * (H - H1); };
const vOf = (H, top, h) => { if (top <= 1) return h / H; const H1 = H * (1 - UPPER); return h <= H1 ? h / H1 : 1 + ((h - H1) / (H - H1)) * (top - 1); };
const frame = (st) => ({ W: Math.max(6, ((st.pw || 300) - PAD - RIGHT) / 24), H: Math.max(40, (st.ph || 140) - TOP - 16) });
function render(st) {
  const ep = st.epjson(), v = view(st), q = (c) => st.el.querySelector(c), dup = q('[data-sx="dup"]') || st.bar?.querySelector('[data-sx="dup"]');
  if (!v) {
    q('.schedcards').innerHTML = ''; st.prof.querySelector('.schedplot').innerHTML = '';
    q('.schedadd').hidden = true; st.prof.querySelector('.schedread').textContent = '';
    q('.schednote').textContent = 'This schedule is not of a kind the editor reads (a Schedule:Year of hourly day profiles, or a Schedule:Constant). New makes one by the hour.';
    if (dup) dup.hidden = true;
    return;
  }
  if (dup) dup.hidden = false;
  q('.schedadd').hidden = !!v.constant;
  remember(st);
  q('.schedcards').innerHTML = v.constant ? '<span class="muted">Every hour alike (a constant schedule)</span>' : cards(st, v, ep);
  // the profile directly under the card chosen (a constant schedule: under the cards)
  const on = q('.schedcard.on');
  if (on) on.appendChild(st.prof); else q('.schedadd').before(st.prof);
  st.prof.classList.toggle('incard', !!on);
  bars(st, v);
  const notes = [];
  const lab = profileLabels(ep);
  if (!isOwn(ep, v.constant ? 'Schedule:Constant' : 'Schedule:Year', st.name)) notes.push(`${st.name} is a template: an edit gives this zone a copy of it (${st.name} custom), and leaves the template as it is for the zones using it.`);
  else if (v.profile && isOwn(ep, 'Schedule:Day:Hourly', v.profile) && otherUses(ep, st.name, v.profile)) notes.push(`The profile ${lab.get(v.profile) || v.profile} is also used by ${otherUses(ep, st.name, v.profile)} other schedule(s): its bars change them too (Copy gives this calendar its own).`);
  if (v.constant) notes.push('A constant schedule: Duplicate to shape it hour by hour, and day by day.');
  q('.schednote').textContent = notes.join(' ');
}

// The library's profiles of the editor's kind (prototypes.js), by set and building: one chosen is
// brought into the model as a template. Built once a kind.
const libOpts = new Map();
const libraryOptions = (kind) => {
  if (!libOpts.has(kind)) libOpts.set(kind, prototypeProfiles(kind).map(({ group, items }) => `<optgroup label="${esc(group)}">${items.map((x) => `<option value="lib|${esc(x.key)}">${esc(x.label)}</option>`).join('')}</optgroup>`).join(''));
  return libOpts.get(kind);
};
function cards(st, v, ep) {
  // the profiles offered: this schedule's, and those of the other schedules people, lights and equipment follow
  const { rs, wd0, sel } = v, cov = coverage(rs, wd0), col = colours(rs), loads = loadProfiles(ep), profiles = Object.keys(ep['Schedule:Day:Hourly'] || {}).filter((p) => loads.has(p) || p === rs.def || rs.rules.some((r) => r.profile === p));
  // the cards sharing no day with the chosen one, faint
  const share = rs.rules.map((r, i) => sel < 0 || i === sel || Array.from({ length: YEAR_DAYS }, (_, d) => d).some((d) => applies(r, d, wd0) && applies(rs.rules[sel], d, wd0)));
  const own = new Set([rs.def, ...rs.rules.map((r) => r.profile)]);
  const lab = profileLabels(ep), L = (p) => lab.get(p) || p;
  const pick = (cur) => (st.renaming ? `<span class="sclabel">Profile</span><input class="popname scnamein" data-sf="pname" value="${esc(L(cur))}" title="The profile's new name (Enter keeps it, Esc leaves it as it was). A template is not renamed: a copy of it is made with this name, for this schedule.">` : `<span class="sclabel">Profile</span><select class="popsel" data-sf="profile" title="The day profile this calendar gives its days">${[['This schedule', profiles.filter((p) => own.has(p))], ['Profiles of other schedules', profiles.filter((p) => !own.has(p))]].filter(([, l]) => l.length).map(([g, l]) => `<optgroup label="${g}">${l.map((p) => `<option value="${esc(p)}"${p === cur ? ' selected' : ''}>${esc(L(p))}</option>`).join('')}</optgroup>`).join('')}${libraryOptions(st.label)}</select><button type="button" class="pbtn" data-sx="copyprof" title="A copy of this profile for this calendar alone, to change apart">Copy</button><button type="button" class="pbtn" data-sx="renameprof" title="Name this profile${isOwn(ep, 'Schedule:Day:Hourly', cur) ? '' : ' (a template: a copy is made with the name, for this schedule)'}">Rename</button>`);
  const nameBox = (name, hint) => `<div class="scrow"><span class="sclabel">Name</span><input class="popname scnamein" data-sf="name" value="${esc(name || '')}" placeholder="${esc(hint)}" title="Its name (empty: the one suggested; Tab takes it)"></div>`;
  const out = rs.rules.map((r, i) => {
    const on = i === sel, c = cov[i];
    const status = !r.repeats && !r.dates?.length ? '' : c.wins === 0 ? '<span class="warn">never applies</span>' : `${c.wins} day${c.wins === 1 ? '' : 's'}${c.applies > c.wins ? ` | covered on ${c.applies - c.wins}` : ''}`;
    let g = `<div class="schedcard${on ? ' on' : ''}${share[i] ? '' : ' dim'}" data-rule="${esc(r.id)}"><div class="scrow scmain"><span class="scgrip" data-grip title="Drag to reorder: a calendar higher up takes the days it shares with those below">⠿</span><i class="scsw" style="background:${col.get(r.profile)}" title="${esc(L(r.profile))}"></i><b class="scname">${esc(nameOf(r))}</b><span class="scsum">${r.repeats ? '' : 'Event | '}${esc(summary(r))}</span><span class="scstat">${status}</span><button type="button" class="scx" data-sx="del" title="Delete this calendar">×</button></div>`;
    if (on) {
      g += nameBox(r.name, suggested(r)) + `<div class="scrow scprof">${pick(r.profile)}</div>`;
      g += `<div class="scrow"><label class="chk" title="On: on the days ticked, every week or every few, between From and To. Off: an event, on runs of dates."><input type="checkbox" data-sf="repeats"${r.repeats ? ' checked' : ''}> Repeats</label>`;
      if (r.repeats) {
        g += `<span class="sccircles">${WEEKDAYS.map((k) => `<button type="button" class="sccircle" data-sx="dayc" data-k="${k}" aria-pressed="${(r.days || []).includes(k)}" title="${SHORT[k]}">${LETTER[k]}</button>`).join('')}</span>`
          + `<span class="scevery">every <input class="popnum short" data-sf="every" value="${Math.max(1, r.every || 1)}" title="Every how many weeks: 1 every week, 2 every other week (counted from the week of its From date)"> week${(r.every || 1) > 1 ? 's' : ''}</span></div>`
          + `<div class="scrow"><span class="sclabel">From</span><button type="button" class="scpick" data-sx="pickrange" title="Pick its first and last days on a calendar">${dayLabel(r.from)}</button><span>to</span><button type="button" class="scpick" data-sx="pickrange" title="Pick its first and last days on a calendar">${dayLabel(r.to)}</button>${r.to < r.from ? '<span class="muted">(across the new year)</span>' : ''}</div>`;
      } else {
        g += `</div><div class="scrow">${(r.dates || []).map((run, k) => `<span class="scchip">${esc(runLabel(run))}<button type="button" data-sx="rmrun" data-i="${k}" title="Take these days off">×</button></span>`).join('')}<button type="button" class="scpick" data-sx="pickdates" title="Add a run of days on a calendar: its first day, then its last (the same day twice for one day)">+ Dates</button></div>`;
      }
    }
    return g + '</div>';
  });
  const dWins = Array.from({ length: YEAR_DAYS }, (_, d) => d).filter((d) => winnerOf(rs, d, wd0) < 0).length;
  out.push(`<div class="schedcard def${sel < 0 ? ' on' : ''}" data-rule="def"><div class="scrow scmain"><span class="scgrip off"></span><i class="scsw" style="background:${DEF_COLOR}" title="${esc(L(rs.def))}"></i><b class="scname">${esc(rs.defName || 'Default')}</b><span class="scsum tipped" title="The profile on every day no calendar above takes">every other day</span><span class="scstat">${dWins} day${dWins === 1 ? '' : 's'}</span></div>${sel < 0 ? nameBox(rs.defName, 'Default') + `<div class="scrow scprof">${pick(rs.def)}</div>` : ''}</div>`);
  return out.join('');
}

function bars(st, v) {
  const q = (c) => st.el.querySelector(c), vals = st.drag?.values || v.values, cnt = st.counts(), { target, measured, unit = '' } = cnt, top = cnt.top || 1, ppl = cnt.people;
  const n = (x) => `${Math.round(x)}${unit ? ` ${unit}` : ''}`;
  // the hour now shown where the chosen card takes the day picked (a constant schedule's only profile)
  const nowHere = st.now >= 0 && st.now < 24 && (v.constant || winnerOf(v.rs, st.dayIdx, v.wd0) === v.sel) ? st.now : -1;
  const { W, H } = frame(st), w = 24 * W + PAD + RIGHT, h = H + TOP + 16;
  let g = '';
  for (const f of top > 1 ? [0, 0.25, 0.5, 0.75, 1, 1.5, 2] : [0, 0.25, 0.5, 0.75, 1]) {
    const y = TOP + H - hOf(H, top, f);
    g += `<line x1="${PAD}" x2="${PAD + 24 * W}" y1="${y}" y2="${y}" class="schedgrid${f === 1 && top > 1 ? ' strong' : ''}"/><text x="${PAD - 4}" y="${y + 3}" text-anchor="end" class="schedax">${f.toFixed(2)}</text>`;
    const r = cnt.at ? cnt.at(f, true) : ppl ? (ppl(f) == null ? '' : `${Math.round(ppl(f))}${f === 1 ? ' typical' : f === top ? ' max' : ''}`) : [target != null ? Math.round(f * target) : null, measured ? Math.round(f * measured) : null].filter((x) => x !== null).join(' | ');
    if (r) g += `<text x="${PAD + 24 * W + 4}" y="${y + 3}" class="schedax">${r}</text>`;
  }
  vals.forEach((val, i) => {
    const x = PAD + i * W + 1.5, bw = Math.max(1, W - 3), bh = Math.max(1, hOf(H, top, val)), y = TOP + H - bh, now = i === nowHere;
    g += `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" class="schedbar${i === st.hover ? ' on' : ''}${now ? ' now' : ''}" data-h="${i}"/>`;
    if (now) g += `<circle cx="${x + bw / 2}" cy="${y - 5}" r="2.6" class="schednow"/>`;
    g += `<rect x="${x - 1.5}" y="${TOP}" width="${W}" height="${H}" fill="transparent" data-h="${i}" style="cursor:ns-resize"/>`;
    if (W >= 17 || i === st.hover) g += `<text x="${x + bw / 2}" y="${y - (now ? 10 : 3)}" text-anchor="middle" class="schedval" data-hv="${i}">${val.toFixed(2).replace(/^0/, '')}</text>`;
    if (i % 3 === 0) g += `<text x="${x}" y="${TOP + H + 11}" class="schedax">${i}</text>`;
  });
  st.prof.querySelector('.schedplot').innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="schedsvg"><title>${esc(v.profile ? `${profileLabels(st.epjson()).get(v.profile) || v.profile}: d` : 'D')}rag a bar up or down (Shift: 0.01 steps), or click it to type</title>${g}<text x="${PAD + 24 * W + 4}" y="${TOP - 5}" class="schedax" font-weight="600">${cnt.at ? cnt.head || '' : ppl ? 'people' : [target != null ? 'target' : null, measured ? 'measured' : null].filter(Boolean).join(' | ')}</text></svg>`;
  const at = st.hover >= 0 ? st.hover : nowHere, av = at >= 0 ? vals[at] : null;
  const said = cnt.at ? (av === null ? '' : ` | ${cnt.at(av, false)}`) : ppl ? (ppl(av ?? 0) == null ? '' : ` | ${Math.round(ppl(av))} ${Math.round(ppl(av)) === 1 ? 'person' : 'people'} (typical ${Math.round(cnt.typical)}${cnt.max != null ? `, max ${Math.round(cnt.max)}` : ''})`) : `${target != null ? ` | ${n(av * target)} of ${n(target)} at the target` : ''}${measured ? ` | ${n(av * measured)} of ${n(measured)} measured` : ''}`;
  st.prof.querySelector('.schedread').textContent = av === null ? '' : `${at === nowHere && st.hover < 0 ? 'Now ' : ''}${String(at).padStart(2, '0')}:00–${String(at + 1).padStart(2, '0')}:00 | ${av.toFixed(2)}${said}`;
}

// ----- the month calendar: a pop-up from a card, to pick a first and a last day -----
let picker = null; // { el, name, st, id, mode: 'range' | 'event', start, hover, month (0-11: the one shown) }
function closePicker() {
  if (!picker) return;
  picker.el.remove();
  removeEventListener('keydown', picker.key, true); removeEventListener('pointerdown', picker.out, true);
  picker = null;
}
const liveSt = () => [...mounted].find((x) => x.name === picker.name && x.el.isConnected) || picker.st;
function openPicker(st, id, mode, anchor) {
  closePicker();
  const v = view(st);
  const r = v && !v.constant && v.rs.rules.find((x) => x.id === id);
  if (!r) return;
  const first = mode === 'range' ? r.from : (r.dates?.[r.dates.length - 1]?.[0] ?? st.dayIdx);
  const el = document.createElement('div');
  el.className = 'lvpop schedpick';
  document.body.appendChild(el);
  picker = { el, st, name: st.name, id, mode, start: null, hover: null, month: dateOfDay(first)[0] - 1 };
  // Esc: a range begun is let go, else the calendar closes; a press outside it closes it
  picker.key = (e) => { if (e.key !== 'Escape') return; e.stopImmediatePropagation(); if (picker.start !== null) { picker.start = null; drawPicker(); } else closePicker(); };
  picker.out = (e) => { if (!el.contains(e.target) && !anchor.contains(e.target)) closePicker(); };
  addEventListener('keydown', picker.key, true); addEventListener('pointerdown', picker.out, true);
  el.addEventListener('click', onPick);
  el.addEventListener('pointermove', (e) => {
    if (picker?.start === null) return;
    const c = e.target.closest?.('[data-pd]'), d = c ? Number(c.dataset.pd) : picker.hover;
    if (d !== picker.hover) { picker.hover = d; drawPicker(); }
  });
  drawPicker();
  const a = anchor.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  Object.assign(el.style, { left: `${Math.max(8, Math.min(innerWidth - w - 8, a.left))}px`, top: `${a.bottom + 6 + h > innerHeight - 8 ? Math.max(8, a.top - h - 6) : a.bottom + 6}px` });
}
function drawPicker() {
  const st = liveSt(), v = view(st);
  const r = v && !v.constant && v.rs.rules.find((x) => x.id === picker.id);
  if (!r) { closePicker(); return; }
  const col = colours(v.rs), { start, hover, mode } = picker;
  const lo = start === null ? null : Math.min(start, hover ?? start), hi = start === null ? null : Math.max(start, hover ?? start);
  const mine = (d) => (r.repeats ? (r.from <= r.to ? d >= r.from && d <= r.to : d >= r.from || d <= r.to) : (r.dates || []).some(([a, b]) => d >= a && d <= b));
  const month = (m) => {
    const d0 = dayOfYear(m + 1, 1), lead = (v.wd0 + d0) % 7;
    let g = `<div class="spmonth"><div class="spgrid">${WEEKDAYS.map((k) => `<span class="spwd">${LETTER[k]}</span>`).join('')}${'<span></span>'.repeat(lead)}`;
    for (let i = 0; i < MONTH_DAYS[m]; i++) {
      const d = d0 + i, w = winnerOf(v.rs, d, v.wd0), who = w < 0 ? v.rs.defName || 'Default' : nameOf(v.rs.rules[w]), prof = w < 0 ? v.rs.def : v.rs.rules[w].profile;
      const cls = [lo !== null && d >= lo && d <= hi ? 'pick' : '', lo !== null && (d === lo || d === hi) ? 'end' : '', start === null && mine(d) ? 'mine' : '', d === st.dayIdx ? 'today' : ''].filter(Boolean).join(' ');
      g += `<button type="button" class="spday ${cls}" data-pd="${d}" style="--c:${col.get(prof)}" title="${dayLabel(d)} (${SHORT[weekdayKey(d, v.wd0)]}): ${esc(who)}${d === st.dayIdx ? ' | the day picked' : ''}">${i + 1}</button>`;
    }
    return `${g}</div></div>`;
  };
  const how = start === null ? `Click the ${mode === 'range' ? 'first day' : 'first day of the run'}` : `${dayLabel(start)}: now click the last day (Esc starts again)`;
  picker.el.innerHTML = `<div class="sphd"><b class="spttl">${esc(nameOf(r))}</b><button type="button" class="popx" data-pk="close" title="Close (Esc)">×</button></div>`
    + `<div class="spnav"><button type="button" class="minibtn" data-pk="mprev" title="The month before">‹</button><b>${MONTH_NAMES[picker.month]}</b><button type="button" class="minibtn" data-pk="mnext" title="The month after">›</button>`
    + `<span class="spyear tipped" title="The calendar year the schedules are set out on: its weekdays are written into the model's run period, so EnergyPlus counts them alike. Changing it moves every calendar's weekdays (events stay on their dates).">Year <button type="button" class="minibtn" data-pk="yprev">‹</button><b>${v.year}</b><button type="button" class="minibtn" data-pk="ynext">›</button></span>`
    + `</div><div class="spmonths">${month(picker.month)}</div><div class="sphint muted">${esc(how)}${isLeap(v.year) ? ` | EnergyPlus's year has no 29 February, so from March each date falls a weekday earlier than on the ${v.year} calendar` : ''}</div>`;
}
function onPick(e) {
  const b = e.target.closest('[data-pk], [data-pd]');
  if (!b || !picker) return;
  const st = liveSt(), act = b.dataset.pk;
  if (act === 'close') { closePicker(); return; }
  if (act === 'mprev' || act === 'mnext') { picker.month = (picker.month + (act === 'mprev' ? 11 : 1)) % 12; drawPicker(); return; }
  if (act === 'yprev' || act === 'ynext') {
    const y = calendarYear(st.epjson()) + (act === 'yprev' ? -1 : 1);
    st.commit((tx) => setCalendarYear(tx, y, st.freeName), `calendar year ${y}`);
    drawPicker();
    return;
  }
  const d = Number(b.dataset.pd);
  if (picker.start === null) { picker.start = d; picker.hover = d; drawPicker(); return; }
  // the last day: the range set (a repeating schedule), or the run added (an event)
  const lo = Math.min(picker.start, d), hi = Math.max(picker.start, d), { id, mode } = picker;
  closePicker();
  if (mode === 'range') change(st, `${st.label} calendar ${dayLabel(lo)} – ${dayLabel(hi)}`, (rs) => { const r = rs.rules.find((x) => x.id === id); r.from = lo; r.to = hi; });
  else change(st, `event ${runLabel([lo, hi])} added`, (rs) => {
    const r = rs.rules.find((x) => x.id === id), days = (r.dates || []).flatMap(([a, c]) => Array.from({ length: c - a + 1 }, (_, i) => a + i));
    for (let x = lo; x <= hi; x++) days.push(x);
    r.dates = runsOf(days);
  });
}

// a card's grip pressed: dragged up or down among the cards (the default stays last)
function gripDown(st, e) {
  const grip = e.target.closest?.('[data-grip]');
  if (!grip || e.button !== 0) return false;
  e.preventDefault(); e.stopPropagation();
  const card = grip.closest('.schedcard'), id = card.dataset.rule, list = [...st.el.querySelectorAll('.schedcard:not(.def)')];
  let to = list.indexOf(card);
  const from = to;
  card.classList.add('moving');
  const move = (m) => {
    to = list.filter((c) => c !== card && m.clientY > c.getBoundingClientRect().top + c.getBoundingClientRect().height / 2).length;
    for (const c of list) c.classList.remove('dropabove', 'dropbelow');
    const others = list.filter((c) => c !== card);
    if (others[to]) others[to].classList.add('dropabove'); else others[others.length - 1]?.classList.add('dropbelow');
  };
  const up = () => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up);
    card.classList.remove('moving');
    for (const c of list) c.classList.remove('dropabove', 'dropbelow');
    if (to === from) return;
    change(st, `${st.label} calendars reordered`, (rs) => { const i = rs.rules.findIndex((r) => r.id === id); const [r] = rs.rules.splice(i, 1); rs.rules.splice(to, 0, r); });
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up);
  return true;
}

// a field of the chosen card changed
function onField(st, e) {
  const f = e.target.dataset?.sf;
  if (!f) return;
  const v = view(st);
  if (!v || v.constant) return;
  const id = v.sel >= 0 ? v.rs.rules[v.sel].id : 'def', t = e.target;
  const of = (rs) => (id === 'def' ? null : rs.rules.find((r) => r.id === id));
  if (f === 'name') {
    const n = t.value.trim();
    change(st, n ? `${st.label} calendar named ${n}` : `${st.label} calendar name cleared`, (rs) => { if (id === 'def') { if (n) rs.defName = n; else delete rs.defName; } else if (n) of(rs).name = n; else delete of(rs).name; });
  }
  if (f === 'pname') {
    st.renaming = false;
    const n = t.value.trim(), from = v.profile;
    if (!n || n === from || n === profileLabels(st.epjson()).get(from)) { render(st); return; }
    // its own renamed everywhere; a template kept, a copy made with the name
    change(st, `${st.label} profile named ${n}`, (rs, tx) => {
      if (isOwn(tx.epjson, 'Schedule:Day:Hourly', from)) { const to = renameProfile(tx, from, n); if (rs.def === from) rs.def = to; for (const r of rs.rules) if (r.profile === from) r.profile = to; } else ownProfile(st, rs, tx, from, st.freeName(['Schedule:Day:Hourly'], n));
    });
    return;
  }
  if (f === 'profile') {
    const lib = t.value.startsWith('lib|') ? findPrototypeProfile(t.value.slice(4)) : null;
    if (t.value.startsWith('lib|') && !lib) { render(st); return; }
    change(st, `${st.label} profile ${lib ? `${lib.s.building} ${lib.s.name}` : t.value}`, (rs, tx) => {
      const p = lib ? addPrototypeProfile(tx, lib.s, lib.i, st.freeName) : t.value;
      if (id === 'def') rs.def = p; else of(rs).profile = p;
    });
  }
  if (f === 'repeats') change(st, t.checked ? `${st.label} calendar repeats` : `${st.label} calendar made an event`, (rs) => {
    const r = of(rs);
    r.repeats = t.checked;
    if (r.repeats) { r.days ||= ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']; r.every ||= 1; r.from ??= 0; r.to ??= YEAR_DAYS - 1; } else r.dates ||= [];
  });
  if (f === 'every') { const n = Math.round(Number(t.value)); if (!(n >= 1 && n <= 52)) { render(st); return; } change(st, `${st.label} calendar every ${n} weeks`, (rs) => { of(rs).every = n; }); }
}

function barAt(st, e) { const t = e.target.closest?.('[data-h]'); return t ? Number(t.dataset.h) : -1; }
function valueAt(st, e) {
  const svg = st.el.querySelector('.schedsvg'), r = svg.getBoundingClientRect(), y = e.clientY - r.top, { H } = frame(st);
  const top = st.counts().top || 1, v = Math.max(0, Math.min(top, vOf(H, top, TOP + H - y))), step = e.shiftKey ? 0.01 : 0.05;
  return Math.round(v / step) * step;
}
function onHover(st, e) {
  if (st.drag) return;
  const i = e.target.closest?.('.schedplot') ? barAt(st, e) : -1;
  if (i !== st.hover) { st.hover = i; const v = view(st); if (v) bars(st, v); }
}
// a bar pressed: dragged, its hour set as it goes (one edit on letting go); clicked, its value typed
function onDown(st, e) {
  const i = barAt(st, e);
  if (i < 0 || e.button !== 0) return;
  const p = view(st);
  if (!p) return;
  e.preventDefault(); e.stopPropagation();
  const y0 = e.clientY;
  st.drag = { i, values: [...p.values], moved: false };
  const move = (m) => {
    if (!st.drag.moved && Math.abs(m.clientY - y0) < 3) return;
    st.drag.moved = true;
    st.drag.values[i] = Number(valueAt(st, m).toFixed(2));
    st.hover = i; bars(st, p);
  };
  const up = () => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up);
    const d = st.drag; st.drag = null;
    if (d.moved) setHour(st, p, i, d.values[i]);
    else typeHour(st, p, i);
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up);
}
function typeHour(st, p, i) {
  const t = st.el.querySelector(`[data-hv="${i}"]`), r = (t || st.el).getBoundingClientRect();
  const box = document.createElement('input');
  box.className = 'floatedit';
  box.placeholder = `${String(i).padStart(2, '0')}:00, now ${p.values[i].toFixed(2)}`;
  Object.assign(box.style, { position: 'fixed', left: `${r.left - 20}px`, top: `${r.top - 26}px`, zIndex: 60, width: '120px' });
  document.body.appendChild(box);
  box.focus();
  const done = (keep) => { const v = Number(box.value.replace(',', '.')); box.remove(); if (keep && box.value.trim() && Number.isFinite(v)) setHour(st, p, i, Math.max(0, Math.min(st.counts().top || 1, v))); };
  box.addEventListener('keydown', (k) => { if (k.key === 'Enter') done(true); if (k.key === 'Escape') { k.stopPropagation(); done(false); } });
  box.addEventListener('blur', () => done(true));
}
// one hour of a day profile set (a constant schedule's every hour), one undo step
function setHour(st, p, i, v) {
  const what = `${st.label} ${String(i).padStart(2, '0')}:00 set to ${v.toFixed(2)}`;
  if (p.profile) { change(st, what, (rs, tx) => { tx.get('Schedule:Day:Hourly', ownProfile(st, rs, tx, p.profile))[`hour_${i + 1}`] = v; }); return; }
  // a constant schedule: its own changed, a template copied for this zone
  const ep = st.epjson(), copy = !isOwn(ep, 'Schedule:Constant', st.name), name = copy ? st.freeName(SCHEDULE_TYPES, `${st.name} custom`) : st.name;
  st.commit((tx) => {
    if (copy) { Object.assign(tx.get('Schedule:Constant', name, true), structuredClone(ep['Schedule:Constant'][st.name])); markOwn(tx, 'Schedule:Constant', name); st.setZoneSchedule(tx, name); }
    tx.get('Schedule:Constant', name).hourly_value = v;
  }, `${st.label} set to ${v.toFixed(2)}`);
  st.name = name;
  render(st);
}
function onClick(st, e) {
  const b = e.target.closest('[data-sx]');
  // a card's line clicked: it is chosen
  if (!b) {
    const c = e.target.closest('.schedcard');
    if (c && !e.target.closest('input, select, label') && c.dataset.rule !== st.sel) { st.sel = c.dataset.rule; render(st); }
    return;
  }
  const act = b.dataset.sx, ep = st.epjson(), v = view(st);
  const id = v && !v.constant ? (v.sel >= 0 ? v.rs.rules[v.sel].id : 'def') : null, of = (rs) => rs.rules.find((r) => r.id === id);
  if (act === 'del') { const cid = b.closest('.schedcard').dataset.rule; change(st, `${st.label} calendar deleted`, (rs) => { rs.rules = rs.rules.filter((r) => r.id !== cid); }); return; }
  if (act === 'dayc' && id && id !== 'def') { const k = b.dataset.k; change(st, `${st.label} calendar ${SHORT[k]}`, (rs) => { const r = of(rs), s = new Set(r.days || []); if (s.has(k)) s.delete(k); else s.add(k); r.days = WEEKDAYS.filter((x) => s.has(x)); }); return; }
  if (act === 'pickrange' && id && id !== 'def') { openPicker(st, id, 'range', b); return; }
  if (act === 'pickdates' && id && id !== 'def') { openPicker(st, id, 'event', b); return; }
  if (act === 'rmrun' && id) { const k = Number(b.dataset.i); change(st, 'event dates taken off', (rs) => { of(rs).dates = (of(rs).dates || []).filter((_, i) => i !== k); }); return; }
  if (act === 'renameprof' && v?.profile) {
    st.renaming = true; render(st);
    const box = st.el.querySelector('[data-sf="pname"]');
    box?.focus(); box?.select();
    box?.addEventListener('keydown', (k) => { if (k.key === 'Enter') box.blur(); if (k.key === 'Escape') { k.stopPropagation(); st.renaming = false; render(st); } });
    return;
  }
  if (act === 'copyprof' && v?.profile) {
    const n = st.freeName(['Schedule:Day:Hourly'], `${profileLabels(ep).get(v.profile) || v.profile} copy`);
    change(st, `${st.label} profile copied as ${n}`, (rs, tx) => { Object.assign(tx.get('Schedule:Day:Hourly', n, true), structuredClone(ep['Schedule:Day:Hourly'][v.profile])); markOwn(tx, 'Schedule:Day:Hourly', n); if (id === 'def') rs.def = n; else of(rs).profile = n; });
    return;
  }
  if ((act === 'addrule' || act === 'addevent') && v && !v.constant) {
    const r = act === 'addrule'
      ? { id: ruleId(), profile: v.profile, repeats: true, days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], every: 1, from: 0, to: YEAR_DAYS - 1 }
      : { id: ruleId(), profile: v.profile, repeats: false, dates: [[st.dayIdx, st.dayIdx]] }; // (an event: on the day shown, to start)
    st.sel = r.id;
    change(st, act === 'addrule' ? `${st.label} calendar added` : `${st.label} event added`, (rs) => { const at = act === 'addevent' ? 0 : rs.rules.filter((x) => !x.repeats).length; rs.rules.splice(at, 0, r); });
    return;
  }
  const limits = ep['Schedule:Year']?.[st.name]?.schedule_type_limits_name || ep['Schedule:Constant']?.[st.name]?.schedule_type_limits_name || 'Fraction';
  if (act === 'dup' && v) {
    // the occupancy schedule copied with its schedules (a constant one: by the hour, every day alike), given to the zone
    const name = st.freeName(SCHEDULE_TYPES, `${st.name} copy`);
    st.sel = null; remember(st, name);
    st.commit((tx) => {
      if (v.constant) {
        const day = st.freeName(['Schedule:Day:Hourly'], `${name} day`);
        Object.assign(tx.get('Schedule:Day:Hourly', day, true), { schedule_type_limits_name: limits, ...Object.fromEntries(v.values.map((x, h) => [`hour_${h + 1}`, x])) });
        Object.assign(tx.get('Schedule:Year', name, true), { schedule_type_limits_name: limits, schedule_weeks: [] });
        markOwn(tx, 'Schedule:Day:Hourly', day);
        writeRules(tx, name, { def: day, rules: [] }, st.freeName);
      } else {
        Object.assign(tx.get('Schedule:Year', name, true), { schedule_type_limits_name: limits, schedule_weeks: [] });
        writeRules(tx, name, { ...structuredClone(v.rs), rules: v.rs.rules.map((r) => ({ ...structuredClone(r), id: ruleId() })) }, st.freeName);
      }
      markOwn(tx, 'Schedule:Year', name);
      st.setZoneSchedule(tx, name);
    }, `${st.label} schedule duplicated as ${name}`);
    st.name = name; st.sel = null; render(st);
  }
  if (act === 'new') {
    const name = st.freeName(SCHEDULE_TYPES, 'Occupancy'), vals = v?.values || new Array(24).fill(0);
    st.sel = 'def'; remember(st, name);
    st.commit((tx) => {
      const day = st.freeName(['Schedule:Day:Hourly'], `${name} day`);
      Object.assign(tx.get('Schedule:Day:Hourly', day, true), { schedule_type_limits_name: limits, ...Object.fromEntries(vals.map((x, h) => [`hour_${h + 1}`, x])) });
      Object.assign(tx.get('Schedule:Year', name, true), { schedule_type_limits_name: limits, schedule_weeks: [] });
      markOwn(tx, 'Schedule:Day:Hourly', day); markOwn(tx, 'Schedule:Year', name);
      writeRules(tx, name, { def: day, rules: [] }, st.freeName);
      st.setZoneSchedule(tx, name);
    }, `new ${st.label} schedule ${name}`);
    st.name = name; st.sel = 'def'; render(st);
  }
}
