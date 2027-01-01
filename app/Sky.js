'use client';
import { useEffect, useRef } from 'react';

// 배경 무대: 회전하는 3D 답변망과 바닥 격자. mode: calm | broken | noise | restore
// bare는 별과 바닥만 그린다 (타이틀은 지구본이 따로 있다).
export default function Sky({ mode, bare }) {
  const canvas = useRef(null);
  const state = useRef(mode);
  state.current = mode;
  useEffect(() => {
    const c = canvas.current, g = c.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sphere = (n, radius) => Array.from({ length: n }, (_, i) => { // 구 위에 고르게
      const y = 1 - ((i + 0.5) / n) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      return [Math.cos(a) * r * radius, y * radius, Math.sin(a) * r * radius];
    });
    const main = 40;
    const dots = [...sphere(main, 1), ...sphere(90, 0.93)];
    const links = [
      ...dots.flatMap((p, i) => dots.map((q, j) => [j, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2])
        .filter(([j]) => j > i).sort((a, b) => a[1] - b[1]).slice(0, 2).map(([j]) => [i, j])),
    ];
    const stars = Array.from({ length: 140 }, (_, i) => [(i * 0.6180339) % 1, (i * 0.7548776) % 1, (i % 7) / 7]);
    // 빛 번짐은 한 번만 그려 두고 찍는다 (shadowBlur는 느리다)
    const glow = (color) => {
      const s = document.createElement('canvas'); s.width = s.height = 64;
      const x = s.getContext('2d'), grad = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, `rgba(${color},1)`); grad.addColorStop(0.25, `rgba(${color},.45)`); grad.addColorStop(1, `rgba(${color},0)`);
      x.fillStyle = grad; x.fillRect(0, 0, 64, 64); return s;
    };
    const warm = glow('255,214,140'), red = glow('255,80,60'), green = glow('140,230,120');
    let w, h, id, mx = 0, my = 0, tx = 0, ty = 0;
    const size = () => {
      const k = Math.min(1.5, devicePixelRatio || 1);
      w = c.clientWidth; h = c.clientHeight; c.width = w * k; c.height = h * k; g.setTransform(k, 0, 0, k, 0, 0);
      if (still) draw(0);
    };
    const move = (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; };
    const draw = (now) => {
      const m = state.current, t = now / 1000;
      mx += (tx - mx) * 0.05; my += (ty - my) * 0.05;
      g.clearRect(0, 0, w, h);
      for (const [x, y, z] of stars) {
        g.fillStyle = `rgba(200,220,210,${0.12 + z * 0.35 * (1 + Math.sin(t * 2 + x * 40)) / 2})`;
        g.fillRect(x * w - mx * 30 * z, y * h - my * 30 * z, 1 + z, 1 + z);
      }
      // 바닥 격자: 앞으로 흘러온다
      const horizon = h * 0.64 + my * 24;
      g.lineWidth = 1; g.strokeStyle = m === 'noise' ? 'rgba(201,69,58,.22)' : 'rgba(127,191,138,.16)';
      g.beginPath();
      for (let i = -14; i <= 14; i++) { g.moveTo(w / 2 + i * 26 - mx * 60, horizon); g.lineTo(w / 2 + i * w * 0.16 - mx * 260, h); }
      for (let i = 0; i < 12; i++) { const u = ((i + t * 0.5) % 12) / 12, y = horizon + (h - horizon) * u * u; g.moveTo(0, y); g.lineTo(w, y); }
      g.stroke();
      if (bare) { if (!still) id = requestAnimationFrame(draw); return; }
      const cx = w * 0.5 - mx * 50, cy = h * 0.45 - my * 40;
      const R = Math.min(w * 0.48, h * 0.4), spin = t * 0.11 + mx * 0.9, tilt = 0.28 + my * 0.5;
      const pts = dots.map(([x, y, z], i) => {
        const rx = x * Math.cos(spin) - z * Math.sin(spin), rz = x * Math.sin(spin) + z * Math.cos(spin);
        const ry = y * Math.cos(tilt) - rz * Math.sin(tilt), d = y * Math.sin(tilt) + rz * Math.cos(tilt);
        const s = 3 / (3 - d), shake = m === 'noise' ? Math.sin(t * 40 + i * 7) * 4 : 0;
        return [cx + rx * R * s + shake, cy + ry * R * s, d, s];
      });
      g.globalCompositeOperation = 'lighter';
      links.forEach(([a, b], k) => {
        const p = pts[a], q = pts[b], near = Math.max(0, (p[2] + q[2] + 2) / 4);
        const cut = m === 'broken' ? (k * 7) % 5 === 0 : m === 'noise' ? Math.sin(t * 7 + k) > 0.1 : m === 'restore' ? (k % 40) / 40 > (t * 0.35) % 1.4 : (k + Math.floor(t / 3)) % 17 === 0;
        const rgb = cut ? '201,69,58' : m === 'restore' ? '127,191,106' : '110,170,140';
        g.strokeStyle = `rgba(${rgb},${near * near * 0.3})`;
        g.lineWidth = 0.8;
        g.setLineDash(cut ? [3, 9] : []);
        const mxp = (p[0] + q[0]) / 2, myp = (p[1] + q[1]) / 2, lift = 1.03;
        const bx = cx + (mxp - cx) * lift, by = cy + (myp - cy) * lift;
        g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(bx, by, q[0], q[1]); g.stroke();
        if (!cut && k % 11 === 0) { // 흐르는 신호
          const u = (t * 0.45 + k * 0.137) % 1, v = 1 - u, s = 14 * near;
          g.drawImage(m === 'restore' ? green : warm, v * v * p[0] + 2 * v * u * bx + u * u * q[0] - s / 2, v * v * p[1] + 2 * v * u * by + u * u * q[1] - s / 2, s, s);
        }
      });
      g.setLineDash([]);
      pts.forEach(([x, y, d, s], i) => {
        const near = (d + 1) / 2, big = i < main;
        const r = (big ? 30 : 9) * (0.35 + near) * s * 0.8;
        g.globalAlpha = 0.15 + near * 0.85;
        g.drawImage(m === 'noise' ? red : warm, x - r / 2, y - r / 2, r, r);
      });
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      if (m === 'noise') for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(201,69,58,.14)'; g.fillRect(0, Math.random() * h, w, Math.random() * 6); }
      if (!still) id = requestAnimationFrame(draw);
    };
    const resize = new ResizeObserver(size);
    resize.observe(c);
    addEventListener('pointermove', move);
    if (!still) id = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(id); resize.disconnect(); removeEventListener('pointermove', move); };
  }, []);
  return <canvas ref={canvas} className="sky" aria-hidden="true" />;
}
