// 게임 설정. 등장하는 '노이즈'와 '관제관'은 가상이며, 실제 거점(기관)이 무엇을 했다고 말하지 않는다.
export const WHO = { hq: '관제관', me: '요원', foe: '노이즈' };

export const briefing = ({ start, goal, bonus, enemy = true, tutorial = false }) => [
  { who: 'hq', text: `첫 거점은 「${start.name}」. 네가 출발할 곳이다.`, voice: '여기가 첫 거점이다. 네가 출발할 곳이지.', focus: start.id },
  { who: 'hq', text: `목표는 「${goal.name}」. 두 거점 사이에 길을 다시 이어라.`, voice: '이곳이 목표다. 두 거점 사이에 길을 다시 이어라.', focus: goal.id },
  ...(bonus.length ? [{ who: 'hq', text: `여력이 있으면 「${bonus.map((b) => b.name).join('」, 「')}」까지 확보해라. 무리할 필요는 없다.`, voice: '여력이 있으면 추가 거점까지 확보해라. 무리할 필요는 없다.', focus: bonus[0].id }] : []),
  { who: 'hq', text: enemy ? '노이즈는 네가 이은 길을 끊으러 온다. 표적이 잡히면 알려 주겠다.' : '이번에는 방해가 없다. 천천히 길을 익혀라.' },
  ...(tutorial ? [
    { who: 'hq', text: '화면을 읽는 법이다. 위의 주황색 칸이 작전 자원이다. 행동할 때마다 줄어든다.', spot: 'res' },
    { who: 'hq', text: '지도 옆이 행동 창이다. 거점을 고르고 조사, 복구, 철수를 여기서 누른다.', spot: 'right' },
  ] : []),
];

export const REPORT = {
  scan: (name) => [`${name} 조사합니다.`, '확인. 연결 신호를 지도에 띄운다.'],
  repair: (name) => [`${name} 쪽 연결을 복구합니다.`, '신호가 돌아왔다.'],
  bypass: (name) => [`${name}(으)로 우회합니다.`, '같은 출처를 타고 넘었다. 좋아.'],
  guard: (name) => [`${name} 연결을 방어합니다.`, '방벽 전개.'],
};

export const ENDING = {
  '완전 성공': '모든 거점이 다시 이어졌다. 답변망이 살아났다. 훌륭했다, 요원.',
  '작전 성공': '목표까지 길이 열렸다. 남은 거점은 다음 작전으로 넘긴다.',
  '작전 실패': '신호가 닿지 않는다. 노이즈가 이번엔 앞섰다. 다시 준비해라.',
};
