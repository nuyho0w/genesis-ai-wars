// 녹음할 문장 목록. [화자, 문장]
import { brief, BLOCK, CUT, DAWN, DOWN, PICK, WATCH, coach } from '../lib/lines.mjs';

const no = () => 1, x = { from: 'a', to: 'b', target: 'a' };
const all = [...brief(1), brief(0)[0], PICK, ...WATCH.slice(1), CUT, BLOCK, DOWN, ...Object.values(DAWN), ...['guard', 'wait', 'scan', 'repair', 'bypass'].map((type) => coach({ ...x, type }, 'a', no)), coach({ ...x, type: 'scan' }, 'a', no, ['a']), coach({ ...x, type: 'scan' }, 'z', no)];
console.log(JSON.stringify(all.map((l) => [l.who || 'hq', l.voice || l.text])));
