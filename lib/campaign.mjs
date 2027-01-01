// 캠페인 5개 장. 이야기는 게임 설정이며 실제 거점(기관)이 무엇을 했다고 말하지 않는다.
import { COST, act, initial, key, mission, path, price, visible } from './recovery.mjs';

const hq = (text) => ({ who: 'hq', text });
const foe = (text) => ({ who: 'foe', text });
const me = (text) => ({ who: 'me', text });

export const PROLOGUE = [
  { ...hq('사람들은 이제 궁금한 것을 AI에게 먼저 묻는다. 어느 곳이 좋은지, 어디로 가야 하는지.'), sky: 'calm' },
  { ...hq('AI의 답에는 여러 곳이 함께 이름을 올린다. 한 답에 같이 나온 곳끼리는 길이 생긴다. 그 길 전체가 답변망이다.'), sky: 'calm' },
  { ...hq('그런데 오늘 새벽, 정체를 알 수 없는 신호가 답변망을 끊기 시작했다. 우리는 그것을 노이즈라 부른다.'), sky: 'broken' },
  { ...foe('묻 지  마 라.  남 는  건  잡 음 뿐.'), sky: 'noise' },
  { ...me('복구 요원, 접속했습니다. 무엇부터 하면 됩니까?'), sky: 'broken' },
  { ...hq('끊긴 길을 다시 잇는 게 네 일이다. 방법은 현장에서 한 수씩 알려 주겠다. 작전실로 와라.'), sky: 'calm' },
];

export const EPILOGUE = [
  { ...foe('…  연 결  …  왜  …  멈 추 지  않 지 …'), sky: 'noise' },
  { ...hq('누군가 계속 묻고, 누군가 계속 잇기 때문이다.'), sky: 'restore' },
  { ...me('전 구역 신호 확인. 답변망이 돌아왔습니다.'), sky: 'restore' },
  { ...hq('수고했다, 요원. 길은 또 끊길 수 있다. 그때도 부탁한다.'), sky: 'calm' },
];

export const CHAPTERS = [
  { n: 1, title: '첫 교신', goal: '길 잇는 법을 익힌다', rules: { budget: 14, warn: 0 }, extras: 0,
    intro: [hq('첫 임무는 훈련을 겸한다. 지도의 기둥 하나가 AI 답에 나온 곳, 우리가 거점이라 부르는 곳이다.'), me('알겠습니다. 안내해 주십시오.')],
    outro: [hq('좋다. 손이 빠르군.'), foe('…  찾 았 다.'), hq('들었나. 놈이 우리를 알아챘다.')] },
  { n: 2, title: '적의 손길', goal: '예고된 차단을 막는다', rules: { budget: 11, warn: 2 }, extras: 0,
    intro: [foe('잇 는  족 족  끊 어  주 마.'), hq('놈이 노리는 연결은 끊기기 전에 빨갛게 표시된다. 방어하거나, 다른 길로 돌아가라.'), hq('방어는 쓸 때마다 자원이 1씩 더 든다. 정말 지킬 길에만 써라.')],
    outro: [hq('차단을 뚫었다. 하지만 신호가 더 깊은 구역에서 올라오고 있다.')] },
  { n: 3, title: '갈림길', goal: '지킬 것과 버릴 것을 고른다', rules: { budget: 11, warn: 2 }, extras: 1,
    intro: [hq('이번 구역에는 추가 거점이 하나 있다. 이어 두면 점수가 오르지만 자원이 더 든다.'), me('둘 다 살리겠습니다.'), hq('욕심내다 목표를 놓치면 아무것도 남지 않는다. 판단은 네 몫이다.')],
    outro: [hq('판단이 좋았다. 놈의 본대가 움직인다.')] },
  { n: 4, title: '포위망', goal: '추가 거점 두 곳을 노린다', rules: { budget: 11, warn: 2 }, extras: 2,
    intro: [foe('사 방 이  내  것 이 다.'), hq('거점이 넓게 흩어졌다. 자원이 빠듯하니 한 수도 낭비하지 마라.')],
    outro: [hq('포위를 뚫었다. 남은 건 심장부 하나다.')] },
  { n: 5, title: '심장부', goal: '빨라진 차단을 뚫는다', rules: { budget: 14, warn: 1 }, extras: 2,
    intro: [foe('여 기 까 지  왔 군.  이 젠  기 다 리 지  않 는 다.'), hq('차단이 빨라졌다. 표적이 잡히면 다음 행동에 바로 끊긴다.'), me('알겠습니다. 끝내고 오겠습니다.')],
    outro: [foe('아 …  직 …')] },
];

function paths(map, from, to) {
  const out = [];
  const walk = (p) => {
    const at = p[p.length - 1];
    if (at === to) return out.push(p);
    if (p.length > 4) return;
    for (const { id } of map.nodes) if (!p.includes(id) && (map.links[key(at, id)] || map.bypass[key(at, id)])) walk([...p, id]);
  };
  walk([from]);
  return out.sort((a, b) => a.length - b.length);
}

// 이 규칙에서 목표까지 이을 방법이 실제로 있는지 확인한다.
export function winnable(map, m, rules) {
  return paths(map, m.start, m.goal).slice(0, 20).some((p) => {
    const links = p.slice(1).map((id, i) => key(p[i], id));
    const moves = [['guard'], ...p.map((id) => ['scan', id]), ...links.flatMap((k) => (map.links[k] ? [['repair', k], ['verify', k]] : [['bypass', k]]))];
    const seen = new Set();
    const walk = (s) => {
      if (path(map, s, m.start, m.goal)) return true;
      const id = JSON.stringify([s.left, s.guards, s.scanned, s.repaired, s.verified, s.bypassed, s.cut, s.turn, s.threat, s.guarded]);
      if (seen.has(id) || seen.size > 3000 || s.left < COST.guard) return false;
      seen.add(id);
      return moves.some(([t, x]) => { const next = act(map, s, t, x); return next !== s && walk(next); });
    };
    return walk(initial(m.start, m.seed, rules));
  });
}

// 튜토리얼 안내: 남은 비용이 가장 적은 경로의 다음 한 수. 길이 이어졌으면 extract, 방법이 없으면 null.
export function nextMove(map, s, m) {
  if (path(map, s, m.start, m.goal)) return { type: 'extract' };
  let best = null;
  for (const p of paths(map, m.start, m.goal)) {
    let cost = 0, move = null;
    for (let i = 0; i + 1 < p.length; i++) {
      const k = key(p[i], p[i + 1]), link = map.links[k] || map.bypass[k];
      if (s.repaired.includes(k) || s.bypassed.includes(k)) continue;
      const type = map.links[k] ? 'repair' : 'bypass';
      const scan = !visible(s, link);
      cost += price(s, type, k) + (scan ? COST.scan : 0);
      move ||= scan ? { type: 'scan', node: p[i] } : { type, k, from: p[i], to: p[i + 1] };
    }
    if (move && cost <= s.left && (!best || cost < best.cost)) best = { ...move, cost };
  }
  return best;
}

// 날짜마다 장별 임무를 뽑되, 깰 수 있는 것만 낸다. 없으면 null.
export function pick(map, day, chapter) {
  for (let i = 0; i < 30; i++) {
    const m = mission(map, `${day}/${chapter.n}/${i}`, chapter.extras);
    if (m && m.bonus.length === chapter.extras && winnable(map, m, chapter.rules)) return m;
  }
  return null;
}

export const stars = ({ win, got, bonus, used, best, left }) =>
  !win ? 0 : 1 + (bonus ? +(got === bonus) : +(used <= best + 2)) + +(left >= 2);
