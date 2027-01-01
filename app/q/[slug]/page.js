import { notFound } from 'next/navigation';
import { SITE, profiles, soon } from '../../../lib/genrank';
import { roster } from '../../../lib/kind.mjs';
import { isShown } from '../../../lib/tower';
import { question } from '../../../lib/question';
import Call from '../../Call';

export const dynamic = 'force-dynamic';
// 첫 화면에 세우는 질문만 업체 설명까지 읽는다 (호출 한도)
const read = async (slug) => {
  const d = await question(slug);
  if (!d || !isShown(d.slug)) return d;
  const about = await profiles(d.often.map((e) => e.slug));
  return { ...d, roster: roster(d.often, about) };
};
const load = async (params) => soon(read(decodeURIComponent((await params).slug)));
const KIND = { place: '예약할 수 있는 곳', maker: '진료하는 곳이 아님', unknown: '확인 안 됨' };
const summary = (d) => (d.roster ? `자주 나온 ${d.roster.names.length}곳 중 예약할 수 있는 곳은 ${d.roster.left}곳. 이름마다 GenRank 설명과 근거 링크를 답니다.` : d.often[0] ? `4주 동안 「${d.often[0].name}」 ${d.often[0].mentions}회, AI ${d.models.length}곳의 답을 그대로 비교합니다.` : `AI ${d.models.length}곳의 답을 비교합니다.`);

export async function generateMetadata({ params }) {
  const d = await load(params).catch(() => null);
  if (!d) return { title: '질문' };
  const title = `「${d.text}」에 AI들이 답한 곳`;
  const url = `/q/${encodeURIComponent(d.slug)}`;
  return { title, description: summary(d), alternates: { canonical: url }, openGraph: { title, description: summary(d), url } };
}

export default async function Question({ params }) {
  let d;
  try { d = await load(params); } catch (e) { return <p className="notice" role="alert">{e.message} <a href="">다시 불러오기</a></p>; }
  if (!d) notFound();
  const src = `${SITE}/q/${encodeURIComponent(d.slug)}`;
  const brand = (e) => <a href={`/b/${encodeURIComponent(e.slug)}`}>{e.name}</a>;
  const ext = (kind, slug, name) => <a className="src" href={`${SITE}/${kind}/${encodeURIComponent(slug)}`} aria-label={`${name} GenRank.com 원본`}>GenRank 원본</a>;
  const kinds = Object.fromEntries((d.roster?.names || []).map((n) => [n.slug, n]));
  const places = d.often.filter((e) => !kinds[e.slug] || kinds[e.slug].kind === 'place').map((e) => ({ slug: e.slug, name: e.name, said: `이 질문의 답 ${e.trials}건 중 ${e.mentions}건`, site: kinds[e.slug]?.site || '' }));
  const week = `측정 주 ${d.week}${d.version ? ` · 방법론 ${d.version}` : ''}`;
  return (
    <>
      <h1>{d.text}</h1>
      <p className="meta">{week} · <a href={src}>GenRank.com 원본과 AI 답변 전문</a></p>
      {d.roster && <p className="lead">자주 나온 {d.roster.names.length}곳 중 예약할 수 있는 곳은 <b>{d.roster.left}곳</b>입니다.</p>}
      <p><a className="cta" href={d.roster ? `/?q=${encodeURIComponent(d.slug)}` : `/?c=${encodeURIComponent(d.key)}`}>{d.roster ? '건물로 세워 확인하기' : '이 구역을 게임으로 풀기'}</a> <a href={`/c/${encodeURIComponent(d.key)}`}>구역 기록</a></p>
      <h2>4주 동안 자주 나온 곳</h2>
      {d.often.length ? <table><tbody>{d.often.map((e, i) => <tr key={e.slug}><th><span className="lot">{d.roster && <img src={`/city/${kinds[e.slug]?.kind === 'maker' ? `r${i % 2}` : `b${i % 5}`}.webp`} width="44" height="56" alt="" />}{brand(e)}</span></th><td>{e.trials}번 중 {e.mentions}번{kinds[e.slug] && <small className={kinds[e.slug].kind}>{KIND[kinds[e.slug].kind]}</small>}</td><td>{ext('e', e.slug, e.name)}</td></tr>)}</tbody></table>
        : <p>4주 동안 이름이 나온 곳이 없습니다.</p>}
      {places.length > 0 && <Call places={places} week={d.week} />}
      <h2>이번 주에 AI가 말한 순서</h2>
      <p className="meta">{week} · <a href={src}>원본</a></p>
      {d.models.length ? <dl className="said">{d.models.map((m) => (
        <div key={m.name}><dt>{m.name}</dt><dd>{m.named.length ? <ol>{m.named.map((e) => <li key={e.slug}>{brand(e)}{ext('e', e.slug, e.name)}</li>)}</ol> : '이번 주 답에는 곳 이름이 없습니다.'}</dd></div>
      ))}</dl> : <p>이번 주 답이 아직 없습니다.</p>}
    </>
  );
}
