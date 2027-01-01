// 1장 안내 문구. voice는 녹음된 음성과 짝이 맞는 번호 없는 문장이다.
export function coach(move, sel, no) {
  if (!move) return { text: '자원이 모자라 길을 이을 수 없다. 일시정지에서 처음부터 다시 해라.' };
  if (move.point) return { text: `지도에서 빛나는 ${no(move.point)}번 거점을 눌러라.`, voice: '지도에서 빛나는 거점을 눌러라.' };
  if (move.type === 'extract') return { text: '아래 「철수」 버튼을 눌러 결과를 확정해라. 남긴 자원이 많을수록 별이 늘어난다.' };
  if (move.type === 'scan') return { text: '「조사하기」를 눌러라. 이 거점에 붙은 길이 지도에 드러난다. (자원 1)' };
  if (move.type === 'repair') return { text: `오른쪽 목록에서 ${no(move.from === sel ? move.to : move.from)}번의 「복구」를 눌러라. 함께 답에 나온 두 곳을 잇는다. (자원 2)`, voice: '오른쪽 목록에서 복구를 눌러라. 함께 답에 나온 두 곳을 잇는다.' };
  if (move.type === 'verify') return { text: '점선 길은 함께 나온 답이 적어 약하다. 「검증」까지 해야 지날 수 있다. (자원 2)' };
  return { text: '직접 길이 없다. 같은 출처를 타고 넘는 「우회」를 눌러라. (자원 3)' };
}

export const STORY = ['긴장 풀어라. 내가 한 수씩 짚어 주겠다.', '신호가 돌아왔다. …방금 저 너머에서 누가 듣는 기척이 났는데.', '좋아. 목표의 신호가 가까워진다.', '해냈군. 끊겼던 답이 다시 흐르기 시작했다.'];
