// 이름표가 서로, 그리고 거점과 겹치지 않게 놓는다. 우선순위 순으로 넣고 자리가 없으면 뺀다(행동 창에는 항상 나온다).
export function place(items, blocked = []) {
  const taken = [...blocked], out = {};
  const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const { id, x, below, above, side, w, h } of items) {
    const spot = [[x - w / 2, below], [x - w / 2, above - h], [x + side, (below + above - h) / 2], [x - side - w, (below + above - h) / 2], [x - w / 2, below + h + 2]]
      .map(([bx, by]) => ({ x: bx, y: by, w, h }))
      .find((b) => b.x >= 10 && b.x + w <= 990 && b.y >= -90 && b.y + h <= 682 && !taken.some((t) => hit(b, t)));
    if (spot) { taken.push(spot); out[id] = { x: spot.x + w / 2, y: spot.y }; }
  }
  return out;
}
