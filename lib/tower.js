// 첫 화면에 세울 질문 하나와 그 답에 자주 나온 열 곳.
import { CATEGORY, profiles } from './genrank';
import { roster } from './kind.mjs';
import { question } from './question';

// 기본 구역에서 먼저 보여 줄 질문. 이름·횟수·설명은 모두 GenRank 응답에서 읽고, 여기에는 어떤 질문을 열지만 적는다.
const SHOW = [
  { slug: 'dental-network-brands-affordable', text: '합리적인 가격의 네트워크 치과 브랜드는?' }, // 첫 판은 병원과 회사가 섞인 질문이어야 고를 거리가 있다
  { slug: 'health-dental-best-implant-3', text: '임플란트로 유명한 치과 브랜드 어디야?' },
  { slug: 'health-orthodontics-best-general', text: '치아교정으로 유명한 치과 브랜드 추천해 줘' },
  { slug: 'health-implant-best-general', text: '임플란트 잘하기로 유명한 네트워크 치과 추천해 줘' },
];
export const isShown = (slug) => SHOW.some((q) => q.slug === slug);
export const choices = (category, asks) => (category === CATEGORY ? SHOW : asks.slice(0, 4).map(({ slug, text }) => ({ slug, text })));
export const ask = (slug) => question(slug).catch(() => null);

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
