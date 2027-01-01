'use client';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CHAPTERS, EPILOGUE, PROLOGUE, stars } from '../lib/campaign.mjs';
import Globe from './Globe';
import Icon from './Icon';
import Logo from './Logo';
import Mission from './Mission';
import Shortlist, { useShortlist } from './Shortlist';
import Sky from './Sky';
import Story from './Story';
import { ambient, beep, setSound } from './sound';
import { streak } from '../lib/facts.mjs';
import { CHAPTERS as ALL } from '../lib/campaign.mjs';
import './game.css';

const SAVE = 'genesis-progress';

// 초점은 주되, 좁은 화면에서 로고를 지나쳐 스크롤하지 않는다
const focusQuiet = (el) => el?.focus({ preventScroll: true });

function Cutscene({ title, lines, sky, onDone, onSkip }) {
  const [line, setLine] = useState(0);
  return (
    <section className="scene cut">
      <Sky mode={lines[line].sky || sky} />
      <h1 className="chapter-title">{title}</h1>
      <Story lines={lines} line={line} setLine={setLine} tick={() => beep('tick')} onDone={onDone} onSkip={onSkip} />
    </section>
  );
}

// 첫 화면 한 칸: 게임을 하지 않아도 바로 읽는 결과와 근거
function Today({ news, info }) {
  const brand = (r) => <a key={r.slug} href={`/b/${encodeURIComponent(r.slug)}`}>{r.name}</a>;
  return (
    <div className="today">
      {news.ask.length > 0 && <p className="ask"><b>AI에게 이렇게 물으면?</b>{news.ask.map((q) => <a key={q.slug} href={`/q/${encodeURIComponent(q.slug)}`}>{q.text}</a>)}</p>}
      {news.fact && <p><b>오늘의 발견</b> {news.fact.text}</p>}
      {news.moved && <p><b>순위 변화</b> {news.moved.text} <a href={`/b/${encodeURIComponent(news.moved.refs[0].slug)}`}>근거</a></p>}
      {news.top.length > 0 && <p className="oft">답에 많이 나온 곳 {news.top.map(brand)}</p>}
      <p className="source">측정 {info.from} ~ {info.to} · <a href={`/c/${encodeURIComponent(info.category)}`}>근거와 질문 보기</a> · <a href={`https://www.genrank.com/ko-kr/c/${info.category}`}>GenRank.com</a></p>
    </div>
  );
}

export default function Game({ map, campaign, daily, info, zones, demo, news, net, seen }) {
  const [saved, keep] = useShortlist();
  const [list, setList] = useState(false);
  const [screen, setScreen] = useState({ name: demo ? 'demo' : 'title' });
  const [save, setSave] = useState({});
  const [sound, setOn] = useState(true);
  const router = useRouter();
  const [pending, travel] = useTransition();
  useEffect(() => { // 저장은 이 브라우저에만 남는다. 읽지 못해도 게임은 진행한다.
    try { setSave(JSON.parse(localStorage.getItem(SAVE)) || {}); } catch {}
  }, []);

  useEffect(() => { // 브라우저는 첫 입력 전에는 소리를 막으므로 그때 음악을 켠다
    addEventListener('pointerdown', ambient, { once: true });
    return () => removeEventListener('pointerdown', ambient);
  }, []);

  const go = (name, extra) => { beep('click'); ambient(); setScreen({ name, ...extra, id: Date.now() }); };
  const write = (next) => { setSave(next); try { localStorage.setItem(SAVE, JSON.stringify(next)); } catch {} };
  const toggle = () => { setSound(!sound); setOn(!sound); };
  const open = (n) => n === 1 || save[n - 1] > 0;
  const next = CHAPTERS.find((c) => !save[c.n])?.n || 5;
  const total = CHAPTERS.reduce((sum, c) => sum + (save[c.n] || 0), 0);
  const chapter = CHAPTERS[(screen.n || 1) - 1];

  let view;
  const needsTutorial = !save[1] && !!campaign[0]; // 1장을 깨기 전에는 모든 시작이 튜토리얼
  if (screen.name === 'title') {
    // 처음에는 튜토리얼과 교범만 보인다
    const menu = needsTutorial
      ? [['작전 시작', () => go(save.seen ? 'intro' : 'prologue', { n: 1 })], ['작전 교범', () => go('demo')]]
      : [
        ['이어하기', () => go('select')],
        ['오늘의 작전', () => { write({ ...save, streak: streak(save.streak, info.date) }); go('daily'); }],
        ['작전 교범', () => go('demo')],
      ];
    if (saved.length) menu.push([`담은 후보 ${saved.length}곳`, () => setList(true)]);
    view = (
      <section className="scene title">
        <Sky mode="calm" bare />
        <Icon className="mute" label={sound ? '소리 끄기' : '소리 켜기'} name={sound ? 'sound-on' : 'sound-off'} onClick={toggle} aria-pressed={sound} />
        <div className="front">
          <div className="logo">
            <h1><Logo /></h1>
            <p className="hook"><b>AI가 함께 부른 곳을<br /><em>길</em>로 이어라</b><span>{info.name} 예약 전에, 3분 게임으로 확인하세요</span></p>
          </div>
          <Today news={news} info={info} />
          <nav className="menu">
            {menu.map(([name, run], i) => (
              <button key={name} ref={i ? undefined : focusQuiet} onClick={run} onPointerEnter={() => beep('tick')}><b>{name}</b></button>
            ))}
          </nav>
          {news.ask[0] && <a className="peek" href={`/q/${encodeURIComponent(news.ask[0].slug)}`}>게임 없이 답부터: 「{news.ask[0].text}」</a>}
        </div>
        {zones.length > 1 && (
          <Globe zones={zones} net={net} info={info} pending={pending}
            onDeploy={(key) => { beep('start'); travel(() => router.push(`/?c=${key}`, { scroll: false })); }} />
        )}
        {pending && <div className="transit" role="status"><i /><b>작전 구역 이동 중</b></div>}
        {list && (
          <div className="overlay" role="dialog" aria-modal="true" aria-label="담은 후보">
            <div className="card">
              <h1>담은 후보</h1>
              <Shortlist places={saved} saved={saved} toggle={keep} seen={seen} />
              <button className="again" autoFocus onClick={() => setList(false)}>닫기</button>
            </div>
          </div>
        )}
        <footer className="ticker">
          <p className="source">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> · AI 답변에 나온 기록이며 품질·진료 평가가 아닙니다</p>
        </footer>
      </section>
    );
  }
  if (screen.name === 'prologue') view = <Cutscene title="프롤로그" lines={PROLOGUE} onDone={() => { write({ ...save, seen: true }); save[1] || !campaign[0] ? go('select') : go('intro', { n: 1 }); }}
    onSkip={() => { write({ ...save, seen: true }); save[1] || !campaign[0] ? go('select') : go('play', { n: 1 }); }} />;
  if (screen.name === 'select') view = (
    <section className="scene select">
      <Sky mode={total >= 10 ? 'restore' : 'broken'} />
      <header><h1>작전실</h1><p>확보한 별 {total} / 15</p><button onClick={() => go('title')}>처음 화면</button></header>
      <ol className="chapters">
        {CHAPTERS.map((c) => (
          <li key={c.n}>
            <button disabled={!open(c.n) || !campaign[c.n - 1]} autoFocus={c.n === next} className={c.n === next ? 'next' : ''} onClick={() => go('intro', { n: c.n })}>
              <small>{c.n}장</small><b>{c.title}</b><span>{!campaign[c.n - 1] ? '오늘 데이터로는 만들 수 없음' : open(c.n) ? c.goal : '이전 장을 깨면 열립니다'}</span>
              <em aria-label={`별 ${save[c.n] || 0}개`}>{'★'.repeat(save[c.n] || 0)}{'☆'.repeat(3 - (save[c.n] || 0))}</em>
            </button>
          </li>
        ))}
      </ol>
      {save[5] > 0 && <button className="wide" onClick={() => go('epilogue')}>엔딩 다시 보기</button>}
    </section>
  );
  if (screen.name === 'intro') view = <Cutscene title={`${chapter.n}장 · ${chapter.title}`} lines={chapter.intro} sky={chapter.n > 3 ? 'noise' : 'broken'} onDone={() => go('play', { n: chapter.n })} />;
  if (screen.name === 'outro') view = <Cutscene title={`${chapter.n}장 완료`} lines={chapter.outro} sky="restore" onDone={() => (chapter.n === 5 ? go('epilogue') : go('select'))} />;
  if (screen.name === 'epilogue') view = <Cutscene title="에필로그" lines={EPILOGUE} onDone={() => go('credits')} />;
  if (screen.name === 'credits') view = (
    <section className="scene credits">
      <Sky mode="restore" />
      <div className="roll">
        <h1>답변망 복구 완료</h1>
        <p>확보한 별 {total} / 15</p>
        <p>거점과 연결 데이터<br />출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a></p>
        <p>관제관, 노이즈, 작전 이야기는 게임 설정이며<br />실제 기관과 관련이 없습니다.</p>
        <button autoFocus onClick={() => go('title')}>처음 화면으로</button>
      </div>
    </section>
  );
  if (screen.name === 'demo') {
    const m = campaign[1] || daily;
    view = <Mission key={screen.id || 'demo'} map={map} info={info} {...m} rules={{ budget: 18, warn: ALL[1].rules.warn }} demo sound={sound} toggle={toggle}
      chapter={null} onExit={() => go('title')} onResult={() => 0} />;
  }
  if (screen.name === 'play' || screen.name === 'daily') {
    const inCampaign = screen.name === 'play';
    const m = inCampaign ? campaign[chapter.n - 1] : daily;
    view = <Mission key={screen.id} map={map} info={info} seen={seen} saved={saved} keep={keep} {...m} sound={sound} toggle={toggle}
      chapter={inCampaign ? chapter : null}
      tutorial={inCampaign && chapter.n === 1 && !save[1]}
      onExit={() => go(inCampaign ? 'select' : 'title')}
      onNext={() => go('outro', { n: chapter.n })}
      onResult={(r) => {
        if (!inCampaign) return 0;
        const got = stars(r);
        if (got > (save[chapter.n] || 0)) write({ ...save, seen: true, [chapter.n]: got });
        return got;
      }} />;
  }

  return (
    <div className="game" onPointerMove={(e) => {
      // 마우스를 따라 화면 요소가 살짝 기운다
      e.currentTarget.style.setProperty('--mx', (e.clientX / innerWidth - 0.5).toFixed(3));
      e.currentTarget.style.setProperty('--my', (e.clientY / innerHeight - 0.5).toFixed(3));
    }}>
      <div key={screen.id || 'title'} className="screen">{view}<div className="wipe" aria-hidden="true" /></div>
    </div>
  );
}
