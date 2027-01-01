import { notFound } from 'next/navigation';
import { SITE, soon } from '../../../lib/genrank';
import { zone } from '../../../lib/zone';
import { reach } from '../../../lib/facts.mjs';

export const dynamic = 'force-dynamic';
const load = async (params) => soon(zone(decodeURIComponent((await params).key)));

export async function generateMetadata({ params }) {
  const d = await load(params).catch(() => null);
  if (!d) return { title: '구역' };
  const title = `${d.name}: AI 답변에 함께 나온 곳`;
  const description = d.found[0]?.text || `${d.name} AI 답변 기록 (GenRank.com)`;
  const url = `/c/${encodeURIComponent(d.key)}`;
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url } };
}

export default async function Zone({ params }) {
  let d;
  try { d = await load(params); } catch (e) { return <p className="notice" role="alert">{e.message} <a href="">다시 불러오기</a></p>; }
  if (!d) notFound();
  const src = `${SITE}/c/${d.key}`;
  const seen = reach(d.matrix);
  const week = `측정 ${d.window?.from_week} ~ ${d.window?.to_week}`;
  const ext = (kind, slug, name) => <a className="src" href={`${SITE}/${kind}/${encodeURIComponent(slug)}`} aria-label={`${name} GenRank.com 원본`}>GenRank 원본</a>;
  const brand = (r) => <a key={r.slug} href={`/b/${encodeURIComponent(r.slug)}`}>{r.name}</a>;
  return (
    <>
      <h1>{d.name}: AI 답변에 함께 나온 곳</h1>
      <p className="meta">{week} · <a href={src}>GenRank.com 원본</a></p>
      <p><a className="cta" href={`/?c=${encodeURIComponent(d.key)}`}>이 구역을 아침까지 지키기</a></p>
      <h2>데이터에서 확인한 사실</h2>
      {d.found.length ? <ul>{d.found.map((f) => <li key={f.text}>{f.text} <span className="refs">{f.refs.map((r) => <span key={r.slug} className="both">{brand(r)}{ext('e', r.slug, r.name)}</span>)}{!f.refs.length && <a className="src" href={src}>GenRank 원본</a>}</span></li>)}</ul>
        : <p>이번 측정에는 문장으로 옮길 만한 기록이 없습니다.</p>}
      <h2>지도에 오른 곳</h2>
      <p className="meta">{week}</p>
      {d.map.nodes.length ? (
        <table>
          <thead><tr><th>이름</th><th>답변</th><th>나온 AI</th><th>원본</th></tr></thead>
          <tbody>{d.map.nodes.map((v) => (
            <tr key={v.id}><th>{brand(v)}</th><td>{v.answers}건</td><td>{seen[v.slug] ? `${seen[v.slug].in}/${seen[v.slug].of}곳` : '집계 밖'}</td><td>{ext('e', v.slug, v.name)}</td></tr>
          ))}</tbody>
        </table>
      ) : <p>이 구역은 이번 측정에 기록이 없습니다.</p>}
      <h2>AI에게 실제로 물은 질문</h2>
      {d.questions.length ? <ul>{d.questions.map((q) => <li key={q.slug}><a href={`/q/${encodeURIComponent(q.slug)}`}>{q.text}</a> {ext('q', q.slug, q.text)}</li>)}</ul>
        : <p>질문 목록을 불러오지 못했습니다. <a href={src}>GenRank.com에서 보기</a></p>}
    </>
  );
}
