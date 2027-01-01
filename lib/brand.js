// 브랜드 하나. 게임에 쓰는 구역에 속한 곳만 보여 준다(인덱스 전체를 옮기지 않는다).
import { api, matrix } from './genrank';
import { zoneKeys } from './zone';

export async function brand(slug) {
  const gone = (e) => { if (e.status === 404) return null; throw e; };
  const found = await api(`/entities/${encodeURIComponent(slug)}`).catch(gone);
  const id = found?.entity?.id ?? found?.id;
  if (!id) return null;
  const o = await api(`/entities/${id}/overview`).catch(gone);
  if (!o) return null;
  const keys = await zoneKeys();
  const category = (o.categories || []).find((c) => keys.has(c.key));
  if (!category) return null;
  const m = await matrix(category.key).catch(() => null);
  return { slug, o, category, matrix: m, row: m?.rows.find((r) => r.id === id) };
}
