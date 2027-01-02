'use client';
import { useRef } from 'react';
import { place } from '../lib/view.mjs';
import Spark from './Spark';
import Light from './Light';
import Town, { FRAME, LOTS } from './Town';
import town from '../lib/district.json';
import { flight, lens, project } from '../lib/scene.mjs';

// 긴 이름은 자르지 않고 여러 줄로 나눈다.
const size = (t) => [...t].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : 0.55), 0); // 라틴 글자는 한글의 절반쯤
const wrap = (name, max = 9) => name.split(' ').reduce((lines, word) => {
  const last = lines[lines.length - 1];
  if (last && size(`${last} ${word}`) <= max) lines[lines.length - 1] = `${last} ${word}`;
  else for (let i = 0, step = size(word) > max ? max : word.length; i < word.length; i += step) lines.push(word.slice(i, i + step));
  return lines;
}, []);
const width = (t) => [...t].reduce((w, c) => w + (c.charCodeAt(0) > 255 ? 15 : 9), 6);
const eye = lens(town), STEPS = 24;
// 옥상 안테나에서 안테나로 늘어진 줄. at은 3차원 자리, d는 화면에 그릴 길이다
const beam = (a, b) => {
  const at = flight(a.lot.top, b.lot.top), p = Array.from({ length: STEPS + 1 }, (_, i) => project(eye, at(i / STEPS)));
  return { at, p, d: p.map(({ x, y }, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(''), on: (t) => project(eye, at(t)), long: p.reduce((n, q, i) => (i ? n + Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0), 0) };
};
const TINT = { route: [5, 3.4, 1.1], open: [2.6, 2.7, 2.5], risk: [6.5, 1.1, 0.5] };
const OWNED = ['route', 'open', 'risk'];

export default function Board({ nodes, edges, threat, fx, focus, hint, onSelect, onAct }) {
  const geo = useRef(null);
  // 답에 많이 나온 순서대로 자리를 준다. 앞 번호일수록 높은 건물이다.
  const list = nodes.slice(0, LOTS.length).map((v, i) => ({ ...v, i, lot: LOTS[i] }));
  const at = Object.fromEntries(list.map((v) => [v.id, v]));
  const wire = (k) => beam(...k.split('|').map((id) => at[id]));
  geo.current = {
    arc: (k) => wire(k).p, node: (id) => ({ x: at[id].lot.foot[0], y: at[id].lot.foot[1] - at[id].lot.w * 0.2, s: at[id].lot.w / 62 }),
    ways: (id) => edges.filter((e) => e.a === id || e.b === id).map((e) => e.k),
  };
  const thick = Math.max(1, ...edges.map((e) => e.answers)); // 함께 나온 답이 많을수록 굵은 길
  const lines = edges.map((e) => ({ ...e, owned: OWNED.includes(e.kind), ...wire(e.k) })).sort((a, b) => a.owned - b.owned);
  // 답의 수는 번호판이나 다른 수를 가리지 않는 자리를 찾아 선 위에 적는다
  const taken = list.map((v) => ({ x: v.lot.foot[0] - 17, y: v.lot.foot[1] - 20, w: 34, h: 32 }));
  const sel = list.find((v) => v.sel)?.id;
  const counted = lines.filter((e) => e.answers && e.owned && e.kind !== 'risk').map((e) => {
    const spots = [0.5, 0.4, 0.6, 0.3, 0.7].map(e.on);
    const p = spots.find((s) => !taken.some((b) => s.x + 20 > b.x && s.x - 20 < b.x + b.w && s.y + 17 > b.y && s.y - 17 < b.y + b.h)) || spots[0];
    taken.push({ x: p.x - 20, y: p.y - 17, w: 40, h: 34 });
    return { ...e, ...p };
  });

  // 고른 건물에서 이을 수 있는 곳의 옥상에 누름판을 세운다. 목표 깃발이 있으면 그 아래에 둔다
  const pushes = lines.filter((e) => e.act).map((e) => { const v = at[e.a === sel ? e.b : e.a]; return { ...e, x: v.lot.roof[0], y: v.lot.roof[1] + (v.tag ? 12 : -14) }; });

  // 이름표는 번호판, 깃발, 답의 수와 겹치지 않는 자리에만 둔다
  const near = new Set(edges.filter((e) => e.hot).flatMap((e) => [e.a, e.b]));
  const rank = (v) => (v.sel ? 0 : v.id === hint || v.id === focus ? 1 : v.role === 'start' || v.role === 'goal' ? 2 : v.role ? 3 : near.has(v.id) ? 4 : 5);
  const names = place([...list].sort((a, b) => rank(a) - rank(b)).map((v) => {
    const text = wrap(v.name), [x, y] = v.lot.foot;
    return { id: v.id, x, below: y + 14, above: y - 22, side: v.lot.w * 0.5 + 6, w: Math.max(...text.map(width)), h: text.length * 17 + 2 };
  }), taken);

  // 움직이는 빛. 이은 선에는 신호가 달리고, 고른 건물에는 조명이 내려오고, 일이 벌어진 자리는 번쩍인다
  const stage = useRef({}), flashes = useRef({ id: 0, list: [] });
  stage.current = { lines: lines.filter((e) => e.owned), spot: at[hint || focus || sel], threat };
  const lights = useRef((t) => {
    const { lines: own, spot, threat: aim } = stage.current, out = [], { list: hot } = flashes.current;
    flashes.current.list = hot.filter((f) => t - f.t < f.life);
    for (const f of flashes.current.list) { const k = Math.max(0, 1 - Math.max(0, t - f.t) / f.life); if (t >= f.t) out.push({ at: f.at, rgb: f.rgb.map((v) => v * k * k * 5), reach: 9 }); }
    if (spot) { const [x, y, z] = spot.lot.top; out.push({ at: [x * 0.9, y * 0.9 - 1.6, Math.min(z + 0.6, 5)], rgb: [3.4, 3.6, 3.9], reach: 7.5 }); }
    for (const e of own) {
      const dim = own.length > 4 ? 0.8 : 1;
      if (aim?.k === e.k) { const p = e.at(0.5), b = 0.55 + 0.45 * Math.sin(t * 9); out.push({ at: [p[0], p[1], p[2] * 0.7], rgb: TINT.risk.map((v) => v * b), reach: 8 }); continue; }
      for (const shift of own.length > 5 ? [0] : [0, 0.5]) { const u = (t * 0.28 + shift) % 1, p = e.at(u), b = Math.min(1, u * 8, (1 - u) * 8) * dim; out.push({ at: [p[0], p[1], p[2] * 0.75 + 0.3], rgb: (TINT[e.kind] || TINT.open).map((v) => v * b), reach: 6.5 }); }
    }
    return out;
  });
  if (fx && fx.id !== flashes.current.id) {
    const now = performance.now() / 1000, put = (p, rgb, wait = 0, life = 1.1) => flashes.current.list.push({ at: p, rgb, t: now + wait, life }), over = (id) => at[id] && at[id].lot.top;
    flashes.current.id = fx.id;
    if (fx.node) put(over(fx.node), [3, 2.2, 1]);
    if (fx.made) put(wire(fx.made).at(fx.made.startsWith(`${fx.from}|`) ? 0.95 : 0.05), [4, 1.9, 0.6], 0.42);
    if (fx.hit) put(wire(fx.hit.k).at(0.5), fx.hit.blocked ? [1, 3.4, 1.6] : [6, 0.9, 0.4], fx.hit.blocked ? 0 : 0.2, 1.4);
    (fx.route || (Array.isArray(fx.end) ? fx.end : [])).forEach((id, i) => put(over(id), [4, 2.8, 1], 0.42 + i * 0.19, 1.2));
  }

  return (
    <div className="view" style={focus && at[focus] ? { transform: 'scale(1.7)', transformOrigin: `${(at[focus].lot.foot[0] - 10) / 9.8}% ${(at[focus].lot.foot[1] + 50) / 7.8}%` } : undefined}>
      <Town lit={list.filter((v) => v.lit && !v.out).map((v) => v.i)} ruins={list.filter((v) => v.out).map((v) => v.i)} aria-hidden="true" />
      <Light lights={lights.current} />
      <svg className="over" viewBox={FRAME.join(' ')} role="group" aria-label="밤 동네 지도">
        {lines.map((e) => (
          <g key={e.k} className={`link ${e.kind}${e.hot ? ' hot' : ''}${e.aim ? ' aim' : ''}${e.safe ? ' safe' : ''}`} style={{ '--t': (1.4 + (e.owned ? 3.6 : 1.6) * Math.sqrt(e.answers / thick)).toFixed(1) }}>
            {e.owned && <path className="shade" d={e.d} />}
            <path className="edge" d={e.d} />
            {/* 이은 줄에는 전구가 달린다. 함께 나온 답이 많을수록 굵은 전구다 */}
            {e.owned && Array.from({ length: Math.max(3, Math.round(e.long / 21)) }, (_, i, all = Math.max(3, Math.round(e.long / 21))) => { const p = e.on((i + 0.5) / all); return <g key={i} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}><g className="bulb" style={{ '--i': i }}><circle className="halo" r="9" cy="5" /><path d="M-1.8 -1h3.6v4h-3.6z" /><circle className="lamp-on" r="3.6" cy="5" /></g></g>; })}
            {(e.hot || e.aim) && !e.owned && Array.from({ length: Math.max(3, Math.round(e.long / 24)) }, (_, i, all = Math.max(3, Math.round(e.long / 24))) => { // 갈 수 있는 쪽을 가리키는 화살표
              const t = (i + 0.5) / all, back = e.k.endsWith(`|${sel}`), u = back ? 1 - t : t, p = e.on(u), q = e.on(u + (back ? -0.02 : 0.02));
              return <path key={i} className="chev" d="M-4.5 -5.5L3.5 0L-4.5 5.5" transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${(Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI).toFixed(0)})`} style={{ '--i': i }} />;
            })}
          </g>
        ))}
        {[...list].sort((a, b) => a.lot.foot[1] - b.lot.foot[1]).map((v) => {
          const [x, y] = v.lot.foot, w = v.lot.w, top = v.out ? y - w * 1.1 : v.lot.roof[1], lean = v.lot.roof[0], x0 = Math.min(x, lean) - w * 0.66, x1 = Math.max(x, lean) + w * 0.66, y1 = y - w * 0.12;
          const mark = v.id === focus || v.id === hint;
          return (
            <g key={v.id} className={['node', v.role, v.out && 'out', v.sel && 'sel', v.scanned && 'scanned', v.lit && 'lit', v.room && !v.lit && 'cut'].filter(Boolean).join(' ')} role="button" tabIndex={0} aria-pressed={v.sel} aria-label={`${v.no}번 ${v.name} ${v.tag || ''}`}
              onClick={() => onSelect(v.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(v.id); } }}>
              <rect className="hit" x={x0} y={top - 12} width={x1 - x0} height={y - top + 30} />
              {/* 조준 꺾쇠 */}
              <path className={`lock${mark ? ' focus' : ''}`} d={`M${x0} ${top + 14}v-14h14M${x1 - 14} ${top}h14v14M${x1} ${y1 - 14}v14h-14M${x0 + 14} ${y1}h-14v-14`} />
              {/* 건물 번호판 */}
              <rect className="plate" x={x - 14} y={y - 13} width="28" height="25" rx="4" />
              <text className="no" x={x} y={y + 5}>{v.no}</text>
              {v.tag && !v.out && <g className="flag" transform={`translate(${lean} ${top - 20})`}>{v.room ? <><rect x={-v.room * 4.5 - 3} y="-7" width={v.room * 9 + 5} height="13" rx="2" />{Array.from({ length: v.room }, (_, i) => <rect key={i} className={`cell${i < v.cells ? ' on' : ''}`} x={i * 9 - v.room * 4.5} y="-4" width="8" height="7" />)}</> : <><rect x="-23" y="-13" width="46" height="21" rx="3" /><text y="3">{v.tag}</text></>}</g>}
            </g>
          );
        })}
        <g className="names">{Object.entries(names).map(([id, p]) => <text key={id} className={`name ${at[id].role}${at[id].out ? ' out' : ''}`} onClick={() => onSelect(id)}>{wrap(at[id].name).map((line, i) => <tspan key={i} x={p.x} y={p.y + 14 + i * 17}>{line}</tspan>)}</text>)}</g>
        {/* 누름판: 큰 수는 길의 세기, 아래 불은 드는 자원. 지도에서 바로 잇는다 */}
        <g className="counts">{counted.map(({ k, aim, answers, x, y }) => <g key={k} className={aim ? 'aim' : ''} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}><rect x="-13" y="-10" width="26" height="20" /><text y="5">{answers}</text></g>)}
          {pushes.map(({ k, aim, answers, act, kind, x, y }) => <g key={k} className={`push ${kind}${aim ? ' aim' : ''}${act.can ? '' : ' off'}`} transform={`translate(${x} ${y})`} onClick={() => act.can && onAct(act.type, k)}>
            <title>{`${act.name}, 자원 ${act.cost}`}</title><path d="M-19 -9l7 -7h24l7 7v18l-7 7h-24l-7 -7z" /><text y="2">{answers || '우회'}</text>{Array.from({ length: act.cost }, (_, i) => <rect key={i} x={i * 8 - act.cost * 4 + 1} y="7" width="6" height="5" />)}</g>)}</g>
        {threat && (() => { const p = wire(threat.k).on(0.5); return <g className="warn" transform={`translate(${p.x} ${p.y - 2})`}><path d="M0 -22L21 15H-21Z" /><text y="9">{threat.count}</text></g>; })()}
      </svg>
      <Spark fx={fx} geo={geo} />
    </div>
  );
}
