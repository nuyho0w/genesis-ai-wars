import test from 'node:test';
import assert from 'node:assert/strict';
import { MOST, pull } from './mine.mjs';

test('AI 답을 그대로 붙여 넣어도 이름만 남는다', () => {
  assert.deepEqual(pull('임플란트로 유명한 곳을 추천해 드릴게요.\n\n1. **오스템임플란트** - 국내 점유율 1위입니다.\n2. **유디치과**: 전국에 지점이 있습니다.\n3) 플란치과 (강남)\n\n예약 전에 확인하세요.'), ['오스템임플란트', '유디치과', '플란치과']);
  assert.deepEqual(pull('- 연세대학교 치과대학병원\n- Neo dental implants (Neo Biotech)\n• 디오'), ['연세대학교 치과대학병원', 'Neo dental implants', '디오']);
});

test('쉼표나 줄바꿈으로 적은 이름, 겹친 이름, 너무 많은 이름', () => {
  assert.deepEqual(pull('유디치과, 덴티움\n유디치과'), ['유디치과', '덴티움']);
  assert.equal(pull(Array.from({ length: 20 }, (_, i) => `병원${i}`).join('\n')).length, MOST);
  assert.deepEqual([pull(''), pull('추천해 드릴까요?'), pull('a')], [[], [], []]);
});
