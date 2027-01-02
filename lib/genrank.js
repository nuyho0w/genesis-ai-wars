import { after } from 'next/server';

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
let failed = 0; // 못 읽은 직후에는 화면의 요청마다 다시 기다리지 않는다
export async function latestWeek() {
  if (Date.now() - failed < 30000) return '';
  try {
    const key = process.env.GENRANK_API_KEY;
    const res = await fetch(`${BASE}/runs?language=ko&scope=national&weeks=4`, {
      headers: { Authorization: `Bearer ${key}` }, next: { revalidate: 3600 }, signal: AbortSignal.timeout(4000),
    });
    const done = (await res.json()).runs.filter((r) => r.status === 'completed').map((r) => r.week_start);
    return done.sort().at(-1) || '';
  } catch { failed = Date.now(); return ''; } // 주를 못 읽으면 하루 캐시만 쓴다
}

async function read(path, params, week, seconds) {
  const key = process.env.GENRANK_API_KEY;
  if (!key) throw new Error('.env.local에서 GENRANK_API_KEY를 읽지 못했습니다. 저장 후 서버를 다시 켜 주세요.');
  const url = new URL(BASE + path);
  url.search = new URLSearchParams({ language: 'ko', ...params });
  let res;
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${key}`, ...(week && { 'X-Cache-Week': week }) },
      next: { revalidate: seconds },
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error(REASON[503]);
  }
  if (!res.ok) throw Object.assign(new Error(REASON[res.status] || `GenRank 오류 ${res.status}`), { status: res.status });
  return res.json();
}

// 방문자가 늘어도 경로당 하루 1회 호출. 새 주로 바뀐 직후 한도에 걸리면 저장해 둔 지난주 응답으로 버틴다.
// 측정일인 일요일에는 키 한도가 분당 10회로 줄기 때문이다. 화면의 측정 주는 응답에 적힌 값을 쓰므로 어긋나지 않는다.
export async function api(path, params = {}) {
  const week = await latestWeek();
  try { return await read(path, params, week, 86400); }
  catch (e) {
    if (!week || (e.status && e.status !== 429 && e.status !== 503)) throw e;
    const before = new Date(Date.parse(week) - 7 * 864e5).toISOString().slice(0, 10);
    return read(path, params, before, 86400).catch(() => { throw e; });
  }
}

// 업체 설명과 공식 사이트. 거의 바뀌지 않아 30일 저장한다. 못 읽은 곳은 빠지고, 다음 방문 때 다시 읽는다.
export async function profiles(slugs) {
  const list = await Promise.all([...new Set(slugs)].map(async (slug) => {
    const e = (await read(`/entities/${encodeURIComponent(slug)}`, {}, '', 2592000).catch(() => null))?.entity;
    return e && [slug, { text: e.description || '', site: e.website ? (/^https?:\/\//i.test(e.website) ? e.website : `https://${e.website}`) : '' }];
  }));
  return Object.fromEntries(list.filter(Boolean));
}

// 이름으로 찾기. 뜻만 비슷한 결과(semantic)는 다른 곳일 수 있어 버린다. 이름은 거의 바뀌지 않아 7일 저장한다
// shortcut: 방문자가 새 이름을 많이 넣으면 하루 한도(1,000회)를 쓴다. 그때는 방문자별 횟수 제한을 더한다
export const find = async (q) => (await read('/entities/search', { q, limit: 5 }, '', 604800)).entities?.find((e) => e.match?.kind !== 'semantic') || null;

// 첫 HTML에 내용을 담으려고 로딩 화면 대신 기다린다. 오래 걸리면 안내를 보이고, 요청은 뒤에서 끝내 저장해 둔다.
export const SLOW = 'GenRank 응답이 느립니다. 받은 자료는 저장되니 잠시 뒤 다시 불러오면 바로 열립니다.';
export async function soon(work, ms = 8000) {
  let timer;
  after(() => work.catch(() => {}));
  const late = new Promise((_, fail) => { timer = setTimeout(() => fail(new Error(SLOW)), ms); });
  try { return await Promise.race([work, late]); } finally { clearTimeout(timer); }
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
// 지난 주의 답. 이미 끝난 측정이라 바뀌지 않는다
export const past = (slug, week) => read(`/questions/${encodeURIComponent(slug)}/results`, { week }, '', 2592000);
