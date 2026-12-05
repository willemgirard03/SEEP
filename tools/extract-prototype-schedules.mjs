// The occupancy, lighting and equipment schedules of two sets of DOE building models, read from the
// example files EnergyPlus ships with, and written as src/model/prototype-schedules.js:
//  - the ASHRAE 90.1-2019 prototype buildings (developed by PNNL): ASHRAE901_<building>_STD2019_Denver.idf;
//  - the DOE commercial reference buildings, new construction, 2004 (developed by NREL, PNNL and LBNL):
//    RefBldg<building>New2004_Chicago.idf.
// For each: each schedule's date periods, the day profile each day type
// uses in each, and the profiles as 24 hourly fractions (an hour's mean where a step falls inside it).
//
//   node tools/extract-prototype-schedules.mjs "<EnergyPlus folder>/ExampleFiles"
//
// Only the schedules the files' People, Lights and ElectricEquipment objects name are kept. EnergyPlus's
// licence asks that its copyright notice go with what is redistributed: it is written at the head of
// the module.

import fs from 'node:fs';
import path from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('usage: node tools/extract-prototype-schedules.mjs <ExampleFiles folder>'); process.exit(1); }
const licence = fs.readFileSync(path.join(dir, '..', 'LICENSE.txt'), 'utf8').split(/\r?\n/).filter(Boolean)[0];

// an IDF's objects: [type, ...fields], comments dropped
const objectsOf = (text) => text.replace(/!.*$/gm, '').split(';').map((o) => o.split(',').map((f) => f.trim())).filter((o) => o[0]).map((o) => [o[0].replace(/^\s+/, ''), ...o.slice(1)]);
const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], DAYS = ['sunday', ...WEEKDAYS, 'saturday'];
const KEYS = [...DAYS, 'holiday'];
// a Schedule:Compact's fields read as periods: [{ to: [month, day], days: { key: [24] } }]
function compact(fields) {
  const periods = [];
  let cur = null, keys = [], minutes = null, from = 0;
  const flush = () => { if (minutes) { const h = Array.from({ length: 24 }, (_, i) => +(minutes.slice(i * 60, i * 60 + 60).reduce((a, b) => a + b, 0) / 60).toFixed(4)); for (const k of keys) cur.days[k] = h; } minutes = null; };
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i], low = f.toLowerCase();
    if (low.startsWith('through:')) { flush(); const [m, d] = f.slice(8).trim().split('/').map(Number); cur = { to: [m, d], days: {} }; periods.push(cur); }
    else if (low.startsWith('for:')) {
      flush();
      const words = low.slice(4).trim().split(/\s+/), set = new Set();
      for (const w of words) {
        if (w === 'weekdays') WEEKDAYS.forEach((k) => set.add(k));
        else if (w === 'weekends') ['saturday', 'sunday'].forEach((k) => set.add(k));
        else if (w === 'holidays' || w === 'holiday') set.add('holiday');
        else if (w === 'alldays') KEYS.forEach((k) => set.add(k));
        else if (w === 'allotherdays') KEYS.filter((k) => !cur.days[k]).forEach((k) => set.add(k));
        else if (KEYS.includes(w)) set.add(w);
      }
      keys = [...set].filter((k) => !cur.days[k]);
      minutes = new Array(1440).fill(0); from = 0;
    } else if (low.startsWith('until:')) {
      const [hh, mm] = f.slice(6).trim().split(':').map(Number), to = Math.min(1440, hh * 60 + mm), v = Number(fields[++i]);
      for (let m = from; m < to; m++) minutes[m] = v;
      from = to;
    }
  }
  flush();
  return periods;
}

const SETS = [['ashrae2019', /^ASHRAE901_(.+)_STD2019_Denver\.idf$/], ['doe2004', /^RefBldg(.+)New2004_Chicago\.idf$/]];
const out = [];
for (const [set, re] of SETS) for (const f of fs.readdirSync(dir).filter((x) => re.test(x)).sort()) {
  const building = re.exec(f)[1];
  const objs = objectsOf(fs.readFileSync(path.join(dir, f), 'utf8'));
  const named = new Map();
  for (const [type, kind] of [['People', 'occupancy'], ['Lights', 'lighting'], ['ElectricEquipment', 'equipment']]) {
    for (const o of objs.filter((x) => x[0].toLowerCase() === type.toLowerCase())) { const n = o[3]; if (n && !named.has(n.toLowerCase())) named.set(n.toLowerCase(), kind); }
  }
  for (const o of objs.filter((x) => x[0].toLowerCase() === 'schedule:compact')) {
    const kind = named.get(o[1].toLowerCase());
    if (!kind) continue;
    const periods = compact(o.slice(3));
    // the day profiles shared within the schedule: each once
    const profiles = [], index = (h) => { const k = h.join(); let i = profiles.findIndex((p) => p.join() === k); if (i < 0) { profiles.push(h); i = profiles.length - 1; } return i; };
    const P = periods.map((p) => ({ to: p.to, days: Object.fromEntries(KEYS.map((k) => [k, index(p.days[k] || new Array(24).fill(0))])) }));
    out.push({ set, building, name: o[1], kind, limits: o[2] || 'Fraction', periods: P, profiles });
  }
}
const head = `// The occupancy, lighting and equipment schedules of the ASHRAE 90.1-2019 prototype buildings (set
// 'ashrae2019': ExampleFiles/ASHRAE901_*_STD2019_Denver.idf, developed by PNNL) and the DOE commercial
// reference buildings, new construction, 2004 (set 'doe2004': ExampleFiles/RefBldg*New2004_Chicago.idf),
// from the example files that come with EnergyPlus 23.1; both are the U.S. Department of Energy's.
// Written by tools/extract-prototype-schedules.mjs; do not edit.
// { set, building, name, kind ('occupancy' | 'lighting' | 'equipment'), limits, periods: [{ to: [month, day],
// days: { sunday ... saturday, holiday: profile index } }], profiles: [[24 hourly fractions]] }
//
// ${licence}
// Redistributed under the EnergyPlus licence: see src/model/ENERGYPLUS-LICENSE.txt.
`;
fs.writeFileSync(path.join(process.cwd(), 'src/model/prototype-schedules.js'), `${head}export default ${JSON.stringify(out)};\n`);
fs.copyFileSync(path.join(dir, '..', 'LICENSE.txt'), path.join(process.cwd(), 'src/model/ENERGYPLUS-LICENSE.txt'));
for (const [set] of SETS) { const l = out.filter((x) => x.set === set); console.log(`${set}: ${l.length} schedules from ${new Set(l.map((x) => x.building)).size} buildings`); }
