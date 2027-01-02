'use client';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { WHAT } from '../lib/lines.mjs';
import { RULE } from '../lib/sift.mjs';
import { pull } from '../lib/mine.mjs';
import { nextRun } from '../lib/facts.mjs';
import { keep } from '../lib/ics.mjs';
import { halves } from '../lib/skyline.mjs';
import Call from './Call';
import Face from './Face';
import Icon, { Shape } from './Icon';
import Logo from './Logo';
import Origin from './Origin';
import { useShortlist } from './Shortlist';
import Steps from './Steps';
import Towers, { SEEN } from './Towers';
import Town from './Town';
import { ambient, beep, setMood, setSound } from './sound';
import './game.css';
import './phone.css';

const SAVE = 'genesis-calls'; // { 진료: { week, list: [전화할 곳] } }
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };

// 묻기 → 추리하기 → 전화하기. 한 질문에서 모자라면 다르게 물어 전화할 곳을 채운다. 한 화면에는 지금 할 일 하나만 둔다.
export default function Game({ quiz, choices, places, info, zones, news, seen, lost, proof }) {
  const [, add] = useShortlist();
  const [calls, setCalls] = useState({});
  const [sifted, setSifted] = useState({}); // 질문마다 지난번에 남은 수. Towers가 적는다
  const [screen, setScreen] = useState({ name: 'street' });
  const [sound, setOn] = useState(true);
  const [note, setNote] = useState('');
  const [kept, setKept] = useState('');
  const [paste, setPaste] = useState(lost?.join('\n') || '');
  const router = useRouter();
  const [pending, travel] = useTransition();
  useEffect(() => { setCalls(read(SAVE)); }, []);
  useEffect(() => { if (screen.name === 'ask') setSifted(read(SEEN)); setMood(screen.name === 'morning' ? 'dawn' : 'street'); }, [screen.name]);
  useEffect(() => { // 브라우저는 첫 입력 전에는 소리를 막으므로 그때 음악을 켠다
    addEventListener('pointerdown', ambient, { once: true });
    return () => removeEventListener('pointerdown', ambient);
  }, []);

  const go = (name, extra) => { beep('click'); ambient(); setNote(''); setScreen({ name, ...extra, id: Date.now() }); };
  const mute = () => { setSound(!sound); setOn(!sound); };
  const visit = (zone, slug) => { beep('start'); travel(() => router.push(`/?c=${encodeURIComponent(zone)}${slug ? `&q=${encodeURIComponent(slug)}` : ''}`)); };
  const check = (e) => { // 붙여 넣은 글에서 이름만 골라 보낸다. 글 전체는 이 브라우저를 떠나지 않는다
    e.preventDefault();
    const names = pull(paste);
    if (!names.length) return setNote('이름을 찾지 못했습니다. 한 줄에 하나씩 적어 주세요.');
    beep('start'); setNote(''); travel(() => router.push(`/?mine=${encodeURIComponent(names.join('|'))}`));
  };
  const list = (zone) => (calls[zone]?.week === info.to ? calls[zone].list : []); // 지난주에 모은 곳은 새로 잰 답으로 다시 고른다
  const box = quiz?.own ? quiz.slug.slice(0, 3) : info.category, found = list(box); // 내가 받은 이름과 오늘의 문제에서 모은 곳은 진료별로 모은 곳과 섞지 않는다
  const collect = (slugs) => {
    const more = places.filter((p) => slugs.includes(p.slug)), all = [...found.filter((p) => !slugs.includes(p.slug)), ...more];
    const next = { ...calls, [box]: { week: info.to, list: all } };
    setCalls(next); try { localStorage.setItem(SAVE, JSON.stringify(next)); } catch {}
    add(more.map((p) => ({ ...p, in: seen[p.slug]?.in })));
  };
  const remind = () => {
    keep({ name: '다음 측정', date: nextRun(info.to, info.date), weekly: true, title: 'GENESIS: AI의 답이 새로 바뀌었다', note: `${location.origin}/?c=${info.category}` });
    setKept('일정 파일을 저장했습니다. 열면 일요일마다 알려 줍니다.');
  };
  const full = (zone) => list(zone).length >= RULE.goal;

  // 장면 안에 두어 글과 함께 스크롤된다. 화면에 붙여 두면 지나가는 글을 가린다
  const mutes = <Icon className="mute" label={sound ? '소리 끄기' : '소리 켜기'} name={sound ? 'sound-on' : 'sound-off'} onClick={mute} aria-pressed={sound} />;
  // 어디서나 갈 수 있는 네 곳. PC에서는 머리의 글자 메뉴, 휴대폰에서는 엄지가 닿는 아래 탭이 된다 (game.css, phone.css)
  const here = screen.name === 'morning' ? 'call' : screen.name === 'ask' ? 'ask' : quiz?.day ? 'day' : 'play';
  const jump = { play: () => (quiz?.day ? travel(() => router.push('/')) : go('street', { done: screen.done })), ask: () => go('ask', { done: screen.done }), day: () => (quiz?.day ? go('street', { done: screen.done }) : (beep('start'), travel(() => router.push('/?day=1')))), call: () => go('morning') };
  const nav = <nav className="menu" aria-label="메뉴">{[['play', 'look', '추리'], ['ask', 'talk', '질문 바꾸기'], ['day', 'date', `오늘의 문제`], ['call', 'phone', '전화 수첩']].map(([key, icon, name]) => (
    <button key={key} aria-current={here === key ? 'page' : undefined} disabled={key === 'call' && !found.length} onClick={jump[key]}><Shape name={icon} /><span>{name}{key === 'day' && <small>{+info.date.slice(5, 7)}.{+info.date.slice(8)}</small>}{key === 'call' && <small>{found.length}</small>}</span></button>
  ))}</nav>;
  let view;
  if (screen.name === 'street') view = (
    <section className="scene title">
      {mutes}{nav}
      <h1 className="logo"><Logo /></h1>
      <p className="what">{WHAT}</p>
      {quiz ? <Towers quiz={quiz} zone={info.name} area={info.category} found={found} done={screen.done} news={news} proof={proof} onDone={collect} onCall={() => go('morning')} onAsk={() => go('ask', { done: screen.done })} onMine={() => go('ask', { done: screen.done, mine: true })} />
        : <><i className="street" aria-hidden="true" /><div className="towers notice" role="status">
          <h2>{lost ? '기록에 없는 이름입니다' : '이번 측정에는 결과가 없습니다'}</h2>
          <p>{lost ? `「${lost.join(', ')}」${lost.length > 1 ? '은 모두' : '은'} GenRank의 AI 답변 기록에 없습니다. 병원이 아니라는 뜻은 아닙니다. 철자를 확인해 다시 적어 보세요.` : '이 질문에 AI가 댄 이름이 없거나, 답을 아직 읽지 못했습니다.'} <Origin kind="c" slug={info.category} name={info.name} /></p>
          <button className="go" onClick={() => go('ask', { mine: !!lost })}>{lost ? '이름 다시 적기' : '다른 질문 고르기'}</button>
          <button onClick={() => (lost ? router.push('/') : router.refresh())}>{lost ? 'AI에게 물은 질문으로 하기' : '다시 불러오기'}</button>
        </div></>}
    </section>
  );
  if (screen.name === 'morning') view = (
    <section className="scene morning">
      {mutes}{nav}
      <Town className="town" aria-hidden="true" />
      <Call steps={<Steps at={3} />} title={found.length > 1 ? '아침 8시, 어디에 먼저 걸까' : '아침 8시, 전화할 곳'} places={found} seen={seen} week={info.to}>
        <button className="next" onClick={() => go('ask', { done: true })}>다른 것 더 묻기</button>
      </Call>
    </section>
  );
  if (screen.name === 'ask') view = (
    <section className="scene select">
      {mutes}{nav}
      <i className="street" aria-hidden="true" />
      <div className="picker">
        <div className="say foe"><Face /><div><b>AI</b><h1>뭐가 궁금하세요?</h1></div></div>
        <div className="lead"><Steps at={1} /><p>묻는 말에 따라 AI가 대는 이름이 바뀝니다. 지금 모은 곳 {found.length}/{RULE.goal}</p></div>
        <form className="mine" onSubmit={check}><label htmlFor="mine">내가 AI에게 받은 답 붙여 넣기</label><textarea id="mine" rows={3} value={paste} autoFocus={screen.mine} onChange={(e) => setPaste(e.target.value)} placeholder={'1. 오스템임플란트\n2. 유디치과\n3. 플란치과'} /><button className="go">이 이름으로 추리하기</button>{note && <p role="status">{note}</p>}</form>
        <h2>AI에게 물은 질문 고르기 <small>{info.name}</small></h2>
        <ul className="asks">{choices.map((c) => { const r = sifted[c.slug];
          return <li key={c.slug}><button aria-current={c.slug === quiz?.slug} onClick={() => visit(c.zone || info.category, c.slug)}><span>{c.zone && <small>다른 진료, 회사나 제품이 섞인 질문</small>}{c.text}</span>{r ? <em aria-label={`10곳 중 예약되는 곳 ${r.left}곳${r.beat ? ', AI를 이김' : ''}`}>{r.left}<small>곳 예약됨{r.beat && <b>이김</b>}</small></em> : <em className="new"><small>안 물어봄</small></em>}</button><Origin kind="q" slug={c.slug} name={c.text}>GenRank<br />질문 원본</Origin></li>; })}</ul>
        <h2>다른 진료 <small>이번 주에 전화할 곳을 다 모은 진료 {zones.filter((z) => full(z.key)).length} / {zones.length}</small></h2>
        <ul className="zones">{zones.filter((z) => z.key !== info.category).map((z) => { const n = Math.min(list(z.key).length, RULE.goal);
          return <li key={z.key}><button onClick={() => visit(z.key)}><span>{(z.name_ko.length > 6 ? halves(z.name_ko) : [z.name_ko]).map((t) => <b key={t}>{t}</b>)}</span><i>{[0, 1, 2].map((k) => <i key={k} className={k < n ? 'on' : ''} />)}</i><small className="sr">전화할 곳 {n}곳 모음</small></button><Origin kind="c" slug={z.key} name={z.name_ko}>구역 원본</Origin></li>; })}</ul>
        <p className="week">일요일에 AI의 답을 새로 재면 모은 곳도 새로 고릅니다. <button onClick={remind}>일요일에 알림 받기</button>
          <button className="back" onClick={() => go('street', { done: screen.done })}>돌아가기</button></p>
        {kept && <p role="status">{kept}</p>}
      </div>
    </section>
  );

  return (
    <div className="game">
      <div key={screen.id || 'first'} className="screen">
        {view}
        <p className="ticker">출처: <Origin kind="c" slug={info.category}>GenRank.com</Origin><span> · 측정 <span className="long">{info.from?.slice(0, 4)}.</span>{info.from?.slice(5).replace('-', '.')}~{info.to?.slice(5).replace('-', '.')}</span><span className="long"> · AI 답변에 나온 기록</span><span className="not"> · 진료 평가가 아닙니다</span> · <a href="/rules">규칙</a></p>
        {screen.id && <div className="wipe" aria-hidden="true" />}
        {pending && <p className="transit" role="status">AI의 답을 가져오는 중</p>}
      </div>
    </div>
  );
}
