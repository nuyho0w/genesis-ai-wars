import STAGE from './stage.json' with { type: 'json' };

// 첫 화면의 거리: 구역마다 구도와 하늘이 다르고, 답에 많이 나온 이름일수록 높은 건물에 간판을 단다.
// 구도는 scripts/stage.py의 세 가지. bend: 가운데가 솟은 거리, gate: 길이 안으로 뻗은 사거리, hill: 앞뒤 두 줄
const PLAN = {
  'services-health-dental': ['bend', 'night'],
  'services-health-implant': ['gate', 'fog'],
  'services-health-orthodontics': ['hill', 'dawn'],
  'services-health-dermatology': ['hill', 'dusk'],
  'services-health-skin-procedures': ['gate', 'night'],
  'services-health-plastic-surgery': ['bend', 'dusk'],
  'services-health-plastic-eyes': ['gate', 'dawn'],
  'services-health-plastic-nose': ['hill', 'fog'],
  'services-health-plastic-body': ['gate', 'dusk'],
  'services-health-facial-contouring': ['bend', 'dawn'],
  'services-health-antiaging-surgery': ['bend', 'fog'],
  'services-health-ophthalmology': ['hill', 'night'],
};
const PLANS = Object.values(PLAN);
const high = (stage) => STAGE[stage].lots.map((lot, i) => ({ ...lot, i })).sort((a, b) => b.tall - a.tall);

// 자리 열 곳을 왼쪽부터 준다. 이름이 열 개가 안 되면 남는 자리는 v가 없다. phone은 세로 화면에서 그 이름이 서는 자리
export function skyline(names, zone = '') {
  const [stage, sky] = PLAN[zone] || PLANS[[...zone].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % PLANS.length];
  const phone = high('tall'), lots = high(stage).map((lot, rank) => ({ v: names[rank], pc: lot, phone: phone[rank] }));
  return { stage, sky, lots: lots.sort((a, b) => a.pc.x - b.pc.x) };
}

// 간판 글자 크기(장면 폭에 대한 %)와 줄 수. 라틴 글자는 눕혀 쓰므로 길이를 절반 남짓 차지하고, 한 줄이 너무 작아지면 두 줄로 나눈다
export function lettering(name, [, , w, h], [width, height]) {
  const long = [...name].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : 0.62), 0), tall = h * height / width;
  const one = Math.min(w * 0.72, (tall * 0.9) / (long * 1.06)), two = Math.min(w * 0.41, (tall * 0.9) / (Math.ceil(long / 2 + 1) * 1.06));
  return two > one * 1.3 ? { size: +(two * 100).toFixed(3), lines: 2 } : { size: +(one * 100).toFixed(3), lines: 1 };
}
