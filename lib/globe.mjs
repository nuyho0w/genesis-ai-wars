// 지구본의 회전 계산. 셰이더와 같은 순서(yaw 다음 pitch)를 쓴다.

// 구 위에 n개를 고르게 놓는다. 위아래 끝은 피해 눌리기 쉽게 한다.
export const beacons = (n) => Array.from({ length: n }, (_, i) => {
  const y = (1 - ((i + 0.5) / n) * 2) * 0.72, r = Math.sqrt(1 - y * y), a = i * 2.39996;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});

export function turn([x, y, z], yaw, pitch) {
  const x1 = x * Math.cos(yaw) + z * Math.sin(yaw), z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);
  return [x1, y * Math.cos(pitch) - z1 * Math.sin(pitch), y * Math.sin(pitch) + z1 * Math.cos(pitch)];
}

// 점 p가 정면에 오는 각도. from에서 가까운 방향으로 돈다.
export function facing([x, y, z], from = 0) {
  const yaw = -Math.atan2(x, z);
  return { yaw: yaw + Math.round((from - yaw) / (Math.PI * 2)) * Math.PI * 2, pitch: Math.atan2(y, Math.hypot(x, z)) };
}

// turn의 반대: 화면에서 본 점을 지구 좌표로 되돌린다.
export function unturn([x, y, z], yaw, pitch) {
  const y0 = y * Math.cos(pitch) + z * Math.sin(pitch), z1 = -y * Math.sin(pitch) + z * Math.cos(pitch);
  return [x * Math.cos(yaw) - z1 * Math.sin(yaw), y0, x * Math.sin(yaw) + z1 * Math.cos(yaw)];
}

// 정면에서 본 업체 배치. 앞의 k곳(대표 길)은 지그재그, 나머지 자리는 이미 놓인 곳에서 가장 먼 곳에 만들고
// 각 업체는 자기가 이어지는 곳(parent)에서 가까운 자리를 가져간다.
export function spread(n, k, parent = []) {
  const far = (p, list) => Math.min(...list.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])));
  const cells = [];
  for (let x = -0.84; x <= 0.85; x += 0.04) for (let y = -0.84; y <= 0.85; y += 0.04) if (Math.hypot(x, y) <= 0.84) cells.push([x, y]);
  const out = Array.from({ length: Math.min(n, k) }, (_, i) => [k > 1 ? -0.56 + (1.12 * i) / (k - 1) : 0, [0.16, -0.24, 0.28, -0.1][i % 4]]);
  const free = [];
  while (out.length + free.length < n) {
    const taken = [...out, ...free];
    free.push(taken.length ? cells.reduce((best, c) => (far(c, taken) > far(best, taken) ? c : best)) : [0, 0]);
  }
  while (out.length < n) {
    const a = out[parent[out.length] ?? 0] || [0, 0];
    out.push(...free.splice(free.findIndex((p) => far(p, [a]) === Math.min(...free.map((q) => far(q, [a])))), 1));
  }
  return out.map(([x, y]) => [x, y, Math.sqrt(1 - x * x - y * y)]);
}
