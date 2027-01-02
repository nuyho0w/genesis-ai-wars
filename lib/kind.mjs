// 이름이 진료를 예약할 수 있는 곳인지, GenRank의 업체 설명 문장만 보고 나눈다.
// place 예약할 수 있는 곳 · maker 회사, 제품, 시술 이름 · unknown 설명이 없거나 둘이 섞임 (무엇을 골라도 벌이 없다)
const PLACE = /의원|병원|의료기관|네트워크|클리닉|진료|시술|치과로/;
const MAKER = /제조|제품|기업|회사|브랜드|장치|장비|의료기기|시스템|솔루션|소프트웨어/;
// 설명이 「~하는 시술입니다」로 끝나면 병원이 아니라 시술의 이름이다 (예: 프락셀)
const TREAT = /(시술|치료|치료법|요법|주사|수술|수술법|기법|레이저)(로|이며|입니다|이다)?[.\s]*$/;
// 「~시술 장비입니다」로 끝나면 진료가 아니라 기계의 이름이다 (예: 큐어젯)
const TOOL = /(장비|장치|기기)(로|이며|입니다|이다)?[.\s]*$/;
// 병원을 찾아 주는 앱과 사이트는 진료하는 곳이 아니다 (예: 강남언니, 모두닥)
const APP = /플랫폼|애플리케이션|앱(으로|입니다|이다)/;
// 「~의원으로」, 「~성형외과로」처럼 스스로 병원이라고 밝히면 뒤에 솔루션, 시스템 같은 말이 나와도 병원이다
const CLINIC = /(의원|병원|의료기관|클리닉|네트워크|성형외과|피부과|안과|치과)(으로|로|입니다|이며|이다|[.,])/;
export function kind(text) {
  if (TREAT.test(text || '') || TOOL.test(text || '') || APP.test(text || '')) return 'maker';
  if (CLINIC.test(text || '')) return 'place';
  const place = PLACE.test(text || ''), maker = MAKER.test(text || '');
  return place === maker ? 'unknown' : place ? 'place' : 'maker';
}

// 병원인지 회사인지 바로 드러나는 말. 추리하는 동안 가려 두고, 답하면 근거로 밝혀 보여 준다
const TELL = /치과대학병원|[가-힣]{0,2}의원|[가-힣]{0,2}병원|의료기관|네트워크|클리닉|진료|시술|제조사|제조|제품|기업|회사|브랜드|장치|장비|의료기기|시스템|솔루션|소프트웨어|플랫폼|애플리케이션|앱(?=으로|입니다|이다)|(성형외과|피부과|안과|치과)(?=으로|로|입니다|이며|이다|[.,])|(치료법|치료|요법|주사|수술법|수술|기법|레이저)(?=(로|이며|입니다|이다)?[.\s]*$)/g;
// name: 설명에 적힌 자기 이름. 이름을 가리고 추리하므로 함께 가린다
export function redact(text = '', name = '') {
  const own = name.length > 1 && text.indexOf(name);
  if (own >= 0 && own !== false) {
    const before = text.slice(0, own), other = before.match(/[A-Za-z][A-Za-z .]*\($/)?.[0] || ''; // 「Osstem(오스템임플란트)」처럼 앞에 적힌 영어 이름도 함께 가린다
    return [...redact(before.slice(0, before.length - other.length)), ...(other ? [{ t: other.slice(0, -1), own: true }, { t: '(' }] : []), { t: name, own: true }, ...redact(text.slice(own + name.length), name)];
  }
  const parts = [];
  let at = 0;
  for (const m of text.matchAll(TELL)) { if (m.index > at) parts.push({ t: text.slice(at, m.index) }); parts.push({ t: m[0], tell: true }); at = m.index + m[0].length; }
  return at < text.length ? [...parts, { t: text.slice(at) }] : parts;
}

// 추리 문제: 정체를 정하는 말 하나를 빈칸으로 두고 넷 가운데 고르게 한다. 둘은 병원 쪽, 둘은 회사 쪽이다.
// 뒤에 붙은 조사(으로/로, 을/를)로 답이 드러나지 않게, 받침이 같은 말끼리 모은다
const ends = (w) => (w.charCodeAt(w.length - 1) - 44032) % 28 > 0;
const WORDS = { place: ['의원', '네트워크', '병원', '의료기관', '진료소'], maker: ['기업', '브랜드', '제품', '제조사', '장치', '회사'] };
const KEYS = { place: [/의원$/, /병원$/, /의료기관/, /네트워크/, /클리닉/, /(과)$/, /진료/, /시술/], maker: [/플랫폼|애플리케이션|^앱$/, /기업/, /제조사/, /회사/, /브랜드/, /장치|장비|의료기기/, /제품/, /소프트웨어|솔루션|시스템/, /제조/] };
export function riddle(text = '', seed = '', name = '') {
  const side = kind(text), parts = redact(text, name), tells = parts.filter((p) => p.tell);
  if (side === 'unknown' || !tells.length) return null;
  const hole = side === 'maker' && TREAT.test(text) && !APP.test(text) ? tells.at(-1) : KEYS[side].flatMap((k) => tells.filter((p) => k.test(p.t)))[0] || tells[0];
  const same = (w) => ends(w) === ends(hole.t), pick = (k, n) => WORDS[k].filter((w) => same(w) && !hole.t.includes(w) && !w.includes(hole.t)).slice(0, n);
  const other = side === 'place' ? 'maker' : 'place';
  const all = [{ word: hole.t, kind: side }, ...pick(side, 1).map((word) => ({ word, kind: side })), ...pick(other, 2).map((word) => ({ word, kind: other }))];
  const turn = [...seed].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7); // 이름마다 늘 같은 차례로 섞는다
  const words = all.map((w, i) => [(turn * (i + 3) * 17) % 101, i, w]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
  return { parts: parts.map((p) => (p === hole ? { ...p, hole: true } : p)), answer: hole.t, words };
}

// 무너진 자리에 세울 팻말. 설명에서 가장 또렷한 말 하나만 쓴다
export const what = (text, k = kind(text)) => (k === 'place' ? '병원' : k === 'unknown' ? '모름' : APP.test(text) ? '앱' : TREAT.test(text) ? '시술' : /기업|회사|제조사|본사/.test(text) ? '회사' : '제품');

// 질문 하나의 상위 열 곳에 구분을 붙여 센다.
export function roster(often, info) {
  const names = often.slice(0, 10).map((e) => ({ slug: e.slug, name: e.name, mentions: e.mentions, trials: e.trials, text: info[e.slug]?.text || '', site: info[e.slug]?.site || '', given: e.given, read: !!info[e.slug], kind: kind(info[e.slug]?.text), what: what(info[e.slug]?.text || '') }));
  const count = (k) => names.filter((n) => n.kind === k).length;
  const said = (list) => list.reduce((n, v) => n + v.mentions, 0); // AI가 그 이름들을 부른 횟수
  return { names, left: count('place'), fell: count('maker'), unsure: count('unknown'), said: said(names), saidFell: said(names.filter((n) => n.kind === 'maker')), saidLeft: said(names.filter((n) => n.kind === 'place')) };
}
