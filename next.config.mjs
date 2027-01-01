// 그림·음성·글꼴은 자주 바뀌지 않는다. 음성 파일 이름은 내용 해시라 오래 캐시해도 된다.
const cache = (source, value) => ({ source, headers: [{ key: 'Cache-Control', value }] });
export default {
  headers: async () => [
    cache('/voice/:file*', 'public, max-age=31536000, immutable'),
    cache('/fonts/:file*', 'public, max-age=2592000'),
    cache('/char/:file*', 'public, max-age=86400'),
  ],
};
