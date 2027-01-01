// 페이지마다 다른 공유 그림: 제목, 근거 한 줄, 출처.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };

export async function card(title, line = '') {
  const font = await readFile(join(process.cwd(), 'public/fonts/Pretendard-Bold.woff'));
  return new ImageResponse(
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', padding: 64, background: '#0a0e0c', color: '#ece6d6', border: '10px solid #b8862f', fontFamily: 'P' }}>
      <div style={{ display: 'flex', fontSize: 30, color: '#f6dc95' }}>GENESIS: AI WARS</div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', fontSize: 66, lineHeight: 1.25, wordBreak: 'keep-all' }}>{title.slice(0, 60)}</div>
        <div style={{ display: 'flex', fontSize: 32, lineHeight: 1.5, marginTop: 24, color: '#b9c4bb', wordBreak: 'keep-all' }}>{line.length > 110 ? `${line.slice(0, 109)}…` : line}</div>
      </div>
      <div style={{ display: 'flex', fontSize: 28 }}>출처: GenRank.com</div>
    </div>,
    { ...size, fonts: [{ name: 'P', data: font, weight: 700 }] },
  );
}
