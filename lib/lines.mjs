// 관제관과 노이즈의 대사. 둘 다 게임 속 가상 인물이고, 실제 병원이 무엇을 했다고 말하지 않는다. voice는 번호를 뺀 녹음용 문장이다.
// 거리에서 밤으로 넘어가는 컷신: 왜 지켜야 하는지
export const brief = (left) => [
  { who: 'foe', text: left ? '남은 곳이 있네요? 그럼 거기로 가는 전화줄을 끊어 드리죠.' : '다 무너졌네요. 예약되는 병원으로 가는 전화줄도 끊어 드리죠.' },
  { text: '아침 여덟 시면 진료가 시작된다. 그때까지 전화줄이 이어져 있는 곳에만 전화할 수 있다.' },
  { text: 'AI의 같은 답에 나온 병원끼리는 줄을 이을 수 있다. 놈은 가장 약한 줄부터 끊는다.' }];
export const PICK = { text: '아침까지 지킬 세 곳이다. 마음에 안 들면 지도에서 다른 건물을 눌러 바꿔라.', voice: '아침까지 지킬 세 곳이다. 마음에 안 들면 지도에서 바꿔라.' };
export const WATCH = [null,
  { text: '자정이다. 이제 놈은 한 시간 전에야 낌새를 보인다.' },
  { text: '새벽 네 시. 놈이 쉬지 않고 끊는다. 아침까지만 버텨라.' }];
export const CUT = { text: '연 결 을  끊 었 다.', who: 'foe' };
export const BLOCK = { text: '방 벽 …  다 음 엔  뚫 는 다.', who: 'foe' };
export const DOWN = { text: '한 곳과 연락이 끊겼다. 남은 곳을 지켜라.' };
export const DAWN = { 0: { text: '아침이 왔지만 모두 연락이 끊겼다. 오늘 밤에 다시 해 보자.' }, 1: { text: '아침이다. 그래도 한 곳은 지켰다.' }, 2: { text: '아침이다. 두 곳을 지켜 냈다. 나란히 놓고 견줘 봐라.' }, 3: { text: '아침이다. 세 곳 모두 지켜 냈다. 이제 전화를 걸 차례다.' } };

// 첫날 밤의 안내. move는 night.mjs의 advise가 고른 다음 한 수, sel은 지금 고른 건물
export function coach(move, sel, no, held = []) {
  const { type, target, from, to } = move;
  if (type === 'guard') return { text: '빨간 줄이 곧 끊긴다. 「막기」를 눌러라. 같은 줄은 막을수록 퓨즈가 더 든다.', press: 'guard' };
  if (type === 'wait') return { text: '지금은 기다려라. 한 시간마다 퓨즈가 두 개씩 찬다.', press: 'wait' };
  if (type === 'scan') return sel === target ? { text: held.includes(target) ? '「조사」를 눌러라. 이 병원의 기록이 수첩에 적히고, 전지가 두 칸 늘어난다.' : '「조사」를 눌러라. 이 병원의 기록이 수첩에 적히고, 가려진 길이 보인다.', press: 'scan' } : { text: `빛나는 ${no(target)}번 건물을 눌러라.`, voice: '빛나는 건물을 눌러라.', point: target };
  if (sel !== from && sel !== to) return { text: `빛나는 ${no(from)}번 건물을 눌러라.`, voice: '빛나는 건물을 눌러라.', point: from };
  const other = no(sel === from ? to : from);
  return type === 'repair' ? { text: `목록에서 ${other}번의 「잇기」를 눌러라. 같은 답에 함께 나온 두 곳을 잇는다.`, voice: '목록에서 잇기를 눌러라. 같은 답에 함께 나온 두 곳을 잇는다.', press: target }
    : { text: `${other}번의 「우회」를 눌러라. 같은 출처에 나온 두 곳을 잇는다. 가장 먼저 끊긴다.`, voice: '우회를 눌러라. 같은 출처에 나온 두 곳을 잇는다. 가장 먼저 끊긴다.', press: target };
}
