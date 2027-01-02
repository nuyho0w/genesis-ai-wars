import test from 'node:test';
import assert from 'node:assert/strict';
import { RULE, begin, judge, kept, look, next, over, right, wasted } from './sift.mjs';

const names = (kinds) => begin([...kinds].map((k, i) => ({ slug: `n${i}`, kind: { p: 'place', m: 'maker', u: 'unknown' }[k] })));
const play = (s, answers) => [...answers].reduce((t, a) => next(judge(t, a === 'c')), s);

test('병원에 전화하면 남고, 회사를 거르면 맞다', () => {
  const s = play(names('pmp'), 'cxx');
  assert.deepEqual(s.log, ['kept', 'cut', 'lost']);
  assert.deepEqual([kept(s).map((v) => v.slug), right(s), s.streak, over(s)], [['n0'], 2, 0, true]);
});

test('헛전화 세 통이면 남은 이름이 있어도 끝난다', () => {
  const s = play(names('mmmpp'), 'ccc');
  assert.deepEqual([wasted(s), over(s), s.at], [RULE.wasted, true, 2]);
  assert.equal(judge(s, true), s);
});

test('설명으로 알 수 없는 이름은 벌도 상도 없고, 전화할 곳에도 넣지 않는다', () => {
  const s = play(names('muu'), 'xcx');
  assert.deepEqual([s.log, wasted(s), kept(s).length, s.streak], [['cut', 'open', 'open'], 0, 0, 1]);
});

test('한 이름에는 한 번만 답하고, 설명은 세 번까지 답하기 전에 본다', () => {
  let s = look(names('mmmmm'));
  assert.deepEqual([s.looks, s.opened, look(s)], [2, true, s]);
  const done = judge(s, false);
  assert.equal(judge(done, true), done);
  assert.equal(look(done), done);
  assert.equal(next(s), s); // 답하지 않으면 넘어가지 않는다
  s = next(done);
  assert.deepEqual([s.at, s.opened], [1, false]);
  for (let i = 0; i < 3; i++) s = next(judge(look(s), false));
  assert.equal(s.looks, 0);
});
