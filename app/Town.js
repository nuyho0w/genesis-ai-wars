import town from '../lib/district.json';

const [x, y, width, height] = town.view;
const art = (name) => `/district/${name}.webp`;

// 아침 전화 화면의 배경. Blender로 만든 동네(scripts/district.py)에 건물 열네 채의 불을 모두 켠다.
export default function Town(svg) {
  return (
    <svg viewBox="-60 -190 1120 800" preserveAspectRatio="xMidYMid slice" {...svg}>
      <image href={art('base')} x={x} y={y} width={width} height={height} />
      {town.lots.map(({ lit: [a, b, w, h] }, i) => <image key={i} className="lamp" href={art(`lit${i}`)} x={a} y={b} width={w} height={h} style={{ '--n': i }} />)}
    </svg>
  );
}
