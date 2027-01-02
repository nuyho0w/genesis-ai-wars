// 녹음할 문장 목록. [화자, 문장]
import { NAR, OPER, SAY } from '../lib/lines.mjs';

const { hello, ...heard } = SAY;
const all = [...Object.values(heard).map((line) => line(10)), SAY.offer(0), SAY.cut(1), SAY.cut(2)];
console.log(JSON.stringify([...new Set(all.map((l) => l.voice || l.text))].map((text) => ['foe', text]).concat(Object.values(NAR).map((text) => ['nar', text]), Object.values(OPER).map((text) => ['oper', text]))));
