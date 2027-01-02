import test from 'node:test';
import assert from 'node:assert/strict';
import { NIGHT, act, alive, buildMap, initial, key, lit, night, price, ready, rehearse, strength, way } from './night.mjs';

const node = (id, answers) => ({ id, slug: id, name: id, answers });
const graph = {
  nodes: [node('a', 9), node('b', 8), node('c', 7), node('d', 6), node('e', 1)],
  edges: [{ a: 'a', b: 'b', answers: 5 }, { a: 'b', b: 'c', answers: 4 }, { a: 'c', b: 'd', answers: 1 }, { a: 'a', b: 'c', answers: 2 }],
  sources: { links: [{ domain: 'x.kr', entity_id: 'b' }, { domain: 'x.kr', entity_id: 'd' }] },
};
const map = buildMap(graph), ab = key('a', 'b'), ac = key('a', 'c'), bd = key('b', 'd');
const wait = (s, n = 1) => { for (let i = 0; i < n; i++) s = act(map, s, 'wait'); return s; };

test('우회로와 줄의 세기를 데이터에서 만든다', () => {
  assert.equal(strength(map, ab), 5);
  assert.equal(strength(map, bd), 0);
  assert.equal(map.bypass[bd].domain, 'x.kr');
  assert.equal(buildMap(null).nodes.length, 0);
});

test('흔들고 남은 곳은 답이 적어도 지도에 오른다', () => {
  const many = { nodes: Array.from({ length: 20 }, (_, i) => node(`n${i}`, 20 - i)) };
  assert.ok(!buildMap(many).nodes.some((n) => n.id === 'n19'));
  assert.ok(buildMap(many, ['n19']).nodes.some((n) => n.id === 'n19'));
  assert.equal(buildMap(many, ['n19']).nodes.length, 14);
});

test('안 보이는 길, 없는 길, 모자란 퓨즈로는 아무 일도 일어나지 않는다', () => {
  const s = initial('a', ['b']);
  assert.equal(act(map, s, 'repair', key('c', 'd')), s);
  assert.equal(act(map, s, 'repair', key('a', 'd')), s);
  assert.equal(act(map, s, 'guard'), s);
  assert.equal(act(map, { ...s, left: 1 }, 'repair', ab).turn, 0);
});

test('행동마다 한 시간이 가고 퓨즈가 찬다. 막기는 시간이 가지 않는다', () => {
  let s = act(map, initial('a', ['b']), 'repair', ab);
  assert.deepEqual([s.turn, s.left], [1, NIGHT.budget - 2 + NIGHT.income]);
  assert.deepEqual(s.threat, { k: ab, count: 2 });
  const held = act(map, s, 'guard');
  assert.deepEqual([held.turn, held.threat, held.left], [1, null, s.left - 2]);
  assert.equal(price({ ...held, threat: { k: ab, count: 1 } }, 'guard'), 3); // 같은 줄은 막을수록 비싸다
});

test('적은 가장 약한 줄을 예고하고 끊는다', () => {
  let s = act(map, act(map, initial('a', ['b', 'c']), 'repair', ab), 'guard');
  s = act(map, s, 'repair', ac);
  assert.equal(s.threat.k, ac);
  s = wait(s, 2);
  assert.deepEqual([s.repaired, s.lost, s.last], [[ab], 1, { k: ac, blocked: false }]);
});

test('전지는 끊겨 있으면 줄고, 다 비면 돌아오지 않는다. 조사하면 늘어난다', () => {
  let s = wait(initial('a', ['b', 'c']), 2);
  assert.equal(s.cells.b, NIGHT.cell - 2);
  s = act(map, s, 'scan', 'b');
  assert.equal(s.cells.b, NIGHT.cell - 3 + NIGHT.known);
  s = wait(s);
  assert.deepEqual([s.cells.c, s.done], [0, false]);
  s = act(map, s, 'repair', ac);
  assert.ok(lit(s).has('c'));
  assert.equal(s.cells.c, 0);
  assert.equal(wait(initial('a', ['b']), 9).done, true); // 모두 끊기면 밤이 끝난다
});

test('줄이 이어져 있어도 조사하지 않은 곳은 전화할 준비가 끝나지 않는다', () => {
  const s = act(map, initial('a', ['b', 'c']), 'scan', 'b');
  assert.deepEqual([alive(s).sort(), ready(s)], [['b', 'c'], ['b']]);
  assert.deepEqual(ready({ ...s, cells: { b: 0, c: 1 } }), []);
});

test('아침 8시에 끝난다', () => {
  const s = rehearse(map, 'a', ['b', 'c', 'd']);
  assert.ok(s.done && s.turn === NIGHT.hours);
  assert.equal(act(map, s, 'wait'), s);
});

test('가장 싼 길과 오늘 밤의 세 곳을 찾는다', () => {
  assert.equal(way(map, initial('a', []), 'e'), null);
  assert.deepEqual(way(map, initial('a', []), 'b').move, { type: 'repair', target: ab, from: 'a', to: 'b' });
  const plan = night(map, ['d']);
  assert.ok(plan.keep.includes('d') && !plan.keep.includes(plan.start) && !plan.pool.includes('e'));
  assert.equal(alive(rehearse(map, plan.start, plan.keep)).length, 3);
  assert.equal(night(buildMap({ nodes: graph.nodes }), []), null);
});
