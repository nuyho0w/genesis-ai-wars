import test from 'node:test';
import assert from 'node:assert/strict';
import { place } from './view.mjs';

test('이름표는 겹치지 않고, 자리가 없으면 뺀다', () => {
  const item = (id) => ({ id, x: 500, below: 100, above: 60, side: 30, w: 80, h: 16 });
  const out = place(['a', 'b', 'c', 'd', 'e', 'f'].map(item));
  const boxes = Object.values(out);
  assert.ok(boxes.length >= 4 && boxes.length < 6);
  for (const a of boxes) for (const b of boxes) if (a !== b) assert.ok(Math.abs(a.x - b.x) >= 80 || Math.abs(a.y - b.y) >= 16);
});
