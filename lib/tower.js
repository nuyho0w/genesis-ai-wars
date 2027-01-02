// 첫 화면에 세울 질문 하나와 그 답에 자주 나온 열 곳.
import { CATEGORY, find, past, profiles } from './genrank';
import { asked, mistaken, openers } from './facts.mjs';
import { kind, roster } from './kind.mjs';
import { question } from './question';

// 기본 구역에서 먼저 보여 줄 질문. 이름·횟수·설명은 모두 GenRank 응답에서 읽고, 여기에는 어떤 질문을 열지만 적는다.
const SHOW = [
  { slug: 'dental-network-brands-affordable', text: '합리적인 가격의 네트워크 치과 브랜드는?' }, // 첫 판은 병원과 회사가 섞인 질문이어야 고를 거리가 있다
  { slug: 'health-dental-best-implant-3', text: '임플란트로 유명한 치과 브랜드 어디야?' },
  { slug: 'health-orthodontics-best-general', text: '치아교정으로 유명한 치과 브랜드 추천해 줘' },
  { slug: 'health-implant-best-general', text: '임플란트 잘하기로 유명한 네트워크 치과 추천해 줘' },
];
// 다른 진료에서 병원이 아닌 이름이 섞인 질문. 2026-12-27 측정에서 진료 12개의 질문을 모두 세어 골랐다(나머지는 거의 열 곳이 다 병원이었다)
const MIXED = [
  { slug: 'health-dermatology-best-acne-scars', text: '여드름 흉터 치료 잘하는 피부과 추천해 줘', zone: 'services-health-dermatology' },
  { slug: 'health-antiaging-surgery-best-general-2', text: '실리프팅 잘하는 성형외과 추천해 줘', zone: 'services-health-antiaging-surgery' },
  { ...SHOW[0], zone: CATEGORY },
];
export const mixed = (category) => MIXED.filter((q) => q.zone !== category);
export const isShown = (slug) => SHOW.some((q) => q.slug === slug);
export const choices = (category, asks) => (category === CATEGORY ? SHOW : asks.slice(0, 4).map(({ slug, text }) => ({ slug, text })));
export const ask = (slug) => question(slug).catch(() => null);

// 내가 AI에게 받은 이름들. GenRank에서 찾은 이름은 4주 동안 나온 횟수와 설명을 붙이고, 못 찾은 이름은 「모름」으로 세운다
export async function mine(list) {
  const got = await Promise.allSettled(list.map(find));
  if (got.every((g) => g.status === 'rejected')) throw got[0].reason;
  const found = got.map((g) => g.value), about = await profiles(found.filter(Boolean).map((e) => e.slug));
  const seen = new Set(), often = [];
  list.forEach((name, i) => {
    const e = found[i], slug = e?.slug || `none-${i}`;
    if (seen.has(slug)) return;
    seen.add(slug);
    if (got[i].status === 'fulfilled' && !e) about[slug] = { text: '', site: '' };
    often.push({ slug, name: e?.name || name, given: e && e.name !== name ? name : '', mentions: e?.score_summary?.mentions_4w || 0, trials: e?.score_summary?.trials_4w || 0 });
  });
  often.sort((a, b) => b.mentions - a.mentions);
  return { often, about, keys: found.flatMap((e) => (e?.categories || []).map((c) => c.key)), known: found.some(Boolean) };
}

const weeksBefore = (week) => [1, 2, 3].map((n) => new Date(Date.parse(week) - n * 7 * 864e5).toISOString().slice(0, 10));
const old = (slug, w) => past(slug, w).then((r) => (r.week_start === w ? asked(r) : null)).catch(() => null);
// 이 질문에서 AI가 회사를 병원으로 추천한 일. 이번 주 답부터 보고, 없으면 지난 3주를 거슬러 찾는다
export async function mixup(slug, names) {
  const now = await ask(slug);
  if (!now) return null;
  let m = mistaken(now, names);
  for (const w of m ? [] : weeksBefore(now.week)) { const r = await old(slug, w); if (r && (m = mistaken(r, names))) break; }
  return m && { ...m, q: now.slug };
}

// 첫 화면의 사실: 「치과」를 물었을 때 AI가 맨 처음 댄 이름이 병원이었는지, 4주의 답을 하나씩 센다. 지난 주는 30일 저장한다
export const PROOF = SHOW[1];
export async function firsts() {
  const now = await ask(PROOF.slug);
  if (!now) return null;
  const weeks = [now, ...(await Promise.all(weeksBefore(now.week).map((w) => old(PROOF.slug, w)))).filter(Boolean)];
  const about = await profiles(weeks.flatMap((w) => w.models.flatMap((m) => m.named.slice(0, 1).map((e) => e.slug))));
  const got = openers(weeks, (slug) => kind(about[slug]?.text));
  return got && { ...got, ...PROOF };
}

// 기본 구역의 질문을 모두 훑어 질문마다 남는 곳을 센다. 호출 한도를 아끼려고 하나씩 읽고, 덜 읽혔으면 말하지 않는다.
export async function survey() {
  const rows = [];
  for (const q of SHOW) {
    const r = await ask(q.slug);
    if (!r?.often.length) return null;
    const { names, left, unsure, said, saidLeft } = roster(r.often, await profiles(r.often.slice(0, 10).map((e) => e.slug)));
    if (names.some((n) => !n.read)) return null;
    rows.push({ ...q, left, unsure, said, saidLeft, all: names.length, week: r.week });
  }
  return rows;
}
