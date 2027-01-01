import Manual from '../Manual';

const title = '규칙';
const description = '조사·복구·방어 비용과 점수 계산, 게임이 읽는 GenRank.com 데이터';
export const metadata = { title, description, alternates: { canonical: '/rules' }, openGraph: { title, description, url: '/rules', images: ['/opengraph-image'] } };

export default function Rules() {
  return (
    <>
      <h1>작전 교범</h1>
      <p><a href="/?demo=1">실제 게임 화면과 음성 해설로 보기</a></p>
      <Manual />
    </>
  );
}
