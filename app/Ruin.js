'use client';
import { useEffect, useImperativeHandle, useRef } from 'react';

// 건물이 무너질 때 땅에서 솟는 먼지, 파편, 불티. 건물이 꺾이는 움직임은 game.css의 .slab에 있다.
const rand = (a, b) => a + Math.random() * (b - a);
const sheet = (w, h, paint) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); paint(c.getContext('2d')); return c; };

// 부드러운 덩어리를 겹친 먼지 한 장
const puff = (rgb) => sheet(128, 128, (g) => {
  for (let i = 0; i < 16; i++) {
    const a = rand(0, 6.3), d = rand(0, 34), x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = rand(14, 30);
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, `rgba(${rgb},.3)`); f.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = f; g.fillRect(0, 0, 128, 128);
  }
});

export default function Ruin({ ref }) {
  const canvas = useRef(null);
  const fx = useRef(null);

  useEffect(() => {
    const c = canvas.current, g = c.getContext('2d');
    const dust = [puff('150,132,110'), puff('70,68,64')];
    const s = { falls: [], bits: [], id: 0, last: 0 };
    const paint = (now) => {
      const dt = Math.min(0.033, (now - s.last) / 1000 || 0.016), k = Math.min(2, devicePixelRatio || 1);
      s.last = now;
      if (c.width !== Math.round(c.clientWidth * k)) { c.width = Math.round(c.clientWidth * k); c.height = Math.round(c.clientHeight * k); }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);

      s.falls = s.falls.filter((f) => { // 땅에 닿는 동안 계속 뿜는다
        f.t += dt;
        const { x, y, w, h, img } = f, size = w / 78;
        if (f.t < 0.15) return true;
        for (let n = 0; n < 2; n++) s.bits.push({ kind: 'dust', x: x + rand(-0.6, 0.6) * w, y: y + rand(-8, 2), vx: rand(-1, 1) * 150 * size, vy: -rand(8, 90) * size, s: rand(18, 34) * size, grow: rand(50, 95) * size, t: 0, life: rand(1.3, 2.7), img: dust[+(Math.random() < 0.4)], spin: rand(-0.6, 0.6) });
        if (img.width && Math.random() < 0.55) s.bits.push({ kind: 'chunk', floor: y, x: x + rand(-0.5, 0.5) * w, y: y - rand(0, h * 0.5) * Math.max(0, 1 - f.t), vx: rand(-1, 1) * 190 * size, vy: -rand(30, 190) * size, s: rand(2, 7) * size + 1, sx: rand(0.35, 0.55) * img.width, sy: rand(0.4, 0.8) * img.height, t: 0, life: rand(0.8, 1.5), img, spin: rand(-9, 9) });
        if (Math.random() < 0.5) s.bits.push({ kind: 'ember', x: x + rand(-0.5, 0.5) * w, y: y - rand(0, 20), vx: rand(-70, 70), vy: -rand(60, 210) * size, s: rand(1, 2.2), t: 0, life: rand(0.7, 1.8) });
        return f.t < 0.85;
      });

      s.bits = s.bits.filter((p) => {
        p.t += dt;
        if (p.t > p.life) return false;
        const u = p.t / p.life, drag = Math.exp(-dt * (p.kind === 'dust' ? 2.4 : 0.6));
        p.vx *= drag; p.vy = p.kind === 'chunk' ? p.vy + 620 * dt : p.vy * drag;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.kind === 'chunk' && p.y > p.floor) { p.y = p.floor; p.vy *= -0.32; p.vx *= 0.5; p.spin *= 0.4; }
        g.setTransform(k, 0, 0, k, p.x * k, p.y * k);
        if (p.kind === 'dust') {
          const d = p.s + p.grow * (1 - (1 - u) ** 2.2);
          g.globalAlpha = Math.min(1, u * 9) * (1 - u) ** 1.5 * 0.85; g.rotate(p.spin * p.t); g.drawImage(p.img, -d / 2, -d / 2, d, d);
        } else if (p.kind === 'chunk') {
          g.globalAlpha = Math.min(1, (1 - u) * 4); g.rotate(p.spin * p.t); g.drawImage(p.img, p.sx, p.sy, 24, 24, -p.s / 2, -p.s / 2, p.s, p.s * 0.8);
        } else {
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = (1 - u) * (0.6 + 0.4 * Math.sin(p.t * 40 + p.x)); g.fillStyle = '#ff9a4a'; g.fillRect(-p.s / 2, -p.s / 2, p.s, p.s);
        }
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
        return true;
      });
      s.id = s.falls.length || s.bits.length ? requestAnimationFrame(paint) : 0;
      if (!s.id) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); }
    };
    // x, y: 건물 밑동의 가운데. w, h: 건물 크기. art: 파편에 입힐 건물 그림
    fx.current = { fall: ({ art, ...o }) => { s.falls.push({ ...o, t: 0, img: Object.assign(new Image(), { src: art }) }); if (!s.id) { s.last = performance.now(); s.id = requestAnimationFrame(paint); } } };
    return () => cancelAnimationFrame(s.id);
  }, []);

  useImperativeHandle(ref, () => ({ fall: (o) => fx.current.fall(o) }), []);
  return <canvas className="ruin" ref={canvas} aria-hidden="true" />;
}
