'use client';
import { useEffect, useRef } from 'react';

// 밤거리에 내리는 비. 가까운 줄기일수록 길고 빠르고 밝다. 움직임 줄이기 설정에서는 내리지 않는다
export default function Rain({ heavy }) {
  const canvas = useRef(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = canvas.current, g = c.getContext('2d'), drops = Array.from({ length: heavy ? 190 : 70 }, () => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() ** 2 }));
    let id, last = performance.now();
    const paint = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000), w = c.clientWidth, h = c.clientHeight; last = now;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      g.clearRect(0, 0, w, h); g.strokeStyle = '#cfe0ea';
      for (const d of drops) {
        d.y += dt * (1.1 + d.z * 1.5); d.x -= dt * 0.09;
        if (d.y > 1.1) { d.y = -0.1; d.x = Math.random() * 1.2; }
        g.globalAlpha = (heavy ? 0.34 : 0.2) * d.z; g.lineWidth = 0.6 + d.z;
        g.beginPath(); g.moveTo(d.x * w, d.y * h); g.lineTo(d.x * w - h * 0.006 * d.z, d.y * h + h * 0.075 * d.z); g.stroke();
      }
      id = requestAnimationFrame(paint);
    };
    id = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(id);
  }, [heavy]);
  return <canvas className="rain" ref={canvas} aria-hidden="true" />;
}
