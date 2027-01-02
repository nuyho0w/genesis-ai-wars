import town from '../lib/district.json';

const [x, y, width, height] = town.view;
const art = (name) => `/district/${name}.webp`;
export const LOTS = town.lots;
// 작전판은 건물 열네 채가 다 들어오는 범위, 배경은 화면을 채우는 범위
export const FRAME = [10, -95, 980, 780];

// Blender로 만든 밤 동네(scripts/district.py). lit은 불을 켤 건물, ruins는 무너진 건물의 자리 번호다.
export default function Town({ lit = [], ruins = [], fill, children, ...svg }) {
  return (
    <svg viewBox={fill ? '-60 -190 1120 800' : FRAME.join(' ')} preserveAspectRatio={`xMidYMid ${fill ? 'slice' : 'meet'}`} {...svg}>
      {!fill && <defs>{[0, 1].map((i) => <linearGradient key={i} id={`cap${i}`} x2={1 - i} y2={i}>{[[0, 0], [0.1, 1], [0.9, 1], [1, 0]].map(([at, v]) => <stop key={at} offset={at} stopColor="#fff" stopOpacity={v} />)}</linearGradient>)}<mask id="side"><rect x={x} y={y} width={width} height={height} fill="url(#cap0)" /></mask><mask id="rim"><rect x={x} y={y} width={width} height={height} fill="url(#cap1)" mask="url(#side)" /></mask></defs>}
      {/* 그림의 가장자리는 밤으로 지운다 */}
      <g mask={fill ? undefined : 'url(#rim)'}>
        <image href={art('base')} x={x} y={y} width={width} height={height} />
      </g>
      {ruins.map((i) => { const [a, b, w, h] = LOTS[i].ruin; return <image key={i} href={art(`ruin${i}`)} x={a} y={b} width={w} height={h} />; })}
      {town.pairs.filter((p) => p.of.every((i) => ruins.includes(i))).map(({ of, box: [a, b, w, h] }) => <image key={of} href={art(`pair${of.join('-')}`)} x={a} y={b} width={w} height={h} />)}
      {lit.map((i) => { const [a, b, w, h] = LOTS[i].lit; return <image key={i} className="lamp" href={art(`lit${i}`)} x={a} y={b} width={w} height={h} style={{ '--n': i }} />; })}
      {children}
    </svg>
  );
}

// 건물 한 채만 오려 본 사진. 같은 동네 그림을 그 건물 자리에서 자른다
export function Shot({ no, lit, out }) {
  const { foot, roof, w, lit: [a, b, c, d], ruin: [e, f, g, h] } = LOTS[no - 1], mid = (foot[0] + roof[0]) / 2, tall = Math.max(foot[1] - roof[1] + 34, w * 1.9);
  return (
    <svg className="shot" viewBox={`${mid - tall * 0.4} ${foot[1] + 14 - tall} ${tall * 0.8} ${tall}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <image href={art('base')} x={x} y={y} width={width} height={height} />
      {out ? <image href={art(`ruin${no - 1}`)} x={e} y={f} width={g} height={h} /> : lit && <image className="lamp" href={art(`lit${no - 1}`)} x={a} y={b} width={c} height={d} />}
    </svg>
  );
}
