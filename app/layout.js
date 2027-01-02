import './globals.css';
import { WHAT } from '../lib/lines.mjs';
import { BASE_URL } from '../lib/site';

export const viewport = { themeColor: '#0c1115', colorScheme: 'dark' };

export const metadata = {
  metadataBase: new URL(BASE_URL),
  title: { default: 'GENESIS: AI WARS', template: '%s | GENESIS: AI WARS' },
  description: `${WHAT}. GenRank.com의 AI 답변 데이터로 만듭니다`,
};

export default function Layout({ children }) {
  return (
    <html lang="ko">
      <head><link rel="preload" href="/fonts/pretendard-core.woff2" as="font" type="font/woff2" crossOrigin="" /></head>
      <body>
        <header><a href="/"><img src="/logo/genesis.webp" width="170" height="90" alt="GENESIS: AI WARS" /></a><a href="/rules">규칙</a></header>
        <main>{children}</main>
        <footer>출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> (<a href="https://www.genrank.com/methodology">계산 방법</a>). AI 답변에 나온 기록이며 품질·진료 평가가 아닙니다. 병원인지 아닌지는 업체 설명을 게임 규칙으로 나눈 것이고 GenRank의 평가가 아닙니다.</footer>
      </body>
    </html>
  );
}
