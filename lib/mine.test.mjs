import test from 'node:test';
import assert from 'node:assert/strict';
import { MOST, daily, pull } from './mine.mjs';

test('AI 답을 그대로 붙여 넣어도 이름만 남는다', () => {
  assert.deepEqual(pull('임플란트로 유명한 곳을 추천해 드릴게요.\n\n1. **오스템임플란트** - 국내 점유율 1위입니다.\n2. **유디치과**: 전국에 지점이 있습니다.\n3) 플란치과 (강남)\n\n예약 전에 확인하세요.'), ['오스템임플란트', '유디치과', '플란치과']);
  assert.deepEqual(pull('- 연세대학교 치과대학병원\n- Neo dental implants (Neo Biotech)\n• 디오'), ['연세대학교 치과대학병원', 'Neo dental implants', '디오']);
});

test('쉼표나 줄바꿈으로 적은 이름, 겹친 이름, 너무 많은 이름', () => {
  assert.deepEqual(pull('유디치과, 덴티움\n유디치과'), ['유디치과', '덴티움']);
  assert.equal(pull(Array.from({ length: 20 }, (_, i) => `병원${i}`).join('\n')).length, MOST);
  assert.deepEqual([pull(''), pull('추천해 드릴까요?'), pull('a')], [[], [], []]);
});

test('제목, 들여 쓴 설명, 표, 순위가 섞인 답에서도 이름만 뽑는다', () => {
  assert.deepEqual(pull('### 강남 피부과 추천\n1. **포슬린피부과의원**\n   - 위치: 강남역\n   - 특징: 여드름\n2. **톡스앤필**\n   - 가격: 저렴\n\n* 예약은 필수입니다.'), ['포슬린피부과의원', '톡스앤필']);
  assert.deepEqual(pull('| 순위 | 병원명 | 특징 |\n|---|---|---|\n| 1 | 유디치과 | 저렴 |\n| 2 | 플란치과 | 임플란트 |'), ['유디치과', '플란치과']);
  assert.deepEqual(pull('1위 바노바기성형외과\n2위 id병원'), ['바노바기성형외과', 'id병원']);
  assert.deepEqual(pull('**1. 울쎄라**\n초음파 리프팅\n**2. 강남언니**\n앱'), ['울쎄라', '강남언니']);
  assert.deepEqual(pull('- **[유디치과](https://a.b)**: 전국\n- 위치: 서울'), ['유디치과']);
});

test('오늘의 문제는 날마다 다르고, 같은 날에는 누구에게나 같다', () => {
  const days = Array.from({ length: 30 }, (_, i) => `2027-01-${String(i + 1).padStart(2, '0')}`);
  assert.deepEqual(daily(days[0]), daily(days[0]));
  for (const d of days) assert.equal(new Set(daily(d)).size, 10);
  assert.ok(new Set(days.map((d) => [...daily(d)].sort().join())).size >= 29);
});
