import { CATEGORY, graph, matrix, profiles, questions, soon, zones } from '../lib/genrank';
import { found, mistake, reach, spread } from '../lib/facts.mjs';
import { roster } from '../lib/kind.mjs';
import { ask, choices, firsts, mine, mixed, mixup, survey } from '../lib/tower';
import { buildMap } from '../lib/map.mjs';
import { clean, daily } from '../lib/mine.mjs';
import { allow, visitor } from '../lib/limit.mjs';
import { WHAT } from '../lib/lines.mjs';
import { headers } from 'next/headers';
import { after } from 'next/server';
import Game from './Game';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ searchParams }) {
  const { c, q, day, mine: given } = await searchParams;
  if (day) return { title: '오늘의 문제: AI가 댄 이름 열 개 중 병원은 몇 곳일까', description: `${WHAT}. 날마다 이름 열 개가 바뀝니다.`, alternates: { canonical: '/?day=1' } };
  if (given) return { title: '내가 AI에게 받은 이름, 전화하기 전에 추리하기', description: WHAT, robots: { index: false }, alternates: { canonical: '/' } };
  const found = c && (await zones()).find((z) => z.key === c);
  const url = found && found.key !== CATEGORY ? `/?c=${encodeURIComponent(found.key)}` : '/';
  const name = found?.name_ko || (await zones()).find((z) => z.key === CATEGORY)?.name_ko || '';
  const title = `AI가 알려 준 ${name}, 전화하기 전에 추리하기`;
  const description = `${WHAT}. 가려진 업체 설명과 단서로 병원인지 추리하고, 진료를 예약할 수 있는 곳만 모아 전화합니다. GenRank.com 측정 데이터와 근거 링크를 함께 봅니다.`;
  const quiz = q && choices(CATEGORY).find((x) => x.slug === q);
  if (quiz) return { title: `「${quiz.text}」 AI가 부른 곳 중 예약할 수 있는 곳`, description: `AI에게 「${quiz.text}」라고 물은 4주 동안의 답에서 자주 나온 이름에서, 예약할 수 없는 회사와 제품을 빼 봅니다.`, alternates: { canonical: `/q/${q}` }, openGraph: { images: [`/q/${q}/opengraph-image`] } };
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url } };
}

const withWords = (r, words) => ({ ...r, names: r.names.map((v) => ({ ...v, words: words[v.slug] || null })) });

async function load(c, slug, given) {
  const own = given.length ? await mine(given) : null;
  if (own) { slug = ''; c = (await zones()).find((z) => own.keys.includes(z.key))?.key || CATEGORY; }
  const list = zones();
  const early = !own && !c && ask(choices(CATEGORY).find((x) => x.slug === slug)?.slug || choices(CATEGORY)[0].slug); // 기본 구역이면 질문도 함께 부른다
  const category = c && (await list).some((z) => z.key === c) ? c : CATEGORY; // 목록에 있는 구역만 받는다
  const [g, m, q] = await Promise.all([graph(category), ...[matrix, questions].map((read) => read(category).catch(() => null))]);
  const asks = (q?.questions || []).filter((x) => x.slug && x.text && !x.retired_at);
  const open = choices(category, asks);
  const asked = own ? null : (await early) || await ask((open.find((x) => x.slug === slug) || open[0])?.slug);
  const ten = (asked?.often || []).slice(0, 10).map((e) => e.slug), about = own?.about || await profiles(ten);
  return { own, list: await list, category, g, m, open, asked, about };
}

export default async function Page({ searchParams }) {
  const { c, q: slug, mine: given, day } = await searchParams;
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
  const names = day ? daily(today) : clean(String(given || '').split('|'));
  let d;
  try {
    if (names.length && !day && !allow(`mine ${visitor(await headers())}`, 6, 60000)) throw new Error('이름 찾기를 짧은 시간에 너무 많이 했습니다. 1분 뒤에 다시 해 주세요.');
    d = await soon(load(c, slug, names)); }
  catch (e) { return <p className="notice" role="alert">{e.message} <a href="">다시 불러오기</a> <a href="/">첫 화면으로</a></p>; }
  const { own, list, category, g, m, open, asked, about } = d;

  const info = {
    category, name: g.category?.name_ko || list.find((z) => z.key === category)?.name_ko || category, date: today, home: category === CATEGORY,
    from: g.window?.from_week, to: g.window?.to_week,
  };
  const quiz = own ? own.known && { ...roster(own.often, own.about), slug: day ? `day-${today}` : 'mine', day: !!day, mine: day ? '' : names.join('|'), own: true, text: day ? '오늘의 문제' : '', week: info.to } : asked?.often.length ? { ...withWords(roster(asked.often, about), asked.words), slug: asked.slug, text: asked.text, week: asked.week } : null;
  // 질문 네 개를 합친 사실. 아직 저장된 응답이 없으면 뒤에서 읽어 두고 다음 방문 때 보인다
  const poll = category === CATEGORY && !own ? Promise.all([survey().catch(() => null), firsts().catch(() => null), quiz ? mixup(quiz.slug, quiz.names).catch(() => null) : null]) : null;
  after(() => poll);
  const [rows, count, mix] = (poll && await Promise.race([poll, new Promise((done) => setTimeout(done, 1500))])) || [];
  const proof = mix ? { slug: mix.q, ...mistake(mix) } : count && { slug: count.slug, ...found(count) };
  const news = spread(rows, info.name);
  // 전화할 수 있는 곳에는 AI가 답하며 인용한 출처까지 붙인다
  const { nodes, byDomain } = buildMap(g);
  const places = (quiz?.names || []).filter((v) => v.kind === 'place').map((v) => {
    const id = nodes.find((n) => n.slug === v.slug)?.id;
    return { slug: v.slug, name: v.name, text: v.text, site: v.site, said: `${own ? '4주 동안 AI' : '이 질문의'} 답 ${v.trials}건 중 ${v.mentions}건`, cited: Object.keys(byDomain).filter((x) => byDomain[x].has(id)) };
  });
  return <Game key={`${category}/${quiz?.slug}/${quiz?.mine || ''}/${quiz?.slug}`} lost={own && !own.known ? names : null} news={news} proof={proof || null} seen={reach(m)} quiz={quiz} choices={[...open, ...mixed(category)]} places={places} info={info} zones={list.map((z) => ({ key: z.key, name_ko: z.name_ko }))} />;
}
