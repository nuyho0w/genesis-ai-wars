import { card, size } from '../../../lib/og';
import { zone } from '../../../lib/zone';

export { size };
export const contentType = 'image/png';
export const alt = 'AI 답변에 함께 나온 곳';

export default async function Image({ params }) {
  const d = await zone(decodeURIComponent((await params).key)).catch(() => null);
  return card(d ? `${d.name}: AI 답변에 함께 나온 곳` : alt, d?.found[0]?.text);
}
