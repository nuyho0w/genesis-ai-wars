'use client';
import { useEffect, useRef, useState } from 'react';
import { beep } from './sound';

const SITE = 'https://www.genrank.com/ko-kr';
const SEEN = 'genesis-towers';
// 가장 많이 불린 곳이 가운데에 서고 양옆으로 낮아진다
const skyline = (list) => list.reduce((out, v, i) => (i % 2 ? [...out, v] : [v, ...out]), []);
// 간판 글자 수. 라틴 글자는 눕혀 쓰므로 절반쯤 차지한다
const long = (name) => [...name].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : 0.55), 0) > 6;
const KIND = { place: '예약할 수 있는 곳', maker: '회사·제품', unknown: '확인 안 됨' };
const STEP = 170; // 신호가 건물 하나를 지나는 시간(ms)

// AI가 부른 이름 열 개를 건물로 세우고, 신호를 쏘면 예약할 수 없는 곳이 무너진다.
export default function Towers({ quiz, choices, zone, pending, onPick, onNext, nextLabel }) {
  const { names, left, fell, unsure, week, slug, text } = quiz;
  const [state, setState] = useState('stand');
  const [count, setCount] = useState(names.length);
  const [before, setBefore] = useState(null);
  const [note, setNote] = useState('');
  const timers = useRef([]), result = useRef(null);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const finish = () => {
    setCount(left); setState('done');
    try { // 지난 방문 때 본 값과 비교한다. 이 브라우저에만 남는다.
      const all = JSON.parse(localStorage.getItem(SEEN)) || {};
      if (all[slug] && all[slug].week !== week) setBefore(all[slug]);
      localStorage.setItem(SEEN, JSON.stringify({ ...all, [slug]: { week, left } }));
    } catch {}
  };
  const fire = () => {
    beep('start');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
    setState('sweep');
    let n = names.length;
    skyline(names).forEach((v, i) => { if (v.kind === 'maker') timers.current.push(setTimeout(() => { beep('crash'); setCount(--n); }, 500 + i * STEP)); });
    timers.current.push(setTimeout(() => { finish(); beep(left ? 'win' : 'fail'); }, 900 + names.length * STEP));
  };
  const share = async () => {
    const body = `AI에게 「${text}」라고 물었더니\n${standing.map((v) => (v.kind === 'maker' ? '▁' : '█')).join('')}\n자주 나온 ${names.length}곳 중 예약할 수 있는 곳은 ${left}곳 (측정 주 ${week}, GenRank.com)\n${location.origin}/?q=${slug}`;
    try { if (navigator.share) await navigator.share({ text: body }); else { await navigator.clipboard.writeText(body); setNote('복사했습니다.'); } }
    catch (e) { if (e.name !== 'AbortError') setNote(body); }
  };
  const top = names[0]?.mentions || 1, standing = skyline(names);

  return (
    <section className={`towers ${state}`} aria-label="AI가 부른 이름 열 곳">
      <p className="asked"><small>AI에게 물은 질문</small><a href={`${SITE}/q/${encodeURIComponent(slug)}`} target="_blank" rel="noreferrer">{text}</a></p>
      <div className="stage">
        <p className="tally"><b key={count}>{count}</b><span>{state === 'done' ? '곳 남음' : '곳'}</span></p>
        <img className="lurk" src="/char/foe.webp" width="720" height="840" alt="" />
        <i className="ground" aria-hidden="true" />
        {state === 'sweep' && <i className="beam" aria-hidden="true" />}
        <ol>
          {standing.map((v, i) => (
            <li key={v.slug} className={v.kind} style={{ '--i': i - (names.length - 1) / 2, '--n': i, '--h': (0.64 + 0.36 * (v.mentions / top)).toFixed(3) }}>
              <div className="lot"><div className="tower"><i className="side" /><i className="roof" /><span className={`sign${long(v.name) ? ' long' : ''}${v.name.length > 24 ? ' tiny' : ''}`}>{v.name}</span></div><i className="rubble" /></div>
              {[0, 1, 2, 3].map((d) => <i key={d} className="dust" style={{ '--d': d }} />)}
            </li>
          ))}
        </ol>
      </div>
      {unsure > names.length / 2 ? (
        <p className="trigger" role="alert">업체 설명 {names.length}곳 중 {unsure}곳을 아직 읽지 못했습니다. GenRank 호출 한도 때문일 수 있으니 1분 뒤에 <a href="">다시 불러오세요</a>.</p>
      ) : state !== 'done' ? (
        <div className="trigger">
          <button className="go" disabled={state === 'sweep'} onClick={fire}>{state === 'sweep' ? '확인하는 중' : '확인 신호 쏘기'}</button>
          <p>예약할 수 없는 곳은 무너집니다</p>
        </div>
      ) : (
        <div className="verdict" ref={result} role="status">
          <h2>{names.length}곳 중 예약할 수 있는 곳은 <em>{left}곳</em></h2>
          <p>{fell ? `무너진 ${fell}곳은 진료를 보지 않는 회사나 제품입니다.` : '이 질문의 답에는 회사나 제품이 섞이지 않았습니다.'}{unsure > 0 && ` ${unsure}곳은 설명으로 가릴 수 없어 세지 않았습니다.`}{before && ` 지난번(${before.week}) 확인 때는 ${before.left}곳이었습니다.`}</p>
          <div className="acts">
            <button className="go" onClick={onNext}>{nextLabel}</button>
            <a className="btn" href="#call">두 곳 비교</a>
            <button onClick={share}>이 결과 보내기</button>
          </div>
          {note && <p role="status">{note}</p>}
          <p className="again-on">GenRank는 일요일마다 새로 측정합니다. 다음 주에 다시 오면 이번 값과 비교해 보여 줍니다.</p>
        </div>
      )}
      <details className="proof">
        <summary>{state === 'done' ? '왜 그런지 이름마다 근거 보기' : `${names.length}곳의 근거 보기`}</summary>
        <p>AI 서비스들에 「{text}」라고 물은 4주 동안의 답에서 자주 나온 {names.length}곳 중, 진료를 예약할 수 있는 곳은 <b>{left}곳</b>이고 회사나 제품은 {fell}곳입니다.</p>
        <ul>
          {names.map((v) => (
            <li key={v.slug}>
              <a href={`${SITE}/e/${encodeURIComponent(v.slug)}`} target="_blank" rel="noreferrer">{v.name}</a>
              <span>답 {v.trials}건 중 {v.mentions}건</span><b className={v.kind}>{KIND[v.kind]}</b>
              <p>{v.text || (v.read ? 'GenRank에 설명이 없습니다.' : '설명을 아직 읽지 못했습니다. 잠시 뒤 다시 열면 채워집니다.')}</p>
            </li>
          ))}
        </ul>
        <p className="source">구분은 GenRank의 업체 설명을 이 게임의 규칙으로 나눈 것이며 진료 평가가 아닙니다. 「브랜드」는 제품 상표로도 읽힙니다. 4주 누적, 측정 주 {week} · <a href={`${SITE}/q/${encodeURIComponent(slug)}`} target="_blank" rel="noreferrer">GenRank.com 질문 원본</a></p>
      </details>
      {choices.length > 1 && (
        <nav className="asks" aria-label={`${zone} 질문 고르기`}>
          <p>다른 질문으로 세워 보기</p>
          {choices.filter((c) => c.slug !== slug).map((c) => <button key={c.slug} disabled={pending} onClick={() => onPick(c.slug)}>{c.text}</button>)}
        </nav>
      )}
    </section>
  );
}
