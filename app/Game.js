'use client';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { WHAT, brief } from '../lib/lines.mjs';
import { nextRun } from '../lib/facts.mjs';
import { keep } from '../lib/ics.mjs';
import { halves } from '../lib/skyline.mjs';
import Call from './Call';
import Face from './Face';
import Icon from './Icon';
import Logo from './Logo';
import Night from './Night';
import Steps from './Steps';
import { useShortlist } from './Shortlist';
import Towers, { SEEN } from './Towers';
import Town from './Town';
import { ambient, beep, setSound } from './sound';
import './game.css';

const SAVE = 'genesis-nights'; // { 구역: { week, kept: [slug], hard } }
const SITE = 'https://www.genrank.com/ko-kr';
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };

// 거리(흔들기) → 밤(지키기) → 아침(전화 준비) → 다음 밤 고르기. 한 화면에는 지금 할 일 하나만 둔다.
export default function Game({ map, notes, quiz, choices, places, plan, info, zones, news, seen }) {
  const [, add] = useShortlist();
  const [nights, setNights] = useState({});
  const [shaken, setShaken] = useState({}); // 질문마다 지난번에 남은 수. Towers가 적는다
  const [screen, setScreen] = useState({ name: 'street' });
  const [sound, setOn] = useState(true);
  const [note, setNote] = useState('');
  const router = useRouter();
  const [pending, travel] = useTransition();
  useEffect(() => { setNights(read(SAVE)); }, []);
  useEffect(() => { if (screen.name === 'ask') setShaken(read(SEEN)); }, [screen.name]);
  useEffect(() => { // 브라우저는 첫 입력 전에는 소리를 막으므로 그때 음악을 켠다
    addEventListener('pointerdown', ambient, { once: true });
    return () => removeEventListener('pointerdown', ambient);
  }, []);

  const go = (name, extra) => { beep('click'); ambient(); setNote(''); setScreen({ name, ...extra, id: Date.now() }); };
  const mute = () => { setSound(!sound); setOn(!sound); };
  const visit = (zone, slug) => { beep('start'); travel(() => router.push(`/?c=${encodeURIComponent(zone)}${slug ? `&q=${encodeURIComponent(slug)}` : ''}`)); };
  const fresh = (zone) => (nights[zone]?.week === info.to ? nights[zone] : null); // 지난주에 지킨 것은 세지 않는다
  const dawn = ({ kept, hard }) => {
    const old = fresh(info.category), best = old && old.kept.length > kept.length ? old : { week: info.to, kept, hard: !!hard || !!old?.hard };
    const next = { ...nights, [info.category]: best };
    setNights(next); try { localStorage.setItem(SAVE, JSON.stringify(next)); } catch {}
    add(kept.map((slug) => places.find((p) => p.slug === slug)).filter(Boolean).map((p) => ({ ...p, in: seen[p.slug]?.in })));
  };
  const remind = () => {
    keep({ name: '다음 측정', date: nextRun(info.to, info.date), weekly: true, title: 'GENESIS: 새로 잰 답으로 지도가 바뀌었다', note: `${location.origin}/?c=${info.category}` });
    setNote('일정 파일을 저장했습니다. 열면 일요일마다 알려 줍니다.');
  };
  const done = zones.filter((z) => fresh(z.key)?.kept.length === 3).length;

  let view;
  if (screen.name === 'street') view = (
    <section className="scene title">
      <h1 className="logo"><Logo /></h1>
      <p className="what">{WHAT}</p>
      {quiz ? <Towers quiz={quiz} zone={info.name} area={info.category} done={screen.done} onDone={() => setScreen((v) => ({ ...v, done: true }))} onAsk={() => go('ask', { done: screen.done })} news={news} onSkip={places.length ? () => go('morning', { kept: places.slice(0, 3).map((p) => p.slug) }) : null}
        nextLabel={plan ? (quiz.left ? '남은 곳 알아보기' : `예약되는 ${info.name} 알아보기`) : '다른 구역 고르기'} onNext={() => (plan ? go('night', { brief: brief(quiz.left) }) : go('ask', { done: true }))} />
        : <div className="towers notice"><p>이 질문의 답을 아직 읽지 못했습니다.</p><button className="go" onClick={() => router.refresh()}>다시 불러오기</button><button onClick={() => go('ask')}>다른 질문 고르기</button></div>}
    </section>
  );
  if (screen.name === 'night') view = (
    <Night map={map} notes={notes} info={info} brief={screen.brief || []} news={news} seen={seen} {...plan} hard={screen.hard} guided={!Object.keys(nights).length} sound={sound} toggle={mute}
      onExit={() => go('street', { done: true })} onDawn={dawn} onCall={(kept, read) => go('morning', { kept, read })} onAgain={(hard) => go('night', { hard })} />
  );
  if (screen.name === 'morning') view = (
    <section className="scene morning">
      <Town fill className="town" lit={Array.from({ length: 14 }, (_, i) => i)} aria-hidden="true" />
      <Call steps={<Steps at={3} />} title={screen.kept.length > 1 ? '아침 8시, 어디에 먼저 걸까' : '아침 8시, 전화할 곳'} places={screen.kept.map((slug) => places.find((p) => p.slug === slug)).filter(Boolean)} seen={seen} week={info.to} notes={Object.fromEntries((screen.read || []).map((slug) => [slug, notes[slug]]))}>
        <button className="next" onClick={() => go('ask', { done: true })}>다음 밤 고르기</button>
      </Call>
    </section>
  );
  if (screen.name === 'ask') view = (
    <section className="scene select">
      <i className="street" aria-hidden="true" />
      <div className="picker">
        <div className="say foe"><Face who="foe" /><div><b>AI</b><h1>또 뭐가 궁금하세요?</h1></div></div>
        <ul className="asks">{choices.map((c) => { const r = shaken[c.slug];
          return <li key={c.slug}><button aria-current={c.slug === quiz?.slug} onClick={() => visit(info.category, c.slug)}>{c.text}{r ? <em aria-label={`10곳 중 ${r.left}곳 남음`}>{r.left}<small>곳 남음</small></em> : <em className="new"><small>안 흔듦</small></em>}</button></li>; })}</ul>
        <h2>다른 간판 <small>이번 주에 불을 다 켠 간판 {done} / {zones.length}</small></h2>
        <ul className="zones">{zones.filter((z) => z.key !== info.category).map((z) => { const n = fresh(z.key);
          return <li key={z.key}><button onClick={() => visit(z.key)} aria-label={`${z.name_ko}, 이번 주 ${n?.kept.length || 0}곳 준비`}><span>{(z.name_ko.length > 6 ? halves(z.name_ko) : [z.name_ko]).map((t) => <b key={t}>{t}</b>)}</span><i className={n?.hard ? 'deep' : ''}>{[0, 1, 2].map((k) => <i key={k} className={k < (n?.kept.length || 0) ? 'on' : ''} />)}</i></button></li>; })}</ul>
        <p className="week">일요일에 AI의 답을 새로 재면 간판 불이 모두 꺼집니다. <button onClick={remind}>일요일에 알림 받기</button>
          <button className="back" onClick={() => go('street', { done: screen.done })}>돌아가기</button></p>
        {note && <p role="status">{note}</p>}
      </div>
    </section>
  );

  return (
    <div className="game">
      <div key={screen.id || 'first'} className="screen">
        {view}
        {screen.name !== 'night' && <Icon className="mute" label={sound ? '소리 끄기' : '소리 켜기'} name={sound ? 'sound-on' : 'sound-off'} onClick={mute} aria-pressed={sound} />}
        {screen.name !== 'night' && <p className="ticker">출처: <a href={`${SITE}/c/${info.category}`}>GenRank.com</a><span className="long"> · 측정 {info.from} ~ {info.to} · AI 답변에 나온 기록</span> · 진료 평가가 아닙니다 · <a href="/rules">규칙</a></p>}
        {screen.id && <div className="wipe" aria-hidden="true" />}
        {pending && <p className="transit" role="status">AI의 답을 가져오는 중</p>}
      </div>
    </div>
  );
}
