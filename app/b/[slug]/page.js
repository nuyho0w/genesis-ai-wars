import { notFound } from 'next/navigation';
import { SITE, soon } from '../../../lib/genrank';
import { brand } from '../../../lib/brand';

export const dynamic = 'force-dynamic';
const load = async (params) => soon(brand(decodeURIComponent((await params).slug)));
const summary = (d) => `${d.category.name_ko} ${d.category.total}곳 중 GenRank ${d.category.rank}위. AI별 언급 횟수, 함께 나온 곳, 인용 출처.`;

export async function generateMetadata({ params }) {
  const d = await load(params).catch(() => null);
  if (!d) return { title: '브랜드' };
  const title = `${d.o.entity.name}: AI 답변에 나온 기록`;
  const url = `/b/${encodeURIComponent(d.slug)}`;
  return { title, description: summary(d), alternates: { canonical: url }, openGraph: { title, description: summary(d), url } };
}

export default async function Brand({ params }) {
  let d;
  try { d = await load(params); } catch (e) { return <p className="notice" role="alert">{e.message} <a href="">다시 불러오기</a></p>; }
  if (!d) notFound();
  const { o, category, row } = d;
  const src = `${SITE}/e/${encodeURIComponent(d.slug)}`;
  const points = (o.trend || []).find((t) => t.category?.key === category.key)?.points || [];
  const week = d.matrix?.window ? `측정 ${d.matrix.window.from_week} ~ ${d.matrix.window.to_week}` : points.length ? `측정 주 ${points.at(-1).week_start}` : '';
  const ext = (slug, name) => <a href={`${SITE}/e/${encodeURIComponent(slug)}`}>{name}</a>;
  const meta = <p className="meta">{week} · <a href={src}>GenRank.com 원본</a></p>;
  return (
    <>
      <h1>{o.entity.name}</h1>
      {meta}
      {o.entity.description && <p>{o.entity.description}</p>}
      <p><a href={`/c/${encodeURIComponent(category.key)}`}>{category.name_ko}</a> <a className="src" href={`${SITE}/c/${category.key}`}>GenRank 원본</a> {category.total}곳 중 <b>{category.rank}위</b>. AI 답변에 나온 횟수이며 품질이나 진료 평가가 아닙니다.</p>
      <p><a className="cta" href={`https://map.naver.com/p/search/${encodeURIComponent(o.entity.name)}`}>지도에서 찾기</a> {o.entity.website && <a href={/^https?:\/\//i.test(o.entity.website) ? o.entity.website : `https://${o.entity.website}`} rel="nofollow">공식 사이트</a>} <a href={`/?c=${encodeURIComponent(category.key)}`}>게임에서 보기</a></p>
      <h2>AI별로 나온 횟수</h2>
      {meta}
      {row ? <table><tbody>{d.matrix.surfaces.map((s) => {
        const c = row.cells.find((x) => x.model_id === s.model_id);
        return <tr key={s.model_id}><th>{s.name}</th><td>{c?.trials ? `${c.trials}번 중 ${c.mentions}번` : '기록 없음'}</td></tr>;
      })}</tbody></table> : <p>상위 50곳 밖이라 AI별 횟수가 없습니다. <a href={src}>GenRank.com에서 보기</a></p>}
      {points.length > 1 && (<><h2>주간 순위</h2>{meta}<table><tbody>{points.slice(-8).map((p) => <tr key={p.week_start}><th>{p.week_start}</th><td>{p.rank}위</td></tr>)}</tbody></table></>)}
      {o.questions?.length > 0 && (<><h2>이름이 나온 질문</h2>{meta}<ul>{o.questions.slice(0, 6).map((q) => <li key={q.slug}><a href={`/q/${encodeURIComponent(q.slug)}`}>{q.text}</a><a className="src" href={`${SITE}/q/${encodeURIComponent(q.slug)}`}>GenRank 원본</a></li>)}</ul></>)}
      {o.co_mentions?.length > 0 && (<><h2>같은 답에 함께 나온 곳</h2>{meta}<ul>{o.co_mentions.slice(0, 5).map((c) => <li key={c.id}>{ext(c.slug, c.name)} · 답변 {c.answers}건</li>)}</ul></>)}
      {o.sources?.length > 0 && (<><h2>답변에 인용된 곳</h2>{meta}<ul>{o.sources.slice(0, 5).map((s) => <li key={s.domain}>{s.domain} · 답변 {s.answers}건</li>)}</ul></>)}
      {o.regions?.length > 0 && (<><h2>지역 순위</h2><ul>{o.regions.slice(0, 5).map((g) => <li key={g.question_id + g.region_slug}><a href={`${SITE}/r/${g.region_slug}`}>{g.region_slug}</a> {g.rank}위 (측정 주 {g.week_start})</li>)}</ul></>)}
    </>
  );
}
