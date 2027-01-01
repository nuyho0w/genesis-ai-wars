'use client';
import { useEffect, useRef, useState } from 'react';
import { WHO } from '../lib/story.mjs';
import Face from './Face';
import { hush, say } from './sound';

// 지도 위에 뜨는 브리핑 대화. 첫 클릭은 문장을 다 보여 주고, 다음 클릭에 넘어간다.
export default function Story({ lines, line, setLine, tick, onDone, onSkip }) {
  const { who, text, voice } = lines[line];
  const [shown, setShown] = useState(0);
  const timer = useRef(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(text.length); return; }
    setShown(0);
    let n = 0;
    const id = (timer.current = setInterval(() => { setShown(++n); if (n % 4 === 1) tick(); if (n >= text.length) clearInterval(id); }, 34));
    return () => clearInterval(id);
  }, [line]);
  useEffect(() => { say(voice || text, who); return hush; }, [line]);
  const next = () => {
    if (shown < text.length) { clearInterval(timer.current); return setShown(text.length); }
    return line + 1 < lines.length ? setLine(line + 1) : onDone();
  };
  return (
    <div className={`story ${who}`} role="dialog" aria-modal="true" aria-label="작전 브리핑">
      <button className="skip" onClick={onSkip || onDone}>브리핑 건너뛰기</button>
      <button className="talk" autoFocus onClick={next}>
        <span className="portrait" key={who}><Face who={who} talking={shown < text.length} /></span>
        <span className="who-tag">{WHO[who]}<span className="wave" key={line} aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} style={{ animationDelay: `${i * 0.07}s` }} />)}</span></span>
        <span className="say" aria-hidden="true">{text.slice(0, shown)}<span className="rest">{text.slice(shown)}</span></span>
        <span className="sr">{text}</span>
        <small>{line + 1} / {lines.length}</small>
      </button>
    </div>
  );
}
