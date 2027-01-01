// 이름이 진료를 예약할 수 있는 곳인지, GenRank의 업체 설명 문장만 보고 나눈다.
// place 예약할 수 있는 곳 · maker 회사, 제품, 시술 이름 · unknown 설명이 없거나 둘이 섞임 (무너뜨리지 않는다)
const PLACE = /의원|병원|의료기관|네트워크|클리닉|진료|시술|치과로/;
const MAKER = /제조|제품|기업|브랜드|장치|장비|의료기기|시스템|솔루션|소프트웨어/;
// 설명이 「~하는 시술입니다」로 끝나면 병원이 아니라 시술의 이름이다 (예: 프락셀)
const TREAT = /(시술|치료|치료법|요법|주사|수술|수술법|기법|레이저)(로|이며|입니다|이다)?[.\s]*$/;
// 병원을 찾아 주는 앱과 사이트는 진료하는 곳이 아니다 (예: 강남언니, 모두닥)
const APP = /플랫폼|애플리케이션|앱(으로|입니다|이다)/;
// 「~의원으로」, 「~성형외과로」처럼 스스로 병원이라고 밝히면 뒤에 솔루션, 시스템 같은 말이 나와도 병원이다
const CLINIC = /(의원|병원|의료기관|클리닉|네트워크|성형외과|피부과|안과|치과)(으로|로|입니다|이며|이다|[.,])/;
export function kind(text) {
  if (TREAT.test(text || '') || APP.test(text || '')) return 'maker';
  if (CLINIC.test(text || '')) return 'place';
  const place = PLACE.test(text || ''), maker = MAKER.test(text || '');
  return place === maker ? 'unknown' : place ? 'place' : 'maker';
}

// 무너진 자리에 세울 팻말. 설명에서 가장 또렷한 말 하나만 쓴다
export const what = (text, k = kind(text)) => (k === 'place' ? '병원' : k === 'unknown' ? '모름' : APP.test(text) ? '앱' : TREAT.test(text) ? '시술' : /기업|회사|제조사|본사/.test(text) ? '회사' : '제품');

// 질문 하나의 상위 열 곳에 구분을 붙여 센다.
export function roster(often, info) {
  const names = often.slice(0, 10).map((e) => ({ slug: e.slug, name: e.name, mentions: e.mentions, trials: e.trials, text: info[e.slug]?.text || '', site: info[e.slug]?.site || '', read: !!info[e.slug], kind: kind(info[e.slug]?.text), what: what(info[e.slug]?.text || '') }));
  const count = (k) => names.filter((n) => n.kind === k).length;
  const said = (list) => list.reduce((n, v) => n + v.mentions, 0); // AI가 그 이름들을 부른 횟수
  return { names, left: count('place'), fell: count('maker'), unsure: count('unknown'), said: said(names), saidLeft: said(names.filter((n) => n.kind === 'place')) };
}

// 한 이름의 설명에 다른 이름이 나오면 같은 곳을 두 번 부른 것일 수 있다 (예: 아스트라와 Astra Tech)
export const twins = (names) => names.flatMap((a) => names.filter((b) => a !== b && b.name.length > 3 && new RegExp(`\\(${b.name.replace(/[^\p{L}\p{N} ]/gu, '.')}\\)`, 'u').test(a.text)).map((b) => [a.name, b.name]));

// 예약할 수 없는 거점에는 길을 놓지 못하게 연결을 걷어 낸다.
export function wreck(map, info) {
  const out = new Set(map.nodes.filter((n) => kind(info[n.slug]?.text) === 'maker').map((n) => n.id));
  const keep = (table) => Object.fromEntries(Object.entries(table).filter(([, l]) => !out.has(l.a) && !out.has(l.b)));
  return { ...map, nodes: map.nodes.map((n) => ({ ...n, out: out.has(n.id) })), links: keep(map.links), bypass: keep(map.bypass) };
}
