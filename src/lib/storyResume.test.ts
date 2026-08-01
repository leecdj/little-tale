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
