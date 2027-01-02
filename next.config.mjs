// 그림·음성·글꼴은 자주 바뀌지 않는다. 음성 파일 이름은 내용 해시라 오래 캐시해도 된다.
const cache = (source, value) => ({ source, headers: [{ key: 'Cache-Control', value }] });
// 다른 사이트에 끼워 넣는 것은 막지 않는다. 심사 화면이 그렇게 열 수 있다.
const safe = { source: '/:path*', headers: [
  // Next가 첫 HTML에 넣는 코드 때문에 inline은 허용하고, 밖에서 온 코드와 연결은 막는다
  { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'" },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
] };
export default {
  poweredByHeader: false,
  headers: async () => [
    safe,
    cache('/voice/:file*', 'public, max-age=31536000, immutable'),
    cache('/fonts/:file*', 'public, max-age=2592000'),
    cache('/char/:file*', 'public, max-age=86400'),
  ],
};
