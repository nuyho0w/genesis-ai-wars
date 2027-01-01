import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMap, mission, cheapest, initial, act, path, score, key, strength, guardCost } from './recovery.mjs';

const node = (id, answers) => ({ id, slug: id, name: id, answers });
const graph = {
  nodes: [node('a', 9), node('b', 8), node('c', 7), node('d', 6)],
  edges: [{ a: 'a', b: 'b', answers: 5 }, { a: 'b', b: 'c', answers: 5 }, { a: 'c', b: 'd', answers: 1 }],
  sources: { links: [{ domain: 'x.kr', entity_id: 'b' }, { domain: 'x.kr', entity_id: 'd' }] },
};
const map = buildMap(graph);

test('우회로와 연결의 세기를 데이터에서 만든다', () => {
  assert.equal(strength(map, key('a', 'b')), 5);
  assert.equal(strength(map, key('b', 'd')), 0);
  assert.equal(map.bypass[key('b', 'd')].domain, 'x.kr');
});

test('최소 비용에 조사 비용이 들어간다', () => {
  assert.equal(cheapest(map, 'a', 'c'), 5); // 복구 2+2, 조사 1
  assert.equal(cheapest(map, 'a', 'd'), 6); // 복구 2 + 우회 3 + 조사 1
});

test('임무는 풀 수 있고 없는 연결은 쓰지 않는다', () => {
  const m = mission(map, '2027-01-01');
  assert.ok(m.best >= 5 && m.best <= 8 && m.rules.budget >= m.best + 2);
  assert.ok(m.bonus.every((id) => id !== m.start && id !== m.goal && !map.links[key(m.start, id)]));
  assert.equal(mission(buildMap({ nodes: graph.nodes, edges: [] }), 's'), null);
  assert.equal(buildMap(null).nodes.length, 0);
});

test('행동 조건과 경로 판정', () => {
  let s = initial('a');
  assert.equal(act(map, s, 'repair', key('c', 'd')), s); // 안 보이는 연결
  assert.equal(act(map, s, 'repair', key('a', 'd')), s); // 없는 연결
  s = act(map, s, 'repair', key('a', 'b'));
  s = act(map, s, 'scan', 'b');
  s = act(map, s, 'guard');
  s = act(map, s, 'bypass', key('b', 'd'));
  assert.equal(s.left, 5); // 12 - 복구 2 - 조사 1 - 방어 1 - 우회 3
  assert.deepEqual(path(map, s, 'a', 'd'), ['a', 'b', 'd']);
  s = act(map, s, 'extract');
  assert.equal(act(map, s, 'scan', 'c'), s); // 끝난 뒤에는 변하지 않는다
});

test('적은 가장 약한 길을 예고하고, 두 번 행동한 뒤 끊고, 한 번 쉰다', () => {
  const bc = key('b', 'c'), bd = key('b', 'd');
  let s = act(map, initial('b'), 'repair', bc);
  assert.deepEqual(s.threat, { k: bc, count: 2 });
  s = act(map, act(map, s, 'bypass', bd), 'scan', 'a');
  assert.deepEqual([s.repaired, s.lost, s.threat, s.last], [[], 1, null, { k: bc, blocked: false }]);
  s = act(map, s, 'repair', bc);
  assert.equal(s.threat.k, bd); // 우회로는 세기 0이라 먼저 노린다
});

test('방어한 길은 다시 노리지 않고, 방어는 쓸 때마다 1씩 비싸진다', () => {
  const ab = key('a', 'b');
  let s = act(map, initial('a'), 'repair', ab);
  const turn = s.turn;
  s = act(map, s, 'guard');
  assert.deepEqual([s.left, s.turn, s.threat, guardCost(s)], [9, turn, null, 2]);
  for (const id of ['b', 'c', 'd']) s = act(map, s, 'scan', id);
  assert.deepEqual([s.repaired, s.threat, s.lost], [[ab], null, 0]);
  assert.equal(act(map, s, 'guard'), s); // 예고가 없으면 방어할 수 없다
});

test('필수 목표가 끊기면 0점, 추가 목표·남은 자원·길의 세기는 가산', () => {
  const m = { start: 'a', goal: 'b', bonus: ['c'] };
  let s = act(map, initial('a'), 'repair', key('a', 'b'));
  assert.equal(score(map, s, m).total, 100 + 10 * 5 + 5 * 3);
  assert.equal(score(map, initial('a'), m).total, 0);
  s = act(map, act(map, act(map, s, 'guard'), 'scan', 'b'), 'repair', key('b', 'c'));
  assert.deepEqual(score(map, s, m).got, ['c']);
});
