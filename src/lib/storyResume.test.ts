import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  pickResumeSource,
  resolveAutoResumeStoryId,
  resolveRestoreChoicePrompt,
  resolveCharacterPortraitUrl,
} from './storyResume.ts';

test('pickResumeSource: 캐시가 더 최신이면 cache', () => {
  assert.equal(pickResumeSource({ cacheUpdatedAt: 200 }, { dbUpdatedAt: 100 }), 'cache');
});
test('pickResumeSource: DB가 더 최신이면 db', () => {
  assert.equal(pickResumeSource({ cacheUpdatedAt: 100 }, { dbUpdatedAt: 200 }), 'db');
});
test('pickResumeSource: 동률이면 cache (세션 내 신뢰)', () => {
  assert.equal(pickResumeSource({ cacheUpdatedAt: 100 }, { dbUpdatedAt: 100 }), 'cache');
});
test('pickResumeSource: 캐시 없으면 db', () => {
  assert.equal(pickResumeSource(null, { dbUpdatedAt: 100 }), 'db');
});
test('pickResumeSource: DB 없으면 cache', () => {
  assert.equal(pickResumeSource({ cacheUpdatedAt: 100 }, null), 'cache');
});
test('pickResumeSource: 둘 다 없으면 none', () => {
  assert.equal(pickResumeSource(null, null), 'none');
});

// resolveAutoResumeStoryId — 새로고침(같은 내비게이션 항목) vs 새 이야기 진입 구분.
// 마커의 locationKey가 현재 location.key와 같을 때만 = 같은 history 엔트리의 리로드.
const marker = (locationKey: string, storyId: string) => JSON.stringify({ locationKey, storyId });

test('resolveAutoResumeStoryId: locationKey 일치 → storyId (새로고침 복원)', () => {
  assert.equal(resolveAutoResumeStoryId('nav-abc', marker('nav-abc', 'story_1')), 'story_1');
});
test('resolveAutoResumeStoryId: locationKey 불일치 → null (새 이야기 진입은 하이재킹 금지)', () => {
  assert.equal(resolveAutoResumeStoryId('nav-new', marker('nav-old', 'story_1')), null);
});
test('resolveAutoResumeStoryId: 마커 없음 → null', () => {
  assert.equal(resolveAutoResumeStoryId('nav-abc', null), null);
});
test('resolveAutoResumeStoryId: locationKey 없음 → null', () => {
  assert.equal(resolveAutoResumeStoryId(undefined, marker('nav-abc', 'story_1')), null);
});
test('resolveAutoResumeStoryId: 깨진 JSON 마커 → null (throw 금지)', () => {
  assert.equal(resolveAutoResumeStoryId('nav-abc', '{broken'), null);
});
test("resolveAutoResumeStoryId: key 'default'(하드 내비게이션)는 마커 일치해도 null — 직접 URL 진입이 이전 스토리를 하이재킹 금지", () => {
  assert.equal(resolveAutoResumeStoryId('default', marker('default', 'story_1')), null);
});
test('resolveAutoResumeStoryId: 필드 누락 마커 → null', () => {
  assert.equal(resolveAutoResumeStoryId('nav-abc', JSON.stringify({ locationKey: 'nav-abc' })), null);
  assert.equal(resolveAutoResumeStoryId('nav-abc', JSON.stringify({ storyId: 'story_1' })), null);
});

// ── resolveRestoreChoicePrompt — 복원 후 선택 카드 되살리기 판정 (감사 P0-4) ──

const Q = (text: string) => ({ text, isAI: true });
const A = (text: string) => ({ text, isAI: false });

test('복원 판정: 마지막 AI 질문 텍스트를 돌려준다 (카드 0개 = 이야기 죽음 방지)', () => {
  const msgs = [Q('Q1 인사'), A('숲으로'), Q('Q2 어디로 갈까?')];
  assert.equal(resolveRestoreChoicePrompt(msgs, [{}, {}], 10), 'Q2 어디로 갈까?');
});

test('복원 판정: block 있는 메시지(미리보기 카드·재시도 안내)는 질문이 아니다', () => {
  const msgs = [Q('Q2 어디로 갈까?'), { text: '미리보기 카드', isAI: true, block: 'preview' }];
  assert.equal(resolveRestoreChoicePrompt(msgs, [{}], 10), 'Q2 어디로 갈까?');
});

test('🔴 피날레(Q10 답변 완료)에서는 되살리지 않는다 — 11번째 답변·요약 재실행 방지', () => {
  const msgs = [Q('마무리 멘트 — block 없어 질문으로 오인됨')];
  const tenAnswers = Array.from({ length: 10 }, () => ({}));
  assert.equal(resolveRestoreChoicePrompt(msgs, tenAnswers, 10), null);
});

test('복원 판정: 답변이 총문항보다 적으면 되살린다 (경계 9/10)', () => {
  const msgs = [Q('Q10 질문')];
  const nine = Array.from({ length: 9 }, () => ({}));
  assert.equal(resolveRestoreChoicePrompt(msgs, nine, 10), 'Q10 질문');
});

test('복원 판정: AI 질문이 없거나 빈 문자열이면 null', () => {
  assert.equal(resolveRestoreChoicePrompt([A('나만 말함')], [], 10), null);
  assert.equal(resolveRestoreChoicePrompt([Q('   ')], [], 10), null);
  assert.equal(resolveRestoreChoicePrompt([], [], 10), null);
  assert.equal(resolveRestoreChoicePrompt(undefined, undefined, 10), null);
});

// ── 이미 답한 질문 재노출 가드 (T3) ──
// 재현 경로: Q4에 답하면 `setAnswers`가 먼저 돌고 티저 오퍼(block: preview-offer)를 붙인 뒤
// `setIsLoading(false)` + return 한다(StoryStudio.tsx). 그 순간 자동저장이 도는데, 저장본의
// 마지막 **non-block** AI 메시지는 이미 답한 Q4다 → 복원이 Q4 카드를 다시 깔고,
// 아이가 탭하면 같은 질문이 answers에 **중복 기록**된다(책 본문 입력 오염).
const U = (text: string) => ({ text, isAI: false });
const BLK = (text: string) => ({ text, isAI: true, block: 'preview-offer' });

test('🔴 답변 완료 가드: 질문 뒤에 아이 답변이 있으면 되살리지 않는다 (티저 오퍼 상태)', () => {
  const msgs = [Q('Q4 누구랑 갈까?'), U('토끼랑'), BLK('그림 보여줄까?')];
  assert.equal(resolveRestoreChoicePrompt(msgs, [{}, {}, {}, {}], 10), null);
});

test('답변 완료 가드: 답변 뒤 새 질문이 왔으면 정상 복원 (일반 경로 회귀 0)', () => {
  const msgs = [Q('Q4'), U('토끼랑'), Q('Q5 어디로 갈까?')];
  assert.equal(resolveRestoreChoicePrompt(msgs, [{}, {}, {}, {}], 10), 'Q5 어디로 갈까?');
});

test('답변 완료 가드: 게임 중 이탈(답변 미확정)은 그대로 되살린다 — 답이 아직 없다', () => {
  // 게임은 종료 시에야 답을 확정한다(finishGame → handleSendMessage) → 질문 뒤 사용자 메시지 없음
  const msgs = [Q('Q4'), U('토끼랑'), Q('Q5 게임 질문')];
  assert.equal(resolveRestoreChoicePrompt(msgs, [{}, {}, {}, {}], 10), 'Q5 게임 질문');
});

test('답변 완료 가드: 재시도 안내(block)만 뒤에 있으면 되살린다 — 답변은 롤백됐다', () => {
  const msgs = [Q('Q3 질문'), { text: '다시 해볼까?', isAI: true, block: 'retry-notice' }];
  assert.equal(resolveRestoreChoicePrompt(msgs, [{}, {}], 10), 'Q3 질문');
});

// ── resolveCharacterPortraitUrl — 이어하기 아바타 초상 (T1) ──
const BIBLE = (url?: unknown) => ({ visualAnchor: { selectedImageUrl: url } });

test('초상 URL: customCharacter.avatarImageUrl이 있으면 그걸 쓴다', () => {
  assert.equal(
    resolveCharacterPortraitUrl({ avatarImageUrl: 'https://a/p.png' }, BIBLE('https://b/q.png')),
    'https://a/p.png',
  );
});

test('초상 URL: avatarImageUrl이 없으면 storyBible의 초상으로 폴백 (이어하기 핵심 경로)', () => {
  // saveProgress 갱신 분기가 customCharacter를 안 써서 옛 기록엔 avatarImageUrl이 없다.
  // 반면 storyBible은 매 저장마다 갱신돼 초상 URL이 살아 있다 — 그걸 읽어야 이모지로 안 떨어진다.
  assert.equal(resolveCharacterPortraitUrl({}, BIBLE('https://b/q.png')), 'https://b/q.png');
  assert.equal(resolveCharacterPortraitUrl(undefined, BIBLE('https://b/q.png')), 'https://b/q.png');
});

test('초상 URL: 공백·빈 문자열은 없는 것으로 본다 (빈 src로 깨진 이미지 렌더 금지)', () => {
  assert.equal(resolveCharacterPortraitUrl({ avatarImageUrl: '   ' }, BIBLE('https://b/q.png')), 'https://b/q.png');
  assert.equal(resolveCharacterPortraitUrl({ avatarImageUrl: '' }, BIBLE('')), undefined);
  assert.equal(resolveCharacterPortraitUrl({}, BIBLE('   ')), undefined);
});

test('초상 URL: 양쪽 다 없으면 undefined (글리프 폴백 유지)', () => {
  assert.equal(resolveCharacterPortraitUrl(undefined, undefined), undefined);
  assert.equal(resolveCharacterPortraitUrl({}, null), undefined);
  assert.equal(resolveCharacterPortraitUrl({}, {}), undefined);
  assert.equal(resolveCharacterPortraitUrl({}, BIBLE(123)), undefined);
});

test('초상 URL: 앞뒤 공백은 잘라서 돌려준다', () => {
  assert.equal(resolveCharacterPortraitUrl({}, BIBLE('  https://b/q.png  ')), 'https://b/q.png');
});
