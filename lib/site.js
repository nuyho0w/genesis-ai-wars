// 공개 주소. Vercel에 올리면 환경 변수를 따로 넣지 않아도 잡힌다.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const BASE_URL = process.env.SITE_URL || (host ? `https://${host}` : 'http://localhost:3000');
