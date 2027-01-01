import Manual from '../Manual';

const title = '규칙';
const description = '묻기, 흔들기, 지키기, 전화하기의 규칙과 게임이 읽는 GenRank.com 데이터';
export const metadata = { title, description, alternates: { canonical: '/rules' }, openGraph: { title, description, url: '/rules' } };

export default function Rules() {
  return (
    <>
      <h1>규칙</h1>
      <Manual />
    </>
  );
}
