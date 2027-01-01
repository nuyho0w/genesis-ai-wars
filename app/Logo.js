// 게임 로고. 그림은 scripts/logo.py로 렌더한다.
export default function Logo({ compact }) {
  return <img className={`wordmark${compact ? ' compact' : ''}`} src="/logo/genesis.webp" width="1200" height="550" alt="GENESIS: AI WARS" />;
}
