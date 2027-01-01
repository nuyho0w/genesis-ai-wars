'use client';
import { useEffect, useImperativeHandle, useRef } from 'react';

// 건물이 무너지는 연출. 행성 둘레에 선 건물이라 모든 계산은 건물마다 기울어진 자기 좌표(x 땅 방향, y 위가 음수)에서 한다.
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
const light = () => sheet(160, 256, (g) => {
  const x = g.createLinearGradient(0, 0, 160, 0);
  [[0, 0], [0.38, 0.1], [0.485, 0.5], [0.5, 1], [0.515, 0.5], [0.62, 0.1], [1, 0]].forEach(([p, a]) => x.addColorStop(p, `rgba(255,214,140,${a})`));
  g.fillStyle = x; g.fillRect(0, 0, 160, 256);
  const y = g.createLinearGradient(0, 0, 0, 256);
  y.addColorStop(0, 'rgba(0,0,0,0)'); y.addColorStop(0.5, 'rgba(0,0,0,.7)'); y.addColorStop(1, '#000');
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = y; g.fillRect(0, 0, 160, 256);
});

export default function Ruin({ ref, sprites }) {
  const canvas = useRef(null);
  const fx = useRef(null);

  useEffect(() => {
    const c = canvas.current, g = c.getContext('2d');
    const art = sprites.map((src) => Object.assign(new Image(), { src }));
    const dust = [puff('158,146,120'), puff('84,80,70')], sheen = light();
    const s = { falls: [], bits: [], beam: null, id: 0, last: 0 };
    const paint = (now) => {
      const dt = Math.min(0.033, (now - s.last) / 1000 || 0.016), k = Math.min(2, devicePixelRatio || 1);
      s.last = now;
      if (c.width !== Math.round(c.clientWidth * k)) { c.width = Math.round(c.clientWidth * k); c.height = Math.round(c.clientHeight * k); }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
      const frame = (o) => { g.setTransform(k, 0, 0, k, o.cx * k, o.cy * k); g.rotate(o.a); g.translate(0, -o.r); };

      s.falls = s.falls.filter((f) => {
        f.t += dt;
        const { w, h, img } = f, unit = img.width / (1.34 * w), G = h * 4.4;
        frame(f);
        g.save(); g.beginPath(); g.rect(-w * 4, -h * 2, w * 8, h * 2 + 1); g.clip();
        let gone = true;
        for (let i = 0; i < 4; i++) { // 네 토막으로 꺾이며, 아래 토막부터 주저앉는다
          const t = Math.max(0, f.t - 0.14 - i * 0.022), drop = (G * t * t) / 2, full = h + 0.8 * w;
          const y0 = -full + ((3 - i) * full) / 4, top = y0 + drop;
          if (top > 0) continue;
          gone = false;
          const shake = f.t < 0.2 ? rand(-1.6, 1.6) : 0, lean = f.lean * t * (i * 0.8 + 0.5);
          g.save(); g.translate(shake + lean * w * 0.5, top + full / 8); g.rotate(lean * 0.35);
          g.drawImage(img, 0, ((3 - i) * full * unit) / 4, img.width, (full * unit) / 4 + 2, -w * 0.53, -full / 8, 1.34 * w, full / 4 + 1);
          g.restore();
        }
        g.restore();
        // 땅에 닿는 동안 먼지, 파편, 불티를 계속 뿜는다
        if (f.t > 0.18 && !gone) {
          const size = w / 50;
          for (let n = 0; n < 2; n++) s.bits.push({ ...f.at, kind: 'dust', x: rand(-0.6, 0.6) * w, y: rand(-8, 2), vx: rand(-1, 1) * 150 * size, vy: -rand(8, 90) * size, s: rand(18, 34) * size, grow: rand(50, 95) * size, t: 0, life: rand(1.3, 2.7), img: dust[+(Math.random() < 0.4)], spin: rand(-0.6, 0.6) });
          if (Math.random() < 0.7) s.bits.push({ ...f.at, kind: 'chunk', x: rand(-0.5, 0.5) * w, y: -rand(0, h * 0.5) * Math.max(0, 1 - f.t), vx: rand(-1, 1) * 190 * size, vy: -rand(40, 230) * size, s: rand(3, 9) * size + 1, sx: rand(0, img.width - 40), sy: rand(img.width * 0.6, img.width * 3), t: 0, life: rand(0.8, 1.5), img, spin: rand(-9, 9) });
          if (Math.random() < 0.5) s.bits.push({ ...f.at, kind: 'ember', x: rand(-0.5, 0.5) * w, y: -rand(0, 20), vx: rand(-70, 70), vy: -rand(60, 210) * size, s: rand(1, 2.2), t: 0, life: rand(0.7, 1.8) });
        }
        return !gone;
      });

      s.bits = s.bits.filter((p) => {
        p.t += dt;
        if (p.t > p.life) return false;
        const u = p.t / p.life, drag = Math.exp(-dt * (p.kind === 'dust' ? 2.4 : 0.6));
        p.vx *= drag; p.vy = p.kind === 'chunk' ? p.vy + 620 * dt : p.vy * drag;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.kind === 'chunk' && p.y > 0) { p.y = 0; p.vy *= -0.32; p.vx *= 0.5; p.spin *= 0.4; }
        frame(p); g.translate(p.x, p.y);
        if (p.kind === 'dust') {
          const d = p.s + p.grow * (1 - (1 - u) ** 2.2);
          g.globalAlpha = Math.min(1, u * 9) * (1 - u) ** 1.5 * 0.85; g.rotate(p.spin * p.t); g.drawImage(p.img, -d / 2, -d / 2, d, d);
        } else if (p.kind === 'chunk') {
          g.globalAlpha = Math.min(1, (1 - u) * 4); g.rotate(p.spin * p.t); g.drawImage(p.img, p.sx, p.sy, 40, 40, -p.s / 2, -p.s / 2, p.s, p.s * 0.8);
        } else {
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = (1 - u) * (0.6 + 0.4 * Math.sin(p.t * 40 + p.x)); g.fillStyle = '#ff9a4a'; g.fillRect(-p.s / 2, -p.s / 2, p.s, p.s);
        }
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
        return true;
      });

      if (s.beam) { // 확인 신호: 행성을 훑고 지나는 빛기둥
        const b = s.beam, u = (b.t += dt) / b.time;
        if (u >= 1) s.beam = null;
        else {
          frame({ ...b, a: b.from + (b.to - b.from) * u });
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, u * 8, (1 - u) * 8);
          g.drawImage(sheen, -b.w, -b.h, b.w * 2, b.h);
          const f = g.createRadialGradient(0, 0, 0, 0, 0, b.w * 1.4); f.addColorStop(0, 'rgba(255,222,160,.75)'); f.addColorStop(1, 'rgba(255,180,90,0)');
          g.scale(1, 0.28); g.fillStyle = f; g.fillRect(-b.w * 2, -b.w * 2, b.w * 4, b.w * 4);
          g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
        }
      }
      s.id = s.falls.length || s.bits.length || s.beam ? requestAnimationFrame(paint) : 0;
      if (!s.id) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); }
    };
    const wake = () => { if (!s.id) { s.last = performance.now(); s.id = requestAnimationFrame(paint); } };
    fx.current = {
      fall: (o) => { const at = { a: o.a, cx: o.cx, cy: o.cy, r: o.r }; s.falls.push({ ...o, at, t: 0, lean: rand(0.25, 0.5) * (Math.random() < 0.5 ? -1 : 1), img: art[o.art] }); wake(); },
      sweep: (o) => { s.beam = { ...o, t: 0 }; wake(); },
    };
    return () => cancelAnimationFrame(s.id);
  }, [sprites]);

  useImperativeHandle(ref, () => ({ fall: (o) => fx.current?.fall(o), sweep: (o) => fx.current?.sweep(o) }), []);
  return <canvas ref={canvas} className="ruin" aria-hidden="true" />;
}
