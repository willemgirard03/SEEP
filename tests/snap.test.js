// Draw wall's snapping, shared with boundary drawing (app/snap.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snapTo } from '../app/snap.js';

const d = (p, q) => 100 * Math.hypot(p[0] - q[0], p[1] - q[1]); // 100 px a metre

test('in line with an end: only the points given, along the axes given', () => {
  const wall = [[[0, 0], [10, 0]]];
  // a wall end at x = 10 lines the pointer up by default...
  assert.equal(snapTo(wall, [10.03, 5], false, null, d).kind, 'align');
  // ...but not when only drawn points are to be lined up with
  assert.equal(snapTo(wall, [10.03, 5], false, null, d, { alignTo: [] }).kind, null);
  // along turned axes: a drawn point at (0, 0) lines up the pointer square to the turned x
  const t = Math.PI / 6, u = [Math.cos(t), Math.sin(t)], v = [-u[1], u[0]];
  const r = snapTo([], [0.03 * u[0] + 3 * v[0], 0.03 * u[1] + 3 * v[1]], false, null, d, { axes: [u, v], alignTo: [[0, 0]] });
  assert.equal(r.kind, 'align');
  assert.ok(Math.abs(r.p[0] * u[0] + r.p[1] * u[1]) < 1e-9);
});

test('Shift holds 45° steps from the turned axes', () => {
  const t = Math.PI / 6, u = [Math.cos(t), Math.sin(t)], v = [-u[1], u[0]];
  const r = snapTo([], [5 * u[0] + 0.4 * v[0], 5 * u[1] + 0.4 * v[1]], true, [0, 0], d, { axes: [u, v], alignTo: [] });
  assert.ok(Math.abs(Math.atan2(r.p[1], r.p[0]) - t) < 1e-9);
});
