// 거르기 규칙. AI가 댄 이름마다 「전화한다」와 「거른다」 가운데 하나를 고른다.
// 정답은 lib/kind.mjs가 GenRank의 업체 설명으로 나눈 것이다. 설명으로 알 수 없는 이름은 무엇을 골라도 벌이 없다.
export const RULE = { wasted: 3, looks: 3, goal: 3 }; // 헛전화 세 통이면 끝, 설명 보기 세 번, 전화할 곳 세 곳

export const begin = (names) => ({ names, at: 0, looks: RULE.looks, opened: false, streak: 0, log: [] });
const count = (s, how) => s.log.filter((x) => x === how).length;
export const wasted = (s) => count(s, 'wasted');
export const right = (s) => count(s, 'kept') + count(s, 'cut');
export const kept = (s) => s.names.filter((_, i) => s.log[i] === 'kept');
export const over = (s) => s.log.length >= s.names.length || wasted(s) >= RULE.wasted;

// kept 병원에 전화 · wasted 헛전화 · cut 회사를 거름 · lost 병원을 놓침 · open 알 수 없음
const result = (kind, call) => (kind === 'unknown' ? 'open' : kind === 'place' ? (call ? 'kept' : 'lost') : call ? 'wasted' : 'cut');

export function judge(s, call) {
  if (s.log.length > s.at || over(s)) return s; // 답한 이름은 다시 고르지 못한다
  const how = result(s.names[s.at].kind, call);
  return { ...s, log: [...s.log, how], streak: how === 'kept' || how === 'cut' ? s.streak + 1 : how === 'open' ? s.streak : 0 };
}
export const look = (s) => (s.opened || !s.looks || s.log.length > s.at ? s : { ...s, looks: s.looks - 1, opened: true });
export const next = (s) => (s.log.length > s.at && !over(s) ? { ...s, at: s.at + 1, opened: false } : s);
