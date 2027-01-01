import test from 'node:test';
import assert from 'node:assert/strict';
import { event } from './ics.mjs';

test('일정 파일은 줄 길이와 특수문자 규격을 지킨다', () => {
  const out = event({ id: 'a@b', date: '2027-01-02', title: '치과에 전화하기, 두 곳', note: `비용 범위\n${'가'.repeat(80)}`, stamp: '20270101T000000Z' });
  assert.ok(out.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75));
  assert.match(out, /DTSTART:20270102T100000/);
  assert.match(out, /전화하기\\, 두 곳/);
  assert.match(out.replace(/\r\n /g, ''), /비용 범위\\n가{80}/);
});
