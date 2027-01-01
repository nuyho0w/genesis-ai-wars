export const rate = (row, modelId) => {
  const c = row.cells.find((x) => x.model_id === modelId);
  return c && c.trials ? c.mentions / c.trials : 0;
};

// 날짜 문자열로 정해지는 섞기: 같은 날에는 같은 대진
export function shuffle(list, seed) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// 손패는 전장 수 + 2, 상대는 전장 수만큼. 카드가 모자라면 전장을 줄인다.
export function deal(rows, surfaces, seed) {
  const n = Math.min(surfaces.length, Math.floor((rows.length - 2) / 2));
  if (n < 1) return null;
  const pool = shuffle(rows, seed);
  return { fronts: surfaces.slice(0, n), hand: pool.slice(0, n + 2), enemy: pool.slice(n + 2, 2 * n + 2) };
}

const pairs = (cards, edges) => {
  const ids = new Set(cards.map((c) => c.id));
  return edges.filter((e) => ids.has(e.a) && ids.has(e.b));
};

// picks[i] = fronts[i]에 놓은 내 카드
export function judge(fronts, picks, enemy, edges) {
  const lines = fronts.map((f, i) => {
    const mine = rate(picks[i], f.model_id);
    const theirs = rate(enemy[i], f.model_id);
    return { front: f, me: picks[i], you: enemy[i], mine, theirs, result: Math.sign(mine - theirs) };
  });
  // 동시 추천 보너스: 이긴 카드 두 장이 AI의 한 답변에 함께 나온 적이 있으면 +1
  const myPairs = pairs(lines.filter((l) => l.result > 0).map((l) => l.me), edges);
  const yourPairs = pairs(lines.filter((l) => l.result < 0).map((l) => l.you), edges);
  return {
    lines, myPairs,
    mine: lines.filter((l) => l.result > 0).length + myPairs.length,
    theirs: lines.filter((l) => l.result < 0).length + yourPairs.length,
  };
}

// 인용 출처: AI별로 많이 인용한 도메인 3개
export const topDomains = (domains = [], modelId) =>
  domains
    .map((d) => ({ domain: d.domain, n: d.by_model?.find((m) => m.model_id === modelId)?.responses || 0 }))
    .filter((d) => d.n)
    .sort((a, b) => b.n - a.n)
    .slice(0, 3);
