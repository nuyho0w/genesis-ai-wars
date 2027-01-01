import { card, size } from '../../../lib/og';
import { profiles } from '../../../lib/genrank';
import { roster } from '../../../lib/kind.mjs';
import { question } from '../../../lib/question';
import { isShown } from '../../../lib/tower';

export { size };
export const contentType = 'image/png';
export const alt = 'AI에게 물은 질문';

export default async function Image({ params }) {
  const d = await question(decodeURIComponent((await params).slug)).catch(() => null);
  const r = d && isShown(d.slug) ? await profiles(d.often.map((e) => e.slug)).then((about) => roster(d.often, about)).catch(() => null) : null;
  return card(d ? d.text : alt, d?.often.length ? `자주 나온 곳: ${d.often.slice(0, 3).map((e) => e.name).join(', ')} (측정 주 ${d.week})` : '', r && r.names.every((n) => n.read) ? `${r.names.length}곳 중 예약할 수 있는 곳 ${r.left}곳` : '');
}
