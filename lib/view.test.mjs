import test from 'node:test';
import assert from 'node:assert/strict';
import { place, project } from './view.mjs';

test('앞은 크고 아래, 높이는 위, 360도 돌면 제자리', () => {
  const front = project(0, 0, 1, 0, 0.66), back = project(0, 0, -1, 0, 0.66);
  assert.ok(front.s > back.s && front.y > back.y);
  assert.ok(project(0, 0.2, 0, 0, 0.66).y < project(0, 0, 0, 0, 0.66).y);
  assert.ok(Math.abs(project(1, 0, 0, 2 * Math.PI, 0.66).x - project(1, 0, 0, 0, 0.66).x) < 1e-6);
});

test('이름표는 겹치지 않고, 자리가 없으면 뺀다', () => {
  const item = (id) => ({ id, x: 500, below: 100, above: 60, side: 30, w: 80, h: 16 });
  const out = place(['a', 'b', 'c', 'd', 'e', 'f'].map(item));
  const boxes = Object.values(out);
  assert.ok(boxes.length >= 4 && boxes.length < 6);
  for (const a of boxes) for (const b of boxes) if (a !== b) assert.ok(Math.abs(a.x - b.x) >= 80 || Math.abs(a.y - b.y) >= 16);
});
