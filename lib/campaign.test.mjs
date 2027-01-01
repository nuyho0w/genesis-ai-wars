import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, pick, stars, winnable, nextMove } from './campaign.mjs';
import { buildMap, initial, act, key } from './recovery.mjs';

const nodes = Array.from({ length: 14 }, (_, i) => ({ id: 'n' + i, name: 'n' + i, answers: 40 - i }));
const edges = nodes.flatMap((n, i) => [1, 3].map((d) => ({ a: n.id, b: 'n' + ((i + d) % 14), answers: 5 })));
const map = buildMap({ nodes, edges });

test('모든 장에 깰 수 있는 임무가 나온다', () => {
  for (const c of CHAPTERS) {
    const m = pick(map, '2026-12-31', c);
    assert.ok(m, `${c.n}장`);
    assert.equal(m.bonus.length, c.extras);
    assert.ok(winnable(map, m));
  }
});

test('1장은 적이 없고, 자원이 모자라면 깰 수 없다', () => {
  const s = act(map, initial('n0', { budget: 9, warn: 0 }), 'repair', key('n0', 'n1'));
  assert.equal(s.threat, null);
  assert.equal(winnable(map, { start: 'n0', goal: 'n7', rules: { budget: 3, warn: 2 } }), false);
  assert.equal(stars({ win: true, got: 2, bonus: 2, used: 8, best: 7, lost: 0 }), 3);
  assert.equal(stars({ win: true, got: 0, bonus: 0, used: 9, best: 7, lost: 1 }), 1);
  assert.equal(stars({ win: false }), 0);
});

test('튜토리얼 안내를 그대로 따르면 1장을 깬다', () => {
  const c = CHAPTERS[0], m = pick(map, '2026-12-31', c);
  let s = initial(m.start, m.rules);
  for (let i = 0; i < 20; i++) {
    const move = nextMove(map, s, m);
    if (!move || move.type === 'extract') break;
    s = act(map, s, move.type, move.node || move.k);
  }
  assert.equal(nextMove(map, s, m)?.type, 'extract');
});
