import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pmvPpd, adaptive, cloDynamic, cloOf, prevailingMean, speedAllowance, radiantMeans, metOf, ENSEMBLES, verticalGradient } from '../src/model/comfort.js';

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} not within ${tol} of ${b}`);

test('PMV and PPD match the worked values of ISO 7730 Annex D (Table D.1)', () => {
  const cases = [
    [22, 22, 0.1, 60, 1.2, 0.5, -0.75, 17],
    [27, 27, 0.1, 60, 1.2, 0.5, 0.77, 17],
    [27, 27, 0.3, 60, 1.2, 0.5, 0.44, 9],
    [23.5, 25.5, 0.1, 60, 1.2, 0.5, -0.01, 5],
    [23.5, 25.5, 0.3, 60, 1.2, 0.5, -0.55, 11],
  ];
  for (const [ta, tr, vel, rh, met, clo, pmv, ppd] of cases) {
    const r = pmvPpd({ ta, tr, vel, rh, met, clo });
    near(r.pmv, pmv, 0.02, `PMV at ${ta}/${tr} degC ${vel} m/s`);
    near(r.ppd, ppd, 1, `PPD at ${ta}/${tr} degC ${vel} m/s`);
  }
});

test('the adaptive model: comfort temperature, limits, air speed on the warm side only', () => {
  const a = adaptive(25, 20, 0);
  near(a.tcomf, 0.31 * 20 + 17.8, 1e-9, 'comfort temperature');
  near(a.dev, 25 - 24, 1e-9, 'deviation');
  assert.ok(a.applies && a.ok80 && a.ok90);
  // 30 degC against a comfort temperature of 24: 6 K warm; at 0.9 m/s, 1.8 K less
  assert.equal(adaptive(30, 20, 0).ok80, false);
  near(adaptive(30, 20, 0.9).dev, 6 - 1.8, 1e-9, 'with air speed');
  // below 25 degC operative, or on the cool side, air speed changes nothing
  near(adaptive(24.5, 20, 1.2).dev, 0.5, 1e-9, 'below 25 degC');
  near(adaptive(20, 20, 1.2).dev, -4, 1e-9, 'cool side');
  // never past neutral from air speed alone
  near(adaptive(26, 26, 1.2).dev, 0, 1e-9, 'held at 0');
  assert.equal(adaptive(22, 8).applies, false);
  assert.equal(adaptive(22, 34).applies, false);
  assert.deepEqual([0.5, 0.6, 0.95, 1.5].map(speedAllowance), [0, 1.2, 1.8, 2.2]);
});

test('clothing: the dynamic model is continuous, chairs and movement adjust an ensemble', () => {
  for (const t of [-5, 5, 26]) near(cloDynamic(t - 1e-9), cloDynamic(t), 0.005, `at ${t} degC`);
  assert.equal(cloDynamic(-20), 1.0);
  assert.equal(cloDynamic(30), 0.46);
  assert.equal(ENSEMBLES.length, 17);
  near(cloOf(0.96, { seated: true, chair: 'executive', met: 1 }), 1.11, 1e-9, 'Addendum h example: ensemble 3 in an executive chair');
  near(cloOf(1.0, { met: 1.2 }), 1.0, 1e-9, 'no adjustment at 1.2 met');
  near(cloOf(1.0, { met: 1.6 }), 0.6 + 0.4 / 1.6, 1e-9, 'moving at 1.6 met');
  near(cloOf(1.0, { seated: false, chair: 'office' }), 1.0, 1e-9, 'a chair only seated');
  near(metOf(58.2 * 1.8 * 1.2), 1.2, 1e-9, 'met from watts');
});

test('prevailing mean outdoor temperature: the 30 days before, round the year', () => {
  const hours = Array.from({ length: 8760 }, (_, i) => Math.floor(i / 24)); // day d at d degC
  near(prevailingMean(hours, 100, 30), (69 + 98) / 2, 1e-9, 'days 70 to 99 (0-based 69 to 98)');
  // 1 January: the last 30 days of December
  near(prevailingMean(hours, 1, 30), (335 + 364) / 2, 1e-9, 'round the year');
});

test('mean radiant temperature from inside faces, by area, windows taken from their walls', () => {
  const model = {
    surfaces: { W: { zone: 'A', area: 10 }, F: { zone: 'A', area: 10 }, X: { zone: 'B', area: 5 } },
    windows: { G: { zone: 'A', area: 2, parent: 'W' } },
  };
  const r = radiantMeans(model, { W: 20, F: 22, G: 10, X: 30 });
  near(r.A, (8 * 20 + 10 * 22 + 2 * 10) / 20, 1e-9, 'zone A');
  near(r.B, 30, 1e-9, 'zone B');
});

test('vertical air temperature gradient (ASHRAE 55-2023 5.3.5.4, Appendix I4): the limit is where 5 % are dissatisfied', () => {
  // the limit at a few whole-body sensations: PPD there 5 % (the normative limit is the informative PPD fitted, within 0.2 %)
  for (const ts of [-0.5, 0, 0.5, 1, 1.91]) {
    const limit = 7.82 - 0.87 * (ts - 1.91) ** 2, r = verticalGradient(20, 20 + limit * 1.0, 1.1, ts);
    near(r.grad, limit, 1e-9, `gradient at ts ${ts}`);
    near(r.ppd, 5, 0.2, `PPD at the limit, ts ${ts}`);
  }
  // standing: over 1.6 m; seated: over 1.0 m
  near(verticalGradient(20, 24, 1.7, 0).grad, 2.5, 1e-9, 'standing');
  near(verticalGradient(20, 23, 1.1, 0).grad, 3, 1e-9, 'seated');
  // neutral, little gradient: no one; cooler than neutral, the same gradient fails sooner
  assert.equal(verticalGradient(22, 22, 1.1, 0).ppd, 0);
  assert.equal(verticalGradient(20, 24, 1.1, 0).ok, true);
  assert.equal(verticalGradient(20, 24, 1.1, -0.8).ok, false);
  // feet warmer than the head: never dissatisfied by it at neutral
  assert.equal(verticalGradient(24, 21, 1.1, 0).ppd, 0);
});
