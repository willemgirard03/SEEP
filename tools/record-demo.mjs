// Records demo takes (app/demo.js) to video, with no screen recorder: a Chrome of its own (its own
// profile, headless unless --headed) opens the page at 1920 x 1080 with ?demo=..., its frames are taken
// through the DevTools protocol (Page.startScreencast) from the moment the demo starts playing to its
// end, saved, and encoded in the browser (tools/encode-demo.html: WebCodecs, H.264 in an .mp4, or VP9 in
// a .webm where H.264 is not offered). The dev server must be running (node tools/serve.mjs).
//
//   node tools/record-demo.mjs 2-14              beats 2 to 14 as one take: runs/demo/take-2-14/
//   node tools/record-demo.mjs 4 --name desks    beat 4 (the beats before it fast-forwarded first)
//   options: --port 8000 (the dev server) --fps 30 --headed --pace 1 --captions --stills 2 (a still every
//            2 s, for checking) --no-video (frames and stills only)
//
// Writes, in runs/demo/<name>/: <name>.mp4 (or .webm), beats.txt (each beat's start in the video),
// stills/ (with --stills), log.txt (the page's errors, if any).
import { spawn } from 'node:child_process';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i < 0 ? d : argv[i + 1]; };
const flag = (k) => argv.includes(`--${k}`);
const beats = argv.find((a) => /^\d+(-\d+)?$/.test(a)) || '2-14';
const name = opt('name', `take-${beats}`), port = Number(opt('port', 8000)), fps = Number(opt('fps', 30));
const stillsEvery = Number(opt('stills', 0)), W = 1920, H = 1080;
const OUT = path.join(ROOT, 'runs', 'demo', name);
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && existsSync(p));
if (!CHROME) throw new Error('No Chrome or Edge found (set CHROME to its path)');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];
const say = (...a) => { const s = a.join(' '); console.log(s); log.push(s); };

// ----- a DevTools protocol client over the WebSocket Node has -----
function cdp(url) {
  const ws = new WebSocket(url), wait = new Map(), on = new Map();
  let id = 0;
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && wait.has(d.id)) { const [ok, no] = wait.get(d.id); wait.delete(d.id); d.error ? no(new Error(`${d.error.message}`)) : ok(d.result); }
    else if (d.method) for (const f of on.get(d.method) || []) f(d.params);
  };
  return {
    open: new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }),
    send: (method, params = {}) => new Promise((ok, no) => { const i = ++id; wait.set(i, [ok, no]); ws.send(JSON.stringify({ id: i, method, params })); }),
    on: (ev, f) => on.set(ev, [...(on.get(ev) || []), f]),
    close: () => ws.close(),
  };
}
async function evaluate(c, expr) {
  const r = await c.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}

await rm(OUT, { recursive: true, force: true });
await mkdir(path.join(OUT, 'frames'), { recursive: true });
if (stillsEvery) await mkdir(path.join(OUT, 'stills'), { recursive: true });
const profile = path.join(os.tmpdir(), `seep-demo-chrome-${process.pid}`);
const dport = 9300 + (process.pid % 500);
const chrome = spawn(CHROME, [
  ...(flag('headed') ? [] : ['--headless=new']), `--remote-debugging-port=${dport}`, `--user-data-dir=${profile}`,
  `--window-size=${W},${H}`, '--hide-scrollbars', '--mute-audio', '--no-first-run', '--no-default-browser-check',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  '--force-device-scale-factor=1', '--enable-unsafe-swiftshader', 'about:blank',
], { stdio: 'ignore' });
let page;
try {
  let list = null;
  for (let t = 0; t < 60 && !list; t++) { await sleep(250); try { list = await (await fetch(`http://127.0.0.1:${dport}/json/list`)).json(); } catch {} }
  const target = list?.find((x) => x.type === 'page');
  if (!target) throw new Error('Chrome did not open its debugging port');
  page = cdp(target.webSocketDebuggerUrl);
  await page.open;
  await page.send('Page.enable'); await page.send('Runtime.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  page.on('Runtime.exceptionThrown', (p) => say('page error:', p.exceptionDetails?.exception?.description || p.exceptionDetails?.text));
  page.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error') say('console error:', p.args.map((a) => a.value ?? a.description).join(' ')); });

  // the frames, with their times (s, the browser's clock)
  const frames = [];
  page.on('Page.screencastFrame', (f) => { frames.push({ t: f.metadata.timestamp, data: f.data }); page.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });

  const q = new URLSearchParams({ demo: beats, rec: '', ...(flag('captions') ? { captions: '' } : {}), ...(opt('pace') ? { pace: opt('pace') } : {}) });
  const url = `http://localhost:${port}/app/import.html?${q.toString().replace('captions=', 'captions').replace('rec=', 'rec')}`;
  say('Opening', url);
  await page.send('Page.navigate', { url });
  // the beats before fast-forwarded: wait until it is ready to play
  let st = null;
  for (let t = 0; t < 1200; t++) { await sleep(250); st = await evaluate(page, 'window.__demo && __demo.state').catch(() => null); if (st === 'ready' || st === 'playing' || st === 'done') break; }
  if (!st) throw new Error('The demo did not start (is the dev server running, on this port?)');
  await page.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  await sleep(400);
  await evaluate(page, 'window.__demo.go && __demo.go()');
  say('Recording from', st);
  let d = null;
  for (let t = 0; ; t++) {
    await sleep(500);
    d = await evaluate(page, 'JSON.stringify({ state: __demo.state, marks: __demo.marks, cuts: __demo.cuts || [], error: __demo.error, playAt: __demo.playAt, doneAt: __demo.doneAt })').then(JSON.parse);
    if (d.state === 'done') break;
    if (t % 20 === 0) say(`  ${d.state} · ${d.marks.length} beats begun · ${frames.length} frames`);
    if (t > 2 * 60 * 20) throw new Error('The take ran over 20 minutes');
  }
  await sleep(300);
  await page.send('Page.stopScreencast');
  if (d.error) say('demo error:', d.error);
  const t0 = d.playAt / 1000, t1 = d.doneAt / 1000;
  const used = frames.filter((f) => f.t >= t0 - 0.5 && f.t <= t1 + 0.5);
  say(`${used.length} frames over ${(t1 - t0).toFixed(1)} s`);
  // the waits marked to shorten (D.cut), each played in CUT s at most: a time-lapse
  const CUT = 2.5, cuts = (d.cuts || []).filter((c) => c[1] != null).map(([a, b]) => [a / 1000, b / 1000]).sort((x, y) => x[0] - y[0]);
  const remap = (t) => { let shift = 0; for (const [a, b] of cuts) { const L = Math.min(CUT, b - a); if (t >= b) shift += b - a - L; else if (t > a) return a - shift + ((t - a) * L) / (b - a); } return t - shift; };
  // saved as they came, with their times from the start
  const times = [];
  for (let i = 0; i < used.length; i++) { await writeFile(path.join(OUT, 'frames', `${String(i).padStart(6, '0')}.jpg`), Buffer.from(used[i].data, 'base64')); times.push(remap(Math.max(0, used[i].t - t0))); }
  await writeFile(path.join(OUT, 'frames', 'times.json'), JSON.stringify({ times, duration: remap(t1 - t0), fps, width: W, height: H }));
  const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
  await writeFile(path.join(OUT, 'beats.txt'), d.marks.map((m) => `${fmt(remap(m.t / 1000))}  beat ${m.n}  ${m.name}`).join('\n') + '\n'
    + cuts.map(([a, b]) => `${fmt(remap(a))}  (a ${(b - a).toFixed(0)} s wait shown in ${Math.min(CUT, b - a).toFixed(1)} s)`).join('\n') + (cuts.length ? '\n' : ''));
  if (stillsEvery) {
    for (let s = 0, i = 0; s <= remap(t1 - t0); s += stillsEvery) {
      while (i + 1 < times.length && times[i + 1] <= s) i++;
      if (times.length) await writeFile(path.join(OUT, 'stills', `${String(Math.round(s * 10)).padStart(5, '0')}.jpg`), Buffer.from(used[i].data, 'base64'));
    }
  }
  if (!flag('no-video') && used.length) {
    // encoded in the browser, from the frames saved (the dev server serves runs/)
    const rel = `/runs/demo/${encodeURIComponent(name)}/frames/`;
    await page.send('Page.navigate', { url: `http://localhost:${port}/tools/encode-demo.html` });
    for (let t = 0; t < 40 && !(await evaluate(page, 'typeof window.encodeTake').catch(() => '')).startsWith('f'); t++) await sleep(250);
    say('Encoding…');
    const info = await evaluate(page, `encodeTake(${JSON.stringify(rel)})`);
    if (info.error) throw new Error(`encoding: ${info.error}`);
    const parts = [];
    for (let k = 0; k < info.chunks; k++) parts.push(Buffer.from(await evaluate(page, `takeChunk(${k})`), 'base64'));
    const file = path.join(OUT, `${name}.${info.ext}`);
    await writeFile(file, Buffer.concat(parts));
    say(`Wrote ${file} (${info.codec}, ${info.frames} frames, ${(Buffer.concat(parts).length / 1e6).toFixed(1)} MB)`);
  }
} catch (err) {
  say('Failed:', err.stack || err);
  process.exitCode = 1;
} finally {
  await writeFile(path.join(OUT, 'log.txt'), log.join('\n') + '\n').catch(() => {});
  page?.close();
  chrome.kill();
  await sleep(500);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
