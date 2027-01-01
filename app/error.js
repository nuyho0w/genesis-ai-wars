'use client';
export default function Error({ reset }) {
  return <div className="notice" role="alert">화면을 만들지 못했습니다. <button onClick={reset}>다시 불러오기</button></div>;
}
