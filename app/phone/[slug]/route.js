import { allow, visitor } from '../../../lib/limit.mjs';
import { brand } from '../../../lib/brand';
import { open, phone } from '../../../lib/phone.mjs';

// GenRank에 적힌 공식 사이트의 첫 화면에서 전화번호를 읽는다. 주소는 방문자가 정할 수 없다
export async function GET(req, { params }) {
  if (!allow(`phone ${visitor(req.headers)}`, 20, 60000)) return Response.json({}, { status: 429 });
  const { entity } = (await brand((await params).slug).catch(() => null))?.o || {};
  const site = entity?.website && (/^https?:/i.test(entity.website) ? entity.website : `https://${entity.website}`);
  let tel = '';
  if (open(site)) try {
    const r = await fetch(site, { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GENESIS-AI-WARS; +https://genesis-ai-wars.vercel.app)' }, next: { revalidate: 604800 } });
    const raw = (await r.arrayBuffer()).slice(0, 1500000), head = new TextDecoder('latin1').decode(raw.slice(0, 3000));
    const set = /charset=["']?(euc-kr|ks_c_5601|cp949)/i.test(`${r.headers.get('content-type')} ${head}`) ? 'euc-kr' : 'utf-8';
    if (r.ok && open(r.url || site)) tel = phone(new TextDecoder(set).decode(raw), entity.name);
  } catch {} // 사이트가 느리거나 막혀 있으면 번호 없이 지도로 보낸다
  return Response.json({ tel, site: tel && site }, { headers: { 'Cache-Control': 'public, s-maxage=604800' } });
}
