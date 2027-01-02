import { CATEGORY, graph, matrix, profiles, questions, soon, zones } from '../lib/genrank';
import { facts, reach, splits, spread } from '../lib/facts.mjs';
import { kind, roster, twins, wreck } from '../lib/kind.mjs';
import { ask, choices, survey } from '../lib/tower';
import { buildMap, night } from '../lib/night.mjs';
import { WHAT } from '../lib/lines.mjs';
import { after } from 'next/server';
import Game from './Game';

export const dynamic = 'force-dynamic';

// 전화할 곳을 고르는 계산은 데이터가 바뀔 때만 한 번 한다.
const memo = new Map();

export async function generateMetadata({ searchParams }) {
  const { c, q } = await searchParams;
  const found = c && (await zones()).find((z) => z.key === c);
  const url = found && found.key !== CATEGORY ? `/?c=${encodeURIComponent(found.key)}` : '/';
  const name = found?.name_ko || (await zones()).find((z) => z.key === CATEGORY)?.name_ko || '';
  const title = `AI가 알려 준 ${name}, 예약되는 곳만 골라 전화하기`;
  const description = `${WHAT}. 예약할 수 없는 이름을 흔들어 무너뜨리고, 남은 곳을 밤새 알아본 뒤 전화합니다. GenRank.com 측정 데이터와 근거 링크를 함께 봅니다.`;
  const quiz = q && choices(CATEGORY).find((x) => x.slug === q);
  if (quiz) return { title: `「${quiz.text}」 AI가 부른 곳 중 예약할 수 있는 곳`, description: `AI에게 「${quiz.text}」라고 물은 4주 동안의 답에서 자주 나온 이름을 건물로 세우고, 예약할 수 없는 회사와 제품을 무너뜨립니다.`, alternates: { canonical: `/q/${q}` }, openGraph: { images: [`/q/${q}/opengraph-image`] } };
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
  const ten = (asked?.often || []).slice(0, 10).map((e) => e.slug), about = await profiles(ten);
  const first = ten.filter((s) => kind(about[s]?.text) === 'place'); // 흔들고 남은 곳은 꼭 지도에 올린다
  const full = buildMap(g, first);
  const info = { ...about, ...await profiles(full.nodes.map((e) => e.slug).filter((s) => !ten.includes(s))) };
  return { list: await list, category, g, m, open, asked, full, info, first };
}

export default async function Page({ searchParams }) {
  const { c, q: slug } = await searchParams;
  let d;
  try { d = await soon(load(c, slug)); }
  catch (e) { return <p className="notice" role="alert">{e.message} <a href="">다시 불러오기</a></p>; }
  const { list, category, g, m, open, asked, full, info: about, first } = d;
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  const map = wreck(full, about);
  const id = JSON.stringify([first, map.nodes.map((n) => [n.id, n.out]), map.links, Object.keys(map.bypass)]);
  if (!memo.has(id)) { if (memo.size > 20) memo.clear(); memo.set(id, night(map, first)); }
  const plan = memo.get(id);
  // 조사하면 나오는 기록
  const notes = Object.fromEntries(map.nodes.map((v) => [v.slug, { ...about[v.slug], cited: Object.keys(map.byDomain).filter((x) => map.byDomain[x].has(v.id)) }]));

  const info = {
    category, name: g.category?.name_ko || list.find((z) => z.key === category)?.name_ko || category, date: today, home: category === CATEGORY,
    from: g.window?.from_week, to: g.window?.to_week,
  };
  // 오늘 보여 줄 발견 하나. 날마다 다음 것으로 넘어간다.
  const found = [...splits(m), ...facts(full)];
  const day = Math.floor(Date.parse(today) / 864e5);
  // 질문 네 개를 합친 사실이 먼저다. 아직 저장된 응답이 없으면 뒤에서 읽어 두고 다음 방문 때 보인다
  const poll = category === CATEGORY ? survey().catch(() => null) : null;
  after(() => poll);
  const news = spread(poll && await Promise.race([poll, new Promise((done) => setTimeout(done, 1500))]), info.name) || (found.length ? found[day % found.length] : null);
  const quiz = asked?.often.length ? { ...roster(asked.often, about), slug: asked.slug, text: asked.text, week: asked.week } : null;
  if (quiz) quiz.twins = twins(quiz.names);
  // 비교할 곳: 이 질문에서 살아남은 곳이 먼저, 모자라면 구역에서 자주 나온 곳
  const places = [...(quiz?.names || []).filter((v) => v.kind === 'place').map((v) => ({ slug: v.slug, name: v.name, said: `이 질문의 답 ${v.trials}건 중 ${v.mentions}건` })), ...map.nodes.filter((v) => !v.out).map(({ slug, name, answers }) => ({ slug, name, said: `${info.name} 답 ${answers}건` }))]
    .filter((v, i, all) => all.findIndex((x) => x.slug === v.slug) === i).map((v) => ({ ...v, site: about[v.slug]?.site || '' }));
  return <Game key={`${category}/${quiz?.slug}`} news={news} seen={reach(m)} map={{ nodes: map.nodes, links: map.links, bypass: map.bypass }} notes={notes} quiz={quiz} choices={open} places={places} info={info} plan={plan} zones={list.map((z) => ({ key: z.key, name_ko: z.name_ko }))} />;
}
