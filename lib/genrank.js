// 서버 전용. 키는 여기서만 읽는다.
const BASE = process.env.GENRANK_BASE || 'https://www.genrank.com/api/v2';
export const CATEGORY = process.env.GENRANK_CATEGORY || 'services-health-dental';
export const SITE = 'https://www.genrank.com/ko-kr';

const REASON = {
  401: 'API 키가 없거나 만료됐습니다.',
  404: '해당 데이터가 GenRank에 없습니다.',
  429: '요청 한도를 넘었습니다. 잠시 뒤 다시 열어 주세요.',
  503: 'GenRank 응답이 없습니다. 잠시 뒤 다시 열어 주세요.',
};

// 마지막으로 끝난 측정 주. 주가 바뀌면 아래 캐시 열쇠가 바뀌어 모든 응답을 새로 읽는다.
export async function latestWeek() {
  try {
    const key = process.env.GENRANK_API_KEY;
    const res = await fetch(`${BASE}/runs?language=ko&scope=national&weeks=4`, {
      headers: { Authorization: `Bearer ${key}` }, next: { revalidate: 3600 }, signal: AbortSignal.timeout(5000),
    });
    const done = (await res.json()).runs.filter((r) => r.status === 'completed').map((r) => r.week_start);
    return done.sort().at(-1) || '';
  } catch { return ''; } // 주를 못 읽으면 하루 캐시만 쓴다
}

export async function api(path, params = {}) {
  const key = process.env.GENRANK_API_KEY;
  if (!key) throw new Error('.env.local에서 GENRANK_API_KEY를 읽지 못했습니다. 저장 후 서버를 다시 켜 주세요.');
  const url = new URL(BASE + path);
  url.search = new URLSearchParams({ language: 'ko', ...params });
  const week = await latestWeek();
  let res;
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${key}`, 'X-Cache-Week': week },
      next: { revalidate: 86400 }, // 방문자가 늘어도 경로당 하루 1회 호출
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error(REASON[503]);
  }
  if (!res.ok) throw Object.assign(new Error(REASON[res.status] || `GenRank 오류 ${res.status}`), { status: res.status });
  return res.json();
}

// 기본 구역과 같은 상위 분류의 구역들. 목록을 못 받으면 선택창만 숨긴다.
export async function zones() {
  const list = (await extra('/categories', { limit: 1000 }))?.categories || [];
  const me = list.find((c) => c.key === CATEGORY);
  return me ? [me, ...list.filter((c) => c.parent_key === me.parent_key && c.key !== CATEGORY)].slice(0, 12) : [];
}
export const graph = (key) => api(`/categories/${encodeURIComponent(key)}/graph`, { nodes: 50, min_answers: 1, domains: 30 });

// 부가 데이터는 실패해도 대전은 진행한다.
export const extra = (path, params) => api(path, params).catch(() => null);

export const matrix = (key = CATEGORY) => api(`/categories/${encodeURIComponent(key)}/matrix`, { limit: 50 });
export const rankings = (key) => api(`/categories/${encodeURIComponent(key)}/rankings`);
export const questions = (key) => api(`/categories/${encodeURIComponent(key)}/questions`, { limit: 20 });
export const answers = (slug) => api(`/questions/${encodeURIComponent(slug)}/results`);
