// 녹음할 문장 목록을 게임 데이터에서 뽑는다. [화자, 문장]
import { CHAPTERS, EPILOGUE, PROLOGUE } from '../lib/campaign.mjs';
import { INTRO, narrate } from '../lib/demo.mjs';
import { REPORT, briefing, stage } from '../lib/story.mjs';
import { coach } from '../lib/tutorial.mjs';

const x = { id: 'a', name: 'A' };
const all = [...PROLOGUE, ...EPILOGUE, ...CHAPTERS.flatMap((c) => [...c.intro, ...c.outro])].map((l) => [l.who, l.voice || l.text]);
for (const enemy of [true, false]) for (const l of briefing({ code: 'x', start: x, goal: x, bonus: [x], enemy, tutorial: true })) all.push([l.who, l.voice || l.text]);
for (const l of INTRO) all.push(['hq', l.text]);
const no = () => 1;
for (const m of [null, { type: 'guard' }, { type: 'extract' }, { type: 'scan', node: 'a' }, ...['scan', 'repair', 'verify', 'bypass'].map((type) => ({ type, from: 'b', to: 'c', k: 'b|c' }))]) {
  const n = narrate(m, no, m?.node || 'b'); all.push(['hq', n.voice || n.text]);
}
all.push(['hq', narrate({ type: 'scan', node: 'a' }, no, 'z').voice]);
all.push(['hq', '작전이 끝났습니다. 결과 화면에서 별과 점수, 그리고 데이터에서 찾은 사실을 확인합니다.']);
for (const m of [null, { point: 'a' }, ...['extract', 'scan', 'repair', 'verify', 'bypass'].map((type) => ({ type, from: 'a', to: 'b' }))]) { const t = coach(m, 'a', no); all.push(['hq', t.voice || t.text]); }
for (const r of Object.values(REPORT)) all.push(['hq', r('A')[1]]);
for (const o of [{ linked: 0 }, { linked: 1 }, { win: true, open: ['a'], left: 8 }, { win: true, open: [], left: 0 }]) all.push(['hq', `새 임무: ${stage({ linked: 1, win: false, open: [], left: 8, ...o }).title}.`]);
for (const t of ['표적 포착. 적이 연결 하나를 노린다.', '연결을 지켜 냈다.', '연결이 끊겼다. 경로를 다시 확인해라.']) all.push(['hq', t]);
for (const t of ['방 벽 …  다 음 엔  뚫 는 다.', '연 결 을  끊 었 다.']) all.push(['foe', t]);
console.log(JSON.stringify([...new Map(all.map((l) => [l.join('|'), l])).values()]));
