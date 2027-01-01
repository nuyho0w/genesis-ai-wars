import { CATEGORY, graph, matrix, questions, rankings, zones } from '../lib/genrank';
import { facts, moved, network, reach, splits } from '../lib/facts.mjs';
import { buildMap, mission } from '../lib/recovery.mjs';
import { CHAPTERS, pick } from '../lib/campaign.mjs';
import Game from './Game';

export const dynamic = 'force-dynamic';

// 임무를 고르는 계산은 데이터가 바뀔 때만 한 번 한다.
const memo = new Map();

export async function generateMetadata({ searchParams }) {
  const { c } = await searchParams;
  const found = c && (await zones()).find((z) => z.key === c);
  const url = found && found.key !== CATEGORY ? `/?c=${encodeURIComponent(found.key)}` : '/';
  const name = found?.name_ko || (await zones()).find((z) => z.key === CATEGORY)?.name_ko || '';
  const title = `${name} 예약 전에, AI가 함께 부르는 곳 확인하기`.trim();
  const description = 'AI 답변에 함께 나온 곳을 길로 잇는 3분 게임. GenRank.com의 실제 측정 데이터와 근거 링크를 함께 봅니다.';
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url } };
}

export default async function Page({ searchParams }) {
  const { c, demo } = await searchParams;
  const list = await zones();
  const category = list.some((z) => z.key === c) ? c : CATEGORY; // 목록에 있는 구역만 받는다
  let g;
  let m, q, r;
  try { [g, m, q, r] = await Promise.all([graph(category), ...[matrix, questions, rankings].map((read) => read(category).catch(() => null))]); }
  catch (e) { return <p className="notice">{e.message} <a href="/">다시 불러오기</a></p>; }
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  const map = buildMap(g);
  const id = JSON.stringify([category, today, map.nodes.map((n) => n.id), Object.keys(map.links)]);
  if (!memo.has(id)) { if (memo.size > 20) memo.clear(); memo.set(id, { daily: mission(map, today), campaign: CHAPTERS.map((c) => pick(map, today, c)) }); }
  const { daily, campaign } = memo.get(id);
  if (!daily) return <p className="notice">이 구역 데이터로는 오늘 풀 수 있는 임무를 만들 수 없습니다. <a href="/">기본 구역으로</a></p>;

  const info = {
    category, name: g.category?.name_ko || list.find((z) => z.key === category)?.name_ko || category, date: today,
    from: g.window?.from_week, to: g.window?.to_week,
  };
  // 오늘 보여 줄 발견 하나. 날마다 다음 것으로 넘어간다.
  const found = [...splits(m), ...facts(map)];
  const day = Math.floor(Date.parse(today) / 864e5);
  const ask = (q?.questions || []).filter((x) => x.slug && x.text && !x.retired_at);
  const today1 = {
    fact: found.length ? found[day % found.length] : null,
    moved: moved(r),
    ask: [...new Set([0, 1].map((i) => ask[(day + i) % ask.length]).filter(Boolean))].map(({ slug, text }) => ({ slug, text })),
    top: map.nodes.slice(0, 3).map((v) => ({ slug: v.slug, name: v.name })),
  };
  return <Game net={network(map)} news={today1} seen={reach(m)} map={map} info={info} daily={daily} campaign={campaign} zones={list.map((z) => ({ key: z.key, name_ko: z.name_ko }))} demo={!!demo} />;
}
