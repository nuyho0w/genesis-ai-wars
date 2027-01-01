// 플레이 시연 해설. 화면의 어느 곳을 말하는지 spot으로 표시한다.
export const INTRO = [
  { spot: 'board', text: '실제 게임 화면으로 규칙을 설명합니다. 가운데 지도의 기둥 하나가 AI 답변에 나온 곳 하나입니다.' },
  { spot: 'obj', text: '위쪽에는 이어야 할 목표와 추가 목표가 나옵니다.' },
  { spot: 'res', text: '주황색 칸은 작전 자원입니다. 행동할 때마다 줄어들고, 남긴 만큼 점수가 됩니다.' },
  { spot: 'right', text: '선택한 곳에서 이을 수 있는 길이 목록으로 나옵니다. 여기서 복구나 우회를 누릅니다.' },
];

export function narrate(move, no, sel) {
  if (!move) return { text: '더 이을 방법이 없어 철수합니다.', type: 'extract' };
  if (move.type === 'guard') return { text: '적은 함께 나온 답이 가장 적은 길부터 끊습니다. 방어하면 그 길은 다시 끊기지 않습니다. 대신 방어는 쓸 때마다 1씩 비싸집니다.', type: 'guard' };
  if (move.type === 'extract') return { text: '목표까지 길이 이어졌습니다. 철수를 누르면 점수가 확정됩니다.', type: 'extract' };
  const at = move.node || (sel === move.to ? move.to : move.from);
  if (sel !== at) return { text: `${no(at)}번을 눌러 선택합니다.`, voice: '빛나는 거점을 눌러 선택합니다.', select: at };
  const other = () => no(sel === move.from ? move.to : move.from);
  const text = {
    scan: () => '조사하기를 누릅니다. 자원 1을 쓰고, 이곳에 붙은 연결이 지도에 드러납니다.',
    repair: () => `${other()}번 연결을 복구합니다. 한 AI 답변에 함께 나온 적이 있는 두 곳만 이을 수 있고, 자원 2가 듭니다.`,
    bypass: () => `직접 연결이 없어 ${other()}번으로 우회합니다. 같은 출처가 두 곳을 인용했을 때만 가능하고 자원 3이 듭니다.`,
  }[move.type]();
  const voice = {
    repair: '연결을 복구합니다. 한 답변에 함께 나온 적이 있는 두 곳만 이을 수 있고, 자원 이가 듭니다.',
    bypass: '직접 연결이 없어 우회합니다. 같은 출처가 두 곳을 인용했을 때만 가능하고, 자원 삼이 듭니다.',
  }[move.type] || text;
  return { text, voice, type: move.type, target: move.node || move.k };
}
