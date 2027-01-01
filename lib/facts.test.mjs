import test from 'node:test';
import assert from 'node:assert/strict';
import { asked, facts, splits, streak, moved, network } from './facts.mjs';
import { buildMap } from './recovery.mjs';

test('사실 문장의 수치는 그래프에서 나온다', () => {
  const nodes = ['a', 'b', 'c'].map((id, i) => ({ id, name: id, slug: id, answers: 9 - i }));
  const out = facts(buildMap({ nodes, edges: [{ a: 'a', b: 'b', answers: 4 }] })).map((f) => f.text).join();
  assert.match(out, /4건/);
  assert.match(out, /3쌍 중 2쌍/);
  assert.match(out, /「c」/);
});

test('연속 일수는 하루 건너뛰면 다시 1', () => {
  assert.equal(streak({ date: '2026-12-31', days: 2 }, '2027-01-01').days, 3);
  assert.equal(streak({ date: '2026-12-30', days: 2 }, '2027-01-01').days, 1);
  assert.equal(streak(undefined, '2027-01-01').days, 1);
});

test('조사는 이름의 받침을 따른다', () => {
  const nodes = ['서울병원', '연세치과'].map((id) => ({ id, name: id, slug: id, answers: 5 }));
  assert.match(facts(buildMap({ nodes, edges: [{ a: '서울병원', b: '연세치과', answers: 4 }] }))[0].text, /(「서울병원」과 「연세치과」는|「연세치과」와 「서울병원」은)/);
});

test('AI별로 갈리는 사실은 matrix 횟수 그대로이고, 동률이면 말하지 않는다', () => {
  const surfaces = [{ model_id: 'x', name: 'X' }, { model_id: 'y', name: 'Y' }];
  const row = (name, x, y) => ({ name, slug: name, cells: [{ model_id: 'x', trials: 10, mentions: x }, { model_id: 'y', trials: 10, mentions: y }] });
  const [lead, gap] = splits({ surfaces, rows: [row('가', 9, 0), row('나', 2, 8)] });
  assert.match(lead.text, /X: 「가」, Y: 「나」/);
  assert.match(gap.text, /10건 중 9건.*10건 중 0건/);
  assert.deepEqual(splits({ surfaces, rows: [row('가', 5, 5), row('나', 5, 5)] }), []);
  assert.deepEqual(splits(null), []);
});

test('질문 결과는 말한 순서와 4주 합계를 그대로 옮긴다', () => {
  const out = asked({ question: { slug: 'q', text: '?' }, week_start: 'w', models: [{ model_id: 'x', name: 'X' }, { model_id: 'y', name: 'Y' }],
    responses: [{ model_id: 'x', entities: [{ slug: 'b', name: 'b', rank: 2 }, { slug: 'a', name: 'a', rank: 1 }] }],
    entities: [{ id: 1, slug: 'a', name: 'a' }], cells_4w: { cells: [{ entity_id: 1, trials: 4, mentions: 3 }, { entity_id: 1, trials: 4, mentions: 1 }] } });
  assert.deepEqual(out.models.map((m) => m.named.map((e) => e.name)), [['a', 'b'], []]);
  assert.deepEqual(out.often, [{ id: 1, slug: 'a', name: 'a', mentions: 4, trials: 8 }].map((e) => ({ ...e, id: 1 })));
});

test('순위 변화는 범위 안에서 가장 큰 것 하나만 말한다', () => {
  const r = { week_start: '2026-12-27', previous_week: '2026-12-20', rankings: [
    { slug: 'a', name: '가', rank: 1, previous_rank: 1 }, { slug: 'b', name: '나', rank: 5, previous_rank: 12 },
    { slug: 'c', name: '다', rank: 9, previous_rank: null }, { slug: 'd', name: '라', rank: 40, previous_rank: 200 },
  ] };
  assert.match(moved(r).text, /「나」 12위 → 5위/);
  assert.equal(moved({ previous_week: '2026-12-20', rankings: [r.rankings[0]] }), null);
  assert.equal(moved(null), null);
});

test('지구본의 길은 실제 연결만 따라가고 같은 곳을 두 번 지나지 않는다', () => {
  const nodes = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, slug: id, name: id.toUpperCase() }));
  const links = { 1: { a: 'b', b: 'c', answers: 9 }, 2: { a: 'c', b: 'd', answers: 4 }, 3: { a: 'b', b: 'd', answers: 7 }, 4: { a: 'a', b: 'e', answers: 1 } };
  const n = network({ nodes, links });
  assert.deepEqual(n.places.map((p) => p.slug), ['b', 'c', 'd', 'a', 'e']);
  assert.deepEqual([n.chain, n.tree.slice(0, 2).map((t) => t[2])], [3, [9, 4]]);
  assert.deepEqual(n.tree.map((t) => t[1]), [1, 2, 3, 4]); // 모든 업체가 이어진다
  assert.ok(n.tree.every(([from, to]) => from < to));
  assert.equal(network({ nodes, links: {} }).chain, 0);
});
