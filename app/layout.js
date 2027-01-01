import './globals.css';
import { BASE_URL } from '../lib/site';

export const viewport = { themeColor: '#070b09', colorScheme: 'dark' };

export const metadata = {
  metadataBase: new URL(BASE_URL),
  title: { default: 'GENESIS: AI WARS', template: '%s | GENESIS: AI WARS' },
  description: 'AI가 함께 추천하는 곳들을 길로 잇는 3분 전략 게임. GenRank.com의 AI 답변 데이터로 만든 지도',
};

export default function Layout({ children }) {
  return (
    <html lang="ko">
      <head><link rel="preload" href="/fonts/PretendardVariable.woff2" as="font" type="font/woff2" crossOrigin="" /></head>
      <body>
        <header><a href="/">GENESIS: AI WARS</a><a href="/rules">규칙</a></header>
        <main>{children}</main>
        <footer>출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> (<a href="https://www.genrank.com/methodology">계산 방법</a>). AI 답변에 나온 기록이며 품질·진료 평가가 아닙니다. 작전 판정은 이 게임의 규칙이고 GenRank의 평가가 아닙니다.</footer>
      </body>
    </html>
  );
}
