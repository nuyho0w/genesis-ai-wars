'use client';
import { useEffect, useRef, useState } from 'react';
import Ruin from './Ruin';
import { beep } from './sound';
import { skyline } from '../lib/skyline.mjs';

const SITE = 'https://www.genrank.com/ko-kr';
const SEEN = 'genesis-towers';
// 간판 글자 수. 라틴 글자는 눕혀 쓰므로 절반쯤 차지한다
const long = (name) => [...name].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : 0.55), 0) > 6;
const KIND = { place: '예약할 수 있는 곳', maker: '진료하는 곳이 아님', unknown: '확인 안 됨' };
const ART = [0, 1, 2, 3, 4].map((i) => `/city/b${i}.webp?v=2`);
const LEAD = 420, STEP = 230; // 신호가 첫 건물에 닿기까지, 건물 하나를 지나는 시간(ms)
const FAR = Array.from({ length: 23 }, (_, i) => ({ '--i': i - 11, '--h': ((0.34 + ((i * 7) % 11) * 0.036 + (i % 4 === 1 ? 0.14 : 0)) * (0.5 + Math.abs(i - 11) / 18)).toFixed(3), backgroundImage: `url(${ART[(i * 3) % 5]})` }));

// AI가 부른 이름 열 개를 건물로 세우고, 신호를 쏘면 예약할 수 없는 곳이 무너진다.
export default function Towers({ quiz, choices, zone, area, pending, onPick, onNext, nextLabel }) {
  const here = choices.findIndex((c) => c.slug === quiz.slug), turn = (n) => onPick(choices[(here + n + choices.length) % choices.length].slug);
  const { names, left, fell, unsure, week, slug, text } = quiz;
  const [state, setState] = useState('stand');
  const [count, setCount] = useState(names.length);
  const [at, setAt] = useState(-1); // 신호가 지나간 마지막 건물
  const [before, setBefore] = useState(null);
  const [note, setNote] = useState('');
  const timers = useRef([]), world = useRef(null), ruin = useRef(null);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => { // 마우스를 따라 먼 것은 적게, 가까운 것은 많이 움직인다
    if (!matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
    const move = (e) => world.current?.style.setProperty('--look', (0.5 - e.clientX / innerWidth).toFixed(3));
    addEventListener('pointermove', move);
    return () => removeEventListener('pointermove', move);
  }, []);

  const finish = () => {
    setCount(left); setState('done');
    try { // 지난 방문 때 본 값과 비교한다. 이 브라우저에만 남는다.
      const all = JSON.parse(localStorage.getItem(SEEN)) || {};
      if (all[slug] && all[slug].week !== week) setBefore(all[slug]);
      localStorage.setItem(SEEN, JSON.stringify({ ...all, [slug]: { week, left } }));
    } catch {}
  };
  const top = names[0]?.mentions || 1, scene = skyline(names, area), standing = scene.row;
  const fire = () => {
    beep('start');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
    setState('sweep');
    let n = names.length;
    const lots = [...world.current.querySelectorAll('.near > li')], r = parseFloat(getComputedStyle(lots[0]).transformOrigin.split(' ')[1]) - lots[0].offsetHeight;
    const angle = (el) => { const m = new DOMMatrix(getComputedStyle(el).transform); return Math.atan2(m.b, m.a); };
    const place = (el) => ({ a: angle(el), cx: el.offsetLeft + el.offsetWidth / 2, cy: el.offsetTop + el.offsetHeight + r, r, w: el.offsetWidth });
    const [first, last] = [lots[0], lots[lots.length - 1]].map(place), pace = (last.a - first.a) / ((lots.length - 1) * STEP || 1); // 1ms에 지나는 각도
    const lead = pace * LEAD, when = (el) => LEAD + (pace ? (angle(el) - first.a) / pace : 0); // 간격이 달라도 신호가 닿는 순간에 무너진다
    ruin.current.sweep({ ...first, from: first.a - lead, to: last.a + lead, time: (2 * LEAD + (lots.length - 1) * STEP) / 1000, h: lots[0].offsetTop + lots[0].offsetHeight, w: first.w * 1.7 });
    standing.forEach((v, i) => timers.current.push(setTimeout(() => {
      setAt(i);
      if (v.kind !== 'maker') return beep('tick');
      beep('crash'); setCount(--n);
      ruin.current.fall({ ...place(lots[i]), h: lots[i].querySelector('.tower').offsetHeight, art: v.look });
      world.current.animate([[0, 0], [-3, 3], [3, -2], [-2, 1], [0, 0]].map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` })), { duration: 300, delay: 260, composite: 'add' });
    }, when(lots[i]))));
    timers.current.push(setTimeout(() => { finish(); beep(left ? 'win' : 'fail'); }, LEAD + names.length * STEP + 1100));
  };
  const share = async () => {
    const body = `AI에게 「${text}」라고 물었더니\n${standing.map((v) => (v.kind === 'maker' ? '▁' : '█')).join('')}\n자주 나온 ${names.length}곳 중 예약할 수 있는 곳은 ${left}곳 (측정 주 ${week}, GenRank.com)\n${location.origin}/?q=${slug}`;
    try { if (navigator.share) await navigator.share({ text: body }); else { await navigator.clipboard.writeText(body); setNote('복사했습니다.'); } }
    catch (e) { if (e.name !== 'AbortError') setNote(body); }
  };

  return (
    <section className={`towers ${state} sky-${scene.sky} form-${scene.form} street-${scene.street}`} aria-label="AI가 부른 이름 열 곳">
      <p className="asked"><small>AI에게 물은 질문</small><a href={`${SITE}/q/${encodeURIComponent(slug)}`} target="_blank" rel="noreferrer">{text}</a>
        {choices.length > 1 && <span className="dial"><button disabled={pending || state === 'sweep'} aria-label="앞 질문" onClick={() => turn(-1)}>◀</button><i>{here + 1} / {choices.length}</i><button disabled={pending || state === 'sweep'} aria-label="다음 질문" onClick={() => turn(1)}>▶</button></span>}</p>
      <div className="stage">
        <p className="tally"><b key={count}>{count}</b><span>{state === 'done' ? '곳 남음' : '곳'}</span></p>
        <div className="world" ref={world}>
        <i className="glow" aria-hidden="true" />
        <img className={`mark ${scene.mark}`} src={`/city/${scene.mark}.webp`} width="520" height="720" alt="" style={{ left: `${scene.markAt}%` }} />
        <ol className="far" aria-hidden="true">{FAR.map((style) => <li key={style['--i']} style={style} />)}</ol>
        {/* 악당: 건물 사이로 내려다보다가, 신호를 쏘면 가운데로 와서 일어선다 */}
        <div className="behind"><div className="lurk" style={{ '--foe': `${scene.foeAt}%` }}><i /><img src="/char/foe.webp?v=2" width="720" height="840" alt="" /></div></div>
        <i className="ground" aria-hidden="true" />
        <ol className="near">
          {standing.map((v, i) => (
            <li key={v.slug} className={`${v.kind}${v.back ? ' back' : ''}${i <= at ? ' hit' : ''}`} style={{ '--i': i - (names.length - 1) / 2, '--dx': v.dx, '--ds': v.ds, '--n': i, '--h': (0.64 + 0.36 * (v.mentions / top)).toFixed(3) }}>
              <i className="rubble" style={{ backgroundImage: `url(/city/r${i % 2}.webp?v=2)` }} />
              <div className="tower"><i className="mirror" style={{ backgroundImage: `url(${ART[v.look]})` }} /><i className="body" style={{ '--art': `url(${ART[v.look]})` }} /><i className="shop" style={{ backgroundImage: `url(/city/s${v.look}.webp?v=2)` }} /><span className={`sign${long(v.name) ? ' long' : ''}${v.name.length > 24 ? ' tiny' : ''}`}>{v.name.length > 24 ? v.name.replace(/\s*\([^)]*\)$/, '') : v.name}</span></div>
            </li>
          ))}
        </ol>
        <i className="curb" aria-hidden="true" style={{ backgroundImage: `url(/city/curb${scene.street}.webp)`, scale: scene.flip ? '-1 1' : undefined }} />
        <img className="ride" src="/city/ride.webp" width="900" height="330" alt="" />
        <Ruin ref={ruin} sprites={ART} />
        </div>
      </div>
      {unsure > names.length / 2 ? (
        <p className="trigger" role="alert">업체 설명 {names.length}곳 중 {unsure}곳을 아직 읽지 못했습니다. GenRank 호출 한도 때문일 수 있으니 1분 뒤에 <a href="">다시 불러오세요</a>.</p>
      ) : state !== 'done' ? (
        <div className="trigger">
          <button className="go" disabled={state === 'sweep'} onClick={fire}>{state === 'sweep' ? '확인하는 중' : '확인 신호 쏘기'}</button>
          <p>예약할 수 없는 곳은 무너집니다. 일요일마다 새로 재므로 다음 주에는 남는 곳이 달라질 수 있습니다.</p>
        </div>
      ) : (
        <div className="verdict" role="status">
          <h2>{names.length}곳 중 예약할 수 있는 곳은 <em>{left}곳</em></h2>
          <p>{fell ? `무너진 ${fell}곳은 진료를 보지 않는 회사, 제품, 시술, 앱 이름입니다.` : '이 질문의 답에는 회사나 제품이 섞이지 않았습니다.'}{unsure > 0 && ` ${unsure}곳은 설명으로 가릴 수 없어 세지 않았습니다.`}{before && ` 지난번(${before.week}) 확인 때는 ${before.left}곳이었습니다.`}</p>
          <div className="acts">
            <a className="btn go" href="#call">{left ? `남은 ${left}곳 비교하고 전화 준비` : `예약할 수 있는 ${zone} 찾기`}</a>
            <button onClick={onNext}>{nextLabel}</button>
            <button onClick={share}>이 결과 보내기</button>
          </div>
          {note && <p role="status">{note}</p>}
          <p className="again-on">GenRank는 일요일마다 새로 측정합니다. 다음 주에 다시 오면 이번 값과 비교해 보여 줍니다.</p>
        </div>
      )}
      <details className="proof">
        <summary>{state === 'done' ? '왜 그런지 이름마다 근거 보기' : `${names.length}곳의 근거 보기`}</summary>
        <p>AI 서비스들에 「{text}」라고 물은 4주 동안의 답에서 자주 나온 {names.length}곳 중, 진료를 예약할 수 있는 곳은 <b>{left}곳</b>이고 회사, 제품, 시술, 앱 이름은 {fell}곳입니다.{quiz.twins.map(([a, b]) => ` 「${a}」와 「${b}」는 설명으로 보아 같은 곳일 수 있습니다.`)}</p>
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
    </section>
  );
}
