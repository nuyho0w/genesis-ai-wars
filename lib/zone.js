// 구역 하나의 그래프·AI별 횟수·질문. 페이지, 공유 그림, 첫 화면이 같이 쓴다.
import { CATEGORY, graph, matrix, questions, rankings, zones } from './genrank';
import { buildMap } from './recovery.mjs';
import { facts, moved, splits } from './facts.mjs';

export async function zone(key) {
  const found = (await zones()).find((z) => z.key === key);
  if (!found && key !== CATEGORY) return null;
  const [g, m, q, r] = await Promise.all([graph(key), ...[matrix, questions, rankings].map((read) => read(key).catch(() => null))]);
  const map = buildMap(g);
  return {
    key, name: g.category?.name_ko || found?.name_ko || key, map, matrix: m, window: g.window,
    found: [moved(r), ...splits(m), ...facts(map)].filter(Boolean),
    questions: (q?.questions || []).filter((x) => x.slug && x.text && !x.retired_at),
  };
}

export const zoneKeys = async () => new Set([CATEGORY, ...(await zones()).map((z) => z.key)]);