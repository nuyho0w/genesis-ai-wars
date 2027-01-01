export default function Loading() {
  return (
    <div className="boot" role="status">
      <i aria-hidden="true" />
      <p>작전 지도를 불러오는 중입니다.</p>
      <p className="slow">GenRank 응답이 느립니다. 10초 안에 오지 않으면 안내가 나옵니다.</p>
    </div>
  );
}
