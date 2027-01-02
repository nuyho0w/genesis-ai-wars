import test from 'node:test';
import assert from 'node:assert/strict';
import { open, phone } from './phone.mjs';

test('공식 사이트에서 대표 번호를 찾는다', () => {
  assert.equal(phone('<title>유디치과</title><a href="tel:1588-2828">전화</a> 팩스 02-123-4567', '유디치과'), '1588-2828');
  assert.equal(phone('<p>아이디 병원 대표전화 02.3496.9797</p><p>02-3496-9797</p><p>FAX 02-555-1234</p>', '아이디병원'), '02-3496-9797');
  assert.equal(phone('<b>바노바기성형외과의원</b> 상담 (02)522-6476', '바노바기성형외과'), '02-522-6476');
});

test('그 병원 이름이 없는 쪽, 번호가 아닌 숫자, 휴대폰 번호는 쓰지 않는다', () => {
  assert.equal(phone('<h1>인테크씨앤에스</h1> 02-111-2222', '윌비성형외과의원'), '');
  assert.equal(phone('유디치과 사업자등록번호 120-88-12345 010-1234-5678 20270102', '유디치과'), '');
  assert.equal(phone('<script>var a="02-999-8888"</script>유디치과', '유디치과'), '');
});

test('바깥 주소만 연다', () => {
  assert.deepEqual(['https://udh.co.kr', 'http://127.0.0.1/', 'http://localhost:3000', 'file:///etc/passwd', 'http://a.internal', ''].map(open), [true, false, false, false, false, false]);
});
