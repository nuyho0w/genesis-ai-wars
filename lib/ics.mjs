// 휴대폰 달력이 여는 일정 파일(iCalendar). 시각은 보는 사람의 지역 시각을 쓴다.
const esc = (s) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
// 규격상 한 줄은 75바이트까지. 한글은 3바이트라 글자 단위로 나눈다.
const fold = (line) => {
  const size = (c) => new TextEncoder().encode(c).length;
  let out = '', n = 0;
  for (const c of line) { if (n + size(c) > 73) { out += '\r\n '; n = 1; } out += c; n += size(c); }
  return out;
};
export function event({ id, date, title, note, stamp }) {
  const day = date.replaceAll('-', '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GENESIS AI WARS//KO', 'BEGIN:VEVENT', `UID:${id}`, `DTSTAMP:${stamp}`, `DTSTART:${day}T100000`, `DTEND:${day}T101500`,
    `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(note)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'TRIGGER:-PT10M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n');
}
