import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export default async function Image() {
  const logo = `data:image/png;base64,${(await readFile(join(process.cwd(), 'public/logo/genesis.png'))).toString('base64')}`;
  return new ImageResponse(
    <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', background: '#0a0e0c', border: '10px solid #b8862f' }}>
      <img src={logo} width={1020} height={468} alt="" />
    </div>,
    size,
  );
}
