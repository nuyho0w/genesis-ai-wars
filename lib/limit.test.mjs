import test from 'node:test';
import assert from 'node:assert/strict';
import { allow } from './limit.mjs';

test('정한 횟수를 넘으면 막고, 시간이 지나면 다시 연다. 다른 사람은 막지 않는다', () => {
  const ask = (who, now) => allow(who, 2, 1000, now);
  assert.deepEqual([ask('a', 0), ask('a', 10), ask('a', 20), ask('b', 20), ask('a', 1005)], [true, true, false, true, true]);
});
