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
// turn: 몇 번째 판인지. 추리할 때는 이름과 건물의 짝을 섞어, 첫 화면에서 외운 자리로 답을 알 수 없게 한다
const shuffle = (names, turn) => { let n = turn + 1; return names.map((v) => [(n = (n * 48271) % 2147483647), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); };
export function skyline(given, zone = '', turn = 0) {
  const names = turn ? shuffle(given, turn) : given;
  const [stage, sky] = PLAN[zone] || PLANS[[...zone].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % PLANS.length];
  const phone = high('tall'), lots = high(stage).map((lot, rank) => ({ v: names[rank], pc: lot, phone: phone[rank] }));
  return { stage, sky, lots: lots.sort((a, b) => a.pc.x - b.pc.x) };
}

// 간판 한 줄이 길면 나눌 자리: 가운데에 가장 가까운 띄어쓰기, 없으면 절반
export function halves(name) {
  const mid = name.length / 2, gap = [...name].flatMap((c, i) => (c === ' ' ? [i] : [])).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
  return gap ? [name.slice(0, gap), name.slice(gap + 1)] : [name.slice(0, Math.ceil(mid)), name.slice(Math.ceil(mid))];
}

// 간판 글자 크기(장면 폭에 대한 %)와 줄 수. 한글이 든 이름은 한 자씩 내려 쓰고, 라틴 글자만 있으면 눕혀 쓴다
export function lettering(name, [, , w, h], [width, height]) {
  const tall = h * height / width, stack = /[가-힣]/.test(name), long = (s) => (stack ? s.replaceAll(' ', '').length : s.length * 0.47);
  const one = Math.min(w * 0.72, (tall * 0.9) / (long(name) * 1.06)), two = stack ? Math.min(w * 0.42, (tall * 0.9) / (Math.max(...halves(name).map(long)) * 1.06)) : 0;
  return { stack, size: +(Math.max(two > one * 1.3 ? two : 0, one) * 100).toFixed(3), lines: two > one * 1.3 ? 2 : 1 };
}
