// 추리 규칙. AI가 댄 이름마다 가려진 설명과 단서를 보고 「전화한다」와 「뺀다」 가운데 하나를 고른다.
// 정답은 lib/kind.mjs가 GenRank의 업체 설명으로 나눈 것이다. 설명으로 알 수 없는 이름은 무엇을 골라도 벌이 없다.
export const RULE = { wasted: 3, goal: 3, force: 3 }; // 헛전화 세 통이면 끝, 전화할 곳 세 곳, 단서를 열지 않고 맞혔을 때의 타격
export const CLUES = { mates: 1, cited: 1, bare: 2 }; // 단서를 열 때 줄어드는 타격: 함께 나온 이름, 인용한 사이트, 가린 말

// AI의 체력. 가린 말을 늘 벗기면(타격 1) 모자라고, 몇 이름은 추리로 맞혀야 꺾는다
export const health = (names) => Math.ceil(names.filter((v) => v.kind !== 'unknown').length * 2.2);

export const begin = (names) => ({ names, at: 0, open: [], hits: 0, hp: health(names), hurt: 0, log: [] });
const count = (s, how) => s.log.filter((x) => x === how).length;
export const wasted = (s) => count(s, 'wasted');
export const beaten = (s) => s.hits > 0 && !s.hp;
export const kept = (s) => s.names.filter((_, i) => s.log[i] === 'kept');
export const over = (s) => s.log.length >= s.names.length || wasted(s) >= RULE.wasted;
export const force = (s) => Math.max(1, RULE.force - s.open.reduce((n, k) => n + CLUES[k], 0));

// kept 병원에 전화 · wasted 헛전화 · cut 회사를 뺌 · lost 병원을 놓침 · open 알 수 없음
const result = (kind, call) => (kind === 'unknown' ? 'open' : kind === 'place' ? (call ? 'kept' : 'lost') : call ? 'wasted' : 'cut');

// exact: 빈칸의 말까지 맞혔다. 가린 말을 벗기지 않았으면 타격이 1 늘어난다
export function judge(s, call, exact = false) {
  if (s.log.length > s.at || over(s)) return s; // 답한 이름은 다시 고르지 못한다
  const how = result(s.names[s.at].kind, call), good = how === 'kept' || how === 'cut', hurt = good ? Math.min(s.hp, force(s) + (exact && !s.open.includes('bare'))) : 0;
  return { ...s, log: [...s.log, how], hits: s.hits + good, hurt, hp: s.hp - hurt };
}
export const look = (s, clue) => (s.open.includes(clue) || s.log.length > s.at ? s : { ...s, open: [...s.open, clue] });
export const next = (s) => (s.log.length > s.at && !over(s) ? { ...s, at: s.at + 1, open: [] } : s);
