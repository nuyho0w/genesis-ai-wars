'use client';
import { useEffect, useRef } from 'react';
import { WHO } from '../lib/story.mjs';
import Face from './Face';

export default function Radio({ log }) {
  const box = useRef(null);
  useEffect(() => { box.current.scrollTop = box.current.scrollHeight; }, [log]);
  return (
    <div className="radio">
      <h2>무전 교신<span className="wave" key={log.length} aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} style={{ animationDelay: `${i * 0.07}s` }} />)}</span></h2>
      <ol ref={box} aria-live="polite">
        {log.length === 0 && <li className="hq"><Face who="hq" /><b>{WHO.hq}</b>대기 중. 첫 행동을 보고해라.</li>}
        {log.map((m) => <li key={m.id} className={[m.who, m.warn && 'warn', m.order && 'order-line'].filter(Boolean).join(' ')}><Face who={m.who} /><b>{WHO[m.who]}{m.cost && <em>자원 -{m.cost}</em>}</b>{m.text}</li>)}
      </ol>
    </div>
  );
}
