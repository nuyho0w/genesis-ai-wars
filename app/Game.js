'use client';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Icon from './Icon';
import Logo from './Logo';
import Night from './Night';
import { useShortlist } from './Shortlist';
import Call from './Call';
import Towers from './Towers';
import { ambient, beep, setSound } from './sound';
import './game.css';

const SAVE = 'genesis-nights'; // { 구역: { week, kept: [slug], hard } }
const SITE = 'https://www.genrank.com/ko-kr';
const STEPS = ['묻기', '흔들기', '지키기', '전화하기'];

// 게임의 한 걸음이 병원을 고르는 한 걸음이다
const Steps = ({ now, go }) => (
  <ol className="steps" aria-label="네 걸음">
    {STEPS.map((t, i) => <li key={t} className={i < now ? 'on' : i === now ? 'now' : ''} aria-current={i === now ? 'step' : undefined}><button onClick={go[i]}><i>{i + 1}</i>{t}</button></li>)}
  </ol>
);

// 게임을 하지 않아도 바로 읽는 결과와 근거, 다른 구역으로 가는 길
function Today({ news, info, zones, nights, travel, pick }) {
  const held = zones.filter((z) => nights[z.key]?.week === info.to && nights[z.key].kept.length === 3).length;
  return (
    <div className="today">
      {news && (
        <section>
          <h2>오늘의 발견</h2>
          <p className="fact">{news.text} <a className="src" href={`${SITE}/c/${info.category}`}>GenRank {info.name} 원본</a></p>
          {news.more && <p>{news.more}</p>}
          {news.rows && <ul className="polls">{news.rows.map((r) => <li key={r.slug} className={r.slug === news.best ? 'best' : ''}>
            <button onClick={() => pick(r.slug)}>{r.text}</button>
            <span aria-hidden="true">{Array.from({ length: r.all }, (_, i) => <i key={i} className={i < r.left ? 'up' : ''} />)}</span><b>{r.all}곳 중 {r.left}곳</b>
            <a className="src" href={`${SITE}/q/${encodeURIComponent(r.slug)}`}>GenRank 원본</a></li>)}</ul>}
          {news.refs.length > 0 && <ul>{news.refs.map((r) => <li key={r.slug}><a href={`/b/${encodeURIComponent(r.slug)}`}>{r.name}</a> <a className="src" href={`${SITE}/e/${encodeURIComponent(r.slug)}`}>GenRank 원본</a></li>)}</ul>}
        </section>
      )}
      {zones.length > 1 && (
        <section>
          <h2>이번 주에 세 곳 모두 지킨 구역 {held} / {zones.length}</h2>
          <p>일요일에 새로 재면 지도가 다시 짜이고 밤도 처음부터입니다.</p>
          <ul className="zones">{zones.map((z) => { const n = nights[z.key]?.week === info.to ? nights[z.key] : null;
            return <li key={z.key}><a href={`/?c=${encodeURIComponent(z.key)}`} aria-current={z.key === info.category ? 'page' : undefined} onClick={(e) => { e.preventDefault(); travel(z.key); }}>{z.name_ko}</a><span className={n?.hard ? 'deep' : ''} role="img" aria-label={`${n?.kept.length || 0}곳 지킴`}>{[0, 1, 2].map((i) => <i key={i} className={i < (n?.kept.length || 0) ? 'on' : ''} />)}</span></li>; })}</ul>
        </section>
      )}
      <section>
        <h2>기록</h2>
        <p>측정 {info.from} ~ {info.to}</p>
        <ul><li><a href={`/c/${encodeURIComponent(info.category)}`}>{info.name} 기록 전체</a> <a className="src" href={`${SITE}/c/${info.category}`}>GenRank.com {info.name} 원본</a></li><li><a href="/rules">규칙</a></li></ul>
      </section>
    </div>
  );
}

export default function Game({ map, notes, quiz, choices, places, plan, info, zones, news, seen }) {
  const [saved, toggle, add] = useShortlist();
  const [nights, setNights] = useState({});
  const [screen, setScreen] = useState({ name: 'street', step: 0 });
  const [sound, setOn] = useState(true);
  const router = useRouter();
  const [pending, travel] = useTransition();
  useEffect(() => { // 저장은 이 브라우저에만 남는다. 읽지 못해도 게임은 진행한다.
    try { setNights(JSON.parse(localStorage.getItem(SAVE)) || {}); } catch {}
  }, []);
  useEffect(() => { // 브라우저는 첫 입력 전에는 소리를 막으므로 그때 음악을 켠다
    addEventListener('pointerdown', ambient, { once: true });
    return () => removeEventListener('pointerdown', ambient);
  }, []);
  const home = screen.name === 'street', toCall = home && screen.step === 3;
  useEffect(() => { if (toCall) document.getElementById('call')?.scrollIntoView({ block: 'start' }); }, [toCall]);

  const move = (next) => { beep('click'); ambient(); setScreen({ ...next, id: Date.now() }); };
  const sleep = (hard = false) => move({ name: 'night', step: 2, hard, kept: screen.kept });
  const street = (step, kept = screen.kept) => move({ name: 'street', step, kept });
  const mute = () => { setSound(!sound); setOn(!sound); };
  const turn = (slug) => { beep('scan'); document.querySelector('.scene')?.scrollTo({ top: 0, behavior: 'smooth' }); travel(() => router.push(`/?c=${info.category}&q=${slug}`)); };
  const call = () => { setScreen({ ...screen, step: 3 }); document.getElementById('call')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const begin = plan ? () => sleep() : () => router.push('/');

  // 이번에 지킨 곳, 지난번에 지킨 곳 순서로 비교표의 앞에 놓는다
  const last = nights[info.category]?.kept || [], kept = screen.kept || last;
  const rank = (p) => { const i = kept.indexOf(p.slug); return i < 0 ? kept.length : i; };
  const dawn = ({ kept: list, hard }) => {
    const old = nights[info.category], best = old?.week === info.to && old.kept.length > list.length ? old : { week: info.to, kept: list, hard: !!hard || (old?.week === info.to && !!old.hard) };
    const next = { ...nights, [info.category]: best };
    setNights(next); try { localStorage.setItem(SAVE, JSON.stringify(next)); } catch {}
    add(list.map((slug) => places.find((p) => p.slug === slug)).filter(Boolean).map((p) => ({ ...p, in: seen[p.slug]?.in })));
  };

  return (
    <div className="game">
      <div key={screen.id || 'first'} className="screen">
        {home ? (
          <section className="scene title">
            <Icon className="mute" label={sound ? '소리 끄기' : '소리 켜기'} name={sound ? 'sound-on' : 'sound-off'} onClick={mute} aria-pressed={sound} />
            <div className="front">
              <div className="logo">
                <h1><Logo /></h1>
                <p className="hook"><b>AI가 알려 준 {info.name},<br /><em>흔들면 갈 수 있는 곳만 남는다</em></b><span>내일 전화하려는 밤. 흔들어 거르고, 아침까지 지켜 낸 곳에 전화하세요.</span></p>
              </div>
              <Steps now={screen.step} go={[() => document.querySelector('.scene').scrollTo({ top: 0, behavior: 'smooth' }), () => document.querySelector('.scene').scrollTo({ top: 0, behavior: 'smooth' }), begin, call]} />
              {quiz ? <Towers quiz={quiz} choices={choices} zone={info.name} area={info.category} today={info.date} pending={pending} done={screen.step > 1}
                onPick={turn} onShake={() => setScreen((v) => ({ ...v, step: 1 }))} onDone={() => setScreen((v) => ({ ...v, step: 2 }))}
                nextLabel={plan ? `${quiz.left >= 3 ? '남은 곳' : `예약할 수 있는 ${info.name}`} 아침까지 지키기` : '치과 구역으로 가기'} onNext={begin} onCall={call} />
                : <div className="towers notice"><p>이 질문의 답을 아직 읽지 못했습니다. <a href="">다시 불러오기</a></p>{plan && <button className="go" onClick={begin}>{info.name} 지키러 가기</button>}</div>}
              <Call key={kept.join()} places={[...places].sort((a, b) => rank(a) - rank(b))} kept={kept} seen={seen} week={info.to} saved={saved} toggle={toggle}
                note={kept.length ? `${screen.kept ? '방금' : '지난번에'} 아침까지 지킨 ${kept.length}곳이 먼저 나옵니다.` : quiz?.left ? `「${quiz.text}」에서 남은 ${quiz.left}곳이 먼저 나옵니다. 지키기를 마치면 지켜 낸 곳이 맨 앞에 놓입니다.` : `${info.name} 답에 자주 나온 곳입니다. 지키기를 마치면 지켜 낸 곳이 맨 앞에 놓입니다.`} />
              <Today news={news} info={info} zones={zones} nights={nights} travel={(key) => { beep('start'); travel(() => router.push(`/?c=${key}`)); }} pick={turn} />
            </div>
            {pending && <p className="transit" role="status">구역을 옮기는 중</p>}
            <footer className="ticker">
              <p className="source">출처: <a href={SITE}>GenRank.com</a> · AI 답변에 나온 기록이며 품질·진료 평가가 아닙니다</p>
            </footer>
          </section>
        ) : (
          <Night key={screen.id} map={map} notes={notes} info={info} seen={seen} {...plan} hard={screen.hard} guided={!Object.keys(nights).length} sound={sound} toggle={mute}
            onExit={() => street(2)} onDawn={dawn} onCall={(list) => street(3, list)} onAgain={sleep} />
        )}
        {screen.id && <div className="wipe" aria-hidden="true" />}
      </div>
    </div>
  );
}
