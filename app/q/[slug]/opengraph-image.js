import { card, size } from '../../../lib/og';
import { question } from '../../../lib/question';

export { size };
export const contentType = 'image/png';
export const alt = 'AI에게 물은 질문';

export default async function Image({ params }) {
  const d = await question(decodeURIComponent((await params).slug)).catch(() => null);
  return card(d ? d.text : alt, d?.often.length ? `자주 나온 곳: ${d.often.slice(0, 3).map((e) => e.name).join(', ')} (측정 주 ${d.week})` : '');
}
