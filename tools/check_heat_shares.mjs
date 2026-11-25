// Where each room's air gets its heat in the room air solver (METHODS.md section 7): people, equipment
// and lights, surfaces (at EnergyPlus's inside temperatures), the uniform shift that holds each zone's
// mean at EnergyPlus's, and the air itself (outdoor and other rooms' air carried in and out, taken as
// what balances the rest). Averaged over the last `average` s of air after `settle` s.
// Usage: node tools/check_heat_shares.mjs <run folder with run.epJSON and run.eso> <weather.epw>
//        <month> <day> <hour ending> [cell m = 0.5] [settle s = 300] [average s = 120] [surface heat: energyplus | tool]
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { importEpJSON } from '../src/model/import-epjson.js';
import { parseEso } from '../src/model/eso.js';
import { zoneResults, keepZoneResults, zoneAtTime, surfaceAtTime, surfaceHeatAtTime, windowAtTime } from '../src/model/results.js';
import { parseEPW, outdoorAt } from '../src/model/weather.js';
import { buildNetwork, solveNetwork } from '../src/solver/network.js';
import { flowStreams } from '../src/solver/paths.js';
import { voxelize, prepareRoomFlow } from '../src/solver/roomflow.js';
import { GridFlow, HOLD_TIME, SURFACE_COEFFICIENT } from '../src/solver/grid.js';
import { gridFrame, inGridFrame } from '../src/solver/frame.js';

const [dir, epwPath, month, day, hourEnding, cellArg, settleArg, averageArg, surfaceMode = 'energyplus'] = process.argv.slice(2);
const cell = Number(cellArg ?? 0.5), settle = Number(settleArg ?? 300), average = Number(averageArg ?? 120);
const model = importEpJSON(JSON.parse(readFileSync(path.join(dir, 'run.epJSON'), 'utf8')));
const epjson = JSON.parse(readFileSync(path.join(dir, 'run.epJSON'), 'utf8'));
const rp = Object.values(epjson.RunPeriod)[0];
const doy = (m, d) => [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][m - 1] + d;
const start = doy(rp.begin_month, rp.begin_day_of_month), end = doy(rp.end_month, rp.end_day_of_month);
const hours = (end - start + 1) * 24;
const results = zoneResults(parseEso(readFileSync(path.join(dir, 'run.eso'), 'utf8'), keepZoneResults), model, { hours });
const day0 = doy(Number(month), Number(day)), he = Number(hourEnding);
const H = (day0 - start) * 24 + (he - 1) + 0.5; // the middle of the hour, in the run's hours
const weather = parseEPW(readFileSync(epwPath, 'utf8'));
const outdoor = outdoorAt(weather, day0, he);
const site = { elevation: weather.location.elevation, latitude: weather.location.latitude };
const net = buildNetwork(model);
const conditions = {
  site, outdoor,
  zones: Object.fromEntries(net.zones.map((z) => [z, zoneAtTime(results, z, H, outdoor.pressure) || { t: 22, w: 0.008 }])),
  open: Object.fromEntries(net.links.filter((l) => l.control === 'zone' || l.door).map((l) => {
    if (l.door) return [l.name, l.to !== null ? l.openFactor : 0];
    const r = windowAtTime(results, l.name, H);
    return [l.name, r > 0 ? r : 0];
  })),
  surfaceT: {},
  surfaceHeat: {},
};
for (const name of [...Object.keys(model.surfaces), ...Object.keys(model.windows)]) {
  const t = surfaceAtTime(results, name, H);
  if (t !== null) conditions.surfaceT[name] = t;
  const q = surfaceMode === 'energyplus' ? surfaceHeatAtTime(results, name, H) : null;
  if (q !== null) conditions.surfaceHeat[name] = q;
}
const solution = solveNetwork(net, conditions);
const flows = flowStreams(net, solution, conditions);
const t = inGridFrame(model, net, gridFrame(model));
const prep = prepareRoomFlow(voxelize(t.model, { cell }), t.net, t.model);
const g = prep.g;

// The shift is worked out in step 3, after the turbulence step's place: a stand-in there (no mixing,
// as with turbulence off) records each zone's mean as the shift sees it.
class Instrumented extends GridFlow {
  diffuse(dt) {
    const RHO = 1.2, CP = 1006, V = g.h ** 3, pull = 1 - Math.exp(-dt / HOLD_TIME);
    const k = 1 - Math.exp(-(SURFACE_COEFFICIENT * dt) / (RHO * CP * g.h));
    this.sources.forEach((s, zi) => {
      if (!s.cells.length) return;
      let mean = 0;
      for (const c of s.cells) mean += this.T[c];
      mean /= s.cells.length;
      acc.shift[zi] += (RHO * CP * V * s.cells.length * (this.targetT[zi] - mean) * pull);
    });
    for (const f of this.surfaceFaces || []) acc.surface[g.zone[f.c]] += RHO * CP * V * (f.t - this.T[f.c]) * k;
    for (const s of this.surfaceHeat || []) acc.surface[g.zone[s.c]] += s.w * dt;
  }
}
const grid = new Instrumented(prep, t.model);
grid.turbulence = true; // only to reach diffuse() above, which does no mixing
grid.setConditions(flows, conditions, { hour: (day0 - 1) * 24 + (he - 1) });
const Z = g.zones.length;
let acc = { shift: new Float64Array(Z), surface: new Float64Array(Z) }, time = 0, measured = 0;
const t0 = Date.now();
while (time < settle) time += grid.step();
acc = { shift: new Float64Array(Z), surface: new Float64Array(Z) };
while (measured < average) measured += grid.step();
const W = (x) => x / measured; // J over the window -> W
const gains = grid.sources.map((s) => s.lower + s.upper);
const rows = g.zones.map((name, zi) => {
  const shift = W(acc.shift[zi]), surface = W(acc.surface[zi]), gain = gains[zi], air = -(shift + surface + gain);
  const total = Math.abs(shift) + Math.abs(surface) + Math.abs(gain) + Math.abs(air);
  return { name, gain, surface, shift, air, share: total > 0 ? Math.abs(shift) / total : 0, total };
});
const sum = (k) => rows.reduce((s, r) => s + Math.abs(r[k]), 0);
console.log(`${month}/${day} hour ending ${he}: outdoor ${outdoor.t.toFixed(1)} C, wind ${outdoor.windSpeed} m/s; ${Object.values(conditions.open).filter((x) => x > 0).length} openings open; ${Object.keys(conditions.surfaceT).length} surface temperatures, surface heat ${surfaceMode} (${Object.keys(conditions.surfaceHeat).length} from EnergyPlus, ${grid.surfaceHeat.length} faces); cell ${g.h.toFixed(2)} m, ${grid.fluid.length} cells; ${((Date.now() - t0) / 1000).toFixed(0)} s to run`);
console.log(`building, sum of |W| by source: gains ${sum('gain').toFixed(0)}, surfaces ${sum('surface').toFixed(0)}, shift ${sum('shift').toFixed(0)}, air ${sum('air').toFixed(0)}; shift share ${(100 * sum('shift') / (sum('gain') + sum('surface') + sum('shift') + sum('air'))).toFixed(0)}%`);
console.log('zone (largest heat flows first): gains / surfaces / shift / air, W; shift share');
for (const r of rows.sort((a, b) => b.total - a.total).slice(0, 15)) console.log(`  ${r.name.padEnd(18)} ${r.gain.toFixed(0).padStart(6)} ${r.surface.toFixed(0).padStart(7)} ${r.shift.toFixed(0).padStart(7)} ${r.air.toFixed(0).padStart(7)}   ${(100 * r.share).toFixed(0)}%`);
