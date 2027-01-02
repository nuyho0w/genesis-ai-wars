import test from 'node:test';
import assert from 'node:assert/strict';
import { RULE, beaten, begin, force, health, judge, kept, look, next, over, wasted } from './sift.mjs';

const names = (kinds) => begin([...kinds].map((k, i) => ({ slug: `n${i}`, kind: { p: 'place', m: 'maker', u: 'unknown' }[k] })));
// c 전화, x 뺀다. 대문자는 가린 말을 벗기고 답한다
const play = (s, answers) => [...answers].reduce((t, a) => next(judge(/[CX]/.test(a) ? ['record', 'name', 'bare'].reduce(look, t) : t, a.toLowerCase() === 'c', true)), s);

test('병원에 전화하면 남고, 회사를 빼면 맞다', () => {
  const s = play(names('pmp'), 'cxx');
  assert.deepEqual(s.log, ['kept', 'cut', 'lost']);
  assert.deepEqual([kept(s).map((v) => v.slug), s.hits, over(s)], [['n0'], 2, true]);
});

test('헛전화 세 통이면 남은 이름이 있어도 끝난다', () => {
  const s = play(names('mmmpp'), 'ccc');
  assert.deepEqual([wasted(s), over(s), s.at], [RULE.wasted, true, 2]);
  assert.equal(judge(s, true), s);
});

test('설명으로 알 수 없는 이름은 벌도 상도 없고, 전화할 곳에도 넣지 않는다', () => {
  const s = play(names('muu'), 'xcx');
  assert.deepEqual([s.log, wasted(s), kept(s).length, s.hits], [['cut', 'open', 'open'], 0, 0, 1]);
});

test('단서를 열수록 타격이 줄고, 답한 뒤에는 열거나 다시 고르지 못한다', () => {
  let s = names('mm');
  assert.equal(force(s), 3);
  s = look(s, 'record'); assert.equal(force(s), 2);
  assert.equal(look(s, 'record'), s);
  s = look(s, 'bare'); assert.equal(force(s), 1);
  const done = judge(s, false, true);
  assert.deepEqual([judge(names('m'), false).hurt, judge(names('mm'), false, true).hurt], [3, 4]); // 말까지 맞히면 1 더 세다
  assert.deepEqual([done.hurt, judge(done, true) === done, look(done, 'name') === done], [1, true, true]);
  assert.equal(next(s), s); // 답하지 않으면 넘어가지 않는다
  assert.deepEqual([next(done).at, next(done).open], [1, []]);
});

test('다 맞혀도 늘 가린 말을 벗기면 꺾지 못하고, 절반쯤 추리로 맞히면 꺾는다', () => {
  for (let k = 1; k <= 10; k++) assert.ok(beaten(play(names('m'.repeat(k)), 'x'.repeat(k))), `${k}곳`);
  assert.ok(!beaten(play(names('mmmmpppmmm'), 'XXXXCCCXXX')));
  assert.ok(beaten(play(names('mmmmpppmmm'), 'xXxXcCcxcX')));
  assert.equal(beaten(play(names('uuu'), 'xxx')), false);
  assert.equal(health([]), 0);
});
