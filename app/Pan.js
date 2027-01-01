'use client';
import { useEffect, useRef } from 'react';

const MIN = 0.72, MAX = 2;
// 끌어서 옮기고, 휠이나 두 손가락으로 넓게 보거나 당겨 본다. 조금 끌린 정도는 누른 것으로 친다.
export default function Pan({ off, children }) {
  const box = useRef(null), view = useRef({ x: 0, y: 0, s: 1 });
  const go = (next, smooth) => {
    const el = box.current, w = el.clientWidth, h = el.clientHeight, s = Math.min(MAX, Math.max(MIN, next.s)), room = (size) => size * (Math.abs(s - 1) / 2 + 0.16);
    const x = Math.min(room(w), Math.max(-room(w), next.x)), y = Math.min(room(h), Math.max(-room(h), next.y));
    view.current = { x, y, s }; el.classList.toggle('moved', s !== 1 || !!x || !!y); el.firstChild.style.transition = smooth ? 'transform 220ms cubic-bezier(.23, 1, .32, 1)' : 'none'; el.firstChild.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
  };
  // 화면의 한 점(가운데에서 잰 거리)을 그대로 둔 채 당기거나 민다
  const zoom = (k, px = 0, py = 0, smooth) => { const { x, y, s } = view.current, n = Math.min(MAX, Math.max(MIN, s * k)); go({ s: n, x: px - (px - x) * n / s, y: py - (py - y) * n / s }, smooth); };
  useEffect(() => { if (off) go({ x: 0, y: 0, s: 1 }); }, [off]);
  useEffect(() => {
    if (off) return;
    const el = box.current, held = new Map();
    let moved = 0;
    const at = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };
    const down = (e) => { held.size || (moved = 0); e.target.closest('.zoom') || held.set(e.pointerId, at(e)); };
    const move = (e) => {
      const was = held.get(e.pointerId);
      if (!was) return;
      const now = at(e), other = [...held].find(([id]) => id !== e.pointerId)?.[1], { x, y, s } = view.current;
      moved += Math.hypot(now[0] - was[0], now[1] - was[1]); held.set(e.pointerId, now);
      if (other) { const mid = [(now[0] + other[0]) / 2, (now[1] + other[1]) / 2], far = (p) => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1; return zoom(far(now) / far(was), ...mid); }
      if (moved > 6) { el.classList.add('held'); go({ x: x + now[0] - was[0], y: y + now[1] - was[1], s }); }
    };
    const up = (e) => { held.delete(e.pointerId); el.classList.remove('held'); };
    const click = (e) => { if (moved > 6) { e.stopPropagation(); e.preventDefault(); moved = 0; } }; // 끌다 놓은 것은 건물을 고른 것이 아니다
    const wheel = (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0012), ...at(e)); };
    el.addEventListener('pointerdown', down); el.addEventListener('click', click, true); el.addEventListener('wheel', wheel, { passive: false });
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('click', click, true); el.removeEventListener('wheel', wheel); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  }, [off]);
  return (
    <div className="pan" ref={box}>
      <div className="land">{children}</div>
      {!off && <div className="zoom"><button aria-label="당겨 보기" onClick={() => zoom(1.25, 0, 0, true)}>+</button><button aria-label="넓게 보기" onClick={() => zoom(0.8, 0, 0, true)}>−</button><button className="home" aria-label="처음 위치로" onClick={() => go({ x: 0, y: 0, s: 1 }, true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v5M12 15v5M4 12h5M15 12h5" /><circle cx="12" cy="12" r="6" /></svg></button></div>}
    </div>
  );
}
