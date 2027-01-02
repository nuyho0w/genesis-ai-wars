// 방문자 한 사람이 GenRank 하루 한도를 다 쓰지 못하게 한다.
// shortcut: 서버 인스턴스마다 따로 센다. 방문자가 크게 늘면 공용 저장소(예: Vercel KV)로 옮긴다
const log = new Map();
export function allow(who, most, ms, now = Date.now()) {
  const past = (log.get(who) || []).filter((t) => now - t < ms);
  if (past.length >= most) return false;
  if (log.size > 5000) log.clear();
  log.set(who, [...past, now]);
  return true;
}
export const visitor = (headers) => headers.get('x-forwarded-for')?.split(',')[0].trim() || 'here';
