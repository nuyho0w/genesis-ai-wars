'use client';
import { useEffect, useRef } from 'react';
import { FRAME } from './Town';

// 작전판 연출. 좌표는 작전판 SVG(Town의 FRAME)와 같다.
const rand = (a, b) => a + Math.random() * (b - a);
const out = (t) => 1 - (1 - t) ** 3;
const clamp = (t) => Math.min(1, Math.max(0, t));
const on = (way, t) => { const u = clamp(t) * (way.length - 1), i = Math.min(way.length - 2, Math.floor(u)), a = way[i], b = way[i + 1]; return { x: a.x + (b.x - a.x) * (u - i), y: a.y + (b.y - a.y) * (u - i) }; };
const GOLD = '255,206,120', FIRE = '255,122,48', RED = '255,70,52', GREEN = '132,226,150', WHITE = '255,246,224';

function glow(g, x, y, r, rgb, a) {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, `rgba(${WHITE},${a})`); f.addColorStop(0.25, `rgba(${rgb},${a * 0.8})`); f.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function trace(g, arc, from, to, width, style) {
  g.beginPath();
  for (let i = 0; i <= 18; i++) { const p = on(arc, from + (to - from) * i / 18); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }
  g.lineWidth = width; g.strokeStyle = style; g.stroke();
}
// 바닥에 눕힌 고리
const ring = (g, n, r, width, style) => { g.beginPath(); g.ellipse(n.x, n.y, r * n.s, r * n.s * 0.6, 0, 0, 7); g.lineWidth = width; g.strokeStyle = style; g.stroke(); };

export default function Spark({ fx, geo }) {
  const canvas = useRef(null), live = useRef({ acts: [], bits: [], id: 0 });

  useEffect(() => {
    if (!fx || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const me = live.current, add = (at, len, draw) => me.acts.push({ at: performance.now() + at, len, draw });
    const burst = (p, n, rgb, speed, up = 0) => { for (let i = 0; i < n; i++) { const a = rand(0, 7), v = rand(0.25, 1) * speed; me.bits.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - up, life: rand(0.35, 0.95), age: 0, rgb, w: rand(1, 2.8) }); } };
    const once = (fn) => { let done; return () => { if (!done) { done = true; fn(); } }; };
    const G = () => geo.current;
    // 빛이 from에서 길을 따라 달려가 닿는 순간 터진다
    const run = (k, from, at, len, rgb, big) => {
      const way = () => { const a = G().arc(k); return k.startsWith(`${from}|`) ? a : [...a].reverse(); };
      add(at, len, (g, t) => {
        const a = way(), head = on(a, out(t));
        trace(g, a, Math.max(0, out(t) - 0.35), out(t), big ? 9 : 5, `rgba(${rgb},.35)`); trace(g, a, Math.max(0, out(t) - 0.2), out(t), big ? 3.5 : 2, `rgba(${WHITE},.95)`);
        glow(g, head.x, head.y, big ? 46 : 22, rgb, 1);
        if (big && Math.random() < 0.7) me.bits.push({ x: head.x, y: head.y, vx: rand(-40, 40), vy: rand(-60, 10), life: rand(0.3, 0.6), age: 0, rgb, w: rand(1, 2) });
      });
      if (!big) return;
      const hit = once(() => burst(on(way(), 1), 26, rgb, 240, 50));
      add(at + len * 0.82, 620, (g, t) => { hit(); const n = G().node(k.startsWith(`${from}|`) ? k.split('|')[1] : k.split('|')[0]); ring(g, n, 20 + 95 * out(t), 7 * (1 - t), `rgba(${rgb},${1 - t})`); glow(g, n.x, n.y - 24, 120 * (1 - t * 0.5), rgb, 0.75 * (1 - t)); });
    };

    if (fx.node) { // 조사: 훑는 부챗살과 파문, 드러난 길마다 빛이 뻗는다
      add(0, 950, (g, t) => {
        const n = G().node(fx.node), r = 210 * out(t);
        for (const d of [0, 0.18, 0.36]) if (t > d) ring(g, n, 230 * out(clamp((t - d) / (1 - d))), 3, `rgba(${GOLD},${0.8 * (1 - t)})`);
        g.save(); g.translate(n.x, n.y); g.scale(n.s, n.s * 0.6); const a = t * 8;
        for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, a - i * 0.06 - 0.06, a - i * 0.06); g.closePath(); g.fillStyle = `rgba(${GOLD},${0.3 * (1 - i / 14) * (1 - t)})`; g.fill(); }
        g.restore();
      });
      G().ways(fx.node).forEach((k, i) => run(k, fx.node, 260 + i * 45, 480, GOLD));
    }
    if (fx.made) run(fx.made, fx.from, 0, 520, FIRE, true);
    if (fx.hit?.blocked) { // 방어: 육각 방벽이 길을 따라 선다
      const k = fx.hit.k, hex = (g, p, r) => { g.beginPath(); for (let i = 0; i < 7; i++) g[i ? 'lineTo' : 'moveTo'](p.x + r * Math.cos(i * Math.PI / 3), p.y + r * Math.sin(i * Math.PI / 3)); };
      add(0, 1250, (g, t) => {
        const a = G().arc(k), fade = t > 0.6 ? 1 - (t - 0.6) / 0.4 : 1;
        trace(g, a, 0, 1, 20 * fade, `rgba(${GREEN},${0.22 * fade})`); trace(g, a, 0, 1, 4, `rgba(${GREEN},${fade})`);
        for (let i = 0; i < 7; i++) { const u = clamp(t * 4 - Math.abs(i - 3) * 0.28); if (!u) continue; const p = on(a, (i + 0.5) / 7); hex(g, p, 17 * (2 - out(u))); g.fillStyle = `rgba(${GREEN},${0.25 * u * fade})`; g.fill(); g.lineWidth = 2; g.strokeStyle = `rgba(${WHITE},${0.9 * u * fade})`; g.stroke(); }
      });
      const p = on(G().arc(k), 0.5); burst(p, 18, GREEN, 150);
    } else if (fx.hit) { // 차단: 번개가 내리꽂히고 길이 두 동강 나 떨어진다
      const k = fx.hit.k, at = 160, bolt = Array.from({ length: 9 }, (_, i) => (i === 8 ? 0 : rand(-34, 34)));
      add(at, 420, (g, t) => {
        const p = on(G().arc(k), 0.5);
        for (const [w, c] of [[14, `rgba(${RED},${0.4 * (1 - t)})`], [4, `rgba(${WHITE},${1 - t})`]]) { g.beginPath(); bolt.forEach((d, i) => g[i ? 'lineTo' : 'moveTo'](p.x + 70 * (1 - i / 8) + d, p.y * i / 8 - 320 * (1 - i / 8))); g.lineWidth = w; g.strokeStyle = c; g.stroke(); }
        glow(g, p.x, p.y, 190 * (1 - t * 0.4), RED, 1 - t);
      });
      const snap = once(() => burst(on(G().arc(k), 0.5), 54, RED, 360, 90));
      add(at + 60, 1100, (g, t) => {
        snap();
        const arc = G().arc(k), fall = 190 * t * t, m = on(arc, 0.5), c = `rgba(${RED},${1 - t})`;
        for (const [e, near, side] of [[on(arc, 0), on(arc, 0.25), Math.sign(on(arc, 0).x - m.x) || -1], [on(arc, 1), on(arc, 0.75), Math.sign(on(arc, 1).x - m.x) || 1]]) { const tip = { x: m.x + side * (16 + 34 * t), y: m.y + fall }, bend = { x: near.x, y: near.y + fall * 0.5 }; trace(g, [e, bend, tip], 0, 1, 6 * (1 - t) + 1, c); if (t < 0.5) glow(g, tip.x, tip.y, 24, RED, 1 - 2 * t); }
      });
    }
    const way = fx.route || (Array.isArray(fx.end) && fx.end.length > 1 && fx.end);
    if (way) { // 목표까지 이어진 순간: 출발부터 차례로 불기둥이 선다
      way.forEach((id, i) => {
        const at = 420 + i * 190;
        if (i) run([way[i - 1], id].sort().join('|'), way[i - 1], at - 190, 260, GOLD);
        const pop = once(() => burst(G().node(id), 16, GOLD, 170, 120));
        add(at, 900, (g, t) => { pop(); const n = G().node(id), h = 330 * out(clamp(t * 2.2)) * n.s, w = 30 * n.s * (1 - t); const f = g.createLinearGradient(0, n.y, 0, n.y - h); f.addColorStop(0, `rgba(${GOLD},${0.75 * (1 - t)})`); f.addColorStop(1, `rgba(${GOLD},0)`); g.fillStyle = f; g.fillRect(n.x - w, n.y - h, 2 * w, h); ring(g, n, 26 + 80 * out(t), 5 * (1 - t), `rgba(${GOLD},${1 - t})`); });
      });
    } else if (fx.end?.length) add(0, 900, (g, t) => { const n = G().node(fx.end[0]); ring(g, n, 560 * out(t), 10 * (1 - t), `rgba(${RED},${0.8 * (1 - t)})`); });

    cancelAnimationFrame(me.id);
    let last = performance.now();
    const c = canvas.current, g = c.getContext('2d');
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
      const [fx0, fy0, fw, fh] = FRAME, s = Math.min(w / fw, h / fh) * dpr;
      g.setTransform(s, 0, 0, s, (c.width - fw * s) / 2 - fx0 * s, (c.height - fh * s) / 2 - fy0 * s);
      g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
      me.acts = me.acts.filter((a) => now < a.at + a.len);
      for (const a of me.acts) if (now >= a.at) a.draw(g, (now - a.at) / a.len);
      me.bits = me.bits.filter((b) => (b.age += dt) < b.life);
      for (const b of me.bits) {
        b.vy += 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * 0.035, b.y - b.vy * 0.035); g.lineWidth = b.w; g.strokeStyle = `rgba(${b.rgb},${1 - b.age / b.life})`; g.stroke();
      }
      if (me.acts.length || me.bits.length) me.id = requestAnimationFrame(frame);
      else g.clearRect(-1000, -1000, 4000, 4000);
    };
    me.id = requestAnimationFrame(frame);
  }, [fx?.id]);
  useEffect(() => () => cancelAnimationFrame(live.current.id), []);

  return <canvas ref={canvas} className="spark" aria-hidden="true" />;
}
