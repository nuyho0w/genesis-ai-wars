// 작전판 그림을 그린 카메라(scripts/district.py)로 3차원 자리와 화면 좌표를 오간다.
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const lens = ({ view: [x, y, w, h], cam }) => ({ x, y, w, h, ...cam, f: [0, Math.cos(cam.pitch), -Math.sin(cam.pitch)], u: [0, Math.sin(cam.pitch), Math.cos(cam.pitch)] });
export function project(l, p) {
  const d = p.map((v, i) => v - l.at[i]), z = dot(d, l.f);
  return { x: l.x + l.w * (0.5 + d[0] / z / l.tan / 2), y: l.y + l.h * (0.5 - (dot(d, l.u) / z / l.tan / 2) * (l.w / l.h)) };
}
// 화면의 한 점을 높이 z의 평면에 떨어뜨린 자리
export function ground(l, { x, y }, z = 0) {
  const a = (2 * (x - l.x) / l.w - 1) * l.tan, b = (1 - 2 * (y - l.y) / l.h) * l.tan * (l.h / l.w);
  const ray = [a, l.f[1] + l.u[1] * b, l.f[2] + l.u[2] * b], t = (z - l.at[2]) / ray[2];
  return l.at.map((v, i) => v + ray[i] * t);
}
// 옥상에서 옥상으로 솟았다 내려앉는 신호 선. 멀수록 높이 솟는다
export const flight = (a, b) => {
  const rise = 0.2 + 0.07 * Math.hypot(a[0] - b[0], a[1] - b[1]);
  return (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + rise * 4 * t * (1 - t)];
};
