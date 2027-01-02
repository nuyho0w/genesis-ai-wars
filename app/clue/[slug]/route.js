import { allow, visitor } from '../../../lib/limit.mjs';
import { brand } from '../../../lib/brand';

// 추리 단서. 플레이어가 단서를 열 때만 읽는다. 게임에 쓰는 구역의 이름이 아니면 404다.
export async function GET(req, { params }) {
  if (!allow(`clue ${visitor(req.headers)}`, 20, 60000)) return Response.json({}, { status: 429 });
  try {
    const d = await brand((await params).slug);
    if (!d) return Response.json({}, { status: 404 });
    const mates = (d.o.co_mentions || []).slice(0, 4).map((c) => ({ name: c.name, slug: c.slug })), cited = (d.o.sources || []).slice(0, 4).map((s) => s.domain);
    return Response.json({ mates, cited }, { headers: { 'Cache-Control': 'public, s-maxage=86400' } });
  } catch { return Response.json({}, { status: 503 }); }
}
