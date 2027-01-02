// 「지키기」 규칙. 고른 세 곳을 밤 8시부터 아침 8시까지 이어 둔다. 수치와 판정은 게임 규칙이며 GenRank의 평가가 아니다.
export const COST = { scan: 0, repair: 2, bypass: 3, guard: 2 }; // 조사는 시간만 든다. 막기는 같은 길을 막을 때마다 1씩 비싸진다
export const NIGHT = { hours: 12, budget: 4, income: 2, cap: 9, cell: 4, known: 2 }; // 한 시간마다 퓨즈 income개. 전지는 cell칸이고, 그 병원을 조사하면 known칸 늘어난다
const SIZE = 14; // 휴대폰 화면에 올릴 수 있는 건물 수
const RARE = 6; // 지도에서 이 수 이하의 대상만 인용한 출처만 우회로가 된다. 3이면 답변망이 세 덩어리로 끊긴다

export const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

// first: 꼭 지도에 올릴 slug. 방금 흔들고 남은 곳이 이어서 나오게 한다
export function buildMap(graph, first = []) {
  const all = [...(graph?.nodes || [])].sort((a, b) => b.answers - a.answers);
  const nodes = [...all.filter((n) => first.includes(n.slug)), ...all.filter((n) => !first.includes(n.slug))].slice(0, SIZE).sort((a, b) => b.answers - a.answers);
  const ids = new Set(nodes.map((n) => n.id));
  const links = {};
  for (const e of graph?.edges || []) if (ids.has(e.a) && ids.has(e.b)) links[key(e.a, e.b)] = { a: e.a, b: e.b, answers: e.answers };

  const byDomain = {};
  for (const l of graph?.sources?.links || []) if (ids.has(l.entity_id)) (byDomain[l.domain] ||= new Set()).add(l.entity_id);
  const bypass = {};
  for (const [domain, set] of Object.entries(byDomain)) {
    if (set.size < 2 || set.size > RARE) continue;
    const list = [...set];
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const k = key(list[i], list[j]);
        if (!links[k]) bypass[k] ||= { a: list[i], b: list[j], domain };
      }
  }
  return { nodes, links, bypass, byDomain };
}

// 전지: 이어져 있으면 한 시간에 한 칸 차고, 끊겨 있으면 한 칸 준다. 다 비면 그 곳과는 연락이 끊긴다.
export const initial = (start, keep, { hard = false } = {}) => ({ start, hard, left: NIGHT.budget, turn: 0, scanned: [start], repaired: [], bypassed: [], cells: Object.fromEntries(keep.map((id) => [id, NIGHT.cell])), worn: {}, lost: 0, done: false, threat: null, last: null });

export const owned = (s, k) => s.repaired.includes(k) || s.bypassed.includes(k);
export const visible = (s, link) => s.scanned.includes(link.a) || s.scanned.includes(link.b);
export const alive = (s) => Object.keys(s.cells).filter((id) => s.cells[id] > 0);
// 전화할 준비가 끝난 곳: 조사해서 기록을 열었고 줄도 끊기지 않았다. 아침에는 이 수만 센다
export const ready = (s) => alive(s).filter((id) => s.scanned.includes(id));

export const room = (s, id) => NIGHT.cell + (s.scanned.includes(id) ? NIGHT.known : 0);
export const price = (s, type) => COST[type] + (type === 'guard' ? s.worn[s.threat?.k] || 0 : 0);

// 출발과 이어진 모든 곳
export function lit(s) {
  const seen = new Set([s.start]), open = [...s.repaired, ...s.bypassed];
  for (let grew = true; grew;) {
    grew = false;
    for (const k of open) {
      const [a, b] = k.split('|');
      if (seen.has(a) !== seen.has(b)) { seen.add(a).add(b); grew = true; }
    }
  }
  return seen;
}

// 연결의 세기: 두 곳이 함께 나온 답의 수. 우회로는 함께 나온 적이 없어 0이다.
export const strength = (map, k) => map.links[k]?.answers || 0;

// 적은 이은 길 가운데 가장 약한 것을 예고한 뒤 끊는다. 무작위가 없어 다음 표적을 미리 읽을 수 있다.
// 밤은 셋으로 나뉜다. 자정까지는 두 시간 전에 예고하고 끊은 뒤 쉰다. 자정부터는 한 시간 전에 예고한다. 4시부터는 쉬지도 않는다. 깊은 밤(hard)은 자정부터 시작하는 것과 같다.
export const watch = (s) => Math.min(2, Math.floor((s.turn * 3) / NIGHT.hours) + (s.hard ? 1 : 0));
const aim = (map, s) => {
  const k = [...s.repaired, ...s.bypassed].sort((a, b) => strength(map, a) - strength(map, b) || (a < b ? -1 : 1))[0];
  return { ...s, threat: k ? { k, count: watch(s) ? 1 : 2 } : null };
};
function strike(map, s) {
  if (!s.threat) return aim(map, s);
  const { k, count } = s.threat;
  if (count > 1) return { ...s, threat: { k, count: count - 1 } };
  const drop = (list) => list.filter((x) => x !== k);
  const cut = { ...s, lost: s.lost + 1, last: { k, blocked: false }, repaired: drop(s.repaired), bypassed: drop(s.bypassed), threat: null };
  return watch(s) === 2 ? aim(map, cut) : cut;
}
function hour(map, s) {
  const next = strike(map, { ...s, turn: s.turn + 1, last: null }), on = lit(next);
  const cells = Object.fromEntries(Object.entries(s.cells).map(([id, n]) => [id, n && Math.min(room(s, id), n + (on.has(id) ? 1 : -1))]));
  return { ...next, cells, left: Math.min(NIGHT.cap, next.left + NIGHT.income), done: next.turn >= NIGHT.hours || !Object.values(cells).some(Boolean) };
}

// 조건에 맞지 않는 행동은 상태를 그대로 돌려준다. 막기만 시간이 가지 않는다.
export function act(map, s, type, target) {
  if (s.done || (type !== 'wait' && s.left < price(s, type))) return s;
  if (type === 'wait') return hour(map, s);
  const paid = { ...s, left: s.left - (type === 'wait' ? 0 : price(s, type)) };
  if (type === 'guard') return s.threat ? { ...paid, worn: { ...s.worn, [s.threat.k]: (s.worn[s.threat.k] || 0) + 1 }, threat: null, last: { k: s.threat.k, blocked: true } } : s;
  if (type === 'scan') return s.scanned.includes(target) || !map.nodes.some((n) => n.id === target && !n.out) ? s : hour(map, { ...paid, scanned: [...s.scanned, target], cells: s.cells[target] ? { ...s.cells, [target]: s.cells[target] + NIGHT.known } : s.cells });
  const list = { repair: 'repaired', bypass: 'bypassed' }[type], link = { repair: map.links, bypass: map.bypass }[type]?.[target];
  return !link || !visible(s, link) || s[list].includes(target) ? s : hour(map, { ...paid, [list]: [...s[list], target] });
}

// 한 곳까지 가장 싸게 잇는 법과 그 첫 수. 퓨즈와 걸리는 시간을 함께 센다.
export function way(map, s, goal) {
  const best = { [s.start]: { cost: 0, move: null } }, done = new Set();
  const edges = Object.entries({ ...map.links, ...map.bypass });
  for (;;) {
    const at = Object.keys(best).filter((id) => !done.has(id)).sort((a, b) => best[a].cost - best[b].cost)[0];
    if (!at) return null;
    if (at === goal) return best[at];
    done.add(at);
    for (const [k, l] of edges) {
      const to = l.a === at ? l.b : l.b === at ? l.a : null;
      if (!to || done.has(to)) continue;
      const type = map.links[k] ? 'repair' : 'bypass', seen = visible(s, l), free = owned(s, k);
      const cost = best[at].cost + (free ? 0 : COST[type] + 1 + (seen ? 0 : COST.scan + 1));
      if (!best[to] || cost < best[to].cost) best[to] = { cost, move: best[at].move || (free ? null : seen ? { type, target: k, from: at, to } : { type: 'scan', target: at }) };
    }
  }
}

// 관제관의 다음 한 수: 끊기면 아픈 길은 막고, 전지가 적은 곳부터 잇고, 틈이 나면 지키는 병원을 조사하고, 그다음은 둘째 길을 놓는다.
export function advise(map, s) {
  const on = lit(s), need = alive(s), k = s.threat?.k, cut = (x) => ({ ...s, repaired: s.repaired.filter((y) => y !== x), bypassed: s.bypassed.filter((y) => y !== x) });
  const can = (m) => m && s.left >= COST[m.type];
  const hurt = k ? need.filter((id) => on.has(id) && !lit(cut(k)).has(id)) : [];
  if (s.threat?.count === 1 && hurt.length && s.left >= price(s, 'guard') && (hurt.length > 1 || price(s, 'guard') <= 3 || s.cells[hurt[0]] < 3)) return { type: 'guard' };
  const off = need.filter((x) => !on.has(x)).sort((a, b) => s.cells[a] - s.cells[b]);
  for (const id of off) { const m = way(map, s, id)?.move; if (can(m)) return m; }
  const idle = need.find((id) => !s.scanned.includes(id));
  if (off.length) return idle ? { type: 'scan', target: idle } : { type: 'wait' };
  const spare = s.left - (k ? price(s, 'guard') : COST.guard); // 다음에 막을 몫은 남긴다
  const blank = need.filter((id) => !s.scanned.includes(id)).sort((a, b) => s.cells[a] - s.cells[b])[0];
  if (blank) return { type: 'scan', target: blank };
  const weakest = [...s.repaired, ...s.bypassed].sort((a, b) => strength(map, a) - strength(map, b) || (a < b ? -1 : 1));
  for (const x of k ? [k, ...weakest] : weakest) { // 이 길이 끊겨도 버틸 둘째 길
    const fell = need.find((id) => !lit(cut(x)).has(id));
    const m = fell && way({ ...map, links: Object.fromEntries(Object.entries(map.links).filter(([y]) => y !== x)), bypass: Object.fromEntries(Object.entries(map.bypass).filter(([y]) => y !== x)) }, cut(x), fell)?.move;
    if (m && spare >= COST[m.type]) return m;
  }
  return { type: 'wait' };
}

// 관제관이 시킨 대로만 했을 때의 끝
export function rehearse(map, start, keep, rules) {
  let s = initial(start, keep, rules);
  while (!s.done) { const m = advise(map, s); s = act(map, s, m.type, m.target); }
  return s;
}

// 오늘 밤의 출발과 먼저 골라 둘 세 곳. 출발은 처음 고른 세 곳과 바로 이어지지 않는 건물에서 찾아, 길을 골라야 하게 한다. 흔들고 남은 곳이 먼저다. 시킨 대로 하면 다 지킬 수 있는 조합을 찾는다.
export function night(map, first = []) {
  const live = map.nodes.filter((n) => !n.out), all = Object.values({ ...map.links, ...map.bypass });
  let best = null;
  for (const { id: start } of live) {
    const near = Object.fromEntries(live.map((n) => [n.id, way(map, initial(start, []), n.id)?.cost]));
    const pool = live.filter((n) => n.id !== start && near[n.id]).sort((a, b) => first.includes(b.slug) - first.includes(a.slug) || b.answers - a.answers).map((n) => n.id);
    if (pool.length < 3) continue;
    for (const keep of [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]].map((p) => p.map((i) => pool[i]))) {
      if (keep.includes(undefined)) continue;
      const kept = ready(rehearse(map, start, keep)).length, mine = keep.filter((id) => first.includes(live.find((n) => n.id === id).slug)).length;
      const direct = keep.filter((id) => all.some((l) => (l.a === start && l.b === id) || (l.b === start && l.a === id))).length;
      const worth = kept * 100 + mine * 10 - direct * 4 - (first.includes(live.find((n) => n.id === start).slug) ? 5 : 0);
      if (!best || worth > best.worth) best = { start, pool, keep, worth };
    }
  }
  return best && { start: best.start, pool: best.pool, keep: best.keep };
}
