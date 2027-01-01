import test from 'node:test';
import assert from 'node:assert/strict';
import { stage, briefing } from './story.mjs';

test('임무는 상황에 따라 바뀌고, 길이 끊기면 목표 임무로 돌아간다', () => {
  const s = (o) => stage({ linked: 1, win: false, open: ['c'], left: 8, ...o }).n;
  assert.deepEqual([s({ linked: 0 }), s({}), s({ win: true }), s({ win: true, open: [] }), s({ win: true, left: 1 })], [1, 2, 3, 4, 4]);
  const x = { id: 'a', name: 'A' };
  assert.equal(briefing({ code: 'x', start: x, goal: x, bonus: [] }).length + 1, briefing({ code: 'x', start: x, goal: x, bonus: [x] }).length);
});
