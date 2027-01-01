'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { beep, hush, say, setMood } from './sound';
import { COST, POINTS, key, initial, act, visible, path, score, strength, guardCost } from '../lib/recovery.mjs';
import Board from './Board';
import Pan from './Pan';
import Icon from './Icon';
import Story from './Story';
import Face from './Face';
import Manual from './Manual';
import Call from './Call';
import { marks, nextMove } from '../lib/campaign.mjs';
import { INTRO, narrate } from '../lib/demo.mjs';
import { STORY, coach } from '../lib/tutorial.mjs';
import { ENDING, REPORT, briefing } from '../lib/story.mjs';

const SITE = 'https://www.genrank.com/ko-kr';

// 결과를 읽기 시작할 곳에 초점을 두되 화면을 아래로 밀지 않는다.
const Cost = ({ n }) => <span className="cost"><span className="sr">자원 {n}</span>{Array.from({ length: n }, (_, i) => <i key={i} />)}</span>;
const focusTop = (el) => el?.focus({ preventScroll: true });

// 결과 점수는 0부터 올라간다.
function Count({ to }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let id, from;
    const step = (now) => { from ??= now; const t = Math.min(1, (now - from) / 900); setV(Math.round(to * t)); if (t < 1) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [to]);
  return v;
}

// shortcut: 지도 전체가 브라우저에 내려간다. 순위 경쟁을 넣을 때 판정을 서버로 옮긴다.
export default function Mission({ map, found = [], places = [], goal, start, best, bonus, rules, info, chapter, tutorial, demo, sound, toggle, onExit, onNext, onResult, seen = {}, saved = [], keep }) {
  const [paused, setPaused] = useState(false);
  const [manual, setManual] = useState(false);
  const [guide, setGuide] = useState(tutorial);
  const [auto, setAuto] = useState(true);
  const [step, setStep] = useState(0);
  const [shared, setShared] = useState('');
  const [phase, setPhase] = useState(chapter ? 'story' : 'play'); // 장에서만 브리핑을 본다
  const [line, setLine] = useState(0);
  const [s, setS] = useState(() => initial(start, rules));
  const [sel, setSel] = useState(start);
  const [aim, setAim] = useState(null); // 목록에서 가리키는 길을 지도에서도 밝힌다
  const board = useRef(null);
  const [fx, setFx] = useState(null);

  const at = Object.fromEntries(map.nodes.map((v, i) => [v.id, { no: i + 1, name: v.name, slug: v.slug, answers: v.answers, out: v.out }]));
  const route = path(map, s, start, goal);
  const onRoute = new Set((route || []).slice(1).map((id, i) => key(route[i], id)));

  const points = score(map, s, { start, goal, bonus });
  const ends = (k) => k.split('|').map((id) => at[id].no).join('–') + '번';

  function run(type, target, text) {
    const next = act(map, s, type, target);
    if (next === s) return;
    setS(next);
    document.querySelector('.ops').scrollTo({ top: 0, behavior: 'smooth' }); // 작은 화면에서는 결과가 나오는 지도로 돌아간다
    const link = map.links[target] || map.bypass[target];
    const name = type === 'scan' ? at[target].name : link ? at[link.a === sel ? link.b : link.a].name : text;
    setAim(null);
    const win = path(map, next, start, goal);
    if (type === 'extract') {
      beep(win ? 'win' : 'fail');
      setFx((f) => ({ id: (f?.id || 0) + 1, end: win || [start] }));
      const r = score(map, next, { start, goal, bonus });
      onResult({ win: r.win, got: r.got.length, bonus: bonus.length, used: rules.budget - next.left, best, lost: next.lost });
      return;
    }
    const hit = next.last;
    beep(hit ? (hit.blocked ? 'guard' : 'alarm') : type);
    // 연출: 방금 한 행동, 적의 결과, 새로 확보한 목표
    const gained = score(map, next, { start, goal, bonus }).got.length > points.got.length;
    const banner = hit ? (hit.blocked ? ['ok', '길을 잠갔다'] : ['bad', '길이 끊겼다'])
      : !route && win ? ['ok', '목표 연결'] : gained ? ['ok', '추가 목표 연결'] : null;
    setFx((f) => ({ id: (f?.id || 0) + 1, hit, banner, node: type === 'scan' ? target : null, made: link ? target : null, from: sel, route: !route && win ? win : null }));
    if (hit && !hit.blocked && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      board.current?.animate([0, -14, 12, -8, 6, 0].map((x) => ({ transform: `translate(${x}px, ${x / 3}px)` })), { duration: 420, delay: 120, easing: 'ease-out' });
    }
    // 무전: 가장 급한 말 하나만 소리로 낸다
    const [, reply] = REPORT[type](name);
    const voice = hit ? (hit.blocked ? ['방 벽 …  다 음 엔  뚫 는 다.', 'foe'] : ['연 결 을  끊 었 다.', 'foe'])
      : next.threat && (!s.threat || s.threat.count === 1) && type !== 'guard' ? ['표적 포착. 적이 연결 하나를 노린다.'] : [reply];
    if (!demo && !guide) { beep('radio'); say(...voice); }
  }

  const scan = () => !at[sel].out && run('scan', sel, `${at[sel].name} 조사`);
  useEffect(() => {
    const onKey = (e) => {
      if (phase !== 'play' || s.done) return;
      if (e.code === 'Escape') setPaused((v) => !v);
      if (!paused && e.code === 'KeyS' && !e.repeat && !e.ctrlKey && !e.metaKey) scan();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const reset = () => { hush(); setStep(0); setShared(''); setPaused(false); setS(initial(start, rules)); setSel(start); setFx(null); setPhase('play'); beep('start'); };
  const owns = (k) => s.repaired.includes(k) || s.bypassed.includes(k);
  // 선택한 곳에 붙은 길. 센 것부터
  const near = Object.entries({ ...map.links, ...map.bypass }).filter(([, l]) => (l.a === sel || l.b === sel) && visible(s, l)).sort(([a], [b]) => strength(map, b) - strength(map, a));
  const other = (l) => at[l.a === sel ? l.b : l.a];
  const lit = new Set(map.nodes.filter((v) => path(map, s, start, v.id)).map((v) => v.id)); // 출발과 이어져 불이 켜진 곳
  const scanned = s.scanned.includes(sel);
  const role = (id) => (id === start ? '출발' : id === goal ? '목표' : bonus.includes(id) ? '추가' : null);
  const grade = !route ? '작전 실패' : points.got.length === bonus.length ? '완전 성공' : '작전 성공';
  const nodes = map.nodes.map((v) => ({
    ...at[v.id], id: v.id, tag: v.out ? '예약 불가' : role(v.id), sel: v.id === sel, scanned: s.scanned.includes(v.id), lit: lit.has(v.id),
    role: v.id === start ? 'start' : v.id === goal ? 'goal' : bonus.includes(v.id) ? 'extra' : '',
  }));
  const edges = Object.entries({ ...map.links, ...map.bypass }).flatMap(([k, l]) => {
    if (!owns(k) && !visible(s, l)) return [];
    const kind = s.threat?.k === k ? 'risk' : onRoute.has(k) ? 'route' : owns(k) ? 'open' : l.domain ? 'detour' : 'found';
    return [{ k, a: l.a, b: l.b, kind, answers: strength(map, k), hot: l.a === sel || l.b === sel, aim: aim === k, safe: s.locked.includes(k),
      act: !owns(k) && (l.a === sel || l.b === sel) && { type: l.domain ? 'bypass' : 'repair', name: l.domain ? '우회' : '복구', cost: COST[l.domain ? 'bypass' : 'repair'], can: !s.done && s.left >= COST[l.domain ? 'bypass' : 'repair'] } }];
  });
  const result = { win: !!route, got: points.got.length, bonus: bonus.length, used: rules.budget - s.left, best, lost: s.lost };
  const won = marks(result);
  const lines = briefing({ start: { id: start, name: at[start].name }, goal: { id: goal, name: at[goal].name }, bonus: bonus.map((id) => ({ id, name: at[id].name })), enemy: !!rules.warn, tutorial });

  // 튜토리얼: 다음 한 수를 지도와 버튼에 표시하고 이야기를 곁들인다
  const move = guide && !demo && phase === 'play' && !s.done ? nextMove(map, s, { start, goal }) : null;
  const linked = s.repaired.length + s.bypassed.length;
  const pointAt = !move || move.type === 'extract' ? null : move.node ? (sel === move.node ? null : move.node) : (sel === move.from || sel === move.to ? null : move.from);
  const press = move && !pointAt ? move : null;
  const stuck = useMemo(() => !demo && !s.done && !path(map, s, start, goal) && !nextMove(map, s, { start, goal }), [s]); // 남은 자원으로는 목표에 닿을 수 없다
  const story = STORY[move?.type === 'extract' ? 3 : !linked ? 0 : linked === 1 ? 1 : 2];
  const tip = coach(move && { ...move, point: pointAt }, sel, (id) => at[id].no);
  const how = tip.text;
  // 플레이 시연: 해설을 다 읽으면 그 행동을 실제로 실행하고 다음으로 넘어간다
  const no = (id) => at[id].no;
  const showing = !demo ? null : step < INTRO.length ? INTRO[step]
    : s.done ? { text: '작전이 끝났습니다. 결과 화면에서 별과 점수, 그리고 데이터에서 찾은 사실을 확인합니다.' }
    : narrate(s.threat?.count === 1 && s.left >= guardCost(s) ? { type: 'guard' } : nextMove(map, s, { start, goal }), no, sel);
  const proceed = () => {
    if (step < INTRO.length) return setStep(step + 1);
    if (showing.select) return setSel(showing.select);
    if (showing.type) run(showing.type, showing.type === 'guard' ? null : showing.target, showing.type === 'guard' ? ends(s.threat.k) : undefined);
  };
  useEffect(() => {
    if (!showing || !auto || paused || manual) return;
    let live = true;
    say(showing.voice || showing.text).then(() => live && proceed());
    return () => { live = false; hush(); };
  }, [showing?.text, auto, paused, manual, step, s, sel]);
  useEffect(() => { setMood(phase !== 'play' || s.done ? 'calm' : s.threat?.count === 1 ? 'danger' : 'battle'); return () => setMood('calm'); }, [phase, s.done, s.threat?.count]);
  useEffect(() => { if (guide && phase === 'play' && !s.done) say(tip.voice || how); }, [guide && phase === 'play' && how]);

  const share = async () => {
    const text = `GENESIS: AI WARS · ${info.name} ${info.date}\n${grade} ${points.total}점\n${found[0]?.text || ''}\n${location.origin}/?c=${encodeURIComponent(info.category)}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); setShared('복사했습니다. 원하는 곳에 붙여 넣으세요.'); }
    } catch (e) { if (e.name !== 'AbortError') setShared(text); }
  };
  useEffect(() => { document.querySelector('.moves .hint')?.scrollIntoView({ block: 'nearest' }); }, [press?.k]);
  const hinted = (k, type) => (press?.type === type && press.k === k ? ' hint' : '');

  return (
    <div className={`ops${phase === 'story' ? ' telling' : ''}${s.threat?.count === 1 && !s.done ? ' danger' : ''}`} data-spot={showing?.spot || (phase === 'story' ? lines[line].spot : undefined)}>
      <header className="hud">
        <ol className="aims" aria-label={`${at[start].name}에서 이을 곳`}>
          {[goal, ...bonus].map((id, i) => <li key={id} className={lit.has(id) ? 'ok' : ''}><small>{i ? `추가 +${POINTS.bonus}` : '목표'}</small><button onClick={() => setSel(id)}>{at[id].no}. {at[id].name}</button></li>)}
        </ol>
        <div className={`res${s.left <= 3 ? ' low' : ''}`} role="meter" aria-label="작전 자원" aria-valuemin="0" aria-valuemax={rules.budget} aria-valuenow={s.left}>
          <small>자원</small>
          <span aria-hidden="true">{Array.from({ length: rules.budget }, (_, i) => <b key={i} className={i < s.left ? 'on' : ''} />)}</span>
          <strong key={s.left}>{s.left}</strong>
        </div>
        <Icon label={sound ? '소리 끄기' : '소리 켜기'} name={sound ? 'sound-on' : 'sound-off'} onClick={toggle} aria-pressed={sound} />
        <Icon label="일시정지" name="pause" onClick={() => setPaused(true)} />
      </header>

      <main className="board">
        <div className="table3d" ref={board}>
          <Pan off={phase === 'story'}><Board nodes={nodes} edges={edges} fx={fx} focus={phase === 'story' ? lines[line].focus : null} hint={pointAt} onSelect={setSel}
            onAct={demo ? () => {} : run} threat={s.threat} /></Pan>
        </div>
        {guide && !demo && phase === 'play' && !s.done && (
          <div className="coach" role="status">
            <Face who="hq" mood={linked ? 'happy' : undefined} />
            <div key={how}><small>{story}</small><p>{how}</p></div>
          </div>
        )}
        {showing && (
          <div className="coach demo" role="status">
            <Face who="hq" talking={auto && !paused} />
            <div key={showing.text}><small>실전 영상 · 직접 조작하지 않아도 진행됩니다</small><p>{showing.text}</p></div>
            <Icon label={auto ? '멈춤' : '계속'} name={auto ? 'pause' : 'play'} onClick={() => setAuto(!auto)} />
            {!s.done && <button className="ghost" onClick={() => { hush(); proceed(); }}>다음</button>}
            <button className="ghost" onClick={() => { hush(); setManual(true); }}>교범 글 보기</button>
            <button className="ghost" onClick={onExit}>나가기</button>
          </div>
        )}
        {fx?.hit && !fx.hit.blocked && <div key={`f${fx.id}`} className="flash" />}
        {fx?.banner && <p key={`b${fx.id}`} className={`banner ${fx.banner[0]}`} role="status">{fx.banner[1]}</p>}
        <div className="slot">{s.threat && !s.done ? (
          <div className="alert" role="alert">
            <i className="siren" aria-hidden="true" />
            <p><b>{s.threat.count}번 더 움직이면 끊깁니다</b>{s.threat.k.split('|').map((id) => `${at[id].no}. ${at[id].name}`).join(' ↔ ')} · 세기 {strength(map, s.threat.k)}</p>
            <button className="act" disabled={s.left < guardCost(s)} onClick={() => run('guard', null, ends(s.threat.k))}>방어<Cost n={guardCost(s)} /></button>
          </div>
        ) : (
          <p className="legend"><i className="found" />이을 수 있는 길<i className="detour" />우회로<i className="route" />이은 길<span>지도의 누름판을 눌러도 이어집니다</span></p>
        )}</div>
      </main>

      <aside className="panel">
        <h3><span>{at[sel].no}</span>{at[sel].name}</h3>
        {at[sel].out ? <p className="fallen">진료를 보지 않는 회사, 제품, 시술, 앱 이름입니다. 무너져서 길을 놓을 수 없습니다.</p>
          : <p className="sum">{info.name} 답 {at[sel].answers}건에 나온 곳 <a href={`${SITE}/e/${encodeURIComponent(at[sel].slug)}`} target="_blank" rel="noreferrer">GenRank 원본</a></p>}
        {!scanned && !at[sel].out && <button className={`act big${press?.type === 'scan' ? ' hint' : ''}`} title="단축키 S" disabled={s.left < COST.scan} onClick={scan}>조사해서 모든 길 보기<Cost n={COST.scan} /></button>}
        <ul className="moves" key={sel}>
          {near.map(([k, l]) => {
            const type = l.domain ? 'bypass' : 'repair';
            return (
              <li key={k} onPointerEnter={() => setAim(k)} onPointerLeave={() => setAim(null)}>
                <button className="who" onClick={() => setSel(l.a === sel ? l.b : l.a)}>{other(l).no}. {other(l).name}<small>{l.domain ? `같은 출처 ${l.domain}` : `함께 나온 답 ${l.answers}건`}</small></button>
                {owns(k) ? <span className="linked">{s.locked.includes(k) ? '잠금' : '이음'}</span>
                  : <button className={`act${hinted(k, type)}`} disabled={s.left < COST[type]} onClick={() => run(type, k)}>{l.domain ? '우회' : '복구'}<Cost n={COST[type]} /></button>}
              </li>
            );
          })}
        </ul>
        {stuck && <p className="fallen">남은 자원으로는 목표까지 이을 수 없습니다.</p>}
        {stuck ? <button className="end ready" onClick={reset}>다시 도전</button> : <button className={`end${route ? ' ready' : ''}${press?.type === 'extract' ? ' hint' : ''}`} onClick={() => run('extract')}>{route ? `철수하고 ${points.total}점 받기` : '포기하기'}</button>}
      </aside>

      <footer className="credit">
        출처: <a href={`${SITE}/c/${info.category}`}>GenRank.com</a> · 측정 {info.from} ~ {info.to} · 판정은 게임 규칙<span>이며 GenRank의 평가가 아닙니다</span>
      </footer>

      {phase === 'story' && (
        <Story lines={lines} line={line} setLine={setLine} tick={() => beep('tick')} onDone={() => { setPhase('play'); beep('start'); }} />
      )}

      {s.done && !(demo && step < INTRO.length) && (
        <div className="overlay late" role="dialog" aria-modal="true" aria-labelledby="result-title">
          <div className={`card result ${route ? 'win' : 'lose'}`}>
            <div className="report">
              <div><h1 id="result-title" tabIndex={-1} ref={focusTop}>{grade}</h1><p className="ending">{ENDING[grade]}</p></div>
              <Face who="hq" mood={route ? 'happy' : 'sad'} />
            </div>
            <ul className="marks">
              {['목표까지 잇기', bonus.length ? `추가 목표 모두 잇기 (${points.got.length}/${bonus.length})` : `자원 ${best + 1} 안에서 잇기 (${result.used} 씀)`, `한 번도 끊기지 않기${s.lost ? ` (${s.lost}번 끊김)` : ''}`].map((text, i) => <li key={text} className={won[i] ? 'on' : ''}><i aria-hidden="true">★</i>{text}<span className="sr">{won[i] ? ' 달성' : ' 실패'}</span></li>)}
            </ul>
            <p className="total"><Count to={points.total} /><small>점</small></p>
            {route && <p className="sum">목표 {POINTS.goal}{points.got.length > 0 && ` + 추가 ${points.got.length * POINTS.bonus}`} + 남은 자원 {s.left * POINTS.left} + 길의 세기 {points.avg * POINTS.named}</p>}
            {route && <p className="path">{route.map((id) => <a key={id} href={`${SITE}/e/${encodeURIComponent(at[id].slug)}`} target="_blank" rel="noreferrer">{at[id].name}</a>)}</p>}
            {chapter && route ? <button className="end ready" onClick={onNext}>다음</button> : <button className="end ready" onClick={reset}>다시 도전</button>}
            <div className="more">
              {chapter && route && <button onClick={reset}>다시 도전</button>}
              <button onClick={share}>결과 보내기</button>
              <button onClick={onExit}>{chapter ? '작전 지도로' : '처음 화면'}</button>
            </div>
            {shared && <p className="shared" role="status">{shared}</p>}
            {!demo && keep && route && (
              <Call week={info.to} seen={seen} saved={saved} toggle={keep}
                places={(route || [start, goal]).map((id) => ({ slug: at[id].slug, name: at[id].name, said: `${info.name} 답 ${at[id].answers}건`, site: places.find((p) => p.slug === at[id].slug)?.site || '' }))} />
            )}
            {found.length > 0 && (
              <section className="found-facts">
                <h2>작전에서 확인한 사실</h2>
                <ul>{found.slice(0, 3).map((f) => <li key={f.text}>{f.text}{f.refs.map((r) => <a key={r.slug} href={`${SITE}/e/${encodeURIComponent(r.slug)}`} target="_blank" rel="noreferrer">{r.name}</a>)}</li>)}</ul>
                <small>측정 {info.from} ~ {info.to} · <a href={`${SITE}/c/${info.category}`} target="_blank" rel="noreferrer">GenRank.com {info.name}</a></small>
              </section>
            )}
          </div>
        </div>
      )}

      {manual && (
        <aside className="manual" role="dialog" aria-label="작전 교범">
          <header><h2>작전 교범</h2><button className="ghost" autoFocus onClick={() => setManual(false)}>닫고 영상 이어 보기</button></header>
          <Manual map={map} info={info} />
        </aside>
      )}

      {paused && !s.done && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="일시정지">
          <div className="card pause">
            <h1>일시정지</h1>
            <button className="end ready" autoFocus onClick={() => setPaused(false)}>계속하기</button>
            <button className="again" onClick={reset}>처음부터</button>
            {chapter && !tutorial && <button className="again" onClick={() => { setGuide(!guide); setPaused(false); }}>안내 {guide ? '끄기' : '켜기'}</button>}
            <button className="again" onClick={onExit}>{chapter ? '작전 지도로' : '처음 화면'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
