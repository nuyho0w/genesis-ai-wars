import test from 'node:test';
import assert from 'node:assert/strict';
import { briefing } from './story.mjs';

test('추가 목표가 있으면 브리핑이 한 줄 늘어난다', () => {
  const x = { id: 'a', name: 'A' };
  assert.equal(briefing({ start: x, goal: x, bonus: [] }).length + 1, briefing({ start: x, goal: x, bonus: [x] }).length);
});
