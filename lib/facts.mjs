// 받침 있으면 앞 조사(과·은), 없거나 한글이 아니면 뒤 조사(와·는)
export const josa = (word, withBatchim, without) => {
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

// 질문을 합쳐야 보이는 사실: 묻는 말에 따라 예약할 수 있는 곳의 수가 갈린다
export function spread(rows, name) {
  if (!rows?.length) return null;
  const by = [...rows].sort((a, b) => a.left - b.left), lo = by[0], hi = by[by.length - 1];
  const all = rows.reduce((n, r) => n + r.all, 0), left = rows.reduce((n, r) => n + r.left, 0), unsure = rows.reduce((n, r) => n + r.unsure, 0);
  const text = lo.left === hi.left ? `AI에게 ${name}를 묻는 질문 ${rows.length}개에 자주 나온 이름 ${all}개 중 예약할 수 있는 곳은 ${left}개입니다.`
    : `같은 ${name} 질문인데, 묻는 말에 따라 예약할 수 있는 곳이 ${lo.left}곳에서 ${hi.left}곳까지 갈립니다.`;
  return { text, more: `질문 ${rows.length}개에 자주 나온 이름 ${all}개(겹친 이름 포함) 중 ${all - left - unsure}개는 예약할 수 없는 회사, 제품, 시술, 앱 이름입니다. AI는 이 이름들을 모두 ${rows.reduce((n, r) => n + r.said, 0)}번 불렀고, 그중 예약할 수 있는 곳은 ${rows.reduce((n, r) => n + r.saidLeft, 0)}번입니다.`, rows, best: hi.left > lo.left ? hi.slug : null, refs: [] };
}

// 곳마다 몇 개의 AI 답변에 한 번이라도 나왔는지
export const reach = (m) => Object.fromEntries((m?.rows || []).map((r) => [r.slug, { in: r.cells.filter((c) => c.mentions > 0).length, of: (m.surfaces || []).length }]));

// AI가 이름을 대면서 스스로 「그곳의 정보가 없다」고 적은 이름. 이름과 그 말이 한 문장에 있을 때만 센다
const NOTHING = /(정보|자료|내용)(가|는|이|은)?\s*(없|부족|확인되지|확인할 수 없)|확인하기 어렵/;
export const admitted = (text, names) => {
  const lines = (text || '').split(/\n|(?<=[.!?])\s/).filter((l) => NOTHING.test(l));
  return names.filter((n) => lines.some((l) => l.includes(n)));
};
const reply = (x) => {
  const named = [...(x?.entities || [])].sort((a, b) => a.rank - b.rank);
  return { answered: !!x, named, blank: admitted(x?.response_text, named.map((e) => e.name)) };
};

// 여러 주의 답에서 AI가 맨 처음 댄 이름이 병원인지 센다. weeks: [{ week, models }], kindOf: slug → place·maker·unknown
export function openers(weeks, kindOf) {
  const rows = weeks.flatMap(({ week, models }) => models.filter((m) => m.named?.length).map((m) => ({ week, ai: m.name, first: m.named[0], kind: kindOf(m.named[0].slug), all: m.named.length, blank: m.blank || [] })));
  if (!rows.length) return null;
  const n = (k) => rows.filter((r) => r.kind === k).length;
  const last = rows.reduce((a, r) => (r.week > a ? r.week : a), ''), odd = rows.filter((r) => r.week === last && r.blank.length > 1).sort((a, b) => b.blank.length - a.blank.length)[0];
  return { rows, weeks: [...new Set(rows.map((r) => r.week))].sort(), total: rows.length, place: n('place'), maker: n('maker'), unknown: n('unknown'), odd: odd || null };
}

// 위에서 센 것을 제목 한 줄과 근거 한 줄로. 자료에 없는 쪽은 말하지 않는다
export const found = (p) => (p.odd
  ? { head: `「정보가 없다」면서 이름 ${p.odd.blank.length}개를 댄 AI`, sub: `${p.odd.ai}의 ${p.odd.week.slice(5).replace('-', '.')} 답. 물은 말: 「${p.text}」` }
  : { head: `치과를 물었는데 답 ${p.total}건 중 ${p.maker}건은 회사나 제품부터 댔다`, sub: `AI의 ${p.weeks.length}주 답. 물은 말: 「${p.text}」` });

// 답변 원문을 꾸밈 기호 없이 문장으로 나눈다
const sentences = (text) => (text || '').replace(/\[[\d, ]+\]|[*_`#]/g, '').split(/\n|(?<=[.!?])\s+/).map((l) => l.replace(/^\s*([-•]|\d+\.)\s*/, '').replace(/[|\s]+/g, ' ').trim());
// 「~치과로는 가, 나를 살펴볼 만해요」처럼 이름을 병원으로 추천하는 문장
const AS_CLINIC = /(치과|피부과|성형외과|안과|의원|병원)(으)?로는/;

// 병원으로 추천한 이름이 회사나 제품인 경우. names: 설명으로 가른 이름들. loop: 근거로 든 출처 중 AI 답변을 모은 순위(GenRank.com)의 수
export function mistaken(r, names) {
  for (const x of r.picks || []) {
    const v = names.find((n) => n.kind === 'maker' && x.text.includes(n.name));
    if (v) return { ...x, week: r.week, name: v.name, slug: v.slug, about: v.text, kind: x.text.match(AS_CLINIC)[1] };
  }
  return null;
}
export const mistake = (m) => ({
  head: `AI가${m.loop ? ' 다른 AI들의 답을 모은 순위를 보고' : ''} 회사 「${m.name}」${josa(m.name, '을', '를')} ${m.kind}로 추천했다`,
  sub: `${m.ai}의 ${m.week.slice(5).replace('-', '.')} 답: 「${m.text}」`,
});

// AI가 그 이름을 두고 실제로 한 말 한 문장. 이름만 늘어놓은 줄, 글자가 깨진 줄은 버리고, 병원으로 추천한 문장과 다른 이름이 적은 문장을 먼저 고른다
export function quote(text, name, others = []) {
  const ok = sentences(text).filter((l) => l.includes(name) && l.length >= name.length + 14 && l.length <= 130 && /(다|요|음|함)[.!]?$/.test(l) && !/[가-힣][a-z]{3,}/.test(l));
  const score = (l) => (AS_CLINIC.test(l) ? -9 : 0) + others.filter((n) => n !== name && l.includes(n)).length;
  return ok.sort((a, b) => score(a) - score(b)).map((l) => ({ text: l, score: score(l) }))[0] || null;
}
// 이름마다 그 말을 한 AI와 문장. 답을 드러내는 말은 화면에서 가린다
export const words = (r, names) => Object.fromEntries(names.map((e) => {
  const x = (r.responses || []).map((a) => ({ id: a.model_id, ...quote(a.response_text, e.name, names.map((n) => n.name)) })).filter((a) => a.text).sort((a, b) => a.score - b.score)[0];
  return [e.slug, x && { ai: (r.models || []).find((m) => m.model_id === x.id)?.name || 'AI', text: x.text }];
}).filter(([, v]) => v));
const picks = (r) => (r.responses || []).flatMap((a) => sentences(a.response_text).filter((l) => AS_CLINIC.test(l) && l.length <= 130).map((text) => ({
  text, ai: (r.models || []).find((m) => m.model_id === a.model_id)?.name || 'AI', cites: (a.citations || []).length, loop: (a.citations || []).filter((c) => /(^|\.)genrank\.com$/.test(c.domain || '')).length,
})));

// 질문 결과 응답을 화면에 쓸 모양으로: AI별로 말한 순서, 4주 동안 나온 횟수
export function asked(r) {
  const known = Object.fromEntries((r.entities || []).map((e) => [e.id, e]));
  const models = (r.models || []).map((m) => ({
    name: m.name,
    ...reply((r.responses || []).find((x) => x.model_id === m.model_id)),
  }));
  const total = {};
  for (const c of r.cells_4w?.cells || []) {
    const t = (total[c.entity_id] ||= { mentions: 0, trials: 0 });
    t.mentions += c.mentions; t.trials += c.trials;
  }
  const often = Object.entries(total).filter(([id, t]) => known[id] && t.mentions).sort((a, b) => b[1].mentions - a[1].mentions)
    .slice(0, 10).map(([id, t]) => ({ ...known[id], ...t }));
  return { slug: r.question.slug, text: r.question.text, week: r.week_start, version: r.methodology_version, models, often, words: words(r, often), picks: picks(r) };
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

// 지난 측정과 비교해 순위가 가장 많이 바뀐 곳. rankings 응답의 rank·previous_rank만 쓴다.
export function moved(r, within = 30) {
  const list = (r?.rankings || []).filter((x) => x.rank <= within && x.previous_rank && x.previous_rank !== x.rank);
  if (!list.length || !r.previous_week) return null;
  const x = list.sort((a, b) => Math.abs(b.previous_rank - b.rank) - Math.abs(a.previous_rank - a.rank) || a.rank - b.rank)[0];
  return { text: `「${x.name}」 ${x.previous_rank}위 → ${x.rank}위. ${r.previous_week}과 ${r.week_start} 측정을 비교해 ${within}위 안에서 가장 크게 바뀌었습니다.`, refs: [{ name: x.name, slug: x.slug }] };
}

// GenRank는 일요일마다 잰다. 마지막 측정 주 다음에 오는 첫 일요일 (이미 지났으면 오늘 뒤의 일요일)
export function nextRun(week, today) {
  let t = Date.parse(week) + 7 * 864e5;
  while (t < Date.parse(today)) t += 7 * 864e5;
  return new Date(t).toISOString().slice(0, 10);
}
