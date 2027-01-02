// GenRank의 구역 그래프를 화면에 쓸 모양으로 줄인다: 자주 나온 곳, 함께 나온 답, 인용한 출처.
const SIZE = 14; // 구역 페이지와 전화 후보에 올리는 곳의 수

export const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function buildMap(graph) {
  const nodes = [...(graph?.nodes || [])].sort((a, b) => b.answers - a.answers).slice(0, SIZE);
  const ids = new Set(nodes.map((n) => n.id));
  const links = {};
  for (const e of graph?.edges || []) if (ids.has(e.a) && ids.has(e.b)) links[key(e.a, e.b)] = { a: e.a, b: e.b, answers: e.answers };

  const byDomain = {};
  for (const l of graph?.sources?.links || []) if (ids.has(l.entity_id)) (byDomain[l.domain] ||= new Set()).add(l.entity_id);
  return { nodes, links, byDomain };
}
