// 붙여 넣은 AI 답에서 이름만 뽑는다. 목록 번호, 굵은 글씨, 뒤에 붙은 설명을 걷어 낸다.
export const MOST = 8; // 이름 하나에 GenRank를 두 번 부른다. 분당 한도(30회) 안에 드는 수
const BULLET = /^\s*(?:[-*•·▪]|\d{1,2}[.)]|[①-⑳])\s*/;
const TALK = /(습니다|니다|세요|어요|까요|해요|입니다)[.!?]?$|[?]$/; // 문장은 이름이 아니다
export function pull(text = '') {
  const lines = text.split(/\n/).flatMap((l) => (BULLET.test(l) || /\*\*/.test(l) || l.length > 60 ? [l] : l.split(/[,、/|]/)));
  const listed = lines.some((l) => BULLET.test(l)); // 목록이 있으면 목록 줄만 본다
  const names = lines.filter((l) => !listed || BULLET.test(l)).map((l) => {
    const bare = l.replace(BULLET, ''), bold = bare.match(/\*\*(.+?)\*\*/)?.[1];
    return (bold || bare).replace(/[*_`#]/g, '').split(/\s*[:：–—]\s*|\s+-\s+|\s*[([（]/)[0].replace(/^["'「『]|["'」』.,]$/g, '').trim();
  });
  return clean(names.filter((n) => !TALK.test(n)));
}
export const clean = (names) => [...new Set(names.map((n) => n.trim()).filter((n) => n.length >= 2 && n.length <= 30))].slice(0, MOST);
