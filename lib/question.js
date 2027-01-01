// 질문 하나의 AI별 답. 게임에 쓰는 구역의 질문만 보여 준다(인덱스 전체를 옮기지 않는다).
import { answers } from './genrank';
import { zoneKeys } from './zone';
import { asked } from './facts.mjs';

export async function question(slug) {
  const r = await answers(slug).catch((e) => { if (e.status === 404) return null; throw e; });
  if (!r?.question) return null;
  const keys = await zoneKeys();
  const key = (r.question.categories || []).find((c) => keys.has(c));
  return key ? { ...asked(r), key } : null;
}
