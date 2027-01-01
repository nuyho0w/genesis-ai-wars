'use client';
import { useEffect, useState } from 'react';
import Shortlist, { mapUrl, useShortlist } from './Shortlist';
import { keep } from '../lib/ics.mjs';

const SITE = 'https://www.genrank.com/ko-kr';
const ASK = ['전체 비용이 어느 범위인지', '추가 비용이 생기는 경우', '진료를 맡는 의사가 누구인지', '가장 빠른 예약 날짜'];

// 결과 다음에 할 일: 두 곳을 나란히 보고, 물을 것을 골라 전화 일정으로 저장한다.
export default function Call({ places, kept = [], seen = {}, week, note: from, saved: given, toggle: change }) {
  const own = useShortlist();
  const [saved, toggle] = given ? [given, change] : own;
  const [pair, setPair] = useState([0, Math.min(1, places.length - 1)]);
  const [asks, setAsks] = useState([0, 3]);
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => { setDate(new Date(Date.now() + 864e5).toLocaleDateString('sv-SE')); }, []); // 내일
  if (!places.length) return null;
  const two = [...new Set(pair)].map((i) => places[i]).filter(Boolean);
  const memo = () => `${two.map((p) => `${p.name}\n지도 ${mapUrl(p.name)}${p.site ? `\n공식 사이트 ${p.site}` : ''}\n근거 ${SITE}/e/${encodeURIComponent(p.slug)}`).join('\n\n')}\n\n전화로 물을 것\n${asks.map((i) => `- ${ASK[i]}`).join('\n')}\n\n출처: GenRank.com (측정 주 ${week})`;
  const send = async () => {
    try { if (navigator.share) await navigator.share({ text: memo() }); else { await navigator.clipboard.writeText(memo()); setNote('복사했습니다. 원하는 곳에 붙여 넣으세요.'); } }
    catch (e) { if (e.name !== 'AbortError') setNote(memo()); }
  };
  const save = () => {
    keep({ name: '전화하기', date, title: `${two.map((p) => p.name).join(', ')}에 전화하기`, note: memo() });
    setNote('일정 파일을 저장했습니다. 열면 달력에 들어갑니다.');
  };
  const origin = (p) => ({ href: `${SITE}/e/${encodeURIComponent(p.slug)}`, target: '_blank', rel: 'noreferrer', title: `GenRank.com ${p.name} 원본` }); // 수치마다 그 수치가 나온 곳으로
  const row = (label, cell) => <tr><th scope="row">{label}</th>{two.map((p) => <td key={p.slug}>{cell(p)}</td>)}</tr>;
  return (
    <section className="call" id="call">
      <h2>전화하기: 두 곳 비교</h2>
      {from && <p className="from">{from}</p>}
      <div className="pair">
        {pair.slice(0, places.length).map((v, i) => (
          <label key={i}><span>{i ? '둘째' : '첫째'}</span>
            <select value={v} onChange={(e) => setPair(pair.map((x, j) => (j === i ? +e.target.value : x)))}>{places.map((p, j) => <option key={p.slug} value={j} disabled={pair[1 - i] === j}>{p.name}</option>)}</select>
          </label>
        ))}
      </div>
      <table>
        <tbody>
          {row('GenRank', (p) => <a {...origin(p)}>{p.name}</a>)}
          {kept.length > 0 && row('지키기', (p) => (kept.includes(p.slug) ? '아침까지 지킴' : '지키지 않음'))}
          {Object.keys(seen).length > 0 && row('나온 AI', (p) => (seen[p.slug] ? <a {...origin(p)}>{seen[p.slug].of}곳 중 {seen[p.slug].in}곳</a> : '집계 밖'))}
          {row('나온 답', (p) => <a {...origin(p)}>{p.said}</a>)}
          {row('위치', (p) => <a href={mapUrl(p.name)} target="_blank" rel="noreferrer">지도에서 찾기</a>)}
          {row('공식 사이트', (p) => (p.site ? <a href={p.site} target="_blank" rel="noreferrer nofollow">열기</a> : '등록 없음'))}
          {row('후보', (p) => { const on = saved.some((x) => x.slug === p.slug); return <button aria-pressed={on} onClick={() => toggle({ ...p, in: seen[p.slug]?.in })}>{on ? '담음' : '담기'}</button>; })}
        </tbody>
      </table>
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
      {saved.length > 0 && <details className="pocket"><summary>수첩에 담은 {saved.length}곳</summary><Shortlist places={saved} saved={saved} toggle={toggle} seen={seen} /></details>}
      <p className="source">AI 답변에 나온 기록이며 품질·진료 평가가 아닙니다. 측정 주 {week} · 출처 GenRank.com</p>
    </section>
  );
}
