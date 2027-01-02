import test from 'node:test';
import assert from 'node:assert/strict';
import { kind, redact, riddle, what, roster } from './kind.mjs';

// 2026-12-27 측정 때 GenRank에 적힌 설명
const MAKERS = {
  오스템임플란트: '대한민국에 본사를 둔 임플란트 및 치과 의료기기를 제조하는 기업입니다.',
  스트라우만: '스트라우만은 스위스에 본사를 둔 세계적인 임플란트 제조 기업입니다. 1954년 설립되었으며, 치과 임플란트 및 관련 제품을 생산합니다.',
  메가젠: '대한민국의 치과용 임플란트 전문 기업으로, 2002년 설립되어 혁신적인 기술력을 바탕으로 글로벌 시장에 진출했습니다.',
  덴티움: '대한민국의 대표적인 치과 임플란트 제조 기업으로, 2000년 설립되어 국내외에 임플란트 제품을 공급합니다.',
  노벨바이오케어: '스위스에 본사를 둔 치과 임플란트 및 보철 솔루션 기업으로, 1981년 설립되어 브레네마크 임플란트 시스템으로 유명합니다.',
  Neo: '대한민국의 치과 임플란트 제조 기업인 네오바이오텍의 임플란트 브랜드로, 혁신적인 기술을 바탕으로 제품을 개발합니다.',
  디오: '대한민국의 치과용 디지털 의료기기 전문 기업으로, 1988년 설립되었습니다.',
  덴츠플라이: '미국과 독일에 본사를 둔 세계 최대 치과 제품 제조사로, 2016년 덴츠플라이와 시로나의 합병으로 탄생했습니다.',
  아스트라: '스웨덴의 치과 임플란트 브랜드로, 1985년 아스트라 테크(Astra Tech)로 설립되어 생체 적합성과 장기 안정성을 강조합니다.',
  AstraTech: '스웨덴에서 개발된 치과 임플란트 브랜드로, 현재 덴츠플라이 시로나의 임플란트 시스템으로 제공된다.',
  인비절라인: '미국 Align Technology사에서 개발한 투명 교정 장치로, 치아 이동을 위해 착탈식 플라스틱 교정기를 사용합니다.',
};
const PLACES = {
  유디치과: '대한민국의 대형 치과 네트워크로, 전국에 다수의 지점을 운영하며 다양한 치과 진료 서비스를 제공합니다.',
  룡플란트: '대한민국의 치과 네트워크로, 임플란트 시술을 전문으로 하며 전국적으로 다수의 지점을 운영하고 있습니다.',
  플란치과: '대한민국의 치과 네트워크로, 주로 임플란트 시술에 특화된 진료를 제공하며 여러 지점을 운영합니다.',
  미르치과네트워크: '대한민국에서 치과 진료를 제공하는 치과 의료기관 네트워크입니다.',
  루시드: '국내에 위치한 치과 의원으로, 다양한 치과 진료 서비스를 제공합니다.',
  연세굿데이: '대한민국에 위치한 치과 의원으로, 일반 치과 진료 및 심미 치료를 제공합니다.',
  서울원탑: '대한민국 서울에 위치한 치과 의원으로, 365일 진료를 통해 환자들의 편의를 높이고 있습니다.',
  하루플란트: '서울 강남구에 위치한 치과로, 당일 임플란트 시술을 전문으로 하는 곳입니다.',
  아이디치과: '심미 치과 진료에 특화된 치과의원으로, 아름다운 미소를 위한 치료를 제공합니다.',
  서울클리어: '대한민국의 치과 네트워크로, 투명교정 및 심미치료를 전문으로 합니다. 전국에 여러 지점을 운영하며 환자 중심의 진료를 제공합니다.',
};

test('실제 설명으로 치과와 회사를 나눈다', () => {
  for (const [name, text] of Object.entries(MAKERS)) assert.equal(kind(text), 'maker', name);
  for (const [name, text] of Object.entries(PLACES)) assert.equal(kind(text), 'place', name);
});

test('설명이 없거나 섞이면 확인 안 됨으로 둔다', () => {
  assert.equal(kind(''), 'unknown');
  assert.equal(kind('다양한 시술과 제품을 소개합니다.'), 'unknown');
  const r = roster([{ slug: 'a', name: 'a', mentions: 2, trials: 4 }, { slug: 'b', name: 'b', mentions: 1, trials: 4 }], { a: { text: MAKERS.디오 } });
  assert.deepEqual([r.left, r.fell, r.unsure], [0, 1, 1]); // 확인 안 된 곳은 예약 가능으로도 세지 않는다
});

test('시술의 이름은 병원으로 세지 않는다', () => {
  assert.equal(kind('미세한 레이저 빔으로 피부에 미세한 구멍을 내어 새살 재생을 유도하는 피부 시술입니다.'), 'maker');
  assert.equal(kind(PLACES.하루플란트), 'place');
  assert.equal(kind('성형/미용 시술 정보 탐색 및 상담, 예약 서비스를 제공하는 모바일 애플리케이션입니다.'), 'maker');
  assert.equal(kind('2017년 설립된 대한민국의 병원 및 의사 정보 공유 플랫폼으로, 사용자 리뷰 기반의 의료 정보를 제공합니다.'), 'maker');
  assert.equal(kind('대한민국의 성형외과 의원으로, 개인 맞춤형 성형 솔루션을 제공하는 곳입니다.'), 'place');
  assert.equal(kind('서울 강남구에 위치한 성형외과로, 눈, 코, 안면윤곽, 가슴 성형 등 다양한 미용 성형을 제공합니다.'), 'place');
  assert.equal(kind('고강도 집속 초음파를 이용해 피부 리프팅 및 탄력 개선에 사용되는 의료기기입니다.'), 'maker');
});

test('회사와 기계의 이름은 병원으로 세지 않는다', () => {
  assert.deepEqual(['치과용품 회사.', '바늘 없이 약물을 피부에 전달하여 흉터 개선에 사용되는 비침습적 시술 장비입니다.', '초음파 리프팅 시술에 쓰는 장비'].map(kind), ['maker', 'maker', 'maker']);
});

test('설명에 적힌 자기 이름도 가린다', () => {
  const parts = redact(MAKERS.스트라우만, '스트라우만');
  assert.deepEqual([parts[0], parts.map((p) => p.t).join('')], [{ t: '스트라우만', own: true }, MAKERS.스트라우만]);
  assert.ok(riddle(MAKERS.스트라우만, 'a', '스트라우만').parts.some((p) => p.own));
});

test('팻말의 말은 설명에서 가장 또렷한 것 하나다', () => {
  assert.deepEqual([MAKERS.오스템임플란트, MAKERS.아스트라, '탄력을 높이는 시술입니다.', '병원을 찾는 모바일 애플리케이션입니다.', PLACES.하루플란트, ''].map((t) => what(t)), ['회사', '제품', '시술', '앱', '병원', '모름']);
});

test('정체가 드러나는 말을 가리면 코드로도 가릴 수 없고, 이으면 원문 그대로다', () => {
  for (const [name, text] of Object.entries({ ...MAKERS, ...PLACES, 강남언니: '성형 시술 예약을 돕는 모바일 애플리케이션입니다.', 울쎄라: '초음파로 피부를 당기는 시술입니다.' })) {
    const parts = redact(text);
    assert.equal(parts.map((p) => p.t).join(''), text);
    assert.ok(parts.some((p) => p.tell), name);
    assert.equal(kind(parts.map((p) => (p.tell ? '□' : p.t)).join('')), 'unknown', name);
  }
  assert.deepEqual(redact(''), []);
});

test('빈칸 문제: 병원 쪽 둘, 회사 쪽 둘이고, 조사로는 답이 드러나지 않는다', () => {
  const ends = (w) => (w.charCodeAt(w.length - 1) - 44032) % 28 > 0;
  for (const [name, text] of Object.entries({ ...MAKERS, ...PLACES, 강남언니: '성형 시술 예약을 돕는 모바일 애플리케이션입니다.', 울쎄라: '초음파로 피부를 당기는 시술입니다.' })) {
    const r = riddle(text, name);
    assert.equal(r.parts.filter((p) => p.hole).map((p) => p.t).join(), r.answer, name);
    assert.deepEqual([r.words.length, new Set(r.words.map((w) => w.word)).size, r.words.filter((w) => w.kind === 'place').length], [4, 4, 2], name);
    assert.equal(r.words.find((w) => w.word === r.answer).kind, kind(text), name);
    assert.ok(r.words.every((w) => ends(w.word) === ends(r.answer)), name);
  }
  assert.deepEqual([riddle(MAKERS.노벨바이오케어).answer, riddle(PLACES.유디치과).answer, riddle(PLACES.루시드).answer], ['기업', '네트워크', '의원']);
  assert.equal(new Set(Object.entries({ ...MAKERS, ...PLACES }).map(([n, t]) => riddle(t, n).words.findIndex((w) => w.word === riddle(t, n).answer))).size, 4); // 답의 자리가 한곳에 몰리지 않는다
  assert.equal(riddle(''), null);
});
