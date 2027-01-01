// 글자 대신 게임 아이콘(scripts/logo.py)으로 보이는 버튼. 이름은 label로 읽힌다.
export default function Icon({ label, name, className = '', ...props }) {
  return <button {...props} className={`icon ${className}`} aria-label={label} title={label}><img src={`/logo/icon-${name}.webp`} width="26" height="26" alt="" /></button>;
}
