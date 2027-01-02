'use client';
import { useEffect, useRef, useState } from 'react';
import Ruin from './Ruin';
import Steps from './Steps';
import { beep } from './sound';
import { josa } from '../lib/facts.mjs';
import { halves, lettering, skyline } from '../lib/skyline.mjs';
import STAGE from '../lib/stage.json';

const SITE = 'https://www.genrank.com/ko-kr';
export const SEEN = 'genesis-towers';
const PRESS = 0.17; // 단추 한 번에 쌓이는 흔들림. 1이 되면 다 흔든 것이다
// 가로 화면과 세로 화면은 카메라가 달라 그림과 자리가 다르다. 둘 다 적어 두고 game.css에서 화면 폭에 따라 고른다
const art = (stage, name) => `url(/stage/${stage}/${name}.webp?v=2)`;
const both = (key, pc, phone) => ({ [`--${key}-pc`]: pc, [`--${key}-ph`]: phone });
const box = (key, pc, phone) => Object.assign({}, ...['x', 'y', 'w', 'h'].map((k, i) => both(key + k, `${+(pc[i] * 100).toFixed(2)}%`, `${+(phone[i] * 100).toFixed(2)}%`)));
const PHONE = STAGE.tall;
const brief = (name) => (name.length > 24 ? name.replace(/\s*\([^)]*\)$/, '') : name); // 간판에서만 끝의 괄호를 뺀다. 온전한 이름은 근거 목록에 있다

// 두 줄로 선 거리에서는 뒷줄 팻말을 올려 앞줄과 겹치지 않게 한다
const back = (lot, all) => (all.filter((l) => l.deep > lot.deep).length < 5 ? '46px' : '0px');

// AI가 부른 이름 열 개를 건물로 세우고, 흔들면 예약할 수 없는 곳이 무너진다. 단추를 거듭 누르거나, 거리를 잡고 끌거나, 휴대폰을 흔든다.
export default function Towers({ quiz, zone, area, done, onDone, onNext, onAsk, nextLabel, news, onSkip }) {
  const { names, left, fell, unsure, said, saidLeft, week, slug, text } = quiz;
  const [state, setState] = useState(done ? 'done' : 'stand');
  const [count, setCount] = useState(done ? left : names.length);
  const [power, setPower] = useState(done ? 1 : 0);
  const [before, setBefore] = useState(null);
  const [peek, setPeek] = useState(null); // 팻말을 눌러 들여다보는 이름
  const force = useRef({ power: 0, down: 0, side: 1, at: 0, drag: null, over: false }), timers = useRef([]), world = useRef(null), ruin = useRef(null);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => { // 마우스를 따라 먼 것은 많이, 가까운 것은 적게 어긋난다
    if (!matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
    const move = (e) => world.current?.style.setProperty('--look', (0.5 - e.clientX / innerWidth).toFixed(3));
    addEventListener('pointermove', move);
    return () => removeEventListener('pointermove', move);
  }, []);

  const finish = () => {
    setCount(left); setState('done'); onDone();
    timers.current.push(setTimeout(() => document.querySelector('.verdict')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60)); // 낮은 화면에서는 다음 단추가 아래에 가린다
    try { // 지난 방문 때 본 값과 비교한다. 이 브라우저에만 남는다.
      const all = JSON.parse(localStorage.getItem(SEEN)) || {};
      if (all[slug] && all[slug].week !== week) setBefore(all[slug]);
      localStorage.setItem(SEEN, JSON.stringify({ ...all, [slug]: { week, left } }));
    } catch {}
  };
  const { stage, sky, lots } = skyline(names, area), here3d = STAGE[stage], standing = lots.flatMap((l) => (l.v ? [l.v] : []));
  // 적게 나온 이름부터 무너지고, 가장 많이 나온 이름이 마지막까지 버틴다
  const weak = lots.filter((l) => l.v?.kind === 'maker').sort((a, b) => a.v.mentions - b.v.mentions).map((l) => l.pc.i);
  const fall = (i) => {
    const el = world.current.querySelector(`.lot[data-lot="${i}"]`);
    world.current.querySelectorAll(`[data-lot="${i}"]`).forEach((e) => e.classList.add('hit'));
    beep('crash'); navigator.vibrate?.(60); setCount((n) => n - 1);
    ruin.current.fall({ x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight, w: el.offsetWidth * 0.72, h: el.offsetHeight, art: getComputedStyle(el).getPropertyValue('--art').slice(4, -1).replace(/"/g, '') });
  };
  const shake = (amount) => {
    const f = force.current;
    if (f.over || state === 'done' || unsure > names.length / 2) return;
    if (!f.power) { setState('shake'); }
    f.power = Math.min(1, f.power + amount); setPower(f.power);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!calm) {
      f.side = -f.side;
      const lean = f.side * Math.min(4.5, 1.2 + amount * 16);
      world.current.animate([0, lean, -lean * 0.7, lean * 0.35, 0].map((x) => ({ transform: `skewX(${x}deg)` })), { duration: 520, easing: 'ease-out', composite: 'add' });
      if (performance.now() - f.at > 140) { beep('rumble'); f.at = performance.now(); }
      while (f.down < Math.floor(f.power * weak.length + 1e-6)) fall(weak[f.down++]);
    }
    if (f.power < 1) return;
    f.over = true;
    timers.current.push(setTimeout(() => { finish(); beep(left ? 'win' : 'fail'); }, calm ? 0 : 1100));
  };
  const jolt = useRef(shake); jolt.current = shake;
  const motion = useRef(null);
  const listen = () => { // 휴대폰을 흔드는 세기. 가만히 들고 있을 때의 떨림은 세지 않는다
    let last = 0;
    removeEventListener('devicemotion', motion.current);
    motion.current = (e) => {
      const a = e.acceleration, g = Math.hypot(a?.x || 0, a?.y || 0, a?.z || 0);
      if (g > 9 && e.timeStamp - last > 90) { last = e.timeStamp; jolt.current(Math.min(0.07, g / 300)); }
    };
    addEventListener('devicemotion', motion.current);
  };
  useEffect(() => {
    listen();
    return () => removeEventListener('devicemotion', motion.current);
  }, []);
  const press = () => {
    shake(PRESS);
    if (!force.current.asked) { // 아이폰은 단추를 누를 때 허락을 묻는다
      force.current.asked = true;
      globalThis.DeviceMotionEvent?.requestPermission?.().then((ok) => ok === 'granted' && listen()).catch(() => {});
    }
  };
  const drag = { // 거리를 잡고 좌우로 끌면 끈 만큼 흔들린다
    onPointerDown: (e) => { if (state !== 'done') force.current.drag = { x: e.clientX, far: 0 }; },
    onPointerMove: (e) => { const d = force.current.drag; if (!d) return; d.far += Math.abs(e.clientX - d.x); d.x = e.clientX; if (d.far > 70) { d.far = 0; shake(0.05); } },
    onPointerUp: () => { force.current.drag = null; }, onPointerLeave: () => { force.current.drag = null; }, onPointerCancel: () => { force.current.drag = null; },
  };
  return (
    <section className={`towers ${state} sky-${sky}`} aria-label="AI가 부른 이름 열 곳">
      <div className="stage" {...drag}>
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
          <Ruin ref={ruin} />
          {lots.map(({ v, pc, phone }) => v && (
            <button key={`${slug}-t${pc.i}`} data-lot={pc.i} className={`tag ${v.kind}${peek === v ? ' on' : ''}`} tabIndex={state === 'done' ? 0 : -1} aria-label={`${v.name}, ${v.what}. 이유 보기`} style={{ ...both('up', stage === 'hill' ? back(pc, lots.map((l) => l.pc)) : '0px', back(phone, lots.map((l) => l.phone))), ...box('b', pc.box, phone.box) }} onClick={() => state === 'done' && setPeek(peek === v ? null : v)}><b>{v.what}</b></button>
          ))}
        </div>
      </div>
      {/* 묻고 답하는 말풍선. 위에서부터 읽으면 무슨 상황인지 알 수 있다 */}
      <div className={`chat ${stage}`}>
        <div className="ask">
          <p><b>내가 AI에게 물었다</b>{text}</p>
          {state !== 'shake' && <button onClick={onAsk}>바꿔 묻기</button>}
        </div>
        <p className="reply" key={state}><b>AI</b>{state === 'stand' ? `이 ${names.length}곳이요!` : state === 'shake' ? '어어, 흔들지 마세요!' : fell ? '예약되는 곳인지는 안 물어보셨잖아요.' : '이번에는 다 예약되는 곳이라니까요.'}</p>
      </div>
      <div className="desk">
      <Steps at={1} />
      <div className="asked">
        {state === 'done' ? null : state === 'shake' ? <p className="tally">남은 이름 <b key={count}>{count}</b>곳</p>
          : <h2>이 중 내가 예약할 수 있는 {zone}{josa(zone, '은', '는')} <em>몇 곳</em>일까?</h2>}
      </div>
      {unsure > names.length / 2 ? (
        <p className="trigger" role="alert">업체 설명 {names.length}곳 중 {unsure}곳을 아직 읽지 못했습니다. GenRank 호출 한도 때문일 수 있으니 1분 뒤에 <a href="">다시 불러오세요</a>.</p>
      ) : state !== 'done' ? (
        <div className="trigger">
          <button className="go" disabled={power >= 1} onClick={press}><span className="gauge" style={{ scale: `${power} 1` }} aria-hidden="true" /><b>{power >= 1 ? '무너지는 중' : power ? '더 흔들기' : '흔들어서 확인하기'}</b></button>
          <p>{power ? '단추를 거듭 누르거나, 거리를 잡고 끌거나, 휴대폰을 흔드세요.' : '병원이 아닌 이름은 무너집니다.'}</p>
        </div>
      ) : (
        <div className="verdict" role="status">
          {peek ? (
            <div className="why" key={peek.slug}>
              <h2>{peek.name}<small>{peek.what}</small></h2>
              <p>{peek.text || 'GenRank에 설명이 없어 가릴 수 없습니다.'} 이 질문의 답 {peek.trials}건 중 {peek.mentions}건에 나왔습니다. <a href={`${SITE}/e/${encodeURIComponent(peek.slug)}`} target="_blank" rel="noreferrer">GenRank 원본</a></p>
            </div>
          ) : (
            <div>
              <h2>{fell ? <>{names.length}곳 중 예약할 수 있는 곳은 <em>{left}곳</em></> : <>아무리 흔들어도 <em>{left}곳</em> 그대로</>}</h2>
              <p>{fell ? `AI가 이름을 ${said}번 부르는 동안 예약할 수 있는 곳은 ${saidLeft}번 나왔습니다. 팻말을 누르면 이유가 나옵니다.${news?.rows ? ` ${news.text}` : ''}` : '회사나 제품이 섞이지 않았습니다. 팻말을 누르면 이유가 나옵니다.'}{before && ` 지난번(${before.week})에는 ${before.left}곳이었습니다.`} <a href={`${SITE}/q/${encodeURIComponent(slug)}`} target="_blank" rel="noreferrer">GenRank 원본</a></p>
            </div>
          )}
          <div className="ways"><button className="go" onClick={onNext}>{nextLabel}</button>{onSkip && <button onClick={onSkip}>건너뛰고 바로 전화하기</button>}</div>
        </div>
      )}
      </div>
    </section>
  );
}
