// 데이터 바로 옆에 붙는 출처. 그 값이 나온 GenRank.com의 질문, 브랜드, 구역 페이지를 연다
const SITE = 'https://www.genrank.com/ko-kr';
const KIND = { q: '질문', e: '브랜드', c: '구역' };
export const origin = (kind, slug) => `${SITE}/${kind}/${encodeURIComponent(slug)}`;
export default function Origin({ kind, slug, name, children }) {
  return <a className="src" href={origin(kind, slug)} target="_blank" rel="noreferrer" aria-label={name && `GenRank ${KIND[kind]} 원본: ${name}`}>{children || `GenRank ${KIND[kind]} 원본`}</a>;
}
