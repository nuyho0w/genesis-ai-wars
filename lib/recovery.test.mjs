import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMap, mission, cheapest, initial, act, path, score, key, named, BUDGET } from './recovery.mjs';

const node = (id, answers) => ({ id, slug: id, name: id, answers });
const graph = {
  nodes: [node('a', 9), node('b', 8), node('c', 7), node('d', 6)],
  edges: [{ a: 'a', b: 'b', answers: 5 }, { a: 'b', b: 'c', answers: 5 }, { a: 'c', b: 'd', answers: 1 }],
  sources: { links: [{ domain: 'x.kr', entity_id: 'b' }, { domain: 'x.kr', entity_id: 'd' }] },
};
const map = buildMap(graph);

test('약한 연결과 우회로를 데이터에서 만든다', () => {
  assert.equal(map.links[key('c', 'd')].weak, true);
  assert.equal(map.links[key('a', 'b')].weak, false);
  assert.equal(map.bypass[key('b', 'd')].domain, 'x.kr');
});

test('최소 비용에 조사 비용이 들어간다', () => {
  assert.equal(cheapest(map, 'a', 'c'), 5); // 복구 2+2, 조사 1
  assert.equal(cheapest(map, 'a', 'd'), 6); // 복구 2 + 우회 3 + 조사 1
});

test('임무는 풀 수 있고 없는 연결은 쓰지 않는다', () => {
  const m = mission(map, '2027-01-01');
  assert.ok(m.best >= 5 && m.best <= 8 && BUDGET === 12);
  assert.ok(m.bonus.every((id) => id !== m.start && id !== m.goal && !map.links[key(m.start, id)]));
  assert.equal(mission(buildMap({ nodes: graph.nodes, edges: [] }), 's'), null);
  assert.equal(buildMap(null).nodes.length, 0);
});

test('행동 조건과 경로 판정', () => {
  let s = initial('a');
  assert.equal(act(map, s, 'repair', key('c', 'd')), s); // 안 보이는 연결
  assert.equal(act(map, s, 'verify', key('a', 'b')), s); // 검증이 필요 없는 연결
  assert.equal(act(map, s, 'repair', key('a', 'd')), s); // 없는 연결
  s = act(map, s, 'repair', key('a', 'b'));
  s = act(map, s, 'scan', 'b');
  s = act(map, s, 'guard');
  s = act(map, s, 'bypass', key('b', 'd'));
  assert.equal(s.left, 5);
  assert.deepEqual(path(map, s, 'a', 'd'), ['a', 'b', 'd']);
  s = act(map, s, 'extract');
  assert.equal(act(map, s, 'scan', 'c'), s); // 끝난 뒤에는 변하지 않는다
});

test('약한 연결은 지날 수 있고, 검증해야 점수가 되며 적이 먼저 노린다', () => {
  const cd = key('c', 'd');
  let s = act(map, initial('c', 'seed'), 'repair', cd);
  assert.deepEqual(path(map, s, 'c', 'd'), ['c', 'd']);
  assert.equal(s.threat.k, cd);
  assert.equal(named(map, s, 'c', 'd'), 0);
  s = act(map, s, 'verify', cd);
  assert.equal(named(map, s, 'c', 'd'), 1);
});

test('끊긴 선은 1로 되살리고, 적은 끊은 직후 한 번 쉰다', () => {
  const ab = key('a', 'b');
  let s = act(map, initial('a', 'seed'), 'repair', ab);
  s = act(map, act(map, s, 'scan', 'b'), 'scan', 'c');
  assert.deepEqual([s.cut, s.threat], [[ab], null]);
  const left = s.left;
  s = act(map, s, 'repair', ab);
  assert.equal(s.left, left - 1);
  assert.equal(s.repaired.includes(ab), true);
});

test('예고한 연결은 두 번 행동 뒤 끊기고, 방어하면 남는다', () => {
  const ab = key('a', 'b');
  let s = act(map, initial('a', 'seed'), 'repair', ab);
  assert.deepEqual(s.threat, { k: ab, count: 2 });
  s = act(map, s, 'scan', 'b');
  const cut = act(map, s, 'scan', 'c');
  assert.equal(cut.repaired.includes(ab), false);
  assert.deepEqual(cut.last, { k: ab, blocked: false });
  const held = act(map, act(map, s, 'guard'), 'scan', 'c');
  assert.equal(held.repaired.includes(ab), true);
  assert.equal(act(map, initial('a'), 'guard').left, BUDGET); // 예고가 없으면 방어할 수 없다
});

test('필수 목표가 끊기면 0점, 추가 목표는 가산', () => {
  const m = { start: 'a', goal: 'b', bonus: ['c'] };
  let s = act(map, initial('a'), 'repair', key('a', 'b'));
  assert.equal(score(map, s, m).total, 100 + 10 * 5 + 5 * 3);
  assert.equal(score(map, initial('a'), m).total, 0);
  s = act(map, act(map, act(map, s, 'guard'), 'scan', 'b'), 'repair', key('b', 'c'));
  assert.deepEqual(score(map, s, m).got, ['c']);
});

test('방어는 쓸 때마다 1씩 비싸진다', () => {
  const nodes = [{ id: 'a', answers: 2 }, { id: 'b', answers: 1 }];
  const map = buildMap({ nodes, edges: [{ a: 'a', b: 'b', answers: 3 }] });
  let s = { ...initial('a'), threat: { k: 'a|b', count: 2 } };
  s = act(map, s, 'guard');
  assert.equal(s.left, 11);
  s = act(map, { ...s, guarded: false }, 'guard');
  assert.equal(s.left, 9);
});
