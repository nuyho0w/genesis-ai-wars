// 이름이 진료를 예약할 수 있는 곳인지, GenRank의 업체 설명 문장만 보고 나눈다.
// place 예약할 수 있는 곳 · maker 회사나 제품 · unknown 설명이 없거나 둘이 섞임 (무너뜨리지 않는다)
const PLACE = /의원|병원|의료기관|네트워크|클리닉|진료|시술|치과로/;
const MAKER = /제조|제품|기업|브랜드|장치|장비|의료기기|시스템|솔루션|소프트웨어/;
export function kind(text) {
  const place = PLACE.test(text || ''), maker = MAKER.test(text || '');
  return place === maker ? 'unknown' : place ? 'place' : 'maker';
}

// 질문 하나의 상위 열 곳에 구분을 붙여 센다.
export function roster(often, info) {
  const names = often.slice(0, 10).map((e) => ({ slug: e.slug, name: e.name, mentions: e.mentions, trials: e.trials, text: info[e.slug]?.text || '', site: info[e.slug]?.site || '', read: !!info[e.slug], kind: kind(info[e.slug]?.text) }));
  const count = (k) => names.filter((n) => n.kind === k).length;
  return { names, left: count('place'), fell: count('maker'), unsure: count('unknown') };
}

// 예약할 수 없는 거점에는 길을 놓지 못하게 연결을 걷어 낸다.
export function wreck(map, info) {
  const out = new Set(map.nodes.filter((n) => kind(info[n.slug]?.text) === 'maker').map((n) => n.id));
  const keep = (table) => Object.fromEntries(Object.entries(table).filter(([, l]) => !out.has(l.a) && !out.has(l.b)));
  return { ...map, nodes: map.nodes.map((n) => ({ ...n, out: out.has(n.id) })), links: keep(map.links), bypass: keep(map.bypass) };
}
