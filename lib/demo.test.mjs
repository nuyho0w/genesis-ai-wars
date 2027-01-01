import test from 'node:test';
import assert from 'node:assert/strict';
import { narrate } from './demo.mjs';

test('선택이 먼저이고, 고른 뒤에는 행동한다', () => {
  const move = { type: 'repair', k: 'a|b', from: 'a', to: 'b' };
  const no = (id) => ({ a: 1, b: 2 })[id];
  assert.equal(narrate(move, no, 'z').select, 'a');
  assert.equal(narrate(move, no, 'a').target, 'a|b');
  assert.equal(narrate(null, no, 'a').type, 'extract');
});
