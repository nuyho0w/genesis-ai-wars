// 통신 화면의 인물. 그림은 scripts/characters.py로 렌더한다. 관제관·요원·노이즈는 게임 속 가상 인물이다.
export default function Face({ who, mood, talking }) {
  return <img className={`face ${who}${mood ? ` ${mood}` : ''}${talking ? ' talking' : ''}`} src={`/char/${who}.webp`} width="720" height="840" alt="" />;
}
