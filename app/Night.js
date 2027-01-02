'use client';
import { useEffect, useRef, useState } from 'react';
import { beep, hush, say, setMood } from './sound';
import { COST, NIGHT, act, advise, alive, initial, lit, owned, price, ready, room, strength, visible, watch } from '../lib/night.mjs';
import { BLOCK, CUT, DAWN, DOWN, PICK, WATCH, coach } from '../lib/lines.mjs';
import Board from './Board';
import Face from './Face';
import Icon from './Icon';
import Pan from './Pan';
import Steps from './Steps';
import { Shot } from './Town';

const SITE = 'https://www.genrank.com/ko-kr';
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const focusTop = (el) => el?.focus({ preventScroll: true });
const speak = (l) => say(l.voice || l.text, l.who);
const clock = (turn) => { const h = (20 + turn) % 24; return h === 0 ? '자정' : h < 6 ? `새벽 ${h}시` : h < 12 ? `아침 ${h}시` : `밤 ${h - 12}시`; };
const Cost = ({ n }) => <span className="cost"><span className="sr">퓨즈 {n}</span>{Array.from({ length: n }, (_, i) => <i key={i} />)}</span>;
// 전지. 이어져 있으면 차고 끊겨 있으면 준다
const Cells = ({ n, of = NIGHT.cell }) => <span className="cells"><span className="sr">전지 {of}칸 중 {n}칸</span>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>;

// 세 번째 걸음. 고른 세 곳을 밤새 이어 두고, 조사한 병원의 실제 기록을 읽는다.
export default function Night({ map, notes, info, brief, news, start, pool, keep: first, seen, hard, guided, sound, toggle, onExit, onDawn, onCall, onAgain }) {
  const [keep, setKeep] = useState(first);
  const [phase, setPhase] = useState(brief.length ? 'talk' : 'pick');
  const [line, setLine] = useState(0);
  const [s, setS] = useState(() => initial(start, first, { hard }));
  const [sel, setSel] = useState(first[0]);
  const [aim, setAim] = useState(null); // 목록에서 가리키는 길을 지도에서도 밝힌다
  const [fx, setFx] = useState(null);
  const [guide, setGuide] = useState(guided);
  const [paused, setPaused] = useState(false);
  const board = useRef(null);

  const at = Object.fromEntries(map.nodes.map((v, i) => [v.id, { ...v, no: i + 1 }]));
  const talk = phase === 'talk', pick = phase !== 'play', on = lit(s), up = alive(s), here = at[sel];
  const playing = phase === 'play' && !s.done;
  const facts = (id) => notes[at[id].slug] || {};
  const pair = (k) => k.split('|').map((id) => `${at[id].no}. ${at[id].name}`).join(' ↔ ');

  const begin = () => { beep('start'); setS(initial(start, keep, { hard })); setSel(start); setFx(null); setPhase('play'); setPaused(false); };
  const swap = () => setKeep(keep.includes(sel) ? keep.filter((id) => id !== sel) : [...keep, sel].slice(-3)); // 넷째를 넣으면 가장 먼저 넣은 곳이 빠진다

  function run(type, target) {
    const next = act(map, s, type, target);
    if (next === s || !playing) return;
    setS(next); setAim(null);
    document.querySelector('.ops').scrollTo({ top: 0, behavior: 'smooth' }); // 작은 화면에서는 결과가 나오는 지도로 돌아간다
    const now = lit(next), link = map.links[target] || map.bypass[target], hit = next.last;
    const fell = up.filter((id) => !next.cells[id]), joined = alive(next).filter((id) => now.has(id) && !on.has(id));
    const late = watch(next) > watch(s) && !next.done && WATCH[watch(next)];
    const banner = fell.length ? ['bad', `${at[fell[0]].name} 연락 끊김`] : hit ? (hit.blocked ? ['ok', '막았다'] : ['bad', '길이 끊겼다'])
      : joined.length ? ['ok', `${at[joined[0]].name} 연결`] : type === 'scan' ? ['ok', '기록을 열었다'] : late ? ['bad', clock(next.turn)] : null;
    beep(next.done ? (ready(next).length ? 'win' : 'fail') : hit ? (hit.blocked ? 'guard' : 'alarm') : type === 'wait' ? 'tick' : type);
    setFx((f) => ({ id: (f?.id || 0) + 1, hit, banner: next.done ? null : banner, node: type === 'scan' ? target : null, made: link ? target : null, from: sel, end: next.done ? alive(next) : undefined }));
    if (hit && !hit.blocked && !still()) board.current?.animate([0, -14, 12, -8, 6, 0].map((x) => ({ transform: `translate(${x}px, ${x / 3}px)` })), { duration: 420, delay: 120, easing: 'ease-out' });
    if (next.done) { onDawn({ kept: ready(next).map((id) => at[id].slug), hard }); speak(DAWN[ready(next).length]); }
    else if (fell.length) speak(DOWN); else if (late) speak(late); else if (hit && !guide) speak(hit.blocked ? BLOCK : CUT);
  }

  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Escape' && !s.done) setPaused((v) => !v);
      if (paused || !playing || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyS') run('scan', sel);
      if (e.code === 'KeyD') run('guard');
      if (e.code === 'KeyW') run('wait');
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });
  useEffect(() => { setMood(!playing ? 'calm' : s.threat?.count === 1 ? 'danger' : 'battle'); return () => setMood('calm'); }, [playing, s.threat?.count]);
  useEffect(() => () => hush(), []);

  const tip = talk ? brief[line] : pick ? PICK : guide && playing ? coach(advise(map, s), sel, (id) => at[id].no, Object.keys(s.cells)) : null;
  useEffect(() => { if (tip) speak(tip); }, [tip?.text]);
  useEffect(() => { document.querySelector('.moves .hint')?.scrollIntoView({ block: 'nearest' }); }, [tip?.press]);
  const hint = (name) => (tip?.press === name ? ' hint' : '');

  const mine = pick ? keep : Object.keys(s.cells);
  const nodes = map.nodes.map((v) => {
    const held = mine.includes(v.id), down = held && !pick && !s.cells[v.id];
    return { ...at[v.id], sel: v.id === sel, scanned: s.scanned.includes(v.id), lit: pick ? held || v.id === start : on.has(v.id) && !down,
      cells: held && !pick ? s.cells[v.id] : 0, room: held && !pick && !down ? room(s, v.id) : 0, tag: v.out ? '예약 불가' : v.id === start ? '출발' : down ? '끊김' : held ? '고름' : null, role: v.id === start ? 'start' : down ? 'down' : held ? 'goal' : '' };
  });
  const edges = pick ? [] : Object.entries({ ...map.links, ...map.bypass }).flatMap(([k, l]) => {
    const have = owned(s, k), type = l.domain ? 'bypass' : 'repair', hot = l.a === sel || l.b === sel;
    if (!have && !visible(s, l)) return [];
    return [{ k, a: l.a, b: l.b, answers: strength(map, k), hot, aim: aim === k, kind: s.threat?.k === k ? 'risk' : have ? (on.has(l.a) ? 'route' : 'open') : l.domain ? 'detour' : 'found',
      act: playing && !have && hot && { type, name: l.domain ? '우회' : '잇기', cost: COST[type], can: s.left >= COST[type] } }];
  });
  // 고른 건물에 붙은 길. 센 것부터
  const near = pick ? [] : Object.entries({ ...map.links, ...map.bypass }).filter(([, l]) => (l.a === sel || l.b === sel) && visible(s, l)).sort(([a], [b]) => strength(map, b) - strength(map, a));
  const known = !pick && s.scanned.includes(sel), f = facts(sel);
  const won = ready(s).map((id) => at[id]), read = s.scanned.map((id) => at[id].slug); // 조사한 곳의 기록만 아침 메모로 넘어간다

  return (
    <div className={`ops${talk ? ' telling' : ''} w${pick ? 0 : watch(s)}${s.threat?.count === 1 && !s.done ? ' danger' : ''}${s.done && won.length ? ' dawn' : ''}${s.done ? ' finished' : ''}`}>
      <header className="hud">
        <div className={`goal${pick ? ' pick' : ''}`}>
        <Steps at={2} />
        <ol className="aims" aria-label="전화할 세 곳">
          {mine.map((id) => <li key={id} className={pick ? '' : !s.cells[id] ? 'down' : on.has(id) ? 'ok' : 'off'}><button onClick={() => setSel(id)}><i>{at[id].no}</i>{at[id].name}</button><div className="need"><em className={!pick && s.scanned.includes(id) ? 'on' : ''}>{!pick && s.scanned.includes(id) ? '기록 열림' : '기록 없음'}</em><Cells n={pick ? NIGHT.cell : s.cells[id]} of={room(s, id)} /></div></li>)}
        </ol>
        </div>
        <div className="time" role="timer" aria-label={`지금 ${clock(s.turn)}, 아침까지 ${NIGHT.hours - s.turn}시간`}>
          <svg viewBox="0 0 100 100" aria-hidden="true">{Array.from({ length: NIGHT.hours }, (_, i) => <circle key={i} className={i < s.turn ? 'on' : ''} cx="50" cy="50" r="38" pathLength="12" strokeDasharray=".86 11.14" strokeDashoffset={-i - 0.07} />)}<text x="50" y="62">{NIGHT.hours - s.turn}</text></svg>
          <p><strong key={s.turn}>{clock(s.turn)}</strong>아침까지 {NIGHT.hours - s.turn}시간</p>
        </div>
        <Icon label={sound ? '소리 끄기' : '소리 켜기'} name={sound ? 'sound-on' : 'sound-off'} onClick={toggle} aria-pressed={sound} />
        <Icon label="일시정지" name="pause" onClick={() => setPaused(true)} />
      </header>

      <div className="board">
        <div className="table3d" ref={board}>
          <Pan><Board nodes={nodes} edges={edges} fx={fx} focus={null} hint={tip?.point} onSelect={setSel} onAct={run} threat={s.threat} /></Pan>
        </div>
        <div className="talks">
        {tip && (
          <div className={`say ${tip.who || 'hq'} coach`} role="status">
            <Face who={tip.who || 'hq'} />
            <div key={tip.text}><b>{tip.who ? 'AI' : '관제관'}</b><p>{tip.text}</p></div>
            {talk && <button className="ghost" autoFocus key={line} onClick={() => { beep('click'); line + 1 < brief.length ? setLine(line + 1) : setPhase('pick'); }}>다음</button>}
            {!pick && <button className="ghost" onClick={() => { setGuide(false); hush(); }}>안내 끄기</button>}
          </div>
        )}
        {s.threat && playing && (
          <div className="say foe alert" role="alert">
            <Face who="foe" />
            <div><b>AI</b><p>{s.threat.count}시간 뒤에 이 줄을 끊을게요.<small>{pair(s.threat.k)}</small></p></div>
            <button className={`act${hint('guard')}`} title="단축키 D" disabled={s.left < price(s, 'guard')} onClick={() => run('guard')}>막기<Cost n={price(s, 'guard')} /></button>
          </div>
        )}
        </div>
        {fx?.hit && !fx.hit.blocked && <div key={`f${fx.id}`} className="flash" />}
        {fx?.banner && <p key={`b${fx.id}`} className={`banner ${fx.banner[0]}`} role="status">{fx.banner[1]}</p>}
      </div>

      <aside className="panel">
        <div className="note">
        <div className="head"><Shot key={sel} no={here.no} lit={on.has(sel) || pick} out={here.out} />
          <h3><small>{here.no}번 · {here.out ? '예약 불가' : sel === start ? '출발 건물' : mine.includes(sel) ? '전화할 곳' : `예약할 수 있는 ${info.name}`}</small>{here.name}</h3></div>
        <div className={`moves${fx?.node === sel ? ' fresh' : ''}`} key={sel + (fx?.node === sel)}>
          {here.out ? <p className="fallen">진료를 보지 않는 회사, 제품, 시술, 앱 이름입니다. 무너져서 길을 놓을 수 없습니다.</p> : (
            <div className="memo">
              <p><b>{here.answers}</b>{info.name} 답에 나옴</p>{seen[here.slug] && <p><b>{seen[here.slug].in}/{seen[here.slug].of}</b>이 이름을 부른 AI</p>}
              {known && f.text && <p className="full">{f.text}</p>}
              {known && f.cited?.length > 0 && <p className="full">AI가 답하며 인용한 곳: {f.cited.slice(0, 3).join(', ')}{f.cited.length > 3 && ` 외 ${f.cited.length - 3}곳`}</p>}
              <p className="full"><a href={`${SITE}/e/${encodeURIComponent(here.slug)}`} target="_blank" rel="noreferrer">GenRank 원본</a>{known && f.site && <a href={f.site} target="_blank" rel="noreferrer nofollow">공식 사이트</a>}</p>
            </div>
          )}
          {!known && !here.out && <p className="blank">{pick ? '밤에 조사하면' : '조사하면'} 병원 설명과 AI가 인용한 출처, 가려진 길이 보입니다. 기록을 열어야 전화할 준비가 끝납니다.{mine.includes(sel) && ` 지키는 곳이라 전지도 ${NIGHT.known}칸 늘어납니다.`}</p>}
          {!known && !here.out && playing && <button className={`act big${hint('scan')}`} title="단축키 S" onClick={() => run('scan', sel)}>조사 <small>한 시간</small></button>}
          {near.length > 0 && <ul>
            <li className="rule">줄을 하나 이을 때마다 한 시간이 갑니다.</li>
            {near.map(([k, l]) => {
              const type = l.domain ? 'bypass' : 'repair', to = l.a === sel ? l.b : l.a;
              return (
                <li key={k} onPointerEnter={() => setAim(k)} onPointerLeave={() => setAim(null)}>
                  <button className="who" onClick={() => setSel(to)}><i>{at[to].no}</i>{at[to].name}<small>{l.domain ? `같은 출처 ${l.domain}` : `함께 나온 답 ${l.answers}건`}</small></button>
                  {owned(s, k) ? <span className="linked">이음</span>
                    : <button className={`act${hint(k)}`} disabled={!playing || s.left < COST[type]} onClick={() => run(type, k)}>{l.domain ? '우회' : '잇기'}<Cost n={COST[type]} /></button>}
                </li>
              );
            })}
          </ul>}
        </div>
        </div>
        <div className="fusebox">
        {!pick && <div className={`res${s.left < 2 ? ' low' : ''}`} role="meter" aria-label="퓨즈" aria-valuemin="0" aria-valuemax={NIGHT.cap} aria-valuenow={s.left}>
          <span aria-hidden="true">{Array.from({ length: NIGHT.cap }, (_, i) => <b key={i} className={i < s.left ? 'on' : ''} />)}</span>
          <p>퓨즈 <strong key={s.left}>{s.left}</strong></p>
        </div>}
        {pick ? (
          <>
            {pool.includes(sel) ? <button className="end" onClick={swap}>{keep.includes(sel) ? '이곳 빼기' : '이곳 넣기'}</button> : <p className="blank">{here.out ? '' : sel === start ? '줄을 잇기 시작하는 건물입니다.' : '이을 길이 없는 건물입니다.'}</p>}
            <button className="end ready" disabled={keep.length !== 3} onClick={begin}>{keep.length === 3 ? '밤 시작' : `${3 - keep.length}곳 더 고르기`}</button>
          </>
        ) : <button className={`end${hint('wait')}`} title="단축키 W" disabled={!playing} onClick={() => run('wait')}>한 시간 기다리기 <span className="nb">(퓨즈 +{NIGHT.income})</span></button>}
        </div>
      </aside>

      <footer className="credit">
        출처: <a href={`${SITE}/c/${info.category}`}>GenRank.com</a> · 측정 {info.from} ~ {info.to} · 판정은 게임 규칙<span>이며 GenRank의 평가가 아닙니다</span>
      </footer>

      {s.done && (
        <div className="overlay late" role="dialog" aria-modal="true" aria-labelledby="result-title">
          <div className={`result ${won.length ? 'win' : 'lose'}`}>
            <Steps at={2} />
            <h1 id="result-title" tabIndex={-1} ref={focusTop}>{won.length ? <>전화할 곳 <em>{won.length}곳</em></> : '전화할 곳이 없다'}</h1>
            <p className="ending">{DAWN[won.length].text}</p>
            <ul className="held">
              {mine.map((id) => {
                const q = facts(id), a = seen[at[id].slug];
                return <li key={id} className={won.includes(at[id]) ? 'on' : ''}><Shot no={at[id].no} lit={s.cells[id] > 0} /><em>{won.includes(at[id]) ? '전화 준비 끝' : s.cells[id] ? '조사 안 함' : '연락 끊김'}</em><b>{at[id].name}</b><Cells n={s.cells[id]} of={room(s, id)} />
                  <p>{a ? `AI ${a.of}곳 중 ${a.in}곳이 부른 이름` : `${info.name} 답 ${at[id].answers}건에 나옴`}{q.cited?.length > 0 && `, 인용한 곳 ${q.cited.length}곳`}</p>
                  <a href={`${SITE}/e/${encodeURIComponent(at[id].slug)}`} target="_blank" rel="noreferrer">GenRank 원본</a></li>;
              })}
            </ul>
            {news && <div className="say hq"><Face who="hq" mood="happy" /><div><b>밤사이 알아낸 것</b><p>{news.text} <a href={`${SITE}/c/${info.category}`} target="_blank" rel="noreferrer">GenRank 원본</a></p></div></div>}
            <div className="next-up">
              {won.length ? <button className="end ready" onClick={() => onCall(won.map((v) => v.slug), read)}>전화하러 가기</button> : <><button className="end ready" onClick={() => onAgain(hard)}>다시 지키기</button><button onClick={() => onCall(mine.map((id) => at[id].slug), read)}>그래도 전화하러 가기</button></>}
              {won.length > 0 && <button onClick={() => onAgain(won.length === 3)}>{won.length === 3 ? '더 빠른 적에게 도전' : '세 곳 다 준비할 때까지'}</button>}
            </div>
            <p className="source">연락 끊김은 게임 속 결과이며 실제 병원과 관계가 없습니다.</p>
          </div>
        </div>
      )}

      {paused && !s.done && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="일시정지">
          <div className="card pause">
            <h1>일시정지</h1>
            <button className="end ready" autoFocus onClick={() => setPaused(false)}>계속하기</button>
            {!pick && <button className="again" onClick={() => { setPhase('pick'); setPaused(false); setFx(null); setS(initial(start, keep, { hard })); }}>전화할 곳부터 다시</button>}
            <button className="again" onClick={() => { setGuide(!guide); setPaused(false); }}>한 수씩 안내 {guide ? '끄기' : '켜기'}</button>
            <button className="again" onClick={onExit}>거리로 돌아가기</button>
          </div>
        </div>
      )}
    </div>
  );
}
