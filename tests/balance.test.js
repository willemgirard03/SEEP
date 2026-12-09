// The building's heat balance read from EnergyPlus's outputs (src/model/results.js): summed over the
// zones, the envelope only from surfaces to outdoors or the ground (and their doors), laid over a year.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zoneResults, balanceAt, mergeResults } from '../src/model/results.js';

const H = 3;
function fakeEso(extra = {}) {
  const s = new Map(), put = (key, v, vals) => s.set(`${key.toUpperCase()}|${v}|Hourly`, vals);
  for (const z of ['A', 'B']) {
    put(z, 'Zone Mean Air Temperature', [20, 21, 22]);
    put(z, 'Zone People Sensible Heating Rate', [100, 100, 0]);
    put(z, 'Zone Lights Total Heating Rate', [50, 0, 0]);
    put(z, 'Zone Windows Total Transmitted Solar Radiation Rate', [10, 20, 0]);
    put(z, 'Zone Windows Total Heat Gain Rate', [30, 20, 0]);
    put(z, 'Zone Windows Total Heat Loss Rate', [0, 5, 40]);
    put(z, 'Zone Air Heat Balance Outdoor Air Transfer Rate', [-60, -10, -30]);
  }
  put('wall a', 'Surface Inside Face Conduction Heat Transfer Rate', [-40, -40, -40]);
  put('door a', 'Surface Inside Face Conduction Heat Transfer Rate', [-5, -5, -5]);
  put('part ab', 'Surface Inside Face Conduction Heat Transfer Rate', [999, 999, 999]); // (between zones: not the envelope)
  for (const [k, v] of Object.entries(extra)) s.set(k, v);
  return { series: s, find: (variable, key, f = 'TimeStep') => s.get(`${String(key).toUpperCase()}|${variable}|${f}`) };
}
const model = {
  zones: { A: {}, B: {} },
  surfaces: { 'wall a': { name: 'wall a', zone: 'A', boundary: 'Outdoors', doors: ['door a'] }, 'part ab': { name: 'part ab', zone: 'A', boundary: 'Surface', doors: [] } },
};

test('the balance: the zones summed, the windows less their sun, the envelope its surfaces to outdoors', () => {
  const r = zoneResults(fakeEso(), model, { hours: H });
  const b = balanceAt(r, 0);
  assert.deepEqual(b, { internal: 300, sun: 20, windows: 40, air: -120, envelope: -45, gains: 320, net: 195 });
  assert.equal(balanceAt(r, 2).net, 0 + 0 - 80 - 60 - 45);
});

test('no balance without the outputs; a week laid over a year keeps the year elsewhere', () => {
  const bare = fakeEso();
  for (const k of [...bare.series.keys()]) if (/Outdoor Air Transfer/.test(k)) bare.series.delete(k);
  assert.equal(balanceAt(zoneResults(bare, model, { hours: H }), 0), null);
  const year = zoneResults(fakeEso(), model, { hours: H }), part = zoneResults(fakeEso(), model, { hours: 1 });
  part.balance.air[0] = 1000;
  const m = mergeResults(year, part, 2);
  assert.equal(balanceAt(m, 2).air, 1000);
  assert.equal(balanceAt(m, 0).air, -120);
  // a year with none (another tool's results): the week's hours alone
  const m2 = mergeResults({ ...year, balance: null }, part, 1);
  assert.equal(balanceAt(m2, 0), null);
  assert.equal(balanceAt(m2, 1).air, 1000);
});

test('EnergyPlus 24.1 on: the sun through the windows by enclosure, read the same', () => {
  const eso = fakeEso();
  for (const k of [...eso.series.keys()]) {
    if (!/Zone Windows Total Transmitted Solar/.test(k)) continue;
    eso.series.set(k.replace('Zone Windows', 'Enclosure Windows'), eso.series.get(k));
    eso.series.delete(k);
  }
  assert.deepEqual(balanceAt(zoneResults(eso, model, { hours: H }), 0), balanceAt(zoneResults(fakeEso(), model, { hours: H }), 0));
});
