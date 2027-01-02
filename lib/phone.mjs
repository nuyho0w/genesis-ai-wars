// 병원 공식 사이트의 첫 화면에서 전화번호를 찾는다. 그 병원 이름이 적힌 쪽이 아니면 버린다(남의 번호를 알려 주지 않게).
const NUMBER = /(?<!\d)(1[5-9]\d{2}[-.\s]?\d{4}|0(?!10)\d{1,2}[-.)\s]{0,2}\d{3,4}[-.\s]?\d{4})(?!\d)/g;
const core = (name) => name.replace(/\(.*?\)/g, '').replace(/\s/g, '').replace(/(치과의원|성형외과의원|피부과의원|안과의원|의원|병원|네트워크)$/, '');
const tidy = (v) => { const d = v.replace(/\D/g, ''); return d.startsWith('1') ? d.replace(/(\d{4})(\d{4})/, '$1-$2') : d.replace(/^(02|0\d{2})(\d{3,4})(\d{4})$/, '$1-$2-$3'); };
export function phone(html = '', name = '') {
  const body = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' '), plain = body.replace(/<[^>]+>/g, ' ');
  if (core(name).length < 2 || !html.replace(/\s/g, '').toLowerCase().includes(core(name).toLowerCase())) return '';
  const count = {};
  const vote = (v, n) => { const t = tidy(v); if (/^(1\d{3}-\d{4}|0\d{1,2}-\d{3,4}-\d{4})$/.test(t)) count[t] = (count[t] || 0) + n; };
  for (const m of body.matchAll(/href\s*=\s*["']tel:([^"']+)["']/gi)) for (const v of m[1].matchAll(NUMBER)) vote(v[0], 3); // 누르면 걸리게 해 둔 번호를 먼저 믿는다
  for (const m of plain.matchAll(NUMBER)) if (!/(fax|팩스|f\.|사업자|등록)[^\d]{0,8}$/i.test(plain.slice(Math.max(0, m.index - 16), m.index))) vote(m[0], 1);
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}
// 밖에서 열 수 있는 주소인지. 서버 안쪽 주소로 돌려 보내는 것을 막는다
export const open = (url) => { try { const u = new URL(url); return /^https?:$/.test(u.protocol) && /\.[a-z]{2,}$/i.test(u.hostname) && !/\.(local|internal|localhost)$/i.test(u.hostname); } catch { return false; } };
