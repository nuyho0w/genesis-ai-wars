// 첫 화면의 구도. 구역마다 건물이 서는 차례, 간격, 폭, 하늘, 길가 물건, 먼 구조물이 다르다.
// 높이는 언제나 답에 나온 횟수다. 여기서는 누가 어느 자리에 서는지만 정한다.
const near = (...spots) => (n) => (i) => Math.min(...spots.map((s) => Math.abs(i - s * (n - 1)))); // 그 자리에 가까울수록 높은 건물
const FORM = {
  peak: near(0.5), left: near(0.28), right: near(0.74), twin: near(0.17, 0.83), rise: near(1),
  valley: (n) => (i) => -Math.abs(i - (n - 1) / 2), rows: (n) => (i) => (i % 2 ? 0 : n) + Math.abs(i - (n - 1) / 2), // 높은 다섯 채가 뒷줄, 낮은 다섯 채가 앞줄
  wave: (n) => (i) => (i % 2 ? n : 0) + Math.abs(i - (n - 1) / 2),
};
// [구도, 하늘, 길가(0 골목, 1 정류장, 2 포장마차), 길가 뒤집기, 먼 구조물, 그 자리(%)]
const PLAN = {
  'services-health-dental': ['peak', 'night', 0, 0, 'pylon', 92], 'services-health-implant': ['twin', 'fog', 1, 0, 'crane', 50], 'services-health-orthodontics': ['valley', 'dawn', 2, 0, 'wheel', 50],
  'services-health-dermatology': ['right', 'dusk', 2, 1, 'wheel', 21], 'services-health-skin-procedures': ['rows', 'night', 1, 1, 'crane', 8], 'services-health-plastic-surgery': ['left', 'dusk', 0, 1, 'pylon', 84],
  'services-health-plastic-eyes': ['twin', 'dawn', 0, 0, 'wheel', 50], 'services-health-plastic-nose': ['rise', 'fog', 2, 0, 'crane', 22], 'services-health-plastic-body': ['rows', 'dusk', 2, 0, 'pylon', 88],
  'services-health-facial-contouring': ['wave', 'dawn', 0, 1, 'pylon', 90], 'services-health-antiaging-surgery': ['left', 'night', 2, 1, 'wheel', 85], 'services-health-ophthalmology': ['rows', 'dawn', 1, 1, 'wheel', 12],
};
const PLANS = Object.values(PLAN);
// 악당의 머리가 건물 위로 나오는 자리 (%)
const FOE = { peak: 75, left: 75, right: 35, twin: 50, rise: 35, valley: 50, wave: 70, rows: 74 };
const hash = (text) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function skyline(list, zone) {
  const seed = hash(zone), n = list.length, [form, sky, street, flip, mark, markAt] = PLAN[zone] || PLANS[seed % PLANS.length];
  const far = FORM[form](n), seats = Array.from({ length: n }, (_, i) => i).sort((a, b) => far(a) - far(b) || a - b), row = [];
  seats.forEach((seat, rank) => { row[seat] = list[rank]; }); // list는 횟수가 많은 차례
  // 골목: 쌍봉은 가운데를 벌리고, 나머지는 한두 군데만 벌린다
  const wide = form === 'rows' ? {} : form === 'twin' || form === 'valley' ? { [Math.floor(n / 2)]: form === 'twin' ? 1.1 : 0.7 } : { [2 + (seed % 3)]: 0.45, [6 + (seed % 2)]: 0.4 };
  let gone = 0;
  const dx = row.map((_, i) => (gone += wide[i] || 0)), look = [2, 1, 4, 0, 3, 1, 2, 0, 4, 3];
  return { form, sky, street, flip: !!flip, mark, markAt, foeAt: FOE[form], row: row.map((v, i) => ({ ...v, dx: +(dx[i] - gone / 2).toFixed(2), ds: +((((seed >>> (i * 2)) % 7) - 3) * 0.025).toFixed(3), look: look[(i + seed) % look.length], back: form === 'rows' && i % 2 === 1 })) };
}
