// 날짜 문자열로 정해지는 섞기: 같은 날에는 누구에게나 같은 임무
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

// SIGNAL RECOVERY 규칙. 수치와 판정은 게임 규칙이며 GenRank의 평가가 아니다.
export const BUDGET = 12;
const PAR = 8; // 임무의 필수 목표는 이 비용 안에서 풀린다. 나머지는 방어와 추가 목표에 쓴다.
export const POINTS = { goal: 100, bonus: 50, left: 5, named: 3 };
const WARN = 2; // 예고 뒤 이 수만큼 행동하면 끊긴다
export const COST = { scan: 1, repair: 2, bypass: 3, guard: 1 };
const SIZE = 14; // 휴대폰 화면에 올릴 수 있는 노드 수
const RARE = 6; // 지도에서 이 수 이하의 대상만 인용한 출처만 우회로가 된다. 3이면 답변망이 세 덩어리로 끊겨 날마다 같은 길만 나온다

export const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function buildMap(graph) {
  const nodes = [...(graph?.nodes || [])].sort((a, b) => b.answers - a.answers).slice(0, SIZE);
  const ids = new Set(nodes.map((n) => n.id));
  const edges = (graph?.edges || []).filter((e) => ids.has(e.a) && ids.has(e.b));
  const links = {};
  for (const e of edges) links[key(e.a, e.b)] = { a: e.a, b: e.b, answers: e.answers };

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

const step = (map, k) => (map.links[k] ? COST.repair : map.bypass[k] ? COST.bypass : Infinity);

// 모든 정보를 안다고 할 때의 최소 비용. 처음엔 출발점만 조사된 상태라 k칸 경로에는 조사 floor(k/2)번이 든다.
export function cheapest(map, start, goal, limit = PAR) {
  let best = Infinity;
  const walk = (at, seen, cost, hops) => {
    if (at === goal) { best = Math.min(best, cost + Math.floor(hops / 2) * COST.scan); return; }
    if (cost >= best) return;
    for (const { id } of map.nodes) {
      if (seen.has(id)) continue;
      const c = cost + step(map, key(at, id));
      if (c > limit) continue;
      seen.add(id);
      walk(id, seen, c, hops + 1);
      seen.delete(id);
    }
  };
  walk(start, new Set([start]), 0, 0);
  return best;
}

// 날짜로 정해지는 임무. 바로 이어진 쌍은 빼고, PAR 안에서 풀리는 것만 고른다. 없으면 null.
// 자원은 목표와 추가 목표를 잇는 데 드는 값에 여유(spare)를 더해 임무마다 정한다.
export function mission(map, seed, { extras = 2, spare = 2, warn = WARN } = {}) {
  const pairs = [];
  for (const s of map.nodes)
    for (const g of map.nodes)
      if (s.id !== g.id && !map.links[key(s.id, g.id)] && !map.bypass[key(s.id, g.id)]) pairs.push([s.id, g.id]);
  for (const [start, goal] of shuffle(pairs, seed)) {
    const best = cheapest(map, start, goal);
    if (best >= 5 && best <= PAR) {
      const others = map.nodes.map((n) => n.id).filter((id) => id !== start && id !== goal);
      const bonus = [];
      for (const id of shuffle(others, `${seed}:bonus`)) {
        if (!map.links[key(start, id)] && cheapest(map, start, id) <= PAR) bonus.push(id); // 바로 옆은 거저 얻으므로 뺀다
        if (bonus.length === extras) break;
      }
      bonus.length = Math.min(bonus.length, extras);
      const near = (id, i) => Math.min(...[start, goal, ...bonus.slice(0, i)].map((from) => cheapest(map, from, id)));
      return { start, goal, best, bonus, rules: { budget: bonus.reduce((sum, id, i) => sum + near(id, i), best) + spare, warn } };
    }
  }
  return null;
}

// warn 0 이면 적이 없다
export const guardCost = (state) => COST.guard + state.locked.length; // 쓸 때마다 비싸진다
export const initial = (start, { budget = BUDGET, warn = WARN } = {}) => ({ left: budget, warn, scanned: [start], repaired: [], bypassed: [], locked: [], lost: 0, done: false, turn: 0, threat: null, last: null });

export const visible = (state, link) => state.scanned.includes(link.a) || state.scanned.includes(link.b);

const usable = (s) => [...s.repaired, ...s.bypassed];

export function path(map, state, start, goal) {
  const open = usable(state);
  const queue = [[start]];
  const seen = new Set([start]);
  while (queue.length) {
    const p = queue.shift();
    const at = p[p.length - 1];
    if (at === goal) return p;
    for (const k of open) {
      const [a, b] = k.split('|');
      const next = a === at ? b : b === at ? a : null;
      if (next && !seen.has(next)) { seen.add(next); queue.push([...p, next]); }
    }
  }
  return null;
}

// 연결의 세기: 두 곳이 함께 나온 답의 수. 우회로는 함께 나온 적이 없어 0이다.
export const strength = (map, k) => map.links[k]?.answers || 0;

// 적의 차단: 이은 길 가운데 가장 약한 것을 예고하고 warn 번 행동한 뒤 끊는다. 끊은 직후 한 번은 쉰다.
// 무작위가 없어 다음 표적을 미리 읽을 수 있다. 방어한 길은 노리지 않는다.
const prey = (map, state) => usable(state).filter((k) => !state.locked.includes(k)).sort((a, b) => strength(map, a) - strength(map, b) || (a < b ? -1 : 1))[0] || null;
function enemy(map, state) {
  const turn = state.turn + 1, { threat } = state;
  if (!state.warn) return { ...state, turn };
  if (threat?.count > 1) return { ...state, turn, last: null, threat: { ...threat, count: threat.count - 1 } };
  if (threat) {
    const drop = (list) => list.filter((k) => k !== threat.k);
    return { ...state, turn, lost: state.lost + 1, last: { k: threat.k, blocked: false }, repaired: drop(state.repaired), bypassed: drop(state.bypassed), threat: null };
  }
  const k = prey(map, state);
  return { ...state, turn, last: null, threat: k ? { k, count: state.warn } : null };
}

// 조건에 맞지 않는 행동은 상태를 그대로 돌려준다.
export function act(map, state, type, target) {
  if (state.done) return state;
  if (type === 'extract') return { ...state, done: true };
  const cost = type === 'guard' ? guardCost(state) : COST[type];
  if (state.left < cost) return state;
  const paid = { ...state, left: state.left - cost };
  if (type === 'guard') { // 예고를 지우고 그 길을 잠근다. 적의 차례를 넘기지 않는다
    if (!state.threat) return state;
    return { ...paid, locked: [...state.locked, state.threat.k], threat: null, last: { k: state.threat.k, blocked: true } };
  }
  if (type === 'scan') {
    if (state.scanned.includes(target) || !map.nodes.some((n) => n.id === target && !n.out)) return state;
    return enemy(map, { ...paid, scanned: [...state.scanned, target] });
  }
  const list = { repair: 'repaired', bypass: 'bypassed' }[type];
  const link = type === 'bypass' ? map.bypass[target] : map.links[target];
  if (!link || !visible(state, link) || state[list].includes(target)) return state;
  return enemy(map, { ...paid, [list]: [...state[list], target] });
}

// 출발–목표 길 가운데 한 선당 세기의 평균이 가장 큰 값
export function named(map, state, start, goal) {
  let best = 0;
  const walk = (at, seen, sum, hops) => {
    if (at === goal) { best = Math.max(best, sum / hops); return; }
    for (const k of usable(state)) {
      const [a, b] = k.split('|');
      const next = a === at ? b : b === at ? a : null;
      if (next && !seen.has(next)) walk(next, new Set([...seen, next]), sum + strength(map, k), hops + 1);
    }
  };
  walk(start, new Set([start]), 0, 0);
  return Math.round(best);
}

// 필수 목표가 끊긴 채 끝나면 0점.
export function score(map, state, { start, goal, bonus }) {
  const win = !!path(map, state, start, goal);
  const got = bonus.filter((id) => path(map, state, start, id));
  const avg = win ? named(map, state, start, goal) : 0;
  return { win, got, avg, total: win ? POINTS.goal + got.length * POINTS.bonus + state.left * POINTS.left + avg * POINTS.named : 0 };
}
