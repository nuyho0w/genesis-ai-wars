import { notFound } from 'next/navigation';
import { SITE } from '../../../lib/genrank';
import { question } from '../../../lib/question';
import { Keep } from '../../Shortlist';

export const dynamic = 'force-dynamic';
const load = async (params) => question(decodeURIComponent((await params).slug));
const summary = (d) => (d.often[0] ? `4주 동안 「${d.often[0].name}」 ${d.often[0].mentions}회, AI ${d.models.length}곳의 답을 그대로 비교합니다.` : `AI ${d.models.length}곳의 답을 비교합니다.`);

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
  const week = `측정 주 ${d.week}${d.version ? ` · 방법론 ${d.version}` : ''}`;
  return (
    <>
      <h1>{d.text}</h1>
      <p className="meta">{week} · <a href={src}>GenRank.com 원본과 AI 답변 전문</a></p>
      <p><a className="cta" href={`/?c=${encodeURIComponent(d.key)}`}>이 구역을 게임으로 풀기</a> <a href={`/c/${encodeURIComponent(d.key)}`}>구역 기록</a></p>
      {d.often.length > 0 && (<><h2>바로 확인할 후보</h2><p className="meta">4주 동안 가장 자주 나온 세 곳입니다. 품질이나 진료 평가가 아니니 방문 전에 직접 확인하세요.</p><Keep places={d.often.slice(0, 3).map(({ slug, name }) => ({ slug, name }))} /></>)}
      <h2>4주 동안 자주 나온 곳</h2>
      {d.often.length ? <table><tbody>{d.often.map((e) => <tr key={e.slug}><th>{brand(e)}</th><td>{e.trials}번 중 {e.mentions}번</td><td><a href={`${SITE}/e/${encodeURIComponent(e.slug)}`} aria-label={`${e.name} GenRank.com 원본`}>원본</a></td></tr>)}</tbody></table>
        : <p>4주 동안 이름이 나온 곳이 없습니다.</p>}
      <h2>이번 주에 AI가 말한 순서</h2>
      <p className="meta">{week} · <a href={src}>원본</a></p>
      {d.models.length ? <dl className="said">{d.models.map((m) => (
        <div key={m.name}><dt>{m.name}</dt><dd>{m.named.length ? <ol>{m.named.map((e) => <li key={e.slug}>{brand(e)}</li>)}</ol> : '이번 주 답에는 곳 이름이 없습니다.'}</dd></div>
      ))}</dl> : <p>이번 주 답이 아직 없습니다.</p>}
    </>
  );
}
