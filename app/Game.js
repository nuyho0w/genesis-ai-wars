'use client';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CHAPTERS, EPILOGUE, PROLOGUE, stars } from '../lib/campaign.mjs';
import Icon from './Icon';
import Logo from './Logo';
import Mission from './Mission';
import Shortlist, { useShortlist } from './Shortlist';
import Call from './Call';
import Towers from './Towers';
import Town from './Town';
import Story from './Story';
import { ambient, beep, setSound } from './sound';
import { streak } from '../lib/facts.mjs';
import './game.css';

const SAVE = 'genesis-progress';
const SITE = 'https://www.genrank.com/ko-kr';
const ALL = Array.from({ length: 14 }, (_, i) => i);
// 이야기에 맞춰 동네의 불을 켠다: 평소, 끊긴 뒤, 적이 말할 때, 복구한 뒤
const LIT = { calm: [0, 1, 2, 4, 5, 7, 8, 11, 13], broken: [3, 10], noise: [], restore: ALL };

function Cutscene({ title, lines, sky, onDone, onSkip }) {
  const [line, setLine] = useState(0);
  return (
    <section className="scene cut">
      <Town fill className={`town ${lines[line].sky || sky || 'calm'}`} lit={LIT[lines[line].sky || sky || 'calm']} aria-hidden="true" />
      <h1 className="chapter-title">{title}</h1>
      <Story lines={lines} line={line} setLine={setLine} tick={() => beep('tick')} onDone={onDone} onSkip={onSkip} />
    </section>
  );
}

// 게임을 하지 않아도 바로 읽는 결과와 근거, 다른 구역으로 가는 길
function Today({ news, info, zones, travel, pick }) {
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
      <section>
        <h2>기록</h2>
        <p>측정 {info.from} ~ {info.to}</p>
        <ul><li><a href={`/c/${encodeURIComponent(info.category)}`}>{info.name} 기록 전체</a> <a className="src" href={`${SITE}/c/${info.category}`}>GenRank.com {info.name} 원본</a></li></ul>
      </section>
      {zones.length > 1 && (
        <section>
          <h2>다른 구역</h2>
          <ul className="zones">{zones.filter((z) => z.key !== info.category).map((z) => <li key={z.key}><a href={`/?c=${encodeURIComponent(z.key)}`} onClick={(e) => { e.preventDefault(); travel(z.key); }}>{z.name_ko}</a></li>)}</ul>
        </section>
      )}
    </div>
  );
}

export default function Game({ map, found, quiz, choices, places, campaign, daily, info, zones, demo, news, seen }) {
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
    const start = () => go(save.seen ? 'intro' : 'prologue', { n: 1 });
    const turn = (slug) => { beep('scan'); scrollTo?.(0, 0); document.querySelector('.scene')?.scrollTo({ top: 0, behavior: 'smooth' }); travel(() => router.push(`/?c=${info.category}&q=${slug}`)); };
    const today = () => { write({ ...save, streak: streak(save.streak, info.date) }); go('daily'); };
    const menu = !daily ? [['작전 교범', () => router.push('/rules')]] : needsTutorial
      ? [['작전 시작', start], ['작전 교범', () => go('demo')]]
      : [
        ['이어하기', () => go('select')],
        ['오늘의 작전', today],
        ['작전 교범', () => go('demo')],
      ];
    if (saved.length) menu.push([`담은 후보 ${saved.length}곳`, () => setList(true)]);
    view = (
      <section className="scene title">
        <Icon className="mute" label={sound ? '소리 끄기' : '소리 켜기'} name={sound ? 'sound-on' : 'sound-off'} onClick={toggle} aria-pressed={sound} />
        <div className="front">
          <div className="logo">
            <h1><Logo /></h1>
            <p className="hook"><b>AI가 부른 {info.name} 10곳,<br /><em>예약할 수 있는 곳</em>만 남겨라</b><span>AI가 알려 준 {info.name}에 내일 전화하려는 밤, 걸기 전에 확인하세요</span></p>
          </div>
          {quiz ? <Towers quiz={quiz} choices={choices} zone={info.name} area={info.category} today={info.date} pending={pending}
            onPick={turn}
            nextLabel={daily ? `${info.name} 답변망 잇기` : '치과 구역에서 작전하기'} onNext={!daily ? () => router.push('/') : needsTutorial ? start : today} />
            : <p className="towers notice">이 질문의 답을 아직 읽지 못했습니다. <a href="">다시 불러오기</a></p>}
          <nav className="menu">
            {menu.map(([name, run]) => (
              <button key={name} onClick={run} onPointerEnter={() => beep('tick')}><b>{name}</b></button>
            ))}
          </nav>
          <Call places={places} seen={seen} week={info.to} saved={saved} toggle={keep} note={quiz && (quiz.left ? `「${quiz.text}」에서 남은 ${quiz.left}곳이 먼저 나오고, 그다음은 ${info.name} 답에 자주 나온 곳입니다.` : `「${quiz.text}」에는 예약할 수 있는 곳이 없어, ${info.name} 답 전체에서 자주 나온 곳을 넣었습니다.`)} />
          <Today news={news} info={info} zones={zones} travel={(key) => { beep('start'); travel(() => router.push(`/?c=${key}`)); }} pick={turn} />
        </div>
        {pending && <p className="transit" role="status">구역을 옮기는 중</p>}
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
      <Town fill className="town" lit={ALL.slice(0, total)} aria-hidden="true" />
      <div className="route-map">
        <h1>작전 지도</h1>
        <p>별 {total} / 15. 별을 얻을 때마다 동네에 불이 켜집니다.</p>
        <ol className="chapters">
          {CHAPTERS.map((c) => (
            <li key={c.n} className={save[c.n] > 0 ? 'on' : ''}>
              <button disabled={!open(c.n) || !campaign[c.n - 1]} autoFocus={c.n === next} className={c.n === next ? 'next' : ''} onClick={() => go('intro', { n: c.n })}>
                <small>{c.n}</small><b>{c.title}</b><span>{!campaign[c.n - 1] ? '오늘 데이터로는 만들 수 없음' : open(c.n) ? c.goal : '앞 장을 깨면 열립니다'}</span>
                <em aria-label={`별 ${save[c.n] || 0}개`}>{'★'.repeat(save[c.n] || 0)}{'☆'.repeat(3 - (save[c.n] || 0))}</em>
              </button>
            </li>
          ))}
        </ol>
        <div className="more">{save[5] > 0 && <button onClick={() => go('epilogue')}>엔딩 다시 보기</button>}<button onClick={() => go('title')}>처음 화면</button></div>
      </div>
    </section>
  );
  if (screen.name === 'intro') view = <Cutscene title={`${chapter.n}장 · ${chapter.title}`} lines={chapter.intro} sky={chapter.n > 3 ? 'noise' : 'broken'} onDone={() => go('play', { n: chapter.n })} />;
  if (screen.name === 'outro') view = <Cutscene title={`${chapter.n}장 완료`} lines={chapter.outro} sky="restore" onDone={() => (chapter.n === 5 ? go('epilogue') : go('select'))} />;
  if (screen.name === 'epilogue') view = <Cutscene title="에필로그" lines={EPILOGUE} onDone={() => go('credits')} />;
  if (screen.name === 'credits') view = (
    <section className="scene credits">
      <Town fill className="town" lit={ALL} aria-hidden="true" />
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
    view = <Mission key={screen.id || 'demo'} map={map} found={found} info={info} {...m} rules={{ budget: 18, warn: 2 }} demo sound={sound} toggle={toggle}
      chapter={null} onExit={() => go('title')} onResult={() => {}} />;
  }
  if (screen.name === 'play' || screen.name === 'daily') {
    const inCampaign = screen.name === 'play';
    const m = inCampaign ? campaign[chapter.n - 1] : daily;
    view = <Mission key={screen.id} map={map} found={found} places={places} info={info} seen={seen} saved={saved} keep={keep} {...m} sound={sound} toggle={toggle}
      chapter={inCampaign ? chapter : null}
      tutorial={inCampaign && chapter.n === 1 && !save[1]}
      onExit={() => go(inCampaign ? 'select' : 'title')}
      onNext={() => go('outro', { n: chapter.n })}
      onResult={(r) => {
        if (!inCampaign) return;
        const got = stars(r);
        if (got > (save[chapter.n] || 0)) write({ ...save, seen: true, [chapter.n]: got });
      }} />;
  }

  return (
    <div className="game">
      <div key={screen.id || 'title'} className="screen">{view}{screen.id && <div className="wipe" aria-hidden="true" />}</div>
    </div>
  );
}
