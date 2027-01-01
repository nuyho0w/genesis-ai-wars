import test from 'node:test';
import assert from 'node:assert/strict';
import { skyline } from './skyline.mjs';

const list = Array.from({ length: 10 }, (_, i) => ({ slug: `s${i}`, mentions: 20 - i }));
const zones = ['dental', 'implant', 'orthodontics', 'dermatology', 'skin-procedures', 'plastic-surgery', 'plastic-eyes', 'plastic-nose', 'plastic-body', 'facial-contouring', 'antiaging-surgery', 'ophthalmology'].map((z) => `services-health-${z}`);
test('어느 구역이든 이름이 빠지거나 겹치지 않고, 건물은 왼쪽부터 차례로 선다', () => {
  for (const z of [...zones, '모르는 구역']) for (const n of [1, 3, 10]) {
    const { row } = skyline(list.slice(0, n), z);
    assert.deepEqual(row.map((v) => v.slug).sort(), list.slice(0, n).map((v) => v.slug).sort(), z);
    row.forEach((v, i) => i && assert.ok(i + v.dx >= i - 1 + row[i - 1].dx + 1 - 1e-9, z)); // 간격은 한 칸보다 좁아지지 않는다
    row.forEach((v) => assert.ok(Math.abs(v.ds) <= 0.1 && v.look >= 0 && v.look < 5));
  }
});
test('구역마다 구도나 배경이 다르다', () => {
  assert.equal(new Set(zones.map((z) => { const { row, ...rest } = skyline(list, z); return JSON.stringify([rest, row.map((v) => v.slug)]); })).size, zones.length);
});
test('두 줄 구도에서는 많이 나온 다섯 곳이 뒷줄에 선다', () => {
  const { row, form } = skyline(list, 'services-health-plastic-body');
  assert.equal(form, 'rows'); assert.deepEqual(row.filter((v) => v.back).map((v) => v.mentions).sort((a, b) => b - a), [20, 19, 18, 17, 16]);
});
