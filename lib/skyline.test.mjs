import test from 'node:test';
import assert from 'node:assert/strict';
import { halves, lettering, skyline } from './skyline.mjs';

const list = Array.from({ length: 10 }, (_, i) => ({ slug: `s${i}`, mentions: 20 - i }));
const zones = ['dental', 'implant', 'orthodontics', 'dermatology', 'skin-procedures', 'plastic-surgery', 'plastic-eyes', 'plastic-nose', 'plastic-body', 'facial-contouring', 'antiaging-surgery', 'ophthalmology'].map((z) => `services-health-${z}`);
test('어느 구역이든 이름이 빠지거나 겹치지 않고, 자리는 왼쪽부터 차례다', () => {
  for (const z of [...zones, '모르는 구역']) for (const n of [1, 3, 10]) {
    const { lots } = skyline(list.slice(0, n), z);
    assert.equal(lots.length, 10);
    assert.deepEqual(lots.flatMap((l) => (l.v ? [l.v.slug] : [])).sort(), list.slice(0, n).map((v) => v.slug).sort(), z);
    assert.equal(new Set(lots.map((l) => l.phone.i)).size, 10);
    lots.forEach((l, i) => i && assert.ok(l.pc.x > lots[i - 1].pc.x, z));
  }
});
test('많이 나온 이름일수록 높은 건물에 선다', () => {
  const { lots } = skyline(list, zones[0]), by = [...lots].sort((a, b) => b.v.mentions - a.v.mentions);
  by.forEach((l, i) => i && assert.ok(l.pc.tall <= by[i - 1].pc.tall && l.phone.tall <= by[i - 1].phone.tall));
});
test('구역마다 구도나 하늘이 다르다', () => {
  assert.equal(new Set(zones.map((z) => { const { stage, sky } = skyline(list, z); return stage + sky; })).size, zones.length);
});
test('간판 글자는 판을 넘지 않는다', () => {
  for (const name of ['디오', '덴츠플라이 시로나', 'Neo dental implants', '아름다운나라피부과 (강남 등)']) {
    const { size, lines, stack } = lettering(name, [0, 0, 0.03, 0.2], [1920, 1200]), part = lines > 1 ? Math.max(...halves(name).map((s) => s.length)) : name.replaceAll(' ', '').length;
    assert.ok(size * part * (stack ? 1.06 : 0.47) <= 12.5 && size * lines <= 3, name);
  }
  assert.deepEqual(halves('덴츠플라이 시로나'), ['덴츠플라이', '시로나']);
  assert.deepEqual(halves('오스템임플란트'), ['오스템임', '플란트']);
});
