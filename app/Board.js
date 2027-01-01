'use client';
import { useEffect, useRef, useState } from 'react';
import { place, project } from '../lib/view.mjs';

const PITCH = 0.66;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// 긴 이름은 자르지 않고 여러 줄로 나눈다.
const wrap = (name, max = 9) => name.split(' ').reduce((lines, word) => {
  const last = lines[lines.length - 1];
  if (last && `${last} ${word}`.length <= max) lines[lines.length - 1] = `${last} ${word}`;
  else for (let i = 0; i < word.length; i += max) lines.push(word.slice(i, i + max));
  return lines;
}, []);

export default function Board({ nodes, edges, threat, fx, live, focus, hint, onSelect }) {
  const [cam, setCam] = useState({ yaw: 0, pitch: PITCH });
  const [ready, setReady] = useState(false); // 좌표는 브라우저에서만 계산해 서버 렌더와 어긋나지 않게 한다
  const drag = useRef(null);
  useEffect(() => setReady(true), []);

  useEffect(() => { // 작전 개시: 위에서 내려다보다 테이블로 내려앉는다
    if (!live || still()) return;
    let id, from;
    const step = (now) => {
      from ??= now;
      const t = Math.min(1, (now - from) / 1600), e = 1 - (1 - t) ** 3;
      setCam({ yaw: -1.4 * (1 - e), pitch: 1.45 - (1.45 - PITCH) * e });
      if (t < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [live]);

  useEffect(() => { // 브리핑 중에는 말하는 거점이 앞에 오도록 테이블을 돌린다
    const i = nodes.findIndex((v) => v.id === focus);
    if (i < 0) return;
    const target = Math.PI / 2 - ((i / nodes.length) * 2 * Math.PI - Math.PI / 2);
    let id, from, begin;
    const step = (now) => {
      from ??= now;
      const t = still() ? 1 : Math.min(1, (now - from) / 900), e = 1 - (1 - t) ** 3;
      setCam((c) => {
        begin ??= c.yaw;
        const d = Math.atan2(Math.sin(target - begin), Math.cos(target - begin)); // 가까운 방향으로
        return { pitch: PITCH, yaw: begin + d * e };
      });
      if (t < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [focus]);

  const turn = (d) => setCam((c) => ({ ...c, yaw: c.yaw + d }));
  const pt = (x, y, z) => project(x, y, z, cam.yaw, cam.pitch);
  const xy = (p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  const circle = (r, y = 0, cx = 0, cz = 0, sides = 48) => Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * 2 * Math.PI;
    return xy(pt(cx + r * Math.cos(a), y, cz + r * Math.sin(a)));
  }).join(' ');

  const n = nodes.length;
  const width = (t) => [...t].reduce((w, c) => w + (c.charCodeAt(0) > 255 ? 14 : 8.5), 6);
  const at = Object.fromEntries(nodes.map((v, i) => {
    const t = (i / n) * 2 * Math.PI - Math.PI / 2;
    return [v.id, { ...v, x: Math.cos(t), z: Math.sin(t), h: v.out ? 0.02 : v.role === 'goal' || v.role === 'start' ? 0.16 : 0.08 }];
  }));
  const arc = (a, b, lift) => {
    const p = at[a], q = at[b];
    const from = pt(p.x, p.h, p.z), to = pt(q.x, q.h, q.z), mid = pt((p.x + q.x) / 2, lift, (p.z + q.z) / 2);
    return { d: `M${xy(from)} Q${xy(mid)} ${xy(to)}`, x: (from.x + 2 * mid.x + to.x) / 4, y: (from.y + 2 * mid.y + to.y) / 4 };
  };
  const mid = (k) => arc(...k.split('|'), 0.3);
  const above = (k) => arc(...k.split('|'), 0.6); // 조준 표시는 거점을 가리지 않게 띄운다

  const R = 0.082;
  const most = Math.max(...nodes.map((v) => v.answers || 1));
  // 거점마다 답에 나온 수만큼 높은 건물을 세운다. 그림 폭은 268, 아래는 잘라 쓴다 (scripts/city.py)
  const house = (v, top) => { const w = R * 370 * top.s * 1.34, tall = 268 * (1.35 + 1.5 * Math.sqrt((v.answers || 0) / most)); return { w, tall, h: (w * tall) / 268, x: top.x - w * 0.42, y: top.y - R * 60 * top.s }; };
  const near = new Set(edges.filter((e) => e.hot).flatMap((e) => [e.a, e.b]));
  const rank = (v) => (v.sel ? 0 : v.id === hint || v.id === focus ? 1 : v.role === 'start' || v.role === 'goal' ? 2 : v.role ? 3 : near.has(v.id) ? 4 : 5);
  const caps = [], wanted = [];
  for (const v of Object.values(at).sort((a, b) => rank(a) - rank(b))) {
    const top = pt(v.x, v.h, v.z), base = pt(v.x, 0, v.z), r = R * 370 * top.s;
    const roof = v.out ? top.y - r : house(v, top).y - house(v, top).h;
    caps.push({ x: top.x - r, y: roof, w: 2 * r, h: base.y - roof + r * 0.6 });
    if (v.tag) caps.push({ x: top.x - 26, y: roof - 20, w: 52, h: 18 });
    const lines = wrap(v.name);
    wanted.push({ id: v.id, x: base.x, below: base.y + 17 * base.s, above: roof - (v.tag ? 22 : 2), side: r + 4, w: Math.max(...lines.map(width)), h: lines.length * 16 + 2, lines });
  }
  const names = place(wanted, caps);
  const lines = Object.fromEntries(wanted.map((w) => [w.id, w.lines]));

  if (!ready) return <svg viewBox="0 0 1000 700" />;
  return (
    <svg viewBox="0 0 1000 700" aria-label="작전 지도. 끌거나 화살표 키로 돌릴 수 있습니다." tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft') turn(-0.2); if (e.key === 'ArrowRight') turn(0.2); }}
      onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch, moved: false }; }}
      onPointerMove={(e) => {
        const g = drag.current;
        if (!g || !e.buttons) return;
        const dx = e.clientX - g.x, dy = e.clientY - g.y;
        if (!g.moved && Math.abs(dx) < 6) return;
        if (!g.moved) { g.moved = true; e.currentTarget.setPointerCapture(e.pointerId); }
        setCam({ yaw: g.yaw + dx * 0.006, pitch: Math.min(1.25, Math.max(0.45, g.pitch + dy * 0.004)) });
      }}
      onClickCapture={(e) => { if (drag.current?.moved) e.stopPropagation(); drag.current = null; }}>
      <defs>
        <radialGradient id="floor"><stop offset="0" stopColor="#24382f" /><stop offset="1" stopColor="#101813" /></radialGradient>
        {[['beam-start', '#7fbf6a'], ['beam-goal', '#e8692c']].map(([id, color]) => <linearGradient key={id} id={id} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={color} stopOpacity=".6" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient>)}
      </defs>
      <polygon className="side" points={circle(1.2, -0.09)} />
      <polygon className="table" points={circle(1.2)} />
      <g className="grid">{[-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].map((v) => {
        const w = Math.sqrt(1.44 - v * v);
        return <path key={v} d={`M${xy(pt(v, 0, -w))} L${xy(pt(v, 0, w))} M${xy(pt(-w, 0, v))} L${xy(pt(w, 0, v))}`} />;
      })}</g>
      <g className="rings">{[0.35, 0.68, 1].map((r) => <polygon key={r} points={circle(r)} />)}</g>

      {edges.map((e) => {
        const g = arc(e.a, e.b, e.kind === 'route' ? 0.34 : 0.24);
        const flows = e.kind === 'route' || e.kind === 'open';
        return (
          <g key={`${e.k}${e.kind}`} className={`link ${e.kind}${e.hot ? ' hot' : ''}`}>
            {flows && <path className="shadow" d={arc(e.a, e.b, 0).d} />}
            <path className={`edge ${e.kind}${e.hot ? ' hot' : ''}`} d={g.d} pathLength={flows || e.kind === 'found' ? 1 : undefined} />
            {flows && <circle className="packet" r="4.5"><animateMotion dur="1.6s" repeatCount="indefinite" path={g.d} /></circle>}
          </g>
        );
      })}

      {Object.values(at).sort((a, b) => pt(a.x, 0, a.z).depth - pt(b.x, 0, b.z).depth).map((v) => {
        const r = R, base = pt(v.x, 0, v.z), top = pt(v.x, v.h, v.z), b = house(v, top), roof = v.out ? top.y - r * 370 * top.s : b.y - b.h;
        const corner = (i, y) => pt(v.x + r * Math.cos(i * Math.PI / 3 - cam.yaw), y, v.z + r * Math.sin(i * Math.PI / 3 - cam.yaw));
        const cls = ['node', v.role, v.out && 'out', v.sel && 'sel', v.scanned && 'scanned'].filter(Boolean).join(' ');
        return (
          <g key={v.id} className={cls} role="button" tabIndex={0} aria-pressed={v.sel} aria-label={`${v.no}번 ${v.name} ${v.tag || ''}`}
            onClick={() => onSelect(v.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(v.id); } }}>
            <polygon className="drop" points={circle(r * 1.5, 0, v.x, v.z, 16)} />
            {(v.id === focus || v.id === hint) && <polygon className="focus" points={circle(r * 2.2, 0, v.x, v.z, 24)} />}
            {(v.role === 'goal' || v.role === 'start') && <rect className="beam" x={top.x - 17 * top.s} y={top.y - 120 * top.s} width={34 * top.s} height={120 * top.s} fill={`url(#beam-${v.role})`} />}
            {/* 보는 쪽을 향한 옆면만 그린다 (화면 기준 0,1,2번 면) */}
            {[0, 1, 2].map((i) => <polygon key={i} className={`wall w${i}`} points={[corner(i, v.h), corner(i + 1, v.h), corner(i + 1, 0), corner(i, 0)].map(xy).join(' ')} />)}
            <polygon className="cap" points={[0, 1, 2, 3, 4, 5].map((i) => xy(corner(i, v.h))).join(' ')} />
            {v.out ? <image className="ruins" href={`/city/r${v.no % 2}.webp`} x={top.x - b.w * 0.95} y={top.y - b.w * 0.62} width={b.w * 1.9} height={b.w * 0.8} />
              : <svg className="house" x={b.x} y={roof} width={b.w} height={b.h} viewBox={`0 0 268 ${b.tall}`} preserveAspectRatio="xMidYMin slice"><image href={`/city/b${(v.no * 3) % 5}.webp`} width="268" height="1480" /></svg>}
            <text className="no" x={top.x} y={top.y + r * 370 * top.s * 0.52}>{v.no}</text>
            {v.tag && <text className="tag" x={top.x} y={roof - 8}>{v.tag}</text>}
          </g>
        );
      })}

      {/* 이름표는 거점 위에 한 번에 그려 서로 가리지 않게 한다 */}
      <g className="names">{Object.entries(names).map(([id, p]) => (
        <text key={id} className={`name ${at[id].role}`} onClick={() => onSelect(id)}>{lines[id].map((line, i) => <tspan key={i} x={p.x} y={p.y + 13 + i * 16}>{line}</tspan>)}</text>
      ))}</g>

      {threat && (() => {
        const p = above(threat.k), foot = mid(threat.k);
        return (
          <g className={`reticle${threat.guarded ? ' safe' : ''}`}>
            <path className="tether" d={`M${p.x} ${p.y}L${foot.x} ${foot.y}`} />
            <g transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}>
            <g className="spin"><circle r="18" /><path d="M-26 0H-13M13 0H26M0 -26V-13M0 13V26" /></g>
            <text y="6">{threat.count}</text>
            </g>
          </g>
        );
      })()}

      {fx && (
        <g key={fx.id} className="fx">
          {fx.node && at[fx.node] && [0, 1, 2].map((i) => {
            const p = pt(at[fx.node].x, 0, at[fx.node].z);
            return <ellipse key={i} className="scanwave" style={{ animationDelay: `${i * 0.18}s` }} cx={p.x} cy={p.y} rx={40 * p.s} ry={24 * p.s} />;
          })}
          {fx.made && (() => { const p = mid(fx.made); return <circle className="spark" cx={p.x} cy={p.y} r="12" />; })()}
          {fx.hit && (() => {
            const p = mid(fx.hit.k);
            return fx.hit.blocked
              ? [0, 1].map((i) => <circle key={i} className="shield" style={{ animationDelay: `${i * 0.2}s` }} cx={p.x} cy={p.y} r="30" />)
              : <>
                <path className="strike" pathLength="1" d={`M${p.x + 90},-20 L${p.x + 20},${p.y * 0.45} L${p.x + 48},${p.y * 0.55} L${p.x},${p.y}`} />
                <circle className="boom" cx={p.x} cy={p.y} r="14" />
                {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <path key={i} className="shard" d={`M${p.x} ${p.y}l${Math.cos(i * 0.785) * 46} ${Math.sin(i * 0.785) * 46}`} pathLength="1" />)}
              </>;
          })()}
        </g>
      )}
    </svg>
  );
}
