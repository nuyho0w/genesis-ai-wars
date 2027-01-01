'use client';
import { useEffect, useRef, useState } from 'react';
import Ruin from './Ruin';
import { beep } from './sound';
import { nextRun } from '../lib/facts.mjs';
import { keep } from '../lib/ics.mjs';
import { halves, lettering, skyline } from '../lib/skyline.mjs';
import STAGE from '../lib/stage.json';

const SITE = 'https://www.genrank.com/ko-kr';
const SEEN = 'genesis-towers';
const KIND = { place: '예약할 수 있는 곳', maker: '진료하는 곳이 아님', unknown: '확인 안 됨' };
const LEAD = 420, PACE = 2300; // 신호가 화면에 들어오기까지, 거리를 다 지나는 시간(ms)
// 가로 화면과 세로 화면은 카메라가 달라 그림과 자리가 다르다. 둘 다 적어 두고 game.css에서 화면 폭에 따라 고른다
const art = (stage, name) => `url(/stage/${stage}/${name}.webp?v=1)`;
const both = (key, pc, phone) => ({ [`--${key}-pc`]: pc, [`--${key}-ph`]: phone });
const box = (key, pc, phone) => Object.assign({}, ...['x', 'y', 'w', 'h'].map((k, i) => both(key + k, `${+(pc[i] * 100).toFixed(2)}%`, `${+(phone[i] * 100).toFixed(2)}%`)));
const PHONE = STAGE.tall;
const brief = (name) => (name.length > 24 ? name.replace(/\s*\([^)]*\)$/, '') : name); // 간판에서만 끝의 괄호를 뺀다. 온전한 이름은 근거 목록에 있다

// AI가 부른 이름 열 개를 건물로 세우고, 신호를 쏘면 예약할 수 없는 곳이 무너진다.
export default function Towers({ quiz, choices, zone, area, today, pending, onPick, onNext, nextLabel }) {
  const here = choices.findIndex((c) => c.slug === quiz.slug), turn = (n) => onPick(choices[(here + n + choices.length) % choices.length].slug);
  const { names, left, fell, unsure, said, saidLeft, week, slug, text } = quiz, next = nextRun(week, today);
  const [state, setState] = useState('stand');
  const [count, setCount] = useState(names.length);
  const [before, setBefore] = useState(null);
  const [note, setNote] = useState('');
  const timers = useRef([]), world = useRef(null), ruin = useRef(null);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => { // 마우스를 따라 먼 것은 많이, 가까운 것은 적게 어긋난다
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
  const { stage, sky, lots } = skyline(names, area), here3d = STAGE[stage], standing = lots.flatMap((l) => (l.v ? [l.v] : []));
  const fire = () => {
    beep('start');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
    setState('sweep');
    let n = names.length;
    const wide = world.current.offsetWidth;
    for (const el of world.current.querySelectorAll('.lot')) {
      const mid = el.offsetLeft + el.offsetWidth / 2, maker = el.classList.contains('maker'); // 신호가 그 건물에 닿는 순간에 무너진다
      timers.current.push(setTimeout(() => {
        world.current.querySelectorAll(`[data-lot="${el.dataset.lot}"]`).forEach((e) => e.classList.add('hit'));
        if (!maker) return beep('tick');
        beep('crash'); setCount(--n);
        ruin.current.fall({ x: mid, y: el.offsetTop + el.offsetHeight, w: el.offsetWidth * 0.72, h: el.offsetHeight, art: getComputedStyle(el).getPropertyValue('--art').slice(4, -1).replace(/"/g, '') });
        world.current.animate([[0, 0], [-3, 3], [3, -2], [-2, 1], [0, 0]].map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` })), { duration: 300, delay: 260, composite: 'add' });
      }, LEAD + (mid / wide) * PACE));
    }
    timers.current.push(setTimeout(() => { finish(); beep(left ? 'win' : 'fail'); }, LEAD + PACE + 1100));
  };
  const share = async () => {
    const body = `AI에게 「${text}」라고 물었더니\n${standing.map((v) => (v.kind === 'maker' ? '▁' : '█')).join('')}\n자주 나온 ${names.length}곳 중 예약할 수 있는 곳은 ${left}곳 (측정 주 ${week}, GenRank.com)\n${location.origin}/?q=${slug}`;
    try { if (navigator.share) await navigator.share({ text: body }); else { await navigator.clipboard.writeText(body); setNote('복사했습니다.'); } }
    catch (e) { if (e.name !== 'AbortError') setNote(body); }
  };

  const remind = () => { // 다음 측정 날에 다시 오라고 달력이 알려 준다
    keep({ name: '다음 측정', date: next, weekly: true, title: `「${text}」 이번 주에는 몇 곳이 남았을까`, note: `지난번에는 ${names.length}곳 중 ${left}곳이 예약할 수 있는 곳이었습니다.\n${location.origin}/?q=${slug}` });
    setNote('일정 파일을 저장했습니다. 열면 일요일마다 알려 줍니다.');
  };
  const again = <p className="again-on">다음 측정은 {+next.slice(5, 7)}월 {+next.slice(8)}일 일요일. 남는 곳이 달라질 수 있습니다. <button onClick={remind}>일요일 알림 넣기</button></p>;

  return (
    <section className={`towers ${state} sky-${sky}`} aria-label="AI가 부른 이름 열 곳">
      <div className="stage">
        {/* 카메라 하나로 그린 거리를 먼 것부터 겹친다 (scripts/stage.py) */}
        <div className="world" ref={world} style={{ ...both('plate', art(stage, 'plate'), art('tall', 'plate')), ...both('bare', art(stage, 'bare'), art('tall', 'bare')), ...both('front', art(stage, 'front'), art('tall', 'front')) }}>
          <i className="layer plate" />
          <div className="lurk" style={{ ...both('art', art(stage, 'foe'), art('tall', 'foe')), ...box('b', here3d.foe, PHONE.foe) }}><i /></div>
          {lots.map(({ v, pc, phone }) => (
            <i key={`${slug}-w${pc.i}`} data-lot={pc.i} className={`waste${v ? ` ${v.kind}` : ''}`} style={{ ...both('mid', `${(pc.x * 100).toFixed(2)}%`, `${(phone.x * 100).toFixed(2)}%`) }} />
          ))}
          {lots.map(({ v, pc, phone }, n) => (
            <div key={`${slug}-${pc.i}`} data-lot={pc.i} className={`lot ${v ? v.kind : 'empty'}`} style={{ '--n': n, ...both('z', Math.round(40 - pc.deep * 4), Math.round(40 - phone.deep * 4)), ...both('art', art(stage, `b${pc.i}`), art('tall', `b${phone.i}`)), ...box('b', pc.box, phone.box) }}>
              {[0, 1, 2, 3].map((k) => <i key={k} className="slab" style={{ '--k': k }} />)}
            </div>
          ))}
          {lots.map(({ v, pc, phone }) => {
            if (!v) return null;
            const name = brief(v.name), a = lettering(name, pc.sign, here3d.size), b = lettering(name, phone.sign, PHONE.size);
            return <span key={`${slug}-${v.slug}`} data-lot={pc.i} className={`sign ${v.kind}${a.stack ? ' stack' : ''}`} style={{ ...both('z', Math.round(40 - pc.deep * 4), Math.round(40 - phone.deep * 4)), ...both('ink', pc.tint ? '#fff6e6' : '#1a1610', phone.tint ? '#fff6e6' : '#1a1610'), ...both('size', `${a.size}cqw`, `${b.size}cqw`), ...both('wrap', a.lines > 1 ? 'row-reverse' : 'column', b.lines > 1 ? 'row-reverse' : 'column'), ...box('b', pc.sign, phone.sign) }}>{a.stack ? halves(name).map((half) => <b key={half}>{half}</b>) : name}</span>;
          })}
          <i className="layer front-row" />
          <i className="ride" style={{ ...both('art', art(stage, 'ride'), art('tall', 'ride')), ...box('b', here3d.ride, PHONE.ride) }} />
          <i className="beam" />
          <Ruin ref={ruin} />
        </div>
      </div>
      <div className="desk">
      <div className="asked">
        <p><small>AI에게 물은 질문</small>{choices.length > 1 && <span className="dial"><button disabled={pending || state === 'sweep'} aria-label="앞 질문" onClick={() => turn(-1)}>◀</button><i>{here + 1} / {choices.length}</i><button disabled={pending || state === 'sweep'} aria-label="다음 질문" onClick={() => turn(1)}>▶</button></span>}</p>
        <a href={`${SITE}/q/${encodeURIComponent(slug)}`} target="_blank" rel="noreferrer">{text}</a>
        <p className="tally">{state === 'done' ? '예약할 수 있는 곳' : 'AI가 부른 이름'} <b key={count}>{count}</b>곳</p>
      </div>
      {unsure > names.length / 2 ? (
        <p className="trigger" role="alert">업체 설명 {names.length}곳 중 {unsure}곳을 아직 읽지 못했습니다. GenRank 호출 한도 때문일 수 있으니 1분 뒤에 <a href="">다시 불러오세요</a>.</p>
      ) : state !== 'done' ? (
        <div className="trigger">
          <button className="go" disabled={state === 'sweep'} onClick={fire}>{state === 'sweep' ? '확인하는 중' : '확인 신호 쏘기'}</button>
          <p>예약할 수 없는 곳은 무너집니다.</p>
          {again}
          {note && <p role="status">{note}</p>}
        </div>
      ) : (
        <div className="verdict" role="status">
          <h2>{names.length}곳 중 예약할 수 있는 곳은 <em>{left}곳</em></h2>
          <p>{fell ? `AI가 이 이름들을 ${said}번 부르는 동안 예약할 수 있는 곳은 ${saidLeft}번 나왔습니다. 무너진 ${fell}곳은 회사, 제품, 시술, 앱 이름입니다.` : '이 질문의 답에는 회사나 제품이 섞이지 않았습니다.'}{unsure > 0 && ` ${unsure}곳은 설명으로 가릴 수 없어 세지 않았습니다.`}{before && ` 지난번(${before.week}) 확인 때는 ${before.left}곳이었습니다.`}</p>
          <div className="acts">
            <a className="btn go" href="#call">{left ? `남은 ${left}곳 비교하고 전화 준비` : `예약할 수 있는 ${zone} 찾기`}</a>
            <button onClick={onNext}>{nextLabel}</button>
            <button onClick={share}>이 결과 보내기</button>
          </div>
          {note && <p role="status">{note}</p>}
          {again}
        </div>
      )}
      </div>
      <details className="proof">
        <summary>{state === 'done' ? '왜 그런지 이름마다 근거 보기' : `${names.length}곳의 근거 보기`}</summary>
        <p>AI 서비스들에 「{text}」라고 물은 4주 동안의 답에서 자주 나온 {names.length}곳 중, 진료를 예약할 수 있는 곳은 <b>{left}곳</b>이고 회사, 제품, 시술, 앱 이름은 {fell}곳입니다. AI가 이 이름들을 부른 횟수로 세면 {said}번 중 예약할 수 있는 곳은 <b>{saidLeft}번</b>입니다.{quiz.twins.map(([a, b]) => ` 「${a}」와 「${b}」는 설명으로 보아 같은 곳일 수 있습니다.`)}</p>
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
