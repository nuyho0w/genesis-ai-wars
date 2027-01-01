// 작전 테이블의 원근 투영. x,z는 테이블 위(-1~1), y는 높이. yaw 회전, pitch 내려다보는 각도.
export function project(x, y, z, yaw, pitch) {
  const rx = x * Math.cos(yaw) - z * Math.sin(yaw), rz = x * Math.sin(yaw) + z * Math.cos(yaw);
  const s = 3.2 / (3.2 - rz * Math.cos(pitch) - y * Math.sin(pitch));
  return { x: 500 + rx * 370 * s, y: 305 + (rz * Math.sin(pitch) - y * Math.cos(pitch)) * 370 * s, s, depth: rz };
}

// 이름표가 서로, 그리고 거점과 겹치지 않게 놓는다. 우선순위 순으로 넣고 자리가 없으면 뺀다(오른쪽 패널에는 항상 나온다).
export function place(items, blocked = []) {
  const taken = [...blocked], out = {};
  const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const { id, x, below, above, side, w, h } of items) {
    const spot = [[x - w / 2, below], [x - w / 2, above - h], [x + side, (below + above - h) / 2], [x - side - w, (below + above - h) / 2], [x - w / 2, below + h + 2]]
      .map(([bx, by]) => ({ x: bx, y: by, w, h }))
      .find((b) => b.x >= 0 && b.x + w <= 1000 && b.y >= 0 && b.y + h <= 700 && !taken.some((t) => hit(b, t)));
    if (spot) { taken.push(spot); out[id] = { x: spot.x + w / 2, y: spot.y }; }
  }
  return out;
}
