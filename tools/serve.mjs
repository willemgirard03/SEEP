// Serves the repository on http://localhost:8000 for development, and is the runner that runs
// EnergyPlus for the page: this one, or the web demo on GitHub Pages, which calls it here.
// Browsers only load JavaScript modules over http, not from file:// paths.
//
//   node tools/serve.mjs [port]

import { createServer } from 'node:http';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripCode } from '../src/model/strip-code.js';
import { compareVersions, transitionChain } from '../src/model/transitions.js';
import { writeIDF } from '../src/model/idf.js';
import IDD from '../src/model/idd-fields.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.argv[2]) || 8000;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.md': 'text/markdown', '.svg': 'image/svg+xml', '.png': 'image/png' };

// The two course examples, offered on the import page when they are on this computer. They stay
// outside the repository (see .gitignore); only this local development server reads them.
const A2 = path.resolve(ROOT, '..');
const EXAMPLES = [
  { id: 'example02', label: 'Emmenweid 2226 .epJSON import', file: path.join(A2, 'Example 02', 'Results', '2226_Emmenweid.epJSON') },
];

// Weather files in A2's Weather Files folder, offered the same way.
const WEATHER = path.join(A2, 'Weather Files');
const weatherFiles = () => (existsSync(WEATHER) ? readdirSync(WEATHER).filter((f) => f.toLowerCase().endsWith('.epw')) : []);

// EnergyPlus runs for the page: the network model it built (posted as JSON), run with one of the
// weather files above, results written under runs/live (ignored by Git). One run at a time.
// EnergyPlus 23.1 (the version the tool writes models for), found where its installer puts it
// (C:\EnergyPlusV23-1-0, /Applications/EnergyPlus-23-1-0, /usr/local/EnergyPlus-23-1-0), or in
// C:\EnergyPlus-23.1.0 (tools/run_alignment.py's copy: EnergyPlus crashes on an exFAT drive), or in
// the folder EPLUS_DIR names. Other versions installed beside it are found too, to say so.
// Without 23.1, the newest version installed that can be reached from 23.1 by EnergyPlus's own
// transition programs (in its PreProcess/IDFVersionUpdater) runs the models, each converted first
// (convert: the programs, in order; src/model/transitions.js).
const WANT = '23.1';
const EXE = process.platform === 'win32' ? 'energyplus.exe' : 'energyplus';
const updater = (dir) => path.join(dir, 'PreProcess', 'IDFVersionUpdater');
function chainFor(f) {
  if (!f.version || f.version === WANT) return [];
  try { return transitionChain(readdirSync(updater(f.dir)), WANT, f.version); } catch { return null; }
}
function findEnergyPlus() {
  const roots = process.platform === 'win32' ? ['C:/'] : process.platform === 'darwin' ? ['/Applications'] : ['/usr/local'];
  const dirs = [process.env.EPLUS_DIR, 'C:/EnergyPlusV23-1-0', '/Applications/EnergyPlus-23-1-0', '/usr/local/EnergyPlus-23-1-0', 'C:/EnergyPlus-23.1.0'].filter(Boolean);
  // any version installed: EnergyPlusV24-2-0, EnergyPlus-25-1-0 ...
  for (const r of roots) { try { for (const d of readdirSync(r)) if (/^EnergyPlus-?V?\d+[-.]\d+[-.]\d+$/i.test(d)) dirs.push(path.join(r, d)); } catch { /* none */ } }
  const found = [...new Set(dirs.map((d) => path.resolve(d)))].filter((d) => existsSync(path.join(d, EXE))).map((d) => {
    const m = /(\d+)[-.](\d+)[-.]\d+$/.exec(path.basename(d));
    return { dir: d, version: m ? `${Number(m[1])}.${Number(m[2])}` : null };
  });
  // EPLUS_DIR's, whatever its version (converted to, when it is newer); else the 23.1 one; else the
  // newest the models can be converted to; the others listed
  const newer = found.filter((f) => f.version && compareVersions(f.version, WANT) > 0 && chainFor(f)?.length)
    .sort((a, b) => compareVersions(b.version, a.version));
  const pick = (process.env.EPLUS_DIR && found.find((f) => f.dir === path.resolve(process.env.EPLUS_DIR))) || found.find((f) => f.version === WANT) || newer[0] || null;
  return { exe: pick ? path.join(pick.dir, EXE) : null, version: pick?.version ?? null, dir: pick?.dir ?? null, convert: pick ? chainFor(pick) || [] : [],
    others: [...new Set(found.filter((f) => f.version !== pick?.version).map((f) => f.version).filter(Boolean))] };
}
let EPLUS = findEnergyPlus();
// The run going on (one at a time): its program running now (EnergyPlus or a transition program), and
// whether the page cancelled it (POST /cancel: the program stopped, the run's folder removed).
let running = false, current = null, cancelled = false;
function cancelRun(res) {
  const json = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
  if (!running) return json(409, { error: 'No run is going.' });
  cancelled = true;
  current?.kill();
  json(200, { cancelled: true });
}
async function runEnergyPlus(req, res) {
  const json = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
  if (running) return json(409, { error: 'EnergyPlus is already running.' });
  if (!EPLUS.exe || !existsSync(EPLUS.exe)) EPLUS = findEnergyPlus(); // (installed since the runner started)
  if (!EPLUS.exe) return json(503, { error: `EnergyPlus ${WANT} (or a newer version) not found${EPLUS.others.length ? ` (found ${EPLUS.others.join(', ')}, which the tool's models cannot be converted for)` : ''}: install ${WANT} from energyplus.net.` });
  let body = '';
  for await (const chunk of req) { body += chunk; if (body.length > 50e6) return json(413, { error: 'Model too large.' }); }
  let input;
  try { input = JSON.parse(body); } catch { return json(400, { error: 'Not JSON.' }); }
  if (!input || typeof input.epjson !== 'object') return json(400, { error: 'No model.' });
  const { epjson: clean, removed } = stripCode(input.epjson);
  input.epjson = clean;
  // A weather file the server offers, by name, or one loaded in the page, sent with the model.
  const own = typeof input.weatherText === 'string';
  if (!own && !weatherFiles().includes(input.weather)) return json(400, { error: 'Pick a weather file first.' });
  running = true; cancelled = false;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join(ROOT, 'runs', 'live', stamp);
  try {
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'run.epJSON'), JSON.stringify(input.epjson));
    const epw = own ? path.join(dir, 'weather.epw') : path.join(WEATHER, input.weather);
    if (own) await writeFile(epw, input.weatherText);
    const start = Date.now();
    const exec = (exe, args, cwd) => new Promise((resolve) => {
      if (cancelled) return resolve(-1);
      const p = spawn(exe, args, { stdio: 'ignore', cwd });
      current = p;
      p.on('error', () => resolve(-1));
      p.on('close', (c) => { current = null; resolve(c); });
    });
    const stopped = async () => { if (!cancelled) return false; await rm(dir, { recursive: true, force: true }).catch(() => {}); json(409, { cancelled: true, error: 'Cancelled.' }); return true; };
    // A newer EnergyPlus: the model as an IDF (in 23.1's field order), through each transition
    // program in turn (each rewrites it in place, keeping .idfold; it reads the versions' .idd files
    // from its own folder), then run.
    let model = path.join(dir, 'run.epJSON'), converted = null;
    if (EPLUS.convert.length) {
      model = path.join(dir, 'run.idf');
      await writeFile(model, writeIDF(input.epjson, IDD));
      for (const t of EPLUS.convert) {
        const c = await exec(path.join(updater(EPLUS.dir), t), [model], updater(EPLUS.dir));
        if (await stopped()) return;
        const log = await readFile(path.join(dir, 'run.VCpErr'), 'utf8').catch(() => '');
        if (c !== 0 || !/Completed Successfully/.test(log)) return json(500, { error: `Converting the model to EnergyPlus ${EPLUS.version} failed at ${t}: ${log.trim().split(/\r?\n/).pop() || `exit ${c}`}` });
      }
      for (const x of ['run.idfold', 'run.idfnew']) await rm(path.join(dir, x), { force: true });
      converted = `${WANT} to ${EPLUS.version}`;
    }
    const code = await exec(EPLUS.exe, ['-w', epw, '-d', dir, '-p', 'run', '-s', 'C', model]);
    if (await stopped()) return;
    await rm(path.join(dir, 'runShading.csv'), { force: true });
    const err = await readFile(path.join(dir, 'run.err'), 'utf8').catch(() => '');
    const summary = err.trim().split(/\r?\n/).pop() || '';
    if (code !== 0) return json(500, { error: `EnergyPlus failed (exit ${code}): ${summary.trim()}` });
    json(200, { seconds: (Date.now() - start) / 1000, summary: summary.trim(), eso: `/runs/live/${stamp}/run.eso`, removed, energyplus: EPLUS.version, converted });
  } finally {
    running = false; current = null; cancelled = false;
  }
}

// The web demo calls the runner from its own address: it may use the runner's paths, nothing else.
// Other sites get no CORS headers, so their pages cannot read the answers, and a run they post is
// refused. RUNNER_ORIGINS adds addresses (comma separated), for a copy of the tool hosted elsewhere.
const ORIGINS = new Set(['https://willemgirard03.github.io', ...(process.env.RUNNER_ORIGINS || '').split(',').filter(Boolean)]);
const RUNNER_PATH = /^\/(status|run|cancel|weather\/.*|runs\/live\/.*)$/;
// The runner's version, in /status: raised when the page needs something of the runner it did not
// do before (3: models converted for a newer EnergyPlus; 4: a run cancelled, POST /cancel), so that a page finding an older one (an
// old Seep launcher) offers the new launcher. SEEP_LAUNCHER: the launcher's own version, when it
// started this runner. energyplus: the version that runs the models; converts: whether they are
// converted for it first.
const RUNNER_VERSION = 4;
function status(res) {
  res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  if (!EPLUS.exe || EPLUS.convert.length) EPLUS = findEnergyPlus(); // (installed since the runner started: 23.1 is preferred)
  res.end(JSON.stringify({ runner: RUNNER_VERSION, launcher: process.env.SEEP_LAUNCHER || null, energyplus: EPLUS.exe ? EPLUS.version : null, converts: EPLUS.convert.length > 0,
    want: WANT, others: EPLUS.others, busy: running, weather: weatherFiles() }));
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const origin = req.headers.origin, own = !origin || origin === `http://localhost:${PORT}` || origin === `http://127.0.0.1:${PORT}`;
  if (!own) {
    if (!ORIGINS.has(origin) || !RUNNER_PATH.test(url.pathname)) { res.writeHead(403); return res.end(); }
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      // The preflight, with Chrome's private-network header for a public page calling this computer.
      res.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Private-Network': 'true', 'Access-Control-Max-Age': '600' });
      return res.end();
    }
  }
  if (url.pathname === '/status') return status(res);
  if (url.pathname === '/run' && req.method === 'POST') {
    // Only as JSON, which a page elsewhere cannot send without the preflight above.
    if (!String(req.headers['content-type']).startsWith('application/json')) { res.writeHead(415); return res.end(); }
    return runEnergyPlus(req, res);
  }
  if (url.pathname === '/cancel' && req.method === 'POST') {
    if (!String(req.headers['content-type']).startsWith('application/json')) { res.writeHead(415); return res.end(); }
    return cancelRun(res);
  }
  // ClimateStudio's results for each example (zone temperatures), streamed: they run to 150 MB.
  if (url.pathname === '/results/') {
    const found = EXAMPLES.map((e) => ({ ...e, results: e.file.replace(/\.epJSON$/, 'out.eso') })).filter((e) => existsSync(e.results))
      .map((e) => ({ id: e.id, label: e.label, file: path.basename(e.results), url: `/results/${e.id}.eso` }));
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(found));
  }
  const results = EXAMPLES.find((e) => url.pathname === `/results/${e.id}.eso`);
  if (results) {
    const file = results.file.replace(/\.epJSON$/, 'out.eso');
    if (!existsSync(file)) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
    return createReadStream(file).pipe(res);
  }
  if (url.pathname === '/weather/') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(weatherFiles()));
  }
  if (url.pathname.startsWith('/weather/')) {
    const name = decodeURIComponent(url.pathname.slice('/weather/'.length));
    if (!weatherFiles().includes(name)) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
    return res.end(await readFile(path.join(WEATHER, name)));
  }
  if (url.pathname === '/examples/') {
    const found = EXAMPLES.filter((e) => existsSync(e.file)).map((e) => ({ id: e.id, label: e.label, file: path.basename(e.file), url: `/examples/${e.id}.epJSON` }));
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(found));
  }
  const example = EXAMPLES.find((e) => url.pathname === `/examples/${e.id}.epJSON`);
  if (example) {
    try {
      const body = await readFile(example.file);
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return res.end(body);
    } catch { res.writeHead(404); return res.end('Not found'); }
  }
  if (url.pathname === '/') { res.writeHead(302, { Location: '/app/import.html' }); return res.end(); }
  const file = path.join(ROOT, decodeURIComponent(url.pathname));
  if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404); res.end('Not found');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Serving ${ROOT} at http://localhost:${PORT}/`));
