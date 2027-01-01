import test from 'node:test';
import assert from 'node:assert/strict';
import { rate, deal, judge, topDomains } from './game.mjs';

const card = (id, m, t = 10) => ({ id, cells: [{ model_id: 'a', mentions: m, trials: t }, { model_id: 'b', mentions: m, trials: t }] });
const fronts = [{ model_id: 'a' }, { model_id: 'b' }];

test('언급률과 시도 0', () => {
  assert.equal(rate(card(1, 5), 'a'), 0.5);
  assert.equal(rate(card(1, 0, 0), 'a'), 0);
  assert.equal(rate(card(1, 5), 'none'), 0);
});

test('대진은 날짜로 고정되고 카드가 겹치지 않는다', () => {
  const rows = [1, 2, 3, 4, 5, 6, 7].map((i) => card(i, i));
  const d = deal(rows, fronts, '2026-12-31');
  assert.deepEqual(d, deal(rows, fronts, '2026-12-31'));
  assert.equal(new Set([...d.hand, ...d.enemy].map((c) => c.id)).size, 6);
  assert.equal(deal(rows.slice(0, 3), fronts, 'x'), null);
});

test('승패와 동시 추천 보너스', () => {
  const r = judge(fronts, [card(1, 9), card(2, 8)], [card(3, 1), card(4, 8)], [{ a: 1, b: 2 }]);
  assert.deepEqual([r.mine, r.theirs], [1, 0]); // 두 번째 전장은 무승부라 보너스 없음
  const w = judge(fronts, [card(1, 9), card(2, 9)], [card(3, 1), card(4, 1)], [{ a: 1, b: 2 }]);
  assert.equal(w.mine, 3);
});

test('인용 도메인 상위', () => {
  const ds = [{ domain: 'x', by_model: [{ model_id: 'a', responses: 1 }] }, { domain: 'y', by_model: [{ model_id: 'a', responses: 3 }] }, { domain: 'z', by_model: [] }];
  assert.deepEqual(topDomains(ds, 'a').map((d) => d.domain), ['y', 'x']);
});
