// 한 줄 소개의 세 단계. 지금 어디에 있는지 모든 장면에서 같은 모양으로 보인다
export default function Steps({ at }) {
  return <ol className="steps" aria-label="진행 단계">{['골라내기', '알아보기', '전화하기'].map((name, i) => <li key={name} className={i + 1 < at ? 'past' : ''} aria-current={i + 1 === at ? 'step' : undefined}><b>{i + 1}</b>{name}</li>)}</ol>;
}
