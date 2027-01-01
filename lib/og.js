// 페이지마다 다른 공유 그림: 제목, 근거 한 줄, 출처.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };

// 무너진 거리와 악당 위에 제목을 얹는다. 그림은 첫 화면의 public/stage/bend를 합친 것이다
export async function card(title, line = '', big = '') {
  const [font, street] = await Promise.all(['fonts/Pretendard-Bold.woff', 'street.jpg'].map((f) => readFile(join(process.cwd(), 'public', f))));
  return new ImageResponse(
    <div style={{ display: 'flex', position: 'relative', width: '100%', height: '100%', background: '#0c1115', color: '#f1e9d6', fontFamily: 'P' }}>
      <img src={`data:image/jpeg;base64,${street.toString('base64')}`} width={1200} height={630} style={{ position: 'absolute', top: 0, left: 0 }} />
      <div style={{ display: 'flex', position: 'absolute', top: 36, left: 52, fontSize: 30, color: '#f5c518' }}>GENESIS: AI WARS</div>
      <div style={{ display: 'flex', flexDirection: 'column', position: 'absolute', left: 52, right: 52, bottom: 36 }}>
        {big && <div style={{ display: 'flex', fontSize: 70, lineHeight: 1.25, color: '#f5c518' }}>{big}</div>}
        <div style={{ display: 'flex', fontSize: title.length > 26 ? 44 : 56, lineHeight: 1.25, wordBreak: 'keep-all' }}>{title.slice(0, 60)}</div>
        <div style={{ display: 'flex', fontSize: 25, lineHeight: 1.45, marginTop: 10, color: '#cfc8b6', wordBreak: 'keep-all' }}>{`${line.length > 84 ? `${line.slice(0, 83)}…` : line}${line ? ' · ' : ''}출처 GenRank.com`}</div>
      </div>
    </div>,
    { ...size, fonts: [{ name: 'P', data: font, weight: 700 }] },
  );
}
