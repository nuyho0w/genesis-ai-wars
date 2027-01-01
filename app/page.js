import { CATEGORY, graph, matrix, profiles, questions, soon, zones } from '../lib/genrank';
import { facts, network, reach, splits } from '../lib/facts.mjs';
import { roster, wreck } from '../lib/kind.mjs';
import { ask, choices } from '../lib/tower';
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
  const title = `AI가 부른 ${name} 10곳, 예약할 수 있는 곳만 남기기`;
  const description = 'AI 답에 자주 나온 이름 열 개를 건물로 세우고, 진료를 예약할 수 없는 곳을 무너뜨린 뒤 남은 곳을 길로 잇는 게임. GenRank.com 측정 데이터와 근거 링크를 함께 봅니다.';
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url } };
}

async function load(c, slug) {
  const list = zones();
  const early = !c && ask(choices(CATEGORY).find((x) => x.slug === slug)?.slug || choices(CATEGORY)[0].slug); // 기본 구역이면 질문도 함께 부른다
  const category = c && (await list).some((z) => z.key === c) ? c : CATEGORY; // 목록에 있는 구역만 받는다
  const [g, m, q] = await Promise.all([graph(category), ...[matrix, questions].map((read) => read(category).catch(() => null))]);
  const asks = (q?.questions || []).filter((x) => x.slug && x.text && !x.retired_at);
  const open = choices(category, asks);
  const asked = (await early) || await ask((open.find((x) => x.slug === slug) || open[0])?.slug);
  const full = buildMap(g);
  const info = await profiles([...(asked?.often || []).slice(0, 10), ...full.nodes].map((e) => e.slug));
  return { list: await list, category, g, m, asks, open, asked, full, info };
}

export default async function Page({ searchParams }) {
  const { c, demo, q: slug } = await searchParams;
  let d;
  try { d = await soon(load(c, slug)); }
  catch (e) { return <p className="notice" role="alert">{e.message} <a href="">다시 불러오기</a></p>; }
  const { list, category, g, m, asks, open, asked, full, info: about } = d;
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  const map = wreck(full, about);
  const id = JSON.stringify([category, today, map.nodes.map((n) => n.id), Object.keys(map.links)]);
  if (!memo.has(id)) { if (memo.size > 20) memo.clear(); memo.set(id, { daily: mission(map, today), campaign: CHAPTERS.map((c) => pick(map, today, c)) }); }
  const { daily, campaign } = memo.get(id);

  const info = {
    category, name: g.category?.name_ko || list.find((z) => z.key === category)?.name_ko || category, date: today, home: category === CATEGORY,
    from: g.window?.from_week, to: g.window?.to_week,
  };
  // 오늘 보여 줄 발견 하나. 날마다 다음 것으로 넘어간다.
  const found = [...splits(m), ...facts(full)];
  const day = Math.floor(Date.parse(today) / 864e5);
  const news = {
    fact: found.length ? found[day % found.length] : null,
    ask: [...new Set([0, 1].map((i) => asks[(day + i) % asks.length]).filter(Boolean))].map(({ slug, text }) => ({ slug, text })),
    top: full.nodes.slice(0, 3).map((v) => ({ slug: v.slug, name: v.name })),
  };
  const quiz = asked?.often.length ? { ...roster(asked.often, about), slug: asked.slug, text: asked.text, week: asked.week } : null;
  // 비교할 곳: 이 질문에서 살아남은 곳이 먼저, 모자라면 구역에서 자주 나온 곳
  const places = [...(quiz?.names || []).filter((v) => v.kind === 'place').map((v) => ({ slug: v.slug, name: v.name, said: `이 질문의 답 ${v.trials}건 중 ${v.mentions}건` })), ...map.nodes.filter((v) => !v.out).map(({ slug, name, answers }) => ({ slug, name, said: `${info.name} 답 ${answers}건` }))]
    .filter((v, i, all) => all.findIndex((x) => x.slug === v.slug) === i).slice(0, 10).map((v) => ({ ...v, site: about[v.slug]?.site || '' }));
  return <Game key={`${category}/${quiz?.slug}`} net={network(full)} news={news} seen={reach(m)} map={map} found={facts(full)} quiz={quiz} choices={open} places={places} info={info} daily={daily} campaign={campaign} zones={list.map((z) => ({ key: z.key, name_ko: z.name_ko }))} demo={!!demo} />;
}
