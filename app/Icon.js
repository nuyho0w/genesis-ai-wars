const SHAPE = {
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z', play: 'M7 4v16l13-8z',
  'sound-on': 'M3 9v6h4l6 5V4L7 9zM16 8.5a5 5 0 0 1 0 7l1.4 1.4a7 7 0 0 0 0-9.8zM18.8 5.7a9 9 0 0 1 0 12.6l1.4 1.4a11 11 0 0 0 0-15.4z',
  'sound-off': 'M3 9v6h4l6 5V4L7 9zM16 9.4 17.4 8l2.1 2.1L21.6 8 23 9.4l-2.1 2.1 2.1 2.1-1.4 1.4-2.1-2.1-2.1 2.1-1.4-1.4 2.1-2.1z',
};
// 글자 대신 모양으로 보이는 버튼. 이름은 label로 읽힌다.
export default function Icon({ label, name, className = '', ...props }) {
  return <button {...props} className={`icon ${className}`} aria-label={label} title={label}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={SHAPE[name]} /></svg></button>;
}
