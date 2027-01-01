'use client';
import { useRef } from 'react';
import { place } from '../lib/view.mjs';
import Spark from './Spark';
import Town, { LOTS } from './Town';

// 긴 이름은 자르지 않고 여러 줄로 나눈다.
const size = (t) => [...t].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : 0.55), 0); // 라틴 글자는 한글의 절반쯤
const wrap = (name, max = 9) => name.split(' ').reduce((lines, word) => {
  const last = lines[lines.length - 1];
  if (last && size(`${last} ${word}`) <= max) lines[lines.length - 1] = `${last} ${word}`;
  else for (let i = 0, step = size(word) > max ? max : word.length; i < word.length; i += step) lines.push(word.slice(i, i + step));
  return lines;
}, []);
const width = (t) => [...t].reduce((w, c) => w + (c.charCodeAt(0) > 255 ? 15 : 9), 6);
const pt = ([x, y]) => ({ x, y });
// 옥상 기둥에서 기둥으로 늘어지는 전화선
const cable = (a, b) => {
  const p = pt(a.lot.mast), r = pt(b.lot.mast), q = { x: (p.x + r.x) / 2, y: (p.y + r.y) / 2 + 26 + Math.hypot(p.x - r.x, p.y - r.y) * 0.2 };
  return { p: [p, q, r], d: `M${p.x} ${p.y}Q${q.x} ${q.y} ${r.x} ${r.y}`, on: (t) => ({ x: (1 - t) ** 2 * p.x + 2 * t * (1 - t) * q.x + t * t * r.x, y: (1 - t) ** 2 * p.y + 2 * t * (1 - t) * q.y + t * t * r.y }) };
};
const OWNED = ['route', 'open', 'risk'];

export default function Board({ nodes, edges, threat, fx, focus, hint, onSelect }) {
  const geo = useRef(null);
  // 답에 많이 나온 순서대로 자리를 준다. 앞 번호일수록 높은 건물이다.
  const list = nodes.slice(0, LOTS.length).map((v, i) => ({ ...v, i, lot: LOTS[i] }));
  const at = Object.fromEntries(list.map((v) => [v.id, v]));
  const wire = (k) => cable(...k.split('|').map((id) => at[id]));
  geo.current = {
    arc: (k) => wire(k).p, node: (id) => ({ x: at[id].lot.foot[0], y: at[id].lot.foot[1] - at[id].lot.w * 0.2, s: at[id].lot.w / 62 }),
    ways: (id) => edges.filter((e) => e.a === id || e.b === id).map((e) => e.k),
  };
  const thick = Math.max(1, ...edges.map((e) => e.answers)); // 함께 나온 답이 많을수록 굵은 길
  const lines = edges.map((e) => ({ ...e, owned: OWNED.includes(e.kind), ...wire(e.k) })).sort((a, b) => a.owned - b.owned);
  // 답의 수는 번호판이나 다른 수를 가리지 않는 자리를 찾아 선 위에 적는다
  const taken = list.map((v) => ({ x: v.lot.foot[0] - 17, y: v.lot.foot[1] - 20, w: 34, h: 32 }));
  const counted = lines.filter((e) => e.answers && (e.hot || e.aim || e.owned)).map((e) => {
    const spots = [0.5, 0.4, 0.6, 0.3, 0.7].map(e.on);
    const p = spots.find((s) => !taken.some((b) => s.x + 15 > b.x && s.x - 15 < b.x + b.w && s.y + 12 > b.y && s.y - 12 < b.y + b.h)) || spots[0];
    taken.push({ x: p.x - 15, y: p.y - 12, w: 30, h: 24 });
    return { ...e, ...p };
  });

  // 이름표는 번호판, 깃발, 답의 수와 겹치지 않는 자리에만 둔다
  const near = new Set(edges.filter((e) => e.hot).flatMap((e) => [e.a, e.b]));
  const rank = (v) => (v.sel ? 0 : v.id === hint || v.id === focus ? 1 : v.role === 'start' || v.role === 'goal' ? 2 : v.role ? 3 : near.has(v.id) ? 4 : 5);
  const names = place([...list].sort((a, b) => rank(a) - rank(b)).map((v) => {
    const text = wrap(v.name), [x, y] = v.lot.foot;
    return { id: v.id, x, below: y + 14, above: y - 22, side: v.lot.w * 0.5 + 6, w: Math.max(...text.map(width)), h: text.length * 17 + 2 };
  }), taken);

  return (
    <div className="view" style={focus && at[focus] ? { transform: 'scale(1.7)', transformOrigin: `${(at[focus].lot.foot[0] - 10) / 9.8}% ${(at[focus].lot.foot[1] + 50) / 7.8}%` } : undefined}>
      <Town lit={list.filter((v) => v.lit && !v.out).map((v) => v.i)} ruins={list.filter((v) => v.out).map((v) => v.i)} role="group" aria-label="작전 지도">
        {lines.map((e) => (
          <g key={e.k} className={`link ${e.kind}${e.hot ? ' hot' : ''}${e.aim ? ' aim' : ''}${e.safe ? ' safe' : ''}`} style={{ '--t': (1.4 + (e.owned ? 4.6 : 2.6) * Math.sqrt(e.answers / thick)).toFixed(1) }}>
            {e.owned && <path className="shade" d={e.d} />}
            <path className="edge" d={e.d} />
            {e.owned && <path className="flow" d={e.d} pathLength="100" />}
          </g>
        ))}
        {[...list].sort((a, b) => a.lot.foot[1] - b.lot.foot[1]).map((v) => {
          const [x, y] = v.lot.foot, w = v.lot.w, top = v.out ? y - w * 1.1 : v.lot.roof[1];
          return (
            <g key={v.id} className={['node', v.role, v.out && 'out', v.sel && 'sel', v.scanned && 'scanned', v.lit && 'lit'].filter(Boolean).join(' ')} role="button" tabIndex={0} aria-pressed={v.sel} aria-label={`${v.no}번 ${v.name} ${v.tag || ''}`}
              onClick={() => onSelect(v.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(v.id); } }}>
              <rect className="hit" x={Math.min(x, v.lot.roof[0]) - w * 0.6} y={top - 12} width={w * 1.2 + Math.abs(x - v.lot.roof[0])} height={y - top + 30} />
              {(v.id === focus || v.id === hint) && <ellipse className="focus" cx={x} cy={y - w * 0.2} rx={w} ry={w * 0.55} />}
              {/* 건물 번호판 */}
              <path className="plate" d={`M${x - 14} ${y + 9}v-18l14 -9l14 9v18z`} />
              <text className="no" x={x} y={y + 5}>{v.no}</text>
              {v.tag && !v.out && <g className="flag" transform={`translate(${v.out ? x : v.lot.roof[0]} ${top - 20})`}><rect x="-21" y="-13" width="42" height="21" /><path d="M-4 8h8l-4 6z" /><text y="3">{v.tag}</text></g>}
            </g>
          );
        })}
        <g className="names">{Object.entries(names).map(([id, p]) => <text key={id} className={`name ${at[id].role}${at[id].out ? ' out' : ''}`} onClick={() => onSelect(id)}>{wrap(at[id].name).map((line, i) => <tspan key={i} x={p.x} y={p.y + 14 + i * 17}>{line}</tspan>)}</text>)}</g>
        <g className="counts">{counted.map(({ k, aim, answers, x, y }) => <g key={k} className={aim ? 'aim' : ''} transform={`translate(${x} ${y})`}><rect x="-13" y="-10" width="26" height="20" /><text y="5">{answers}</text></g>)}</g>
        {threat && (() => { const p = wire(threat.k).on(0.5); return <g className="warn" transform={`translate(${p.x} ${p.y - 30})`}><path d="M0 -22L21 15H-21Z" /><text y="9">{threat.count}</text></g>; })()}
      </Town>
      <Spark fx={fx} geo={geo} />
    </div>
  );
}
