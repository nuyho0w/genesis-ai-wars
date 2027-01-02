import { matrix, questions, zones } from '../lib/genrank';
import { BASE_URL } from '../lib/site';

export const dynamic = 'force-dynamic';

export default async function sitemap() {
  const list = await zones();
  const paths = new Set(['/', '/?day=1', '/rules']);
  // 차례대로 부른다: 분당 호출 한도. 응답은 캐시되고, 실패한 구역은 다음 색인 때 채워진다.
  for (const z of list) {
    paths.add(`/c/${encodeURIComponent(z.key)}`);
    const [m, q] = [await matrix(z.key).catch(() => null), await questions(z.key).catch(() => null)];
    for (const r of (m?.rows || []).slice(0, 10)) paths.add(`/b/${encodeURIComponent(r.slug)}`);
    for (const x of (q?.questions || []).slice(0, 10)) if (x.slug && !x.retired_at) paths.add(`/q/${encodeURIComponent(x.slug)}`);
  }
  return [...paths].map((path) => ({ url: BASE_URL + path }));
}
