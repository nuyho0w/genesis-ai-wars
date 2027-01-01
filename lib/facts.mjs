// 받침 있으면 앞 조사(과·은), 없거나 한글이 아니면 뒤 조사(와·는)
const josa = (word, withBatchim, without) => {
  const c = word.replace(/[^가-힣0-9A-Za-z]+$/, '').slice(-1).charCodeAt(0) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 ? withBatchim : without;
};

const share = (c) => (c?.trials ? c.mentions / c.trials : 0);

// AI끼리 답이 갈리는 지점. matrix 응답의 횟수만 쓴다.
export function splits(m) {
  const surfaces = m?.surfaces || [], rows = m?.rows || [];
  const cell = (row, s) => row.cells.find((c) => c.model_id === s.model_id);
  const ref = (row) => ({ name: row.name, slug: row.slug });
  const out = [];
  // 1) AI마다 가장 자주 부른 곳 (동률인 AI는 뺀다)
  const leaders = new Map();
  for (const s of surfaces) {
    const sorted = rows.map((r) => [r, share(cell(r, s))]).sort((a, b) => b[1] - a[1]);
    if (!sorted[0]?.[1] || sorted[0][1] === sorted[1]?.[1]) continue;
    const row = sorted[0][0];
    leaders.set(row, [...(leaders.get(row) || []), s.name]);
  }
  if (leaders.size > 1) out.push({
    text: `AI마다 가장 자주 부른 곳이 다릅니다. ${[...leaders].map(([row, names]) => `${names.join('·')}: 「${row.name}」`).join(', ')}.`,
    refs: [...leaders.keys()].map(ref),
  });
  // 2) 한 AI는 자주, 다른 AI는 거의 안 부르는 곳
  let gap = null;
  for (const row of rows) {
    const list = surfaces.map((s) => ({ s, c: cell(row, s) })).filter((x) => x.c?.trials);
    if (list.length < 2) continue;
    list.sort((a, b) => share(b.c) - share(a.c));
    const hi = list[0], lo = list[list.length - 1], d = share(hi.c) - share(lo.c);
    if (!gap || d > gap.d) gap = { row, hi, lo, d };
  }
  if (gap && gap.d >= 0.3) out.push({
    text: `「${gap.row.name}」: ${gap.hi.s.name} 답변 ${gap.hi.c.trials}건 중 ${gap.hi.c.mentions}건에 나왔지만, ${gap.lo.s.name}에서는 ${gap.lo.c.trials}건 중 ${gap.lo.c.mentions}건입니다.`,
    refs: [ref(gap.row)],
  });
  return out;
}

// 곳마다 몇 개의 AI 답변에 한 번이라도 나왔는지
export const reach = (m) => Object.fromEntries((m?.rows || []).map((r) => [r.slug, { in: r.cells.filter((c) => c.mentions > 0).length, of: (m.surfaces || []).length }]));

// 질문 결과 응답을 화면에 쓸 모양으로: AI별로 말한 순서, 4주 동안 나온 횟수
export function asked(r) {
  const known = Object.fromEntries((r.entities || []).map((e) => [e.id, e]));
  const models = (r.models || []).map((m) => ({
    name: m.name,
    named: [...((r.responses || []).find((x) => x.model_id === m.model_id)?.entities || [])].sort((a, b) => a.rank - b.rank),
  }));
  const total = {};
  for (const c of r.cells_4w?.cells || []) {
    const t = (total[c.entity_id] ||= { mentions: 0, trials: 0 });
    t.mentions += c.mentions; t.trials += c.trials;
  }
  const often = Object.entries(total).filter(([id, t]) => known[id] && t.mentions).sort((a, b) => b[1].mentions - a[1].mentions)
    .slice(0, 10).map(([id, t]) => ({ ...known[id], ...t }));
  return { slug: r.question.slug, text: r.question.text, week: r.week_start, version: r.methodology_version, models, often };
}

// GenRank 그래프에서 읽은 사실만 문장으로 만든다. 관계나 원인은 말하지 않는다.
export function facts(map) {
  const name = Object.fromEntries(map.nodes.map((v) => [v.id, v.name]));
  const slug = Object.fromEntries(map.nodes.map((v) => [v.id, v.slug]));
  const ref = (id) => ({ name: name[id], slug: slug[id] });
  const n = map.nodes.length, links = Object.values(map.links);
  const out = [];
  const top = [...links].sort((a, b) => b.answers - a.answers)[0];
  if (top) out.push({ text: `「${name[top.a]}」${josa(name[top.a], '과', '와')} 「${name[top.b]}」${josa(name[top.b], '은', '는')} AI 답변 ${top.answers}건에 함께 나왔습니다.`, refs: [ref(top.a), ref(top.b)] });
  const pairs = (n * (n - 1)) / 2;
  if (pairs > links.length) out.push({ text: `상위 ${n}곳으로 만들 수 있는 ${pairs}쌍 중 ${pairs - links.length}쌍은 같은 AI 답변에 나온 기록이 없습니다.`, refs: [] });
  const alone = map.nodes.find((v) => !links.some((l) => l.a === v.id || l.b === v.id));
  if (alone) out.push({ text: `「${alone.name}」${josa(alone.name, '은', '는')} 답변 ${alone.answers}건에 나왔지만 상위 ${n}곳의 다른 곳과 함께 나온 적이 없습니다.`, refs: [ref(alone.id)] });
  const domain = Object.entries(map.byDomain).sort((a, b) => b[1].size - a[1].size)[0];
  if (domain && domain[1].size > 1) out.push({ text: `출처 ${domain[0]} 한 곳이 상위 ${n}곳 중 ${domain[1].size}곳의 답변에 인용됐습니다.`, refs: [...domain[1]].slice(0, 3).map(ref) });
  return out;
}

// 오늘의 작전을 이어서 한 날 수
export function streak(prev, today) {
  if (prev?.date === today) return prev;
  const yesterday = new Date(Date.parse(today) - 864e5).toISOString().slice(0, 10);
  return { date: today, days: prev?.date === yesterday ? prev.days + 1 : 1 };
}

// 지난 측정과 비교해 순위가 가장 많이 바뀐 곳. rankings 응답의 rank·previous_rank만 쓴다.
export function moved(r, within = 30) {
  const list = (r?.rankings || []).filter((x) => x.rank <= within && x.previous_rank && x.previous_rank !== x.rank);
  if (!list.length || !r.previous_week) return null;
  const x = list.sort((a, b) => Math.abs(b.previous_rank - b.rank) - Math.abs(a.previous_rank - a.rank) || a.rank - b.rank)[0];
  return { text: `「${x.name}」 ${x.previous_rank}위 → ${x.rank}위. ${r.previous_week}과 ${r.week_start} 측정을 비교해 ${within}위 안에서 가장 크게 바뀌었습니다.`, refs: [{ name: x.name, slug: x.slug }] };
}

// 첫 화면 지구본에 올릴 답변망. 길은 가장 많이 함께 나온 두 곳에서 시작해 다음으로 많은 곳을 따라간다.
export function network(map, max = 4) {
  const links = Object.values(map.links).sort((a, b) => b.answers - a.answers);
  const path = links.length ? [links[0].a, links[0].b] : [];
  const steps = links.length ? [links[0].answers] : [];
  while (path.length && path.length < max) {
    const end = path[path.length - 1];
    const next = links.find((l) => (l.a === end && !path.includes(l.b)) || (l.b === end && !path.includes(l.a)));
    if (!next) break;
    path.push(next.a === end ? next.b : next.a);
    steps.push(next.answers);
  }
  // 나머지는 함께 가장 많이 불린 선으로 하나씩 붙인다. 함께 나온 선이 없으면 같은 출처(우회로), 그것도 없으면 끊긴 길을 0건으로 잇는다.
  const order = [...path];
  const tree = steps.map((n, i) => [i, i + 1, n]);
  while (order.length < map.nodes.length) {
    const joins = (x) => order.includes(x.a) !== order.includes(x.b);
    const l = links.find(joins) || Object.values(map.bypass || {}).find(joins);
    const next = l ? (order.includes(l.a) ? l.b : l.a) : map.nodes.find((v) => !order.includes(v.id)).id;
    if (order.length) tree.push([l ? order.indexOf(order.includes(l.a) ? l.a : l.b) : order.length - 1, order.length, l?.answers || 0]);
    order.push(next);
  }
  const by = Object.fromEntries(map.nodes.map((v) => [v.id, v]));
  return {
    places: order.map((id) => ({ name: by[id].name, slug: by[id].slug })),
    chain: path.length, tree,
    links: links.map((l) => [order.indexOf(l.a), order.indexOf(l.b)]),
  };
}
