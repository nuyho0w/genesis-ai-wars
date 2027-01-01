import test from 'node:test';
import assert from 'node:assert/strict';
import { beacons, facing, spread, turn, unturn } from './globe.mjs';

test('고른 구역은 정면으로 돌아온다', () => {
  for (const p of beacons(12)) {
    const { yaw, pitch } = facing(p, 20);
    const [x, y, z] = turn(p, yaw, pitch);
    assert.ok(Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9 && z > 0.999);
    assert.ok(Math.abs(yaw - 20) <= Math.PI);
  }
});

test('unturn은 turn을 되돌리고, 업체는 구 표면에 놓인다', () => {
  const all = spread(14, 4, [0, 0, 1, 2, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.28, '너무 가깝다')));
  for (const p of all) {
    assert.ok(Math.abs(Math.hypot(...p) - 1) < 1e-9 && p[2] > 0.5);
    turn(unturn(p, 2.1, -0.4), 2.1, -0.4).forEach((v, i) => assert.ok(Math.abs(v - p[i]) < 1e-9));
  }
});
