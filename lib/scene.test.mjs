import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { flight, ground, lens, project } from './scene.mjs';

const town = JSON.parse(readFileSync(new URL('./district.json', import.meta.url)));
const l = lens(town);
test('3차원 자리가 렌더한 그림의 자리와 맞는다', () => {
  for (const { top, mast } of town.lots) { const p = project(l, top); assert.ok(Math.hypot(p.x - mast[0], p.y - mast[1]) < 1, `${mast}`); }
});
test('화면 좌표를 땅에 떨어뜨렸다가 되돌리면 같은 자리다', () => {
  for (const [x, y] of [[500, 300], [120, 560], [880, 40]]) { const p = project(l, ground(l, { x, y }, 0.4)); assert.ok(Math.hypot(p.x - x, p.y - y) < 1e-6); }
});
test('신호 선은 두 옥상에서 시작하고 끝나며 가운데가 처진다', () => {
  const at = flight([0, 0, 1], [10, 0, 3]);
  assert.deepEqual([at(0), at(1)], [[0, 0, 1], [10, 0, 3]]); assert.ok(at(0.5)[2] < 2);
});
