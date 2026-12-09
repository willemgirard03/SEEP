// Builds the Seep launcher for Windows into tools/launcher/dist (ignored by Git):
//   Seep.exe       the launcher (Launcher.cs)
//   SeepSetup.exe  the installer (Setup.cs), carrying Seep.exe, node.exe and the runner, gzipped
// It needs only Windows' own C# compiler (.NET Framework 4, in every Windows 10 and 11) and the
// Node.js running this script, whose node.exe is the one bundled. The runner is the repository's own:
// tools/serve.mjs and the modules it imports, found by following its relative imports.
//
// Node's licence goes beside node.exe: node-LICENSE-<version>.txt here, for the Node version running
// this script (from https://github.com/nodejs/node/blob/<version>/LICENSE when Node is updated).
//
// Signing: with SEEP_SIGN set, both programs are signed with the Windows SDK's signtool (or the one
// SIGNTOOL names), SEEP_SIGN giving its arguments between "sign" and the file. A certificate in the
// user's store:  /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 /sha1 <thumbprint>
// Azure Trusted Signing:  /fd SHA256 /tr http://timestamp.acs.microsoft.com /td SHA256
//   /dlib <folder>/Azure.CodeSigning.Dlib.dll /dmdf <folder>/metadata.json
// Without it both are built unsigned, and SmartScreen warns about the downloaded setup.
//
//   node tools/launcher/build.mjs

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const DIST = path.join(HERE, 'dist');
const CSC = path.join(process.env.WINDIR || 'C:/Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
if (process.platform !== 'win32' || !existsSync(CSC)) throw new Error(`Needs Windows and its C# compiler (${CSC}).`);
// The launcher's version: in Settings > Apps, its files' properties and the runner's /status.
const VERSION = '0.2.0';
const NODE_LICENSE = path.join(HERE, `node-LICENSE-${process.version}.txt`);
if (!existsSync(NODE_LICENSE)) throw new Error(`No ${path.basename(NODE_LICENSE)}: save https://github.com/nodejs/node/blob/${process.version}/LICENSE (raw) there.`);

// signtool: SIGNTOOL, else the newest Windows SDK's
function signtool() {
  if (process.env.SIGNTOOL) return process.env.SIGNTOOL;
  const kits = path.join(process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', 'Windows Kits', '10', 'bin');
  const found = existsSync(kits) ? readdirSync(kits).filter((d) => d.startsWith('10.')).sort().reverse()
    .map((d) => path.join(kits, d, 'x64', 'signtool.exe')).find((f) => existsSync(f)) : null;
  if (!found) throw new Error('SEEP_SIGN is set but no signtool.exe was found: install the Windows SDK, or set SIGNTOOL.');
  return found;
}
// SEEP_SIGN's arguments, split at spaces outside double quotes
const SIGN = process.env.SEEP_SIGN ? { tool: signtool(), args: [...process.env.SEEP_SIGN.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2]) } : null;
const sign = (file) => SIGN && execFileSync(SIGN.tool, ['sign', ...SIGN.args, file], { stdio: 'inherit' });

rmSync(DIST, { recursive: true, force: true });
mkdirSync(path.join(DIST, 'payload'), { recursive: true });

// The icon: a dot in the tool's blue, at 16, 32 and 48 px (a .ico of 32-bit bitmaps).
function icon(sizes) {
  const images = sizes.map((n) => {
    const head = Buffer.alloc(40);
    head.writeUInt32LE(40, 0); head.writeInt32LE(n, 4); head.writeInt32LE(n * 2, 8);
    head.writeUInt16LE(1, 12); head.writeUInt16LE(32, 14);
    const px = Buffer.alloc(n * n * 4), mask = Buffer.alloc(Math.ceil(n / 32) * 4 * n);
    const c = (n - 1) / 2, r = n * 0.44;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - c, y - c), a = Math.max(0, Math.min(1, r - d + 0.5));
      const ring = Math.abs(d - r * 0.52) < n * 0.06; // a lighter ring inside: air going round
      const i = ((n - 1 - y) * n + x) * 4; // bottom-up rows, BGRA
      px[i] = ring ? 0xf2 : 0x95; px[i + 1] = ring ? 0xe6 : 0x6f; px[i + 2] = ring ? 0xd8 : 0x2e; px[i + 3] = Math.round(a * 255);
    }
    return Buffer.concat([head, px, mask]);
  });
  const dir = Buffer.alloc(6 + 16 * sizes.length);
  dir.writeUInt16LE(1, 2); dir.writeUInt16LE(sizes.length, 4);
  let offset = dir.length;
  sizes.forEach((n, k) => {
    const e = 6 + 16 * k;
    dir[e] = n % 256; dir[e + 1] = n % 256; dir.writeUInt16LE(1, e + 4); dir.writeUInt16LE(32, e + 6);
    dir.writeUInt32LE(images[k].length, e + 8); dir.writeUInt32LE(offset, e + 12);
    offset += images[k].length;
  });
  return Buffer.concat([dir, ...images]);
}
const ICO = path.join(DIST, 'seep.ico');
writeFileSync(ICO, icon([16, 32, 48]));

// the version, compiled into both
const VERSION_CS = path.join(DIST, 'Version.cs');
writeFileSync(VERSION_CS, `using System.Reflection;
[assembly: AssemblyProduct("Seep launcher")]
[assembly: AssemblyCompany("Seep")]
[assembly: AssemblyVersion("${VERSION}.0")]
[assembly: AssemblyFileVersion("${VERSION}.0")]
static class Build { public const string Version = "${VERSION}"; }
`);
const csc = (out, src, extra = []) => execFileSync(CSC, ['/nologo', '/target:winexe', '/optimize+', `/out:${out}`, `/win32icon:${ICO}`,
  '/r:System.dll', '/r:System.Drawing.dll', '/r:System.Windows.Forms.dll', ...extra, path.join(HERE, src), VERSION_CS], { stdio: 'inherit' });
const SEEP = path.join(DIST, 'Seep.exe');
csc(SEEP, 'Launcher.cs');
sign(SEEP);

// The runner and the modules it imports (relative imports only: the runner uses no packages).
function imports(file, seen = new Set()) {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const m of readFileSync(file, 'utf8').matchAll(/^\s*import\s[^'"]*['"](\.{1,2}\/[^'"]+)['"]/gm)) imports(path.resolve(path.dirname(file), m[1]), seen);
  return seen;
}
const runner = [...imports(path.join(ROOT, 'tools', 'serve.mjs'))];

const nodeVersion = process.version;
const payload = [
  ['Seep.exe', readFileSync(SEEP)],
  ['runtime/node.exe', readFileSync(process.execPath)],
  ['runtime/LICENSE.txt', readFileSync(NODE_LICENSE)], // Node's, with the licences of the parts it includes
  // the runner's .js files are ES modules, as in the repository
  ['package.json', Buffer.from(JSON.stringify({ name: 'seep-launcher', private: true, type: 'module' }, null, 2))],
  ['LICENSE.txt', readFileSync(path.join(ROOT, 'LICENSE'))],
  ...runner.map((f) => [path.relative(ROOT, f).split(path.sep).join('/'), readFileSync(f)]),
];
const resources = payload.map(([rel, body], k) => {
  const gz = path.join(DIST, 'payload', `${k}.gz`);
  writeFileSync(gz, gzipSync(body, { level: 9 }));
  return `/resource:${gz},payload:${rel}`;
});
const SETUP = path.join(DIST, 'SeepSetup.exe');
csc(SETUP, 'Setup.cs', resources);
sign(SETUP);
rmSync(path.join(DIST, 'payload'), { recursive: true, force: true });
rmSync(VERSION_CS);

const mb = (f) => (readFileSync(f).length / 1e6).toFixed(1);
console.log(`Seep launcher ${VERSION}: Seep.exe ${mb(SEEP)} MB; SeepSetup.exe ${mb(SETUP)} MB, ${SIGN ? 'signed' : 'unsigned'} (node ${nodeVersion}; runner: ${runner.map((f) => path.relative(ROOT, f)).join(', ')})`);
