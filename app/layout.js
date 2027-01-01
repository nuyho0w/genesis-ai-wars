import './globals.css';
import { BASE_URL } from '../lib/site';

export const viewport = { themeColor: '#0c1115', colorScheme: 'light' };

export const metadata = {
  metadataBase: new URL(BASE_URL),
  title: { default: 'GENESIS: AI WARS', template: '%s | GENESIS: AI WARS' },
  description: 'AI가 부른 이름 열 개 중 예약할 수 있는 곳만 흔들어 남기고, 아침까지 지켜 전화하는 게임. GenRank.com의 AI 답변 데이터로 만듭니다',
};

export default function Layout({ children }) {
  return (
    <html lang="ko">
      <head><link rel="preload" href="/fonts/PretendardVariable.woff2" as="font" type="font/woff2" crossOrigin="" /></head>
      <body>
        <header><a href="/"><img src="/logo/genesis.webp" width="170" height="90" alt="GENESIS: AI WARS" /></a><a href="/rules">규칙</a></header>
        <main>{children}</main>
        <footer>출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> (<a href="https://www.genrank.com/methodology">계산 방법</a>). AI 답변에 나온 기록이며 품질·진료 평가가 아닙니다. 지켰는지 끊겼는지는 게임의 결과이고 GenRank의 평가가 아닙니다.</footer>
      </body>
    </html>
  );
}
