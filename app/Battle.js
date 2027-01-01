'use client';
import { useState } from 'react';
import { judge, topDomains } from '../lib/game.mjs';

const pct = (v) => `${Math.round(v * 100)}%`;
const load = () => { try { return JSON.parse(localStorage.getItem('record')) || {}; } catch { return {}; } };

// shortcut: 카드 수치가 브라우저에 함께 내려간다. 순위 경쟁을 넣을 때 판정을 서버로 옮긴다.
export default function Battle({ fronts, hand, enemy, edges, domains, day }) {
  const [picks, setPicks] = useState([]);
  const [streak, setStreak] = useState(null);
  const done = picks.length === fronts.length;
  const r = done ? judge(fronts, picks, enemy, edges) : null;
  const name = (id) => hand.find((c) => c.id === id)?.name;

  function place(card) {
    const next = [...picks, card];
    setPicks(next);
    if (next.length !== fronts.length) return;
    const res = judge(fronts, next, enemy, edges);
    const rec = load();
    if (rec.day !== day) { // 그날 첫 판만 기록
      rec.streak = res.mine > res.theirs ? (rec.streak || 0) + 1 : 0;
      rec.day = day;
      try { localStorage.setItem('record', JSON.stringify(rec)); } catch {}
    }
    setStreak(rec.streak);
  }

  return (
    <>
      <ol className="fronts">
        {fronts.map((f, i) => (
          <li key={f.model_id} className={i === picks.length ? 'now' : ''}>
            <b>{f.name}</b>
            <span>{picks[i]?.name || (i === picks.length ? '카드를 고르세요' : '')}</span>
          </li>
        ))}
      </ol>

      {!done && (
        <div className="hand">
          {hand.filter((c) => !picks.includes(c)).map((c) => (
            <button key={c.id} onClick={() => place(c)}>{c.name}</button>
          ))}
        </div>
      )}
      {picks.length > 0 && !done && <button className="link" onClick={() => setPicks(picks.slice(0, -1))}>되돌리기</button>}

      {r && (
        <section aria-live="polite">
          <h2>{r.mine > r.theirs ? '승리' : r.mine < r.theirs ? '패배' : '무승부'} {r.mine} : {r.theirs}</h2>
          {streak != null && <p>연속 승리 {streak}일</p>}
          {r.lines.map((l) => (
            <article key={l.front.model_id}>
              <h3>{l.front.name} {['패', '무', '승'][l.result + 1]}</h3>
              <p><a href={`/b/${encodeURIComponent(l.me.slug)}`}>{l.me.name}</a> <b>{pct(l.mine)}</b> 대 <b>{pct(l.theirs)}</b> <a href={`/b/${encodeURIComponent(l.you.slug)}`}>{l.you.name}</a></p>
              {topDomains(domains, l.front.model_id).length > 0 && (
                <p className="meta">이 AI가 이 분야에서 많이 인용한 곳: {topDomains(domains, l.front.model_id).map((d) => d.domain).join(', ')}</p>
              )}
            </article>
          ))}
          {r.myPairs.map((p) => <p key={p.a + p.b}>동시 추천 +1: {name(p.a)}, {name(p.b)} (함께 나온 답변 {p.answers}개)</p>)}
          <button onClick={() => { setPicks([]); setStreak(null); }}>다시 배치하기</button>
        </section>
      )}
    </>
  );
}
