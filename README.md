# GENESIS: AI WARS
AI가 부른 치과 이름 열 개를 건물로 세우고, 신호를 쏘아 예약할 수 없는 곳을 무너뜨린 뒤 남은 곳을 길로 잇는 웹 게임. 데이터 출처: GenRank.com

배포: https://genesis-ai-wars.vercel.app

## 누가, 언제
AI가 알려 준 치과에 내일 전화하려는 밤, 걸기 전에 여는 사람.

AI에게 「임플란트로 유명한 치과 브랜드 어디야?」라고 물은 4주 동안의 답에서 자주 나온 이름 열 개 가운데 진료를 예약할 수 있는 곳은 0곳이었습니다(측정 주 2026-12-27, GenRank의 업체 설명 기준). 나머지는 임플란트를 만드는 회사나 제품입니다. 이 값은 측정 주마다 다시 계산하므로 지금 화면의 숫자와 다를 수 있습니다.

## 써 보는 순서
1. 첫 화면에서 **확인 신호 쏘기**를 누릅니다. 예약할 수 없는 건물이 무너지고 남은 수가 나옵니다.
2. **이름마다 근거 보기**에서 답에 나온 횟수, GenRank의 설명, 원본 링크를 확인합니다. 다른 질문을 고르면 건물이 바뀝니다.
3. **전화하기 전에 두 곳 비교**에서 두 곳을 나란히 보고, 물을 것과 날짜를 골라 달력에 넣거나 메모로 보냅니다.
4. **치과 답변망 잇기**를 누르면 본편이 시작됩니다. 무너진 거점에는 길을 놓을 수 없습니다.
5. 다음 측정 뒤에 다시 오면 지난번에 본 수, 담아 둔 곳의 바뀐 AI 수를 견줘 보여 줍니다.

AI 답변에 나온 기록이며 품질·진료 평가가 아닙니다. 「치과 브랜드」는 제품 상표로도 읽히므로, AI가 틀렸다는 뜻이 아니라 예약할 곳을 찾는 데는 맞지 않는다는 뜻입니다.

## 본편 규칙
출발 건물에서 목표 건물까지 길을 잇고 철수하면 점수를 받습니다. 전체 규칙은 `/rules`, 코드는 `lib/recovery.mjs`입니다.

| 행동 | 자원 | 하는 일 | 데이터 |
| --- | --- | --- | --- |
| 조사 | 1 | 그 건물에 붙은 길을 모두 봄 | |
| 복구 | 2 | 한 답에 함께 나온 두 곳을 이음 | `graph.edges`. 함께 나온 답의 수가 길의 세기 |
| 우회 | 3 | 같은 출처에 인용된 두 곳을 이음. 세기 0 | `graph.sources` |
| 방어 | 1부터 1씩 늘어남 | 적이 노리는 길을 잠금 | |

적은 이은 길 가운데 가장 약한 길을 예고한 뒤 끊습니다. 무작위가 없어 다음 표적을 미리 읽을 수 있습니다. 자원은 목표와 추가 목표를 잇는 최소 비용에 맞춰 임무마다 정합니다.

2026-12-27 측정 자료로 만든 20일 치 임무를 넓이 제한 탐색(빔 700)으로 풀어 보니, 오늘의 작전·4장·5장은 방어 없이는 별 3개를 얻는 풀이가 나오지 않았습니다.

## 구분하는 법
`lib/kind.mjs`가 GenRank `/entities/{slug}`의 설명 문장만 봅니다.
- 의원·병원·진료·시술·네트워크 등이 있으면 예약할 수 있는 곳
- 제조·제품·기업·브랜드·장치 등이 있으면 회사·제품
- 설명이 없거나 둘이 섞이면 「확인 안 됨」. 무너뜨리지도, 예약할 수 있는 곳으로 세지도 않습니다

실제 설명 21개로 시험합니다(`lib/kind.test.mjs`).

## 실행
1. `npm install`
2. `.env.example`을 `.env.local`로 복사하고 `GENRANK_API_KEY=` 뒤에 키 입력 (발급: https://www.genrank.com/api-key)
3. `npm run dev` 후 http://localhost:3000
4. 테스트: `npm test`

배포는 Next.js를 실행할 수 있는 곳(Vercel 등)에 올리고 환경 변수 `GENRANK_API_KEY`를 넣습니다. Vercel 밖이면 `SITE_URL`에 공개 주소를 넣어야 공유 그림·sitemap 주소가 맞습니다.

## 주소마다 다른 제목·설명·공유 그림
| 주소 | 내용 | 제목 | 공유 그림 |
| --- | --- | --- | --- |
| `/` `/?q={질문}` `/?c={구역}` | 게임 | AI가 부른 {구역} 10곳, 예약할 수 있는 곳만 남기기 | `app/opengraph-image.png` |
| `/c/{구역}` | 사실, 지도에 오른 곳, 질문 | {구역}: AI 답변에 함께 나온 곳 | `app/c/[key]/opengraph-image.js` |
| `/q/{질문}` | 자주 나온 곳과 구분, AI별 순서, 전화 준비 | 「{질문}」에 AI들이 답한 곳 | `app/q/[slug]/opengraph-image.js` |
| `/b/{브랜드}` | AI별 횟수, 주간 순위, 함께 나온 곳, 인용 출처 | {이름}: AI 답변에 나온 기록 | `app/b/[slug]/opengraph-image.js` |
| `/rules` | 규칙 | 규칙 | `app/rules/opengraph-image.js` |

이름·질문·구역 옆에는 그 데이터가 나온 GenRank.com의 `/e`, `/q`, `/c` 페이지 링크가 있습니다.

## 사용한 GenRank API 경로 (GET /api/v2, language=ko)
| 경로 | 쓰는 곳 |
| --- | --- |
| /runs | 마지막 측정 주 (바뀌면 캐시를 새로 읽음) |
| /categories | 작전 구역 목록 |
| /questions/{slug}/results | 첫 화면의 건물 열 채, /q |
| /entities/{slug} | 무너질 곳을 가리는 설명, 공식 사이트, /b |
| /entities/{id}/overview | /b |
| /categories/{key}/graph | 게임 지도, 발견 문장, /c |
| /categories/{key}/matrix | 몇 개의 AI가 불렀는지, AI마다 다른 답, /c, /b |
| /categories/{key}/rankings | 지난 측정과 비교한 순위 변화, /c |
| /categories/{key}/questions | 질문 목록, /c, sitemap |

## 느리거나 비었거나 막혔을 때
| 상황 | 화면 | 코드 |
| --- | --- | --- |
| 8초 안에 다 오지 않음 | 느리다는 안내와 다시 불러오기. 요청은 뒤에서 끝내 저장해 다음에는 바로 열림 | `soon` (`lib/genrank.js`) |
| 새 측정 주에 호출 한도를 넘음 | 저장해 둔 지난주 응답을 그 측정 주와 함께 표시 | `api` (`lib/genrank.js`) |
| 업체 설명을 절반 넘게 못 읽음 | 몇 곳을 못 읽었는지 알리고 신호를 막음 | `app/Towers.js` |
| 키 없음, API 오류 | 이유와 다시 불러오기 | `REASON` (`lib/genrank.js`), `app/page.js` |
| 구역이 작아 임무를 못 만듦 | 기본 구역으로 가는 단추 | `app/Game.js` |

응답은 하루, 업체 설명은 30일 저장합니다. 키는 서버에서만 읽습니다.

## 화면
휴대폰(폭 390px): 첫 화면, 신호를 쏜 뒤, 두 곳 비교, 질문 페이지

<img src="docs/phone-1.webp" width="195" alt="휴대폰 첫 화면. 이름표가 붙은 건물 열 채와 확인 신호 쏘기 단추"> <img src="docs/phone-2.webp" width="195" alt="건물이 모두 무너지고 10곳 중 예약할 수 있는 곳은 0곳이라고 나온 화면"> <img src="docs/phone-3.webp" width="195" alt="두 치과를 비교하고 전화로 물을 것과 날짜를 고르는 화면"> <img src="docs/phone-4.webp" width="195" alt="질문 페이지. 이름마다 횟수, 구분, GenRank 원본 링크">

PC(폭 1440px): 첫 화면, 오늘의 작전

<img src="docs/pc-1.webp" width="400" alt="PC 첫 화면"> <img src="docs/pc-2.webp" width="400" alt="밤 동네의 건물 열네 채 사이에 이을 수 있는 길과 함께 나온 답의 수가 적히고, 오른쪽에 작업 지시서가 놓인 작전 화면">

화면은 2026-12-27 측정 자료로 찍었습니다.

## 화면 기준
- 폭 320px부터 한 칸, 1000px부터 여러 칸. 320·390·768·1440px에서 첫 화면과 `/c`, `/q`, `/b`, `/rules`를 재어 페이지 가로 넘침 0, 누르는 곳 높이 44px 이상(글 속 링크와 작전판 위의 건물 제외)을 확인했습니다.
- 장면은 세 가지 물건으로만 나눕니다. 보는 것은 Blender로 만든 밤 동네와 거리, 읽고 고르는 것은 작업 지시서 종이, 누르는 것은 공사장 안전 표지의 노란색입니다.
- 색: 밤 `#0c1115`, 종이 `#e7dfc9`, 먹 `#1d1b17`, 누를 곳 `#f5c518`, 위험 `#d23c22`, 건물 번호판 `#1f4f8f`.
- 글꼴: 제목과 단추는 손으로 자른 아크릴 간판에서 나온 도현체, 본문은 Pretendard. 간판은 세로쓰기.
- 움직임 줄이기 설정에서는 무너지는 연출 없이 결과를 바로 보여 줍니다.

## AI 도구 사용 범위
기획 초안: ChatGPT. 기획 정리와 코드 작성: Claude. 대사 음성: Supertonic 3 합성.

## 그림·음성·글꼴
- 인물 그림: `python scripts/characters.py` (Blender 파이썬 모듈 bpy) → `public/char`
- 건물 모델: `scripts/kit.py`. 벽돌과 타일, 창 안의 방, 가게 간판, 실외기, 물탱크를 만드는 공통 부품입니다. 아래 두 스크립트가 함께 씁니다
- 작전판 동네: `python scripts/district.py` (bpy, numpy) → `public/district`, `lib/district.json`. 전기가 나간 동네 한 장 위에, 건물마다 불만 켜서 따로 그린 그림을 더합니다. 그래서 불을 켜면 길과 물에 번진 빛까지 나옵니다
- 첫 화면 건물, 1층 가게, 잔해: `python scripts/city.py` (bpy) → `public/city`. 무너지는 조각과 먼지는 `app/Ruin.js`가 같은 그림을 잘라 캔버스에 그립니다
- 밤하늘, 젖은 길과 길가의 물건, 옥상 간판 로고, 종이 결: `python scripts/street.py <RussoOne-Regular.ttf>` (bpy, Pillow) → `public/city/{sky,street,curb}.webp`, `public/logo`, `public/paper.webp`. 로고 글자는 Russo One (SIL OFL 1.1)
- 음성: `python scripts/voice.py <Supertonic 3 모델 폴더>` → `public/voice`, `lib/voices.json`. 사람이 녹음한 것이 아닌 AI 합성 음성입니다. 모델: Supertone Supertonic 3 (OpenRAIL-M). 무전기 효과(대역 제한, 잡음, 송신음)는 `scripts/voice.py`가 ffmpeg로 입힙니다. 직접 녹음한 mp3를 같은 이름으로 덮어쓰면 바뀝니다.
- 글꼴: Pretendard, 도현체 Do Hyeon (SIL OFL 1.1). 공유 그림에는 `public/fonts/Pretendard-Bold.woff`를 씁니다.
