import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coverAt, cloudShift, weatherIcon } from '../app/weathericon.js';
import { clearBeam, sunThrough } from '../app/sky.js';

test("weather icon: the cloud slides over the sun's core to cover the share asked, all of it centred", () => {
  assert.equal(coverAt(0), 1, 'centred on the core: all of it');
  assert.equal(coverAt(25), 0, 'well to the right: none');
  let last = 1;
  for (let dx = 0; dx <= 25; dx += 0.5) { const c = coverAt(dx); assert.ok(c <= last + 1e-12, 'less as it slides away'); last = c; }
  for (const c of [0.1, 0.33, 0.5, 0.8, 0.97]) assert.ok(Math.abs(coverAt(cloudShift(c)) - c) < 0.006, `covers ${c}`);
  assert.ok(!weatherIcon(0, 0, 0).includes('<rect'), 'no cloud in full sun');
  assert.ok(weatherIcon(0, 0, 1).includes('translate(0.00,0)'), 'centred when the sun is hidden');
});

test('sun through: the weather file\'s direct sun over a clear sky\'s', () => {
  assert.equal(clearBeam(-2), null);
  assert.ok(Math.abs(clearBeam(90) - 1353 * 0.7) < 1, 'overhead: one air mass');
  assert.ok(clearBeam(10) < clearBeam(30) && clearBeam(30) < clearBeam(60), 'less as the sun sinks');
  assert.equal(sunThrough(40, 0), 0);
  assert.equal(sunThrough(40, 2000), 1, 'kept to 1');
  assert.ok(Math.abs(sunThrough(40, clearBeam(40) / 2) - 0.5) < 1e-9);
});

test("sun drag: along the day's path, the hour whose sun is drawn nearest the pointer", async () => {
  const { pickHour, solarPosition, sunVec } = await import('../app/sky.js');
  const project = (v) => [v[0] * 100, -v[2] * 100 + v[1] * 30]; // (any view of the sky)
  for (const h of [9.25, 12.5, 16.75]) {
    const sp = solarPosition(172, h, 'std'), q = project(sunVec(sp.alt, sp.az)), got = pickHour(172, 'std', q[0], q[1], project);
    assert.equal(got.doy, 172, 'the day kept');
    assert.ok(Math.abs(got.hour - h) < 1 / 30, `${h} h: ${got.hour}`);
  }
});
