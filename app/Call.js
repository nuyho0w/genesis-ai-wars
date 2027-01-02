'use client';
import { useEffect, useState } from 'react';
import { mapUrl, useShortlist } from './Shortlist';
import { keep } from '../lib/ics.mjs';

const SITE = 'https://www.genrank.com/ko-kr';
const ASK = ['전체 비용이 어느 범위인지', '추가 비용이 생기는 경우', '진료를 맡는 의사가 누구인지', '가장 빠른 예약 날짜'];
const SHOW = 3; // 처음에 펼쳐 둘 곳

// 결과 다음에 할 일: 전화 수첩. 먼저 걸 곳과 물을 것을 정해 달력이나 메모로 가져간다.
export default function Call({ places, seen = {}, steps, week, title = '전화 수첩', children }) {
  const [saved] = useShortlist();
  const [first, setFirst] = useState(places[0]?.slug), [all, setAll] = useState(false);
  const [asks, setAsks] = useState([0, 3]);
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => { setDate(new Date(Date.now() + 864e5).toLocaleDateString('sv-SE')); }, []); // 내일
  if (!places.length) return null;
  const order = [...places].sort((a, b) => (b.slug === first) - (a.slug === first)).slice(0, SHOW); // 메모에는 먼저 걸 곳부터 세 곳만 적는다
  const cited = (p) => p.cited?.length > 0 && `AI가 답하며 인용한 곳: ${p.cited.slice(0, 2).join(', ')}${p.cited.length > 2 ? ` 외 ${p.cited.length - 2}곳` : ''}`;
  const memo = () => `${order.map((p, i) => [`${i + 1}. ${p.name}`, p.text, cited(p), `전화번호와 위치 ${mapUrl(p.name)}`, p.site && `공식 사이트 ${p.site}`, `근거 ${SITE}/e/${encodeURIComponent(p.slug)}`].filter(Boolean).join('\n')).join('\n\n')}\n\n전화로 물을 것\n${asks.map((i) => `- ${ASK[i]}`).join('\n')}\n\n출처: GenRank.com (측정 주 ${week})`;
  const send = async () => {
    try { if (navigator.share) await navigator.share({ text: memo() }); else { await navigator.clipboard.writeText(memo()); setNote('복사했습니다. 원하는 곳에 붙여 넣으세요.'); } }
    catch (e) { if (e.name !== 'AbortError') setNote(memo()); }
  };
  const save = () => {
    keep({ name: '전화하기', date, title: `${order[0].name}에 전화하기`, note: memo() });
    setNote('일정 파일을 저장했습니다. 열면 달력에 들어갑니다.');
  };
  const then = (p) => saved.find((x) => x.slug === p.slug)?.in;
  const out = (href) => ({ href, target: '_blank', rel: 'noreferrer' });
  return (
    <section className="call" id="call">
      {steps}
      <h2>{title}</h2>
      <div className="leaf">
        <ol className="numbers">{(all ? places : places.slice(0, SHOW)).map((p) => (
          <li key={p.slug} className={p.slug === first ? 'first' : ''}>
            <h3>{p.name}</h3>
            <button aria-pressed={p.slug === first} aria-label={`${p.slug === first ? '먼저 건다' : '먼저 걸기'}: ${p.name}`} onClick={() => setFirst(p.slug)}>{p.slug === first ? '먼저 건다' : '먼저 걸기'}</button>
            {p.text && <p>{p.text}</p>}
            <p className="proof"><a {...out(`${SITE}/e/${encodeURIComponent(p.slug)}`)}>{p.said}{seen[p.slug] && `, AI ${seen[p.slug].of}곳 중 ${seen[p.slug].in}곳`}</a>{seen[p.slug] && then(p) != null && then(p) !== seen[p.slug].in && ` (지난번 ${then(p)}곳)`}{cited(p) && <><br />{cited(p)}</>}</p>
            <p className="dial"><a {...out(mapUrl(p.name))}>지도에서 전화번호 보기</a>{p.site && <a {...out(p.site)} rel="noreferrer nofollow">공식 사이트</a>}</p>
          </li>
        ))}</ol>
        {places.length > SHOW && !all && <button className="rest" onClick={() => setAll(true)}>{places.length - SHOW}곳 더 보기</button>}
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
        {children}
        <p className="source">AI 답변에 나온 기록이며 품질·진료 평가가 아닙니다. 측정 주 {week} · 출처: GenRank.com</p>
      </div>
    </section>
  );
}
