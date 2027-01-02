'use client';
import { useEffect, useRef, useState } from 'react';
import Icon, { Shape } from './Icon';
import Logo from './Logo';
import Origin, { origin } from './Origin';
import Rain from './Rain';
import Ruin from './Ruin';
import Steps from './Steps';
import { beep, hush, say, setMood } from './sound';
import { josa } from '../lib/facts.mjs';
import { NAR, OPER, SAY } from '../lib/lines.mjs';
import { CLUES, RULE, beaten, begin, force, health, judge, kept, look, next, over, wasted } from '../lib/sift.mjs';
import { redact, riddle } from '../lib/kind.mjs';
import { halves, lettering, skyline } from '../lib/skyline.mjs';
import STAGE from '../lib/stage.json';

// 몇 번 나온 이름인지. 그 수가 나온 원본으로 이어진다
const Said = ({ v, slug, own }) => { const said = `AI가 ${v.trials}번 중 ${v.mentions}번 말한 이름`; return !v.trials ? 'GenRank 기록에 없는 이름' : own ? said : <>{said} <Origin kind="q" slug={slug} /></>; };
export const SEEN = 'genesis-towers';
const RING = 1100; // 전화를 걸고 받기까지(밀리초). AI의 대사가 더 길면 끝날 때까지 기다린다
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const CLUE = { record: 'AI 답의 기록', name: '이름', bare: '가린 말' };
const ORDER = ['첫', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
const MARK = { kept: '🟩', cut: '🟩', wasted: '🟥', lost: '🟨', open: '⬜' }; // 결과를 보낼 때의 칸. 이름은 적지 않아 답이 새지 않는다
// 정체가 드러나는 말은 글자 수만큼 가리고, 벗기거나 답하면 근거로 밝혀 보여 준다
const File = ({ text, bare, parts = redact(text), word }) => (text ? parts.map((p, i) => (p.own && !bare ? <s key={i} role="img" aria-label="가려진 이름" /> : !p.tell ? p.t : bare ? <mark key={i}>{p.t}</mark> : p.hole ? <span key={i} className={`hole${word ? ' full' : ''}`}>{word || '빈칸'}</span> : <s key={i} role="img" aria-label="가려진 말" />)) : 'GenRank에 설명이 없어 가릴 수 없습니다. 무엇을 골라도 벌은 없습니다.');
// 가로 화면과 세로 화면은 카메라가 달라 그림과 자리가 다르다. 둘 다 적어 두고 game.css에서 화면 폭에 따라 고른다
const art = (stage, name) => `url(/stage/${stage}/${name}.webp?v=2)`;
const both = (key, pc, phone) => ({ [`--${key}-pc`]: pc, [`--${key}-ph`]: phone });
const box = (key, pc, phone) => Object.assign({}, ...['x', 'y', 'w', 'h'].map((k, i) => both(key + k, `${+(pc[i] * 100).toFixed(2)}%`, `${+(phone[i] * 100).toFixed(2)}%`)));
const PHONE = STAGE.tall;
const brief = (name) => (name.length > 24 ? name.replace(/\s*\([^)]*\)$/, '') : name); // 간판에서만 끝의 괄호를 뺀다. 온전한 이름은 아래 창에 있다
// 두 줄로 선 거리에서는 뒷줄 팻말을 올려 앞줄과 겹치지 않게 한다
const back = (lot, all) => (all.filter((l) => l.deep > lot.deep).length < 5 ? '46px' : '0px');
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const source = (v) => v.trials > 0 && <Origin kind="e" slug={v.slug} name={v.name} />;
const TOLD = {
  kept: ['맞다! 예약되는 병원', 'good'], cut: ['잘 뺐다!', 'good'], wasted: ['헛전화!', 'bad'], lost: ['아깝다! 병원이었다', 'bad'], open: ['알 수 없는 곳', ''],
};

// AI가 댄 이름을 하나씩 보고 전화할지 뺄지 고른다. 단서를 적게 열고 맞힐수록 AI가 세게 맞는다.
export default function Towers({ quiz, zone, area, found, done, onDone, onCall, onAsk, onMine, onDay, news, proof, today }) {
  const { names, left, fell, unsure, week, slug, text, mine, day, own, saidFell, saidLeft } = quiz, unread = names.filter((n) => !n.read).length;
  const [round, setRound] = useState(0), [sent, setSent] = useState(''); // 몇 번째 판인지, 결과를 보낸 뒤의 안내
  const { stage, sky, lots } = skyline(names, area, round), here3d = STAGE[stage];
  // 왼쪽 건물부터 묻는다. 설명이 없어 답을 알 수 없는 이름은 묻지 않고 결과에서 「모름」으로 보인다
  const row = (turn) => skyline(names, area, turn).lots.flatMap((l) => (l.v && l.v.kind !== 'unknown' ? [l.v] : []));
  // 첫 화면에 뜨는 첫 이름은 가린 말이 적고 짧은 것으로 고른다. 나머지는 왼쪽부터 묻는다
  const easy = (list) => { const hard = (v) => redact(v.text, v.name).filter((p) => p.tell).length * 40 + v.text.length, one = [...list].sort((a, b) => hard(a) - hard(b))[0]; return one ? [one, ...list.filter((v) => v !== one)] : list; };
  const line = round ? row(round) : easy(row(0));
  const [film, setFilm] = useState(null); // 예고편의 지금 장면 { shot, typed, sub, foe }
  const [lesson, setLesson] = useState(false); // 첫 이름을 풀며 배우는 중
  const take = useRef(0);
  const [s, setS] = useState(() => begin(line));
  const [state, setState] = useState(done ? 'done' : 'stand'); // stand 첫 화면(첫 이름의 빈칸이 이미 떠 있다) → play 고르는 중 → done 결과
  const [dial, setDial] = useState(''); // 전화를 거는 동안: ring 신호가 가는 중, 그 뒤에는 들리는 안내 음성
  const [facts, setFacts] = useState({}), [busy, setBusy] = useState(false), [none, setNone] = useState(''); // 서버에서 읽은 기록, 읽는 중인지, 기록이 없는 이름
  const [word, setWord] = useState(null); // 빈칸에 넣은 말
  const [down, setDown] = useState([]); // 무너진 이름
  const [peek, setPeek] = useState(null); // 결과에서 팻말을 눌러 들여다보는 이름
  const [auto, setAuto] = useState(done);
  const [before, setBefore] = useState(null);
  const [hp, setHp] = useState(s.hp); // 보이는 체력. 던진 간판이 닿을 때 준다
  const gone = useRef(false), timers = useRef([]), world = useRef(null), ruin = useRef(null), mug = useRef(null); // mug: 휴대폰에서 체력 아래에 두는 AI 얼굴
  const v = s.names[s.at], how = s.log[s.at], play = state === 'play', stand = state === 'stand' && fell > 0, quest = (play || stand) && riddle(v.text, `${v.slug}${round}`, v.name), won = beaten(s);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  useEffect(() => { gone.current = false; return () => { gone.current = true; take.current++; timers.current.forEach(clearTimeout); hush(); setMood('street'); }; }, []);
  useEffect(() => { // 마우스를 따라 먼 것은 많이, 가까운 것은 적게 어긋난다
    if (!matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
    const move = (e) => world.current?.style.setProperty('--look', (0.5 - e.clientX / innerWidth).toFixed(3));
    addEventListener('pointermove', move);
    return () => removeEventListener('pointermove', move);
  }, []);

  // AI가 지금 하는 말
  const talk = state === 'done' ? (won && !auto ? SAY.win() : fell ? SAY.mixed() : SAY.clean()) : !play ? SAY.hello(names.length) : dial ? SAY.dial() : how ? (won && s.hurt ? SAY.down() : SAY[how](s.hurt)) : s.open.length ? (s.open.includes('bare') ? SAY.bare() : SAY.peek()) : SAY.offer(v.mentions >= v.trials / 2 ? v.mentions : 0);
  useEffect(() => { if (state !== 'stand' && state !== 'film' && !dial) say(talk.voice || talk.text, play && !how && !s.open.length); }, [talk.text, s.at]); // 걸 때의 대사는 answer가 말한다
  useEffect(() => { if (state !== 'film') setMood(play && wasted(s) === RULE.wasted - 1 ? 'tense' : play ? 'case' : state === 'done' ? 'dawn' : 'street'); }, [state, s]);

  const fall = (who) => {
    setDown((list) => [...list, who.slug]);
    beep('crash'); navigator.vibrate?.(60);
    const el = world.current.querySelector(`.lot[data-slug="${CSS.escape(who.slug)}"]`);
    if (!calm()) ruin.current.fall({ x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight, w: el.offsetWidth * 0.72, h: el.offsetHeight, art: getComputedStyle(el).getPropertyValue('--art').slice(4, -1).replace(/"/g, '') });
  };
  const quake = () => !calm() && world.current.animate([0, 2.4, -1.8, 0.8, 0].map((x) => ({ transform: `skewX(${x}deg)` })), { duration: 420, easing: 'ease-out' });
  // 맞힌 이름을 AI에게 되던진다. 회사는 간판이, 병원은 초록 신호가 날아간다
  const strike = (who, t) => {
    const id = take.current; // 예고편을 건너뛰거나 판을 새로 시작하면, 날아가던 간판은 체력을 바꾸지 않는다
    const face = mug.current?.offsetWidth > 0 && mug.current, foe = face || world.current.querySelector('.lurk'), sign = world.current.querySelector(`.sign[data-slug="${CSS.escape(who.slug)}"]`);
    const land = () => {
      if (gone.current || id !== take.current) return;
      beep(beaten(t) ? 'down' : 'hit', t.hurt); navigator.vibrate?.(t.hurt > 1 ? [40, 30, 60] : 30);
      if (!calm()) foe.animate([{ filter: `brightness(${world.current.closest('.film') ? 1.4 : 2})`, transform: 'none' }, { filter: 'brightness(.6)', transform: `translate(${t.hurt * 4}%, -3%) rotate(${t.hurt * 4}deg)` }, { filter: 'none', transform: 'rotate(-2deg)' }, { transform: 'none' }], { duration: 480, easing: 'ease-out' });
      setHp(t.hp);
    };
    if (calm()) return land();
    const shot = who.kind === 'maker' ? sign.cloneNode(true) : document.createElement('i');
    shot.classList.add('shot'); shot.classList.remove('blind'); // 아직 가려진 간판을 베끼므로, 그대로 두면 날아가는 것이 보이지 않는다 shot.setAttribute('aria-hidden', 'true');
    const at = (el) => [el.offsetLeft + el.offsetWidth / 2, el.offsetTop + el.offsetHeight / 2], [x, y] = at(sign);
    let [fx, fy] = at(foe);
    if (face) { const w = world.current.getBoundingClientRect(), f = face.getBoundingClientRect(), k = w.width / world.current.offsetWidth; fx = (f.left + f.width / 2 - w.left) / k; fy = (f.top + f.height * 0.5 - w.top) / k; } // 화면에 붙은 얼굴의 자리를 거리 안의 자리로 바꾼다
    if (who.kind !== 'maker') Object.assign(shot.style, { left: `${x - 14}px`, top: `${y - 14}px` });
    world.current.append(shot);
    const up = `translate(${(fx - x) * 0.5}px, ${Math.min(0, fy - y) - 60}px)`;
    shot.animate([{ transform: 'none' }, { transform: `${up} rotate(200deg) scale(1.1)`, offset: 0.55 }, { transform: `translate(${fx - x}px, ${fy - y - foe.offsetHeight * 0.12}px) rotate(400deg) scale(.5)` }], { duration: 560, easing: 'cubic-bezier(.3, .1, .7, 1)' }).onfinish = () => { shot.remove(); land(); };
  };
  const answer = async (call) => {
    if (!play || dial || how || busy) return;
    const t = judge(s, call, word?.word === quest?.answer), told = t.log[s.at];
    const settle = () => {
      setDial(''); setS(t); if (t.hurt) strike(v, t);
      beep(told === 'kept' || told === 'cut' ? 'right' : told === 'wasted' ? 'busy' : 'wrong', t.hurt);
      if (v.kind === 'maker') { quake(); later(() => fall(v), told === 'wasted' ? 260 : 60); } else if (told === 'lost') { quake(); beep('rumble'); }
    };
    if (!call) return settle();
    setDial('ring'); beep('ring');
    await Promise.all([wait(calm() ? 300 : RING), Promise.race([say(SAY.dial().text), wait(3000)])]); // 대사를 끝까지 듣고 받는다
    if (gone.current) return;
    setDial(OPER[v.kind]); beep('pickup');
    await Promise.all([wait(calm() ? 600 : 1300), Promise.race([say(OPER[v.kind], false, 'oper'), wait(3500)])]); // 전화를 받은 곳이 어디인지 안내 음성이 먼저 알려 준다
    if (!gone.current) settle();
  };
  const finish = (list, own) => {
    setAuto(!own); setState('done'); setPeek(null); beep(list.length ? 'win' : 'fail');
    onDone(list.map((x) => x.slug));
    try { // 지난 방문 때 본 값과 비교한다. 이 브라우저에만 남는다.
      const all = JSON.parse(localStorage.getItem(SEEN)) || {};
      if (mine) return;
      if (all[slug] && all[slug].week !== week) setBefore(all[slug]);
      localStorage.setItem(SEEN, JSON.stringify({ ...all, [slug]: { week, left, beat: (own && won) || (all[slug]?.week === week && all[slug].beat) || undefined } }));
    } catch {}
  };
  const send = async () => {
    const url = `${location.origin}/?${day ? 'day=1' : mine ? `mine=${encodeURIComponent(mine)}` : `c=${area}&q=${encodeURIComponent(slug)}`}`;
    const note = `${day ? `GENESIS 오늘의 문제 ${slug.slice(4)}\n` : ''}AI가 알려 준 ${names.length}곳에 그대로 전화하면 헛전화 ${fell}통.${auto ? '' : ` 나는 ${wasted(s)}통, AI ${won ? '꺾음' : '못 꺾음'}.\n${s.log.map((x) => MARK[x]).join('')}`}\n${url}\n출처: GenRank.com`;
    try { if (navigator.share) await navigator.share({ text: note }); else { await navigator.clipboard.writeText(note); setSent('결과를 복사했습니다. 붙여 넣어 보내세요.'); } }
    catch (e) { if (e.name !== 'AbortError') setSent(note); }
  };
  const go = () => { if (over(s)) finish(kept(s), true); else { beep('click'); setS(next(s)); setWord(null); } };
  // 판마다 이름과 건물의 짝, 묻는 차례, 보기 자리가 달라진다
  const start = () => { take.current++; const turn = 1 + (Date.now() % 99991), next = row(turn); beep('start'); setRound(turn); setS(begin(next)); setSent(''); setWord(null); setHp(health(next)); setDown([]); setAuto(false); setLesson(false); setState('play'); };
  // 첫 화면의 빈칸에 말을 넣으면 그대로 첫 이름이 시작된다. 따로 누를 시작 단추는 없다
  const enter = (w) => { take.current++; try { setLesson(!localStorage.getItem(SEEN)); } catch {} setState('play'); fill(w); };
  // 예고편: 첫 화면의 거리를 그대로 무대로 쓴다. 끝나면 눌렀던 일로 이어진다
  const mid = (x) => Math.abs(lots.find((l) => l.v === x).pc.x - 0.5);
  const demo = line.filter((x) => x.kind === 'maker').sort((a, b) => (b.what === '회사') - (a.what === '회사') || mid(a) - mid(b))[0]; // 가운데에 선 회사를 비춘다
  const end = () => { take.current++; hush(); setFilm(null); setDown([]); setHp(s.hp); setState('stand'); };
  const roll = async () => {
    const id = ++take.current, ask = own ? '병원 좀 추천해 줘' : text, cut = (ms) => wait(ms).then(() => { if (id !== take.current) throw 0; });
    const show = (more) => id === take.current && setFilm((f) => ({ ...f, ...more }));
    const speak = (l) => { show({ sub: l.text, foe: true }); return Promise.race([say(l.text), wait(3500)]); };
    const tell = (text, sub = text) => { show({ sub, foe: false }); return Promise.race([say(text, false, 'nar'), wait(4500)]); };
    const foes = line.filter((x) => x.kind === 'maker' && x !== demo).slice(-3);
    scrollTo(0, 0); setDown([]); setState('film'); setMood('still'); setFilm({ shot: 'ask', typed: '' });
    try {
      beep('rain'); await cut(900); const first = tell(NAR.ask); await cut(500);
      for (let i = 1; i <= ask.length; i++) { show({ typed: ask.slice(0, i) }); beep('type'); await cut(60); }
      await first; await cut(700);
      setMood('film'); beep('thunder'); beep('braam'); show({ shot: 'city', sub: '' }); await cut(3000);
      beep('whoosh'); show({ shot: 'eye' }); await cut(500); await speak(SAY.boast()); await cut(300);
      setMood('still'); beep('whoosh'); show({ shot: 'call', sub: '' }); await cut(300); await tell(NAR.call);
      show({ call: 'ring' }); beep('ring'); await cut(1500); beep('ring'); await cut(1500); beep('busy');
      show({ call: 'busy', stamp: demo.what }); await tell(NAR.wrong, `${NAR.wrong} ${demo.name}${josa(demo.name, '은', '는')} ${demo.what}${josa(demo.what, '이었다.', '였다.')}`); await cut(200);
      show({ call: '', stamp: '', sub: '' }); fall(demo); quake(); beep('thunder'); await cut(900); await speak(SAY.wasted()); await cut(300);
      setMood('film'); show({ shot: 'dark', sub: '' }); const dark = tell(NAR.dark);
      for (let i = 0; i < 10; i++) { beep('off'); await cut(130); }
      await dark; beep('whoosh'); show({ shot: 'eye', sub: '' }); await cut(250); await speak(SAY.blind()); await cut(200);
      beep('riser'); show({ shot: 'fight', sub: '' }); const hit = tell(NAR.hit); await cut(1100);
      for (const [i, x] of foes.entries()) { strike(x, { hurt: i + 1, hits: 1, hp: 9 }); await cut(620); }
      await hit; await speak(SAY.cut(3));
      setMood('still'); beep('down'); show({ shot: 'black', sub: '' }); await cut(1300);
      beep('braam'); show({ shot: 'title' }); await cut(700); await tell(NAR.title); await cut(1200);
      end();
    } catch (e) { if (e !== 0) throw e; } // 건너뛰면 남은 장면을 버린다
  };
  const sift = () => { // 게임 없이 골라 보기: 병원이 아닌 이름이 차례로 무너진다
    const out = line.filter((x) => x.kind === 'maker');
    setState('sift'); beep('rumble');
    out.forEach((x, i) => later(() => fall(x), 200 + i * 170));
    later(() => finish(line.filter((x) => x.kind === 'place'), false), 900 + out.length * 170);
  };
  const fill = (w) => { if (dial || how || busy || s.open.includes('bare')) return; beep('click'); setWord(w); };
  const clue = play && CLUES.find((k) => !s.open.includes(k) && !(k === 'record' && none === v.slug)); // 다음에 열 단서
  const open = async () => { // 기록은 열 때 서버에서 읽는다. 없거나 읽지 못하면 이름으로 넘어간다
    if (!clue || dial || how || busy) return;
    beep('look');
    if (clue === 'record' && !v.words && !facts[v.slug]) {
      setBusy(true);
      const info = await fetch(`/clue/${encodeURIComponent(v.slug)}`, { signal: AbortSignal.timeout(8000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (gone.current) return;
      setBusy(false);
      if (!info?.mates?.length && !info?.cited?.length) { setNone(v.slug); return setS((now) => (now.names[now.at] === v ? look(now, 'name') : now)); }
      setFacts((all) => ({ ...all, [v.slug]: info }));
    }
    if (clue === 'bare') setWord(quest.words.find((w) => w.word === quest.answer));
    setS((now) => (now.names[now.at] === v ? look(now, clue) : now));
  };

  useEffect(() => {
    const onKey = (e) => {
      if (state === 'film') return e.code === 'Escape' ? end() : undefined;
      if (!(play || stand) || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
      if (n >= 0 && quest) (stand ? enter : fill)(quest.words[n]);
      if (play && e.code === 'KeyQ') open();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });
  const desk = useRef(null);
  useEffect(() => { if (play || state === 'done') desk.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [state, s, dial]); // 낮은 화면에서는 단추가 아래에 가린다

  const out = !auto && wasted(s) >= RULE.wasted; // 헛전화 세 통으로 끝난 판
  const lost = play && wasted(s), total = found.length, full = total >= RULE.goal;
  const mark = (x) => `${x.kind}${down.includes(x.slug) || (state === 'done' && x.kind === 'maker') ? ' hit' : ''}${(play && v === x) || (film?.shot === 'call' && x === demo) || (stand && x === v) ? ' now' : ''}${play && s.log[s.names.indexOf(x)] ? ' told' : ''}`;
  return (
    <section className={`towers ${state}${film ? ` shot-${film.shot}` : ''}${lost ? ` lost${lost}` : ''}${!auto && state !== 'stand' && !hp && won ? ' beat' : ''} sky-${state === 'done' ? 'dawn' : sky}`} aria-label="AI가 부른 이름 열 곳">
      <div className="stage">
        {/* 카메라 하나로 그린 거리를 먼 것부터 겹친다 (scripts/stage.py) */}
        <div className="world" ref={world} style={{ '--near': play && !how ? RULE.force - force(s) : 0, ...both('at', `${((lots.find((l) => l.v === (film ? demo : v))?.pc.x ?? 0.5) * 100).toFixed(1)}%`, `${((lots.find((l) => l.v === (film ? demo : v))?.phone.x ?? 0.5) * 100).toFixed(1)}%`), ...both('fx', `${((here3d.foe[0] + here3d.foe[2] / 2) * 100).toFixed(1)}%`, `${((PHONE.foe[0] + PHONE.foe[2] / 2) * 100).toFixed(1)}%`), ...both('fy', `${((here3d.foe[1] + here3d.foe[3] * 0.36) * 100).toFixed(1)}%`, `${((PHONE.foe[1] + PHONE.foe[3] * 0.36) * 100).toFixed(1)}%`), ...both('plate', art(stage, 'plate'), art('tall', 'plate')), ...both('bare', art(stage, 'bare'), art('tall', 'bare')), ...both('front', art(stage, 'front'), art('tall', 'front')) }}>
          <i className="layer plate" />
          <div className="lurk" style={{ ...both('art', art(stage, 'foe'), art('tall', 'foe')), ...box('b', here3d.foe, PHONE.foe) }}><i /></div>
          {lots.map(({ v: x, pc, phone }) => (
            <i key={`${slug}-w${pc.i}`} className={`waste${x ? ` ${mark(x)}` : ''}`} style={{ ...both('mid', `${(pc.x * 100).toFixed(2)}%`, `${(phone.x * 100).toFixed(2)}%`) }} />
          ))}
          {lots.map(({ v: x, pc, phone }, n) => (
            <div key={`${slug}-${pc.i}`} data-slug={x?.slug} className={`lot ${x ? mark(x) : 'empty'}`} style={{ '--n': n, ...both('z', Math.round(40 - pc.deep * 4), Math.round(40 - phone.deep * 4)), ...both('art', art(stage, `b${pc.i}`), art('tall', `b${phone.i}`)), ...box('b', pc.box, phone.box) }}>
              {[0, 1, 2, 3].map((k) => <i key={k} className="slab" style={{ '--k': k }} />)}
            </div>
          ))}
          {lots.map(({ v: x, pc, phone }, n) => {
            if (!x) return null;
            const name = brief(x.name), a = lettering(name, pc.sign, here3d.size), b = lettering(name, phone.sign, PHONE.size);
            return <span key={`${slug}-${x.slug}`} data-slug={x.slug} className={`sign ${mark(x)}${(play && !s.log[s.names.indexOf(x)] && !(v === x && s.open.includes('name'))) || (stand && x === v) ? ' blind' : ''}${a.stack ? ' stack' : ''}`} style={{ '--n': n, ...both('z', Math.round(40 - pc.deep * 4), Math.round(40 - phone.deep * 4)), ...both('ink', pc.tint ? '#fff6e6' : '#1a1610', phone.tint ? '#fff6e6' : '#1a1610'), ...both('size', `${a.size}cqw`, `${b.size}cqw`), ...both('wrap', a.lines > 1 ? 'row-reverse' : 'column', b.lines > 1 ? 'row-reverse' : 'column'), ...box('b', pc.sign, phone.sign) }}>{a.stack ? halves(name).map((half) => <b key={half}>{half}</b>) : name}</span>;
          })}
          <i className="layer front-row" />
          <i className="ride" style={{ ...both('art', art(stage, 'ride'), art('tall', 'ride')), ...box('b', here3d.ride, PHONE.ride) }} />
          <Ruin ref={ruin} />
          {stand && lots.map(({ v: x, pc, phone }) => x === v && <i key="ask" className="tag ask-here" aria-hidden="true" style={{ ...both('up', '76px', '0px'), ...box('b', pc.box, phone.box) }}><b>?</b></i>)}
          {/* 답하기 전에는 팻말을 만들지 않는다. 화면 낭독기가 답을 먼저 읽는다 */}
          {lots.map(({ v: x, pc, phone }) => x && (state === 'done' || s.log[s.names.indexOf(x)]) && (
            <button key={`${slug}-t${pc.i}`} className={`tag ${mark(x)}${peek === x ? ' on' : ''}`} tabIndex={state === 'done' ? 0 : -1} aria-label={`${x.name}, ${x.what}. 설명 보기`} style={{ ...both('up', stage === 'hill' ? back(pc, lots.map((l) => l.pc)) : '0px', back(phone, lots.map((l) => l.phone))), ...box('b', pc.box, phone.box) }} onClick={() => state === 'done' && setPeek(peek === x ? null : x)}><b>{x.what}</b></button>
          ))}
        </div>
      </div>

      {state !== 'done' && <Rain heavy={!!film} />}
      {state === 'stand' && fell > 0 && <Icon className="again" label="예고편 보기" name="film" onClick={roll} />}
      {film && <div className="film">
        {film.shot === 'city' && <i className="flash" />}
        {film.stamp && <strong className="stamp">{film.stamp}</strong>}
        {film.shot === 'ask' && <p className="typed"><b>내가 AI에게 물었다</b>{film.typed}<i /></p>}
        {film.call && <div className={`calling ${film.call}`} aria-hidden="true"><Shape name="phone" /></div>}
        {film.shot === 'title' && <div className="logo-card"><Logo /></div>}
        {film.sub && <p className={film.foe ? 'sub foe' : 'sub'} role="status" key={film.sub}>{film.foe && <b>AI</b>}{film.sub}</p>}
        <button onClick={end}>건너뛰기</button>
      </div>}
      {play && <div className="hp" role="img" aria-label={`AI 체력 ${hp}, 처음 ${health(line)}`}><b>AI 체력</b><span>{Array.from({ length: health(line) }, (_, i) => <i key={i} className={i < hp ? 'on' : ''} />)}</span></div>}

      {play && <img className="mug" ref={mug} src="/char/foe.webp" width="720" height="840" alt="" />}

      <div className={`chat ${stage}`}>
        <div className="ask">
          <p><b>{day ? '날마다 바뀝니다' : mine ? '내가 AI에게 받았다' : '내가 AI에게 물었다'}</b>{mine ? `이름 ${names.length}개` : text}{!own && <small><Origin kind="q" slug={slug} name={text} /></small>}</p>
          {state === 'stand' && <button onClick={onAsk}>바꿔 묻기</button>}
        </div>
        <p className="reply" key={`${talk.text}${s.at}`}><b>AI</b>{talk.text}</p>
      </div>

      <div className="desk" ref={desk}>
        <div className="bar">
          <Steps at={2} />
          {play && <ul className="tally">
            <li>전화할 곳 <b>{kept(s).length}</b></li>
            <li aria-label={`헛전화 ${wasted(s)}통, ${RULE.wasted}통이면 끝`}>헛전화 <span className="calls">{Array.from({ length: RULE.wasted }, (_, i) => <i key={i} className={i < wasted(s) ? 'on' : ''}><Shape name="phone" /></i>)}</span></li>
            <li aria-label={`${names.length}곳 중 ${s.at + 1}번째`}><span className="pips">{s.names.map((x, i) => <i key={x.slug} className={s.log[i] ? TOLD[s.log[i]][1] || 'open' : i === s.at ? 'now' : ''} />)}</span></li>
          </ul>}
        </div>
        {unread > names.length / 2 ? (
          <p className="wide" role="alert">업체 설명 {names.length}곳 중 {unread}곳을 아직 읽지 못했습니다. GenRank 호출 한도 때문일 수 있으니 1분 뒤에 <a href="">다시 불러오세요</a>.</p>
        ) : state === 'stand' ? (
          <>
            {/* 병원이 아닌 이름이 하나도 없으면 추리할 것이 없다. 게임을 시키지 않고 바로 전화하게 한다 */}
            {fell ? <div className="file"><h2><strong><Said v={v} slug={slug} own={own} /></strong>여기 전화하면 <em>예약이 될까?</em></h2><p><File text={v.text} parts={quest.parts} /></p></div>
              : <div><h2>이 {names.length}곳 중 <em>병원은 {left}곳</em></h2><p>{unsure > 0 && `${unsure}곳은 GenRank에 설명이 없어 가릴 수 없습니다. `}뺄 이름이 없으니 추리하지 않고 바로 전화하면 됩니다.</p></div>}
            <div className="ways">
              {fell ? <div className="words" role="group" aria-label="빈칸에 들어갈 말"><p>빈칸에 들어갈 말은?</p>{quest.words.map((w, i) => <button key={w.word} title={`단축키 ${i + 1}`} onClick={() => enter(w)}>{w.word}</button>)}</div>
                : left ? <button className="go" onClick={() => { finish(line, false); onCall(); }}>전화하러 가기</button> : <button className="go" onClick={onAsk}>다른 질문 고르기</button>}
              <div className="two">{!day && <button onClick={onDay}>오늘의 문제{today && <small>{today}</small>}</button>}<button onClick={onMine}>내가 받은 답</button>{fell > 0 && <button onClick={sift}>결과만 보기</button>}</div>
            </div>
            {!own && proof && <div className="found"><b>데이터에서 찾은 사실</b><h3><a href={`/q/${encodeURIComponent(proof.slug)}#fact`}>{proof.head}</a></h3><p>{proof.sub} <a href={`/q/${encodeURIComponent(proof.slug)}#fact`}>근거 보기</a> <Origin kind="q" slug={proof.slug} /></p></div>}
          </>
        ) : state === 'sift' ? <h2 className="wide">병원이 아닌 이름을 빼는 중</h2> : play ? (
          <>
            <div key={v.slug} className={`file ${how ? TOLD[how][1] : ''}`} role="status">
              {how ? <h2><strong>{TOLD[how][0]}{s.hurt > 0 && (word?.word === quest?.answer && !s.open.includes('bare') ? ` 빈칸까지 맞혀 타격 ${s.hurt}` : ` 타격 ${s.hurt}`)}</strong>{v.name}<small>{v.what}</small></h2> : <h2><strong><Said v={v} slug={slug} own={own} /></strong>{s.open.includes('name') ? v.name : `${ORDER[s.at]} 번째 이름`}</h2>}
              {dial && <p className="voice">{dial === 'ring' ? '신호가 갑니다' : <><b>안내 음성</b> {dial}</>}</p>}<p><File text={v.text} parts={quest?.parts} word={word?.word} bare={!!how || s.open.includes('bare')} />{how && <> {source(v)}</>}</p>
              {how && v.given && <p>적은 이름 「{v.given}」을 GenRank의 이 이름으로 찾았습니다.</p>}
              {v.words && (how || s.open.includes('record')) && <p className="clue said-it"><b>{v.words.ai}가 실제로 한 말</b><q><File text={v.words.text} parts={redact(v.words.text, v.name)} bare={!!how} /></q> {!!how && !own && <Origin kind="q" slug={slug}>답 전문</Origin>}</p>}
              {!how && !v.words && s.open.includes('record') && <p className="clue"><b>함께 나온 이름</b>{facts[v.slug].mates.length ? facts[v.slug].mates.map((m, i) => <span key={m.slug}>{i > 0 && ', '}<a href={origin('e', m.slug)} target="_blank" rel="noreferrer">{m.name}</a></span>) : '없음'}<br /><b>인용한 사이트</b>{facts[v.slug].cited.join(', ') || '없음'}</p>}
            </div>
            {how ? <div className="ways">{lesson && !s.at && <p className="coach">노란 말이 근거입니다. 맞히면 AI의 체력이 줄고, 헛전화 {RULE.wasted}통이면 집니다.</p>}<button className="go" autoFocus key={s.at} onClick={go}>{over(s) ? '결과 보기' : '다음 이름'}</button></div> : (
              <div className="pick">
                <div className="clues">
                  <p aria-label={`맞히면 타격 ${force(s)}`}>맞히면 타격 <span>{[1, 2, 3].map((n) => <i key={n} className={n <= force(s) ? 'on' : ''} />)}</span></p>
                  <button title="단축키 Q" disabled={dial || busy || !clue} onClick={open}>{busy ? '찾는 중' : clue ? `단서: ${clue === 'record' && v.words ? 'AI가 한 말' : CLUE[clue]}` : '단서를 다 봤습니다'}</button>
                </div>
                {lesson && !s.at && !word && <p className="coach">남은 설명을 읽고, 빈칸에 들어갈 말을 고르세요. 모르겠으면 단서를 보세요.</p>}
                <div className="words" role="group" aria-label="빈칸에 들어갈 말"><p>빈칸에 들어갈 말은?</p>{quest.words.map((w, i) => <button key={w.word} aria-pressed={word?.word === w.word} title={`단축키 ${i + 1}`} disabled={dial || busy || s.open.includes('bare')} onClick={() => fill(w)}>{w.word}</button>)}</div>
                {/* 빈칸을 풀어야 단추가 열린다. 병원 쪽 말이면 전화, 회사 쪽 말이면 뺀다 */}
                {lesson && !s.at && word && !dial && <p className="coach">{word.kind === 'place' ? `「${word.word}」이면 병원입니다. 맞다고 생각하면 전화하세요.` : `「${word.word}」이면 병원이 아닙니다. 맞다고 생각하면 빼세요.`}</p>}
                {word?.kind === 'place' && <button key={`c${word.word}`} className="go" autoFocus disabled={dial} onClick={() => answer(true)}><Shape name="phone" />{dial ? '거는 중' : '병원이다, 전화한다'}</button>}
                {word?.kind === 'maker' && <button key={`x${word.word}`} className="no" autoFocus disabled={dial} onClick={() => answer(false)}><Shape name="cut" />병원이 아니다, 뺀다</button>}
                {!word && <p className="lock">말을 고르면 전화할지 정합니다</p>}
              </div>
            )}
          </>
        ) : (
          <>
            {peek ? (
              <div className="file" key={peek.slug}><h2><strong><Said v={peek} slug={slug} own={own} /></strong>{peek.name}<small>{peek.what}</small></h2><p>{peek.text || 'GenRank에 설명이 없어 가릴 수 없습니다.'} {source(peek)}</p></div>
            ) : (
              <div role="status">
                <h2>{!auto && <strong className={out ? 'bad' : won ? 'good' : ''}>{out ? `헛전화 ${RULE.wasted}통. AI에게 졌다` : won ? 'AI를 꺾었다!' : `AI가 체력 ${s.hp}을 남기고 버텼다`}</strong>}{names.length}곳 중 예약되는 곳은 <em>{left}곳</em></h2>
                {fell > 0 && <ul className="bill">{[['AI 말대로 걸면', fell], ...(auto ? [] : [['내가 걸면', wasted(s)]])].map(([who, n]) => <li key={who}><span>{who}</span><b className={n ? '' : 'none'}>헛전화 {n}통</b><span className="calls" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} className="on" style={{ '--k': i }}><Shape name="phone" /></i>)}</span></li>)}</ul>}
                <p>{!fell && '회사나 제품이 섞이지 않았습니다.'}{saidFell > 0 && `AI는 병원이 아닌 이름을 ${saidFell}번, 병원 이름을 ${saidLeft}번 불렀습니다.`}{unsure > 0 && ` ${unsure}곳은 설명이 없어 가리지 못했습니다.`}{!own && news?.rows && ` ${news.text}`}{before && ` 지난번(${before.week})에는 ${before.left}곳이었습니다.`} <Origin kind={own ? 'c' : 'q'} slug={own ? area : slug} /></p>{sent && <p className="sent">{sent}</p>}
              </div>
            )}
            <div className="ways">
              <p className="goal">전화할 {own ? '곳' : zone} <span>{Array.from({ length: RULE.goal }, (_, i) => <i key={i} className={i < total ? 'on' : ''}><Shape name="phone" /></i>)}</span> {Math.min(total, RULE.goal)}/{RULE.goal}{total > 0 && <small>{found.slice(0, RULE.goal).map((f) => f.name).join(', ')}</small>}</p>
              {full ? <button className="go" onClick={onCall}>{total}곳에 전화하러 가기</button> : out ? <button className="go" onClick={start}>다시 추리하기</button> : <button className="go" onClick={onAsk}>다르게 물어서 더 찾기</button>}
              <div className="two">{full || out ? <button onClick={onAsk}>바꿔 묻기</button> : total ? <button onClick={onCall}>{total}곳만 전화하기</button> : null}{(full || !out) && fell > 0 && <button onClick={start}>다시 추리하기</button>}<button onClick={send}>결과 보내기</button></div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
