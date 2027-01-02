const SHAPE = {
  'sound-on': 'M3 9v6h4l6 5V4L7 9zM16 8.5a5 5 0 0 1 0 7l1.4 1.4a7 7 0 0 0 0-9.8zM18.8 5.7a9 9 0 0 1 0 12.6l1.4 1.4a11 11 0 0 0 0-15.4z',
  'sound-off': 'M3 9v6h4l6 5V4L7 9zM16 9.4 17.4 8l2.1 2.1L21.6 8 23 9.4l-2.1 2.1 2.1 2.1-1.4 1.4-2.1-2.1-2.1 2.1-1.4-1.4 2.1-2.1z',
  film: 'M5 4v16l15-8z',
  phone: 'M6.6 3 10 3.4l1.3 4.5-2.2 2a13 13 0 0 0 5 5l2-2.2 4.5 1.3.4 3.4c-.1 1.6-1.3 2.9-2.9 3C10.2 20.9 3.1 13.8 3.5 5.9 3.6 4.3 5 3.1 6.6 3z',
  look: 'M10 3a7 7 0 0 1 5.600 11.200L21 19.600 19.600 21l-5.400-5.400A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
  talk: 'M4 4h16v12h-9l-5 4v-4H4z',
  date: 'M7 3h2v2h6V3h2v2h3v15H4V5h3zM6 10v8h12v-8z',
  cut: 'M5 7.200 7.200 5 12 9.800 16.800 5 19 7.200 14.200 12 19 16.800 16.800 19 12 14.200 7.200 19 5 16.800 9.800 12z',
};
export const Shape = ({ name }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={SHAPE[name]} /></svg>;
// 글자 대신 모양으로 보이는 버튼. 이름은 label로 읽힌다.
export default function Icon({ label, name, className = '', ...props }) {
  return <button {...props} className={`icon ${className}`} aria-label={label} title={label}><Shape name={name} /></button>;
}
