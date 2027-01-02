// 붙여 넣은 AI 답에서 이름만 뽑는다. 목록 번호, 굵은 글씨, 뒤에 붙은 설명을 걷어 낸다.
export const MOST = 8; // 이름 하나에 GenRank를 두 번 부른다. 분당 한도(30회) 안에 드는 수
const BULLET = /^\s*(?:[-*•·▪]|\d{1,2}[.)위]|[①-⑳])\s*/;
const TALK = /(습니다|니다|세요|어요|까요|해요|입니다)[.!?]?$|[?]$/; // 문장은 이름이 아니다
const LABEL = /^(위치|주소|특징|장점|단점|가격|비용|전화|전화번호|홈페이지|진료 ?시간|진료 ?과목|추천 ?이유|이유|참고|주의|후기|평점|출처|팁|요약|이름|병원명|업체명|순위)$/;
const inset = (l) => l.match(/^\s*/)[0].length;
export function pull(text = '') {
  let lines = text.split(/\n/).map((l) => l.replace(/^\s*#+\s*/, '').replace(/^\s*\|\s*(?:\d{1,2}\s*\|)?/, '- ')).filter((l) => l.trim() && !/^[\s|:-]+$/.test(l)); // 제목 기호와 표의 첫 칸을 벗긴다
  const number = lines.filter((l) => /^\s*(?:\*\*)?(?:\d{1,2}[.)위]|[①-⑳])/.test(l)), list = number.length > 1 ? number : lines.filter((l) => BULLET.test(l));
  if (list.length) { const least = Math.min(...list.map(inset)); lines = list.filter((l) => inset(l) === least); } // 번호가 있으면 번호 줄만, 들여 쓴 설명은 버린다
  else lines = lines.flatMap((l) => (/\*\*/.test(l) || l.length > 60 ? [l] : l.split(/[,、/|]/)));
  const names = lines.map((l) => {
    const bare = l.replace(/^(\s*)\*\*(?=\d)/, '$1').replace(BULLET, ''), bold = bare.match(/\*\*(.+?)\*\*/)?.[1];
    return (bold || bare).replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`#]/g, '').split(/\s*[:：–—|]\s*|\s+-\s+|\s*[([（]/)[0].replace(/^["'「『]|["'」』.,]$/g, '').trim();
  });
  return clean(names.filter((n) => !TALK.test(n) && !LABEL.test(n)));
}
export const clean = (names) => [...new Set(names.map((n) => n.trim()).filter((n) => n.length >= 2 && n.length <= 30))].slice(0, MOST);

// 오늘의 문제. 2026-12-27 측정에서 진료 12개의 답에 나온 이름을 모두 읽고, 설명이 또렷한 곳만 골랐다. 횟수와 설명은 그때그때 GenRank에서 읽는다
const POOL = {
  maker: ['오스템임플란트', 'Neo dental implants (Neo Biotech)', '덴티움', '디오', '메가젠', '스트라우만', '노벨바이오케어', '덴츠플라이 시로나', '아스트라', '짐머 바이오메트', '인비절라인', '세라핀', '매직얼라인', '강남언니', '바비톡', '모두닥', '쥬베룩', '프락셀', '울쎄라', '포텐자', '써마지', '인모드', '슈링크'],
  place: ['유디치과', '룡플란트 치과', '플란치과', '미르치과네트워크', '연세굿데이치과', '톡스앤필', '닥터쁘띠', '바노바기성형외과', 'ABIJOU', '바로코', '메이드영', '닥터뉴셀', '포슬린피부과의원'],
};
export function daily(date) {
  let n = [...date].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7);
  const roll = () => (n = (n * 48271) % 2147483647) / 2147483647;
  const mix = (list) => list.map((v) => [roll(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const places = 3 + Math.floor(roll() * 3); // 병원은 셋에서 다섯. 몇 곳인지도 날마다 다르다
  return mix([...mix(POOL.place).slice(0, places), ...mix(POOL.maker).slice(0, 10 - places)]);
}
