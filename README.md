# GENESIS: AI WARS
치과 같은 곳을 예약하기 전에, AI 답변에 함께 나온 곳을 3분 지도 게임으로 확인하는 웹 게임. 데이터 출처: GenRank.com

## 누가, 언제
처음 갈 곳을 고르기 전에 AI에게 물어볼까 하는 사람. 첫 화면에서 오늘의 발견을 읽고, 게임으로 연결을 따라간 뒤, 결과에서 후보를 지도에서 찾거나 담아 둡니다. 새 주 측정이 나오면 지도가 달라집니다.

AI 답변에 나온 기록이며 품질·진료 평가가 아닙니다.

## 실행
1. `npm install`
2. `.env.example`을 `.env.local`로 복사하고 `GENRANK_API_KEY=` 뒤에 키 입력 (발급: https://www.genrank.com/api-key)
3. `npm run dev` 후 http://localhost:3000
4. 테스트: `npm test`

## 배포
Next.js를 실행할 수 있는 곳(Vercel 등)에 올리고 환경 변수 `GENRANK_API_KEY`를 넣습니다. Vercel 밖이면 `SITE_URL`에 공개 주소를 넣어야 공유 그림·sitemap 주소가 맞습니다.

## 주소
- `/` 게임 · `/rules` 규칙
- `/c/{구역}` 데이터에서 확인한 사실, 지도에 오른 곳, AI에게 물은 질문
- `/q/{질문}` 그 질문의 4주 언급 횟수와 AI별 순서
- `/b/{브랜드}` AI별 횟수, 주간 순위, 함께 나온 곳, 인용 출처

## 사용한 GenRank API 경로 (GET /api/v2, language=ko)
| 경로 | 쓰는 곳 |
| --- | --- |
| /runs | 마지막 측정 주 (바뀌면 캐시를 새로 읽음) |
| /categories | 작전 구역 목록 |
| /categories/{key}/graph | 게임 지도, 첫 화면 지구본의 답변망, 발견 문장, /c |
| /categories/{key}/rankings | 지난 측정과 비교한 순위 변화 (첫 화면, /c) |
| /categories/{key}/matrix | AI마다 다른 답, /c, /b, 첫 화면 |
| /categories/{key}/questions | 첫 화면의 질문, /c, sitemap |
| /questions/{slug}/results | /q |
| /entities/{slug}, /entities/{id}/overview | /b |

응답은 하루 캐시하고, 새 측정 주가 확인되면(1시간마다 확인) 다시 읽습니다. 키는 서버에서만 읽습니다. 빈 결과·느린 응답·오류는 화면에 안내합니다.

## AI 도구 사용 범위
기획 초안: ChatGPT. 기획 정리와 코드 작성: Claude. 대사 음성: Supertonic 3 합성.

## 그림·음성·글꼴
- 인물 그림: `python scripts/characters.py` (Blender 파이썬 모듈 bpy) → `public/char`
- 음성: `python scripts/voice.py <Supertonic 3 모델 폴더>` → `public/voice`, `lib/voices.json`. 사람이 녹음한 것이 아닌 AI 합성 음성입니다. 모델: Supertone Supertonic 3 (OpenRAIL-M). 무전기 효과(대역 제한, 잡음, 송신음)는 `scripts/voice.py`가 ffmpeg로 입힙니다. 직접 녹음한 mp3를 같은 이름으로 덮어쓰면 바뀝니다.
- 지구 텍스처(`public/globe`): [three-globe](https://github.com/vasturiano/three-globe) 2.45.7 (MIT) 패키지의 NASA Blue Marble·Black Marble 영상을 줄여 사용. 지구본 위 구역·업체 위치는 실제 지리와 관련 없습니다.
- 로고: `scripts/logo.py`(Blender)로 렌더한 3D 금속 로고, 글자는 Russo One (SIL OFL 1.1)
- 글꼴: Pretendard, Black Han Sans (SIL OFL 1.1). 공유 그림에는 `public/fonts/Pretendard-Bold.woff`를 씁니다.
