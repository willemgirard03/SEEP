// EnergyPlus's transition programs, which bring a model (.idf) from one EnergyPlus version to the next
// (Transition-V23-1-0-to-V23-2-0.exe ...), shipped in each installation's PreProcess/IDFVersionUpdater.
// The tool writes its models for one version (23.1); with only a newer one installed, the runner
// passes each model through these, one version at a time, before running it (tools/serve.mjs).

// "23.1" from "23-1-0" (or "23.1.0")
const ver = (s) => s.split(/[-.]/).slice(0, 2).map(Number).join('.');
// versions compared as numbers: 9.6 < 22.1 < 23.1 < 23.2 < 24.1
export const compareVersions = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1];
};

// The programs, in order, that bring a model from `from` to `to` ("23.1", "25.1"), given the file
// names in the updater's folder; null when no unbroken chain of them leads there. [] when from = to.
export function transitionChain(files, from, to) {
  const steps = new Map();
  for (const f of files) {
    const m = /^Transition-V(\d+-\d+-\d+)-to-V(\d+-\d+-\d+)(\.exe)?$/i.exec(f);
    if (m) steps.set(ver(m[1]), { file: f, to: ver(m[2]) });
  }
  const chain = [];
  for (let v = from; v !== to; ) {
    const s = steps.get(v);
    if (!s || compareVersions(s.to, to) > 0 || chain.length > 50) return null;
    chain.push(s.file);
    v = s.to;
  }
  return chain;
}
