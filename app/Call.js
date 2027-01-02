'use client';
import { Fragment, useEffect, useState } from 'react';
import { mapUrl, useShortlist } from './Shortlist';
import { keep } from '../lib/ics.mjs';

const SITE = 'https://www.genrank.com/ko-kr';
const ASK = ['전체 비용이 어느 범위인지', '추가 비용이 생기는 경우', '진료를 맡는 의사가 누구인지', '가장 빠른 예약 날짜'];

// 결과 다음에 할 일: 두 곳을 나란히 보고, 물을 것을 골라 전화 일정으로 저장한다.
export default function Call({ places, seen = {}, steps, week, title = '전화하기 전에 두 곳 비교', children }) {
  const [saved] = useShortlist();
  const [pair, setPair] = useState([0, Math.min(1, places.length - 1)]);
  const [first, setFirst] = useState(places[0]?.slug);
  const [asks, setAsks] = useState([0, 3]);
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [tels, setTels] = useState({}); // 공식 사이트에서 읽은 전화번호
  useEffect(() => { setDate(new Date(Date.now() + 864e5).toLocaleDateString('sv-SE')); }, []); // 내일
  const names = places.map((p) => p.slug).join('|');
  useEffect(() => { for (const p of places) if (p.site) fetch(`/phone/${encodeURIComponent(p.slug)}`).then((r) => r.json()).then((d) => setTels((all) => ({ ...all, [p.slug]: d.tel || '' }))).catch(() => {}); }, [names]);
  if (!places.length) return null;
  // 세 곳까지는 한눈에 놓고, 더 많으면 둘을 고른다. 먼저 걸 곳이 맨 앞이다
  const many = places.length > 3, shown = many ? [...new Set(pair)].map((i) => places[i]).filter(Boolean) : places;
  const two = [shown.find((p) => p.slug === first), ...shown.filter((p) => p.slug !== first)].filter(Boolean);
  const about = (p) => [p.text, p.cited?.length && `AI가 답하며 인용한 곳: ${p.cited.slice(0, 3).join(', ')}${p.cited.length > 3 ? ` 외 ${p.cited.length - 3}곳` : ''}`].filter(Boolean);
  const memo = () => `${two.map((p) => `${p.name}${tels[p.slug] ? `\n전화 ${tels[p.slug]} (공식 사이트)` : ''}${about(p).map((t) => `\n${t}`).join('')}\n지도 ${mapUrl(p.name)}${p.site ? `\n공식 사이트 ${p.site}` : ''}\n근거 ${SITE}/e/${encodeURIComponent(p.slug)}`).join('\n\n')}\n\n전화로 물을 것\n${asks.map((i) => `- ${ASK[i]}`).join('\n')}\n\n출처: GenRank.com (측정 주 ${week})`;
  const send = async () => {
    try { if (navigator.share) await navigator.share({ text: memo() }); else { await navigator.clipboard.writeText(memo()); setNote('복사했습니다. 원하는 곳에 붙여 넣으세요.'); } }
    catch (e) { if (e.name !== 'AbortError') setNote(memo()); }
  };
  const save = () => {
    keep({ name: '전화하기', date, title: `${two[0].name}에 전화하기`, note: memo() });
    setNote('일정 파일을 저장했습니다. 열면 달력에 들어갑니다.');
  };
  const then = (p) => saved.find((x) => x.slug === p.slug)?.in;
  const origin = (p) => ({ href: `${SITE}/e/${encodeURIComponent(p.slug)}`, target: '_blank', rel: 'noreferrer', title: `GenRank.com ${p.name} 원본` }); // 수치마다 그 수치가 나온 곳으로
  const row = (label, cell) => <tr><th scope="row">{label}</th>{shown.map((p) => <td key={p.slug} className={p.slug === two[0].slug ? 'first' : ''}>{cell(p)}</td>)}</tr>;
  return (
    <section className="call" id="call">
      {steps}
      <h2>{title}</h2>
      <div className="leaf">
      {many && <div className="pair">
        {pair.slice(0, places.length).map((v, i) => (
          <label key={i}><span>{i ? '둘째' : '첫째'}</span>
            <select value={v} onChange={(e) => setPair(pair.map((x, j) => (j === i ? +e.target.value : x)))}>{places.map((p, j) => <option key={p.slug} value={j} disabled={pair[1 - i] === j}>{p.name}</option>)}</select>
          </label>
        ))}
      </div>}
      <table>
        <tbody>
          {row('먼저 걸 곳', (p) => <button aria-pressed={p.slug === two[0].slug} onClick={() => setFirst(p.slug)}>{p.name.split(/(?=치과|피부과|성형외과|안과|병원)/).map((t, i) => <Fragment key={i}>{i > 0 && <wbr />}{t}</Fragment>)}</button>)}
          {row('전화', (p) => (tels[p.slug] ? <a className="dial" href={`tel:${tels[p.slug]}`}>{tels[p.slug]}</a> : p.site && tels[p.slug] === undefined ? '번호 찾는 중' : <a href={mapUrl(p.name)} target="_blank" rel="noreferrer">지도에서 번호 보기</a>))}
          {Object.keys(seen).length > 0 && row('나온 AI', (p) => (seen[p.slug] ? <a {...origin(p)}>{seen[p.slug].of}곳 중 {seen[p.slug].in}곳{then(p) != null && then(p) !== seen[p.slug].in && ` (지난번 ${then(p)}곳)`}</a> : '집계 밖'))}
          {row('나온 답', (p) => <a {...origin(p)}>{p.said}</a>)}
          {row('위치', (p) => <a href={mapUrl(p.name)} target="_blank" rel="noreferrer">지도에서 찾기</a>)}
          {row('공식 사이트', (p) => (p.site ? <a href={p.site} target="_blank" rel="noreferrer nofollow">열기</a> : '등록 없음'))}
        </tbody>
      </table>
      {two.some((p) => p.text) && <div className="found"><h3>어떤 곳인가</h3>{two.map((p) => <p key={p.slug}><b>{p.name}</b>{about(p).map((t) => <span key={t}>{t}</span>)}</p>)}</div>}
      </div>
      <div className="leaf">
      <fieldset>
        <legend>전화로 물을 것</legend>
        {ASK.map((t, i) => <label key={t}><input type="checkbox" checked={asks.includes(i)} onChange={() => setAsks(asks.includes(i) ? asks.filter((x) => x !== i) : [...asks, i].sort())} />{t}</label>)}
      </fieldset>
      <div className="book">
        <label>전화할 날<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <button className="go" disabled={!date} onClick={save}>달력에 넣기</button>
        <button onClick={send}>메모 보내기</button>
      </div>
      {note && <p role="status" className="sent">{note}</p>}
      </div>
      <div className="foot">
      <p className="source">전화번호는 병원 공식 사이트에서 읽었습니다. 걸기 전에 사이트에서 확인하세요. AI 답변에 나온 기록이며 품질·진료 평가가 아닙니다. 측정 주 {week} · 출처 GenRank.com</p>
      {children}
      </div>
    </section>
  );
}
