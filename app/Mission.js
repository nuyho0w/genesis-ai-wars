'use client';
import { useEffect, useRef, useState } from 'react';
import { beep, hush, say, setMood } from './sound';
import { COST, POINTS, key, initial, act, visible, path, price, score, guardCost } from '../lib/recovery.mjs';
import Board from './Board';
import Icon from './Icon';
import Logo from './Logo';
import Story from './Story';
import Face from './Face';
import Manual from './Manual';
import Call from './Call';
import { nextMove } from '../lib/campaign.mjs';
import { INTRO, narrate } from '../lib/demo.mjs';
import { STORY, coach } from '../lib/tutorial.mjs';
import { ENDING, REPORT, briefing, stage } from '../lib/story.mjs';

const SITE = 'https://www.genrank.com/ko-kr';

// 작전명은 임무 시드로 정한다.
const CODE = [['새벽', '푸른', '검은', '붉은', '은빛', '고요한', '깊은', '북쪽'], ['매', '등대', '파도', '늑대', '번개', '성벽', '나침반', '올빼미']];
const codename = (seed) => {
  const h = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return `${CODE[0][h % 8]} ${CODE[1][(h >>> 3) % 8]}`;
};

// 결과를 읽기 시작할 곳에 초점을 두되 화면을 아래로 밀지 않는다.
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
export default function Mission({ map, found = [], places = [], goal, start, best, bonus, seed, info, chapter, tutorial, demo, rules: given, sound, toggle, onExit, onNext, onResult, seen = {}, saved = [], keep }) {
  const rules = given || chapter?.rules || { budget: 12, warn: 2 };
  const [paused, setPaused] = useState(false);
  const [manual, setManual] = useState(false);
  const [guide, setGuide] = useState(tutorial);
  const [auto, setAuto] = useState(true);
  const [step, setStep] = useState(0);
  const [shared, setShared] = useState('');
  const [earned, setEarned] = useState(0);
  const [phase, setPhase] = useState(demo ? 'play' : 'story');
  const [line, setLine] = useState(0);
  // 그날 첫 도전은 누구에게나 같고, 다시 도전하면 적의 선택이 달라진다. shortcut: 화면을 나갔다 오면 첫 도전으로 센다.
  const tries = useRef(0);
  const [s, setS] = useState(() => initial(start, seed, rules));
  const [sel, setSel] = useState(start);
  const board = useRef(null);
  const [fx, setFx] = useState(null);

  const at = Object.fromEntries(map.nodes.map((v, i) => [v.id, { no: i + 1, name: v.name, slug: v.slug, answers: v.answers, out: v.out }]));
  const route = path(map, s, start, goal);
  const onRoute = new Set((route || []).slice(1).map((id, i) => key(route[i], id)));

  const points = score(map, s, { start, goal, bonus });
  const ends = (k) => k.split('|').map((id) => at[id].no).join('–') + '번';

  const situation = (state) => ({
    linked: state.repaired.length + state.bypassed.length, win: !!path(map, state, start, goal), left: state.left,
    open: bonus.filter((id) => !path(map, state, start, id)).map((id) => at[id].name),
  });

  function run(type, target, text) {
    const next = act(map, s, type, target);
    if (next === s) return;
    setS(next);
    const name = target && type !== 'guard' ? (type === 'scan' ? at[target].name : at[(map.links[target] || map.bypass[target])[(map.links[target] || map.bypass[target]).a === sel ? 'b' : 'a']].name) : text;
    const win = path(map, next, start, goal);
    if (type === 'extract') {
      setFx(null); beep(win ? 'win' : 'fail');
      const r = score(map, next, { start, goal, bonus });
      setEarned(onResult({ win: r.win, got: r.got.length, bonus: bonus.length, used: rules.budget - next.left, best, left: next.left }));
      return;
    }
    const hit = next.last;
    beep(hit ? (hit.blocked ? 'guard' : 'alarm') : type);
    // 연출: 방금 한 행동, 적의 결과, 새로 확보한 목표
    const gained = score(map, next, { start, goal, bonus }).got.length > points.got.length;
    const banner = hit ? (hit.blocked ? ['ok', '방어 성공'] : ['bad', '연결 차단됨'])
      : !route && win ? ['ok', '목표 연결 확보'] : gained ? ['ok', '추가 목표 확보'] : null;
    setFx((f) => ({ id: (f?.id || 0) + 1, hit, banner, node: type === 'scan' ? target : null, made: type === 'repair' || type === 'bypass' || type === 'verify' ? target : null }));
    if (hit && !hit.blocked && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      board.current?.animate([0, -14, 12, -8, 6, 0].map((x) => ({ transform: `translate(${x}px, ${x / 3}px)` })), { duration: 450, delay: 150 });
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

  const reset = () => { hush(); setStep(0); setShared(''); setPaused(false); tries.current++; setS(initial(start, `${seed}#${tries.current}`, rules)); setSel(start); setFx(null); setPhase(demo ? 'play' : 'brief'); };
  const near = (table) => Object.entries(table).filter(([, l]) => (l.a === sel || l.b === sel) && visible(s, l));
  const other = (l) => at[l.a === sel ? l.b : l.a];
  const scanned = s.scanned.includes(sel);
  const role = (id) => (id === start ? '출발' : id === goal ? '목표' : bonus.includes(id) ? '추가' : null);
  const grade = !route ? '작전 실패' : points.got.length === bonus.length ? '완전 성공' : '작전 성공';
  const nodes = map.nodes.map((v) => ({
    ...at[v.id], id: v.id, tag: v.out ? '예약 불가' : role(v.id), sel: v.id === sel, scanned: s.scanned.includes(v.id),
    role: v.id === start ? 'start' : v.id === goal ? 'goal' : bonus.includes(v.id) ? 'extra' : '',
  }));
  const edges = [...Object.entries(map.links), ...Object.entries(map.bypass)].flatMap(([k, l]) => {
    const done = s.repaired.includes(k) || s.bypassed.includes(k);
    if (!done && !visible(s, l)) return [];
    const open = s.bypassed.includes(k) || (done && (!l.weak || s.verified.includes(k)));
    const kind = s.threat?.k === k ? 'risk' : onRoute.has(k) ? 'route' : open ? 'open' : l.domain ? 'detour' : l.weak ? 'weak' : 'found';
    return [{ k, a: l.a, b: l.b, kind, hot: l.a === sel || l.b === sel }];
  });
  const mission = stage(situation(s));
  const lines = briefing({ code: codename(seed), start: { id: start, name: at[start].name }, goal: { id: goal, name: at[goal].name }, bonus: bonus.map((id) => ({ id, name: at[id].name })), enemy: !!rules.warn, tutorial });

  // 튜토리얼: 다음 한 수를 지도와 버튼에 표시하고 이야기를 곁들인다
  const move = guide && !demo && phase === 'play' && !s.done ? nextMove(map, s, { start, goal }) : null;
  const linked = s.repaired.length + s.bypassed.length;
  const pointAt = !move || move.type === 'extract' ? null : move.node ? (sel === move.node ? null : move.node) : (sel === move.from || sel === move.to ? null : move.from);
  const press = move && !pointAt ? move : null;
  const story = STORY[move?.type === 'extract' ? 3 : !linked ? 0 : linked === 1 ? 1 : 2];
  const tip = coach(move && { ...move, point: pointAt }, sel, (id) => at[id].no);
  const how = tip.text;
  // 플레이 시연: 해설을 다 읽으면 그 행동을 실제로 실행하고 다음으로 넘어간다
  const no = (id) => at[id].no;
  const showing = !demo ? null : step < INTRO.length ? INTRO[step]
    : s.done ? { text: '작전이 끝났습니다. 결과 화면에서 별과 점수, 그리고 데이터에서 찾은 사실을 확인합니다.' }
    : narrate(s.threat?.count === 1 && !s.guarded && s.left >= guardCost(s) ? { type: 'guard' } : nextMove(map, s, { start, goal }), no, sel);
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
  useEffect(() => { setMood(phase !== 'play' || s.done ? 'calm' : s.threat?.count === 1 && !s.guarded ? 'danger' : 'battle'); return () => setMood('calm'); }, [phase, s.done, s.threat?.count, s.guarded]);
  useEffect(() => { if (guide && phase === 'play' && !s.done) say(tip.voice || how); }, [guide && phase === 'play' && how]);

  const share = async () => {
    const text = `GENESIS: AI WARS · ${info.name} ${info.date}\n${grade} ${points.total}점\n${found[0]?.text || ''}\n${location.origin}/?c=${encodeURIComponent(info.category)}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); setShared('복사했습니다. 원하는 곳에 붙여 넣으세요.'); }
    } catch (e) { if (e.name !== 'AbortError') setShared(text); }
  };
  const hinted = (k, type) => (press?.type === type && press.k === k ? ' hint' : '');

  return (
    <div className={`ops${phase === 'story' ? ' telling' : ''}${s.threat?.count === 1 && !s.guarded && !s.done ? ' danger' : ''}`} data-spot={showing?.spot || (phase === 'story' ? lines[line].spot : undefined)}>
      <header className="hud">
        <div className="brand"><Logo compact /><em>{chapter ? `${chapter.n}장 · ${chapter.title}` : demo ? '플레이 시연' : '오늘의 작전'}</em></div>
        <div className="obj">{at[start].name} <i>→</i> {at[goal].name}</div>
        <div className={`res${s.left <= 3 ? ' low' : ''}`} role="meter" aria-label="작전 자원" aria-valuemin="0" aria-valuemax={rules.budget} aria-valuenow={s.left}>
          <small>작전 자원</small>
          <span aria-hidden="true">{Array.from({ length: rules.budget }, (_, i) => <b key={i} className={i < s.left ? 'on' : ''} />)}</span>
          <strong>{s.left}<em>/{rules.budget}</em></strong>
        </div>
        <Icon label={sound ? '소리 끄기' : '소리 켜기'} name={sound ? 'sound-on' : 'sound-off'} onClick={toggle} aria-pressed={sound} />
        <Icon label="일시정지" name="pause" onClick={() => setPaused(true)} />
      </header>

      <aside className="panel left">
        <div key={mission.n} className="mission">
          <small>현재 임무 {mission.n} / 4</small>
          <b>{mission.title}</b>
          <p>{mission.desc}</p>
          <span>{[1, 2, 3, 4].map((v) => <i key={v} className={v < mission.n ? 'done' : v === mission.n ? 'now' : ''} />)}</span>
        </div>
        {bonus.length > 0 && (
          <ul className="goals">
            {bonus.map((id) => <li key={id} className={points.got.includes(id) ? 'ok' : ''}>추가: {at[id].name} (+{POINTS.bonus})</li>)}
          </ul>
        )}
        {s.threat && (
          <div className="alert" role="alert">
            <b><Face who="foe" talking />적 차단 예고 · {s.threat.count}번 행동 뒤</b>
            <p>{s.threat.k.split('|').map((id) => `${at[id].no}. ${at[id].name}`).join(' ↔ ')}</p>
            {s.guarded ? <span className="linked">방어 중</span>
              : <button className="act warn" disabled={s.left < guardCost(s)} onClick={() => run('guard', null, ends(s.threat.k))}>방어 <b>-{guardCost(s)}</b></button>}
            <p>끊겨도 자원 1로 되살릴 수 있습니다.</p>
          </div>
        )}
      </aside>

      <main className="board">
        <div className="table3d" ref={board}>
          <Board nodes={nodes} edges={edges} fx={fx} live={phase === 'play'} focus={phase === 'story' ? lines[line].focus : null} hint={pointAt} onSelect={setSel}
            threat={s.threat && { ...s.threat, guarded: s.guarded }} />
        </div>
        {guide && !demo && phase === 'play' && !s.done && (
          <div className="coach" role="status">
            <Face who="hq" mood={linked ? 'happy' : undefined} />
            <div key={how}><small>{story}</small><p>{how}</p></div>
            {!tutorial && <button className="ghost" onClick={() => setGuide(false)}>안내 끄기</button>}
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
        <div className="motes" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ left: `${(i * 61) % 100}%`, animationDelay: `-${(i * 1.7) % 9}s`, animationDuration: `${7 + (i % 5)}s` }} />)}</div>
        {fx?.hit && !fx.hit.blocked && <div key={`f${fx.id}`} className="flash" />}
        {fx?.banner && <p key={`b${fx.id}`} className={`banner ${fx.banner[0]}`} role="status">{fx.banner[1]}</p>}
        <p className="legend"><i className="found" />조사된 연결<i className="weak" />약한 연결<i className="detour" />우회로<i className="route" />확보한 경로</p>
      </main>

      <aside className="panel right">
        <h3><span>{at[sel].no}</span><a href={`${SITE}/e/${encodeURIComponent(at[sel].slug)}`} target="_blank" rel="noreferrer" title="GenRank 원본 보기">{at[sel].name}</a></h3>
        {at[sel].out && <p className="fallen">진료를 보지 않는 회사나 제품입니다. 무너져서 길을 놓을 수 없습니다.</p>}
        {!scanned && !at[sel].out && <button className={`act big${press?.type === 'scan' ? ' hint' : ''}`} title="단축키 S" disabled={s.left < COST.scan} onClick={scan}>조사하기 <b>-{COST.scan}</b></button>}
        <ul className="moves">
          {near(map.links).map(([k, l]) => (
            <li key={k}>
              <button className="who" onClick={() => setSel(l.a === sel ? l.b : l.a)}>{other(l).no}. {other(l).name}<small>답변 {l.answers}개{l.weak && (s.verified.includes(k) ? ' · 검증함' : ' · 약한 연결')}</small></button>
              {!s.repaired.includes(k) ? <button className={`act${hinted(k, 'repair')}`} disabled={s.left < price(s, 'repair', k)} onClick={() => run('repair', k, `${other(l).name} 복구`)}>{s.cut.includes(k) ? '되살리기' : '복구'} <b>-{price(s, 'repair', k)}</b></button>
                : l.weak && !s.verified.includes(k) ? <button className={`act warn${hinted(k, 'verify')}`} disabled={s.left < COST.verify} onClick={() => run('verify', k, `${other(l).name} 검증`)}>검증 <b>-{COST.verify}</b></button>
                : <span className="linked">연결됨</span>}
            </li>
          ))}
          {near(map.bypass).map(([k, l]) => (
            <li key={k}>
              <button className="who" onClick={() => setSel(l.a === sel ? l.b : l.a)}>{other(l).no}. {other(l).name}<small>같은 출처 {l.domain}</small></button>
              {s.bypassed.includes(k) ? <span className="linked">연결됨</span> : <button className={`act${hinted(k, 'bypass')}`} disabled={s.left < price(s, 'bypass', k)} onClick={() => run('bypass', k, `${other(l).name} 우회`)}>{s.cut.includes(k) ? '되살리기' : '우회'} <b>-{price(s, 'bypass', k)}</b></button>}
            </li>
          ))}
        </ul>
        <button className={`end${route ? ' ready' : ''}${press?.type === 'extract' ? ' hint' : ''}`} onClick={() => run('extract')}>{route ? `철수 · ${points.total}점 확정` : '작전 포기 (0점)'}</button>
      </aside>

      <footer className="credit">
        출처: <a href={`${SITE}/c/${info.category}`}>GenRank.com</a> · 측정 {info.from} ~ {info.to} · 판정은 게임 규칙이며 GenRank의 평가가 아닙니다
      </footer>

      {phase === 'story' && (
        <Story lines={lines} line={line} setLine={setLine} tick={() => beep('tick')} onDone={() => setPhase('brief')} />
      )}

      {phase === 'brief' && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="brief-title">
          <div className="card order">
            <h1 id="brief-title">끊긴 정보망을<br />복구하라</h1>
            <dl>
              <dt>출발</dt><dd>{at[start].name}</dd>
              <dt>목표</dt><dd>{at[goal].name}</dd>
              {bonus.length > 0 && <><dt>추가</dt><dd>{bonus.map((id) => at[id].name).join(', ')} <small>+{POINTS.bonus}점</small></dd></>}
              <dt>자원</dt><dd>{rules.budget}</dd>
              {map.nodes.some((v) => v.out) && <><dt>무너진 곳</dt><dd>{map.nodes.filter((v) => v.out).map((v) => v.name).join(', ')} <small>예약할 수 있는 곳이 아니라 길을 놓을 수 없습니다</small></dd></>}
              <dt>적</dt><dd>{rules.warn ? '확보한 연결을 끊습니다' : '아직 없습니다'}</dd>
            </dl>
            <button className="end ready" autoFocus onClick={() => { setPhase('play'); beep('start'); }}>작전 개시</button>
            <button className="again" onClick={onExit}>{chapter ? '작전실로' : '처음 화면'}</button>
          </div>
        </div>
      )}

      {s.done && !(demo && step < INTRO.length) && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="result-title">
          <div className={`card result ${route ? 'win' : 'lose'}`}>
            <small>작전 결과 보고</small>
            <span className="result-face"><Face who="hq" mood={route ? 'happy' : 'sad'} /></span>
            <h1 id="result-title" tabIndex={-1} ref={focusTop}>{grade}</h1>
            <p className="ending"><b>관제관</b>{ENDING[grade]}</p>
            {route ? <ol className="path">{route.map((id) => <li key={id}><a href={`${SITE}/e/${encodeURIComponent(at[id].slug)}`} target="_blank" rel="noreferrer">{at[id].name}</a></li>)}</ol>
              : <p>출발에서 목표까지 이어지는 경로가 없습니다.</p>}
            {chapter && <p className="stars" aria-label={`별 ${earned}개`}>{[1, 2, 3].map((v) => <i key={v} className={v <= earned ? 'on' : ''}>★</i>)}</p>}
            <p className="total"><Count to={points.total} /><small>점</small></p>
            <dl>{bonus.length > 0 && <><dt>추가 목표</dt><dd>{points.got.length} / {bonus.length}</dd></>}<dt>사용 자원</dt><dd>{rules.budget - s.left}</dd><dt>적이 없을 때 최소 비용</dt><dd>{best}</dd>{route && <><dt>길의 평균 함께 나온 답</dt><dd>{points.avg}건 (+{points.avg * POINTS.named}점)</dd></>}</dl>
            <button className="again" onClick={share}>결과와 발견 공유</button>
            {shared && <p className="shared" role="status">{shared}</p>}
            {chapter && route ? <><button className="end ready" onClick={onNext}>다음</button><button className="again" onClick={reset}>다시 도전</button></>
              : <button className="end ready" onClick={reset}>다시 도전</button>}
            <button className="again" onClick={onExit}>{chapter ? '작전실로' : '처음 화면'}</button>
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
            <button className="again" onClick={onExit}>{chapter ? '작전실로' : '처음 화면'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
