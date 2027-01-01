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
      {!fill && <defs><linearGradient id="side"><stop offset="0" stopColor="#000" /><stop offset=".1" stopColor="#fff" /><stop offset=".9" stopColor="#fff" /><stop offset="1" stopColor="#000" /></linearGradient><linearGradient id="cap" x2="0" y2="1"><stop offset="0" /><stop offset=".09" stopOpacity="0" /><stop offset=".93" stopOpacity="0" /><stop offset="1" /></linearGradient><mask id="rim"><rect x={x} y={y} width={width} height={height} fill="url(#side)" /><rect x={x} y={y} width={width} height={height} fill="url(#cap)" /></mask></defs>}
      <image mask={fill ? undefined : 'url(#rim)'} href={art('base')} x={x} y={y} width={width} height={height} />
      {ruins.map((i) => { const [a, b, w, h] = LOTS[i].ruin; return <image key={i} href={art(`ruin${i}`)} x={a} y={b} width={w} height={h} />; })}
      {town.pairs.filter((p) => p.of.every((i) => ruins.includes(i))).map(({ of, box: [a, b, w, h] }) => <image key={of} href={art(`pair${of.join('-')}`)} x={a} y={b} width={w} height={h} />)}
      {lit.map((i) => { const [a, b, w, h] = LOTS[i].lit; return <image key={i} className="lamp" href={art(`lit${i}`)} x={a} y={b} width={w} height={h} style={{ '--n': i }} />; })}
      {children}
    </svg>
  );
}
