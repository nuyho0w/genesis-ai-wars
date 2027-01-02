import { CATEGORY, graph, matrix, profiles, questions, soon, zones } from '../lib/genrank';
import { reach, spread } from '../lib/facts.mjs';
import { roster } from '../lib/kind.mjs';
import { ask, choices, survey } from '../lib/tower';
import { buildMap } from '../lib/map.mjs';
import { WHAT } from '../lib/lines.mjs';
import { after } from 'next/server';
import Game from './Game';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ searchParams }) {
  const { c, q } = await searchParams;
  const found = c && (await zones()).find((z) => z.key === c);
  const url = found && found.key !== CATEGORY ? `/?c=${encodeURIComponent(found.key)}` : '/';
  const name = found?.name_ko || (await zones()).find((z) => z.key === CATEGORY)?.name_ko || '';
  const title = `AI가 알려 준 ${name}, 전화하기 전에 걸러 보기`;
  const description = `${WHAT}. 이름마다 「전화한다」와 「거른다」를 고르고, 진료를 예약할 수 있는 곳만 모아 전화합니다. GenRank.com 측정 데이터와 근거 링크를 함께 봅니다.`;
  const quiz = q && choices(CATEGORY).find((x) => x.slug === q);
  if (quiz) return { title: `「${quiz.text}」 AI가 부른 곳 중 예약할 수 있는 곳`, description: `AI에게 「${quiz.text}」라고 물은 4주 동안의 답에서 자주 나온 이름에서, 예약할 수 없는 회사와 제품을 걸러 봅니다.`, alternates: { canonical: `/q/${q}` }, openGraph: { images: [`/q/${q}/opengraph-image`] } };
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
  return { list: await list, category, g, m, open, asked, about };
}

export default async function Page({ searchParams }) {
  const { c, q: slug } = await searchParams;
  let d;
  try { d = await soon(load(c, slug)); }
  catch (e) { return <p className="notice" role="alert">{e.message} <a href="">다시 불러오기</a></p>; }
  const { list, category, g, m, open, asked, about } = d;
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });

  const info = {
    category, name: g.category?.name_ko || list.find((z) => z.key === category)?.name_ko || category, date: today, home: category === CATEGORY,
    from: g.window?.from_week, to: g.window?.to_week,
  };
  // 질문 네 개를 합친 사실. 아직 저장된 응답이 없으면 뒤에서 읽어 두고 다음 방문 때 보인다
  const poll = category === CATEGORY ? survey().catch(() => null) : null;
  after(() => poll);
  const news = spread(poll && await Promise.race([poll, new Promise((done) => setTimeout(done, 1500))]), info.name);
  const quiz = asked?.often.length ? { ...roster(asked.often, about), slug: asked.slug, text: asked.text, week: asked.week } : null;
  // 전화할 수 있는 곳에는 AI가 답하며 인용한 출처까지 붙인다
  const { nodes, byDomain } = buildMap(g);
  const places = (quiz?.names || []).filter((v) => v.kind === 'place').map((v) => {
    const id = nodes.find((n) => n.slug === v.slug)?.id;
    return { slug: v.slug, name: v.name, text: v.text, site: v.site, said: `이 질문의 답 ${v.trials}건 중 ${v.mentions}건`, cited: Object.keys(byDomain).filter((x) => byDomain[x].has(id)) };
  });
  return <Game key={`${category}/${quiz?.slug}`} news={news} seen={reach(m)} quiz={quiz} choices={open} places={places} info={info} zones={list.map((z) => ({ key: z.key, name_ko: z.name_ko }))} />;
}
