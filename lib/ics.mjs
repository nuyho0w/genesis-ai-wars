// 휴대폰 달력이 여는 일정 파일(iCalendar). 시각은 보는 사람의 지역 시각을 쓴다.
const esc = (s) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
// 규격상 한 줄은 75바이트까지. 한글은 3바이트라 글자 단위로 나눈다.
const fold = (line) => {
  const size = (c) => new TextEncoder().encode(c).length;
  let out = '', n = 0;
  for (const c of line) { if (n + size(c) > 73) { out += '\r\n '; n = 1; } out += c; n += size(c); }
  return out;
};
// weekly를 주면 매주 같은 요일에 되풀이한다
export function event({ id, date, title, note, stamp, weekly }) {
  const day = date.replaceAll('-', '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GENESIS AI WARS//KO', 'BEGIN:VEVENT', `UID:${id}`, `DTSTAMP:${stamp}`, `DTSTART:${day}T100000`, `DTEND:${day}T101500`, ...(weekly ? ['RRULE:FREQ=WEEKLY'] : []),
    `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(note)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'TRIGGER:-PT10M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n');
}

// 일정 파일을 내려받게 한다 (브라우저에서만)
export function keep({ name, ...entry }) {
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const href = URL.createObjectURL(new Blob([event({ id: `${stamp}@genesis-ai-wars`, stamp, ...entry })], { type: 'text/calendar' }));
  Object.assign(document.createElement('a'), { href, download: `${name}.ics` }).click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
