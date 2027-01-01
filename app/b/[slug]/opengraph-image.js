import { card, size } from '../../../lib/og';
import { brand } from '../../../lib/brand';

export { size };
export const contentType = 'image/png';
export const alt = 'AI 답변에 나온 기록';

export default async function Image({ params }) {
  const d = await brand(decodeURIComponent((await params).slug)).catch(() => null);
  return card(d ? d.o.entity.name : alt, d ? `${d.category.name_ko} ${d.category.total}곳 중 GenRank ${d.category.rank}위 · AI별 언급 횟수와 인용 출처` : '');
}
