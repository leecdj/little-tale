import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  pickResumeSource,
  resolveAutoResumeStoryId,
  resolveRestoreChoicePrompt,
  hasResumableProgress,
  resolveRestoreChoiceOptions,
  resolveCharacterPortraitUrl,
  resolveCharacterFaceBox,
  resolveReplayPlan,
  dropReplayedQuestion,
  hasUnconsumedCharacterReveal,
  hasDeliveredCharacterReveal,
  hasUnconsumedOffer,
  heldQuestionNumber,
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
const U = A;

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

// ── hasResumableProgress — 저장할 가치가 있는 상태인가 (T4) ──
// 자동저장은 `messages.length > 1`로 걸러왔는데 **수동 저장 2곳(나가기 확인·저장 버튼)엔 게이트가
// 없었다.** 그래서 Q1 생성이 실패해 메시지 1개(비저작 인사말)·카드 0개인 죽은 화면에서
// 나가기만 눌러도 그 상태가 로컬·DB에 기록되고, 내 책장에 이어할 수 없는 항목으로 남았다.

test('저장 가치: 답이 하나라도 있으면 저장한다', () => {
  assert.equal(hasResumableProgress([Q('Q1'), U('숲으로')], [{}]), true);
});

test('저장 가치: 메시지가 2개 이상이면 저장한다 (자동저장 게이트와 같은 기준)', () => {
  assert.equal(hasResumableProgress([Q('Q1'), U('숲으로')], []), true);
});

test('🔴 저장 가치: 메시지 1개 + 답 0개는 저장하지 않는다 — Q1 실패로 죽은 화면', () => {
  assert.equal(hasResumableProgress([Q('앗, 잠깐 멈췄네. 다시 해볼까?')], []), false);
  assert.equal(hasResumableProgress([], []), false);
  assert.equal(hasResumableProgress(undefined, undefined), false);
});

// ── 이미 답한 질문 재노출 가드 (T3) ──
// 재현 경로: Q4에 답하면 `setAnswers`가 먼저 돌고 티저 오퍼(block: preview-offer)를 붙인 뒤
// `setIsLoading(false)` + return 한다(StoryStudio.tsx). 그 순간 자동저장이 도는데, 저장본의
// 마지막 **non-block** AI 메시지는 이미 답한 Q4다 → 복원이 Q4 카드를 다시 깔고,
// 아이가 탭하면 같은 질문이 answers에 **중복 기록**된다(책 본문 입력 오염).
// U는 위(:62)에서 A의 별칭으로 이미 선언됨 — 아이 메시지 헬퍼는 하나만 둔다.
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

// ── resolveRestoreChoiceOptions — 이어하기 첫 턴 카드 복원 (T2) ──
// 저장분에 카드가 없으면 companionFallbackChoices(id 없음 → 그림 없음)로 떨어진다.
// 그래서 질문 메시지에 붙여 둔 카드를 그대로 되살린다.
const CARDS = [
  { display: '🌈 이쪽으로!', value: '이쪽으로 가기', id: 'adventure.goal.0' },
  { display: '⭐ 저쪽으로!', value: '저쪽으로 가기', id: 'adventure.goal.1' },
];
const QC = (text: string, choices?: unknown) => ({ text, isAI: true, choices });

test('카드 복원: 마지막 AI 질문에 붙은 카드를 그대로 돌려준다 (optionId 보존 = 그림 나옴)', () => {
  const msgs = [QC('Q1', [{ display: 'x', value: 'x' }]), A('숲으로'), QC('Q2', CARDS)];
  assert.deepEqual(resolveRestoreChoiceOptions(msgs, [{}], 10), CARDS);
});

test('카드 복원: 카드 없는 옛 기록은 null — 기존 폴백 경로 그대로 (회귀 0)', () => {
  assert.equal(resolveRestoreChoiceOptions([QC('Q2')], [{}], 10), null);
  assert.equal(resolveRestoreChoiceOptions([Q('Q2')], [{}], 10), null);
  assert.equal(resolveRestoreChoiceOptions(undefined, undefined, 10), null);
});

test('카드 복원: 2장이 아니면 null — 반쪽 저장분은 폴백에 맡긴다(fail-closed)', () => {
  assert.equal(resolveRestoreChoiceOptions([QC('Q2', [CARDS[0]])], [{}], 10), null);
  assert.equal(resolveRestoreChoiceOptions([QC('Q2', [...CARDS, CARDS[0]])], [{}], 10), null);
  assert.equal(resolveRestoreChoiceOptions([QC('Q2', 'not-an-array')], [{}], 10), null);
});

test('🔴 카드 복원: 피날레(Q10 답변 완료)에서는 카드도 되살리지 않는다 — 질문 텍스트 판정과 같은 게이트', () => {
  const ten = Array.from({ length: 10 }, () => ({}));
  assert.equal(resolveRestoreChoiceOptions([QC('마무리 멘트', CARDS)], ten, 10), null);
});

test('카드 복원: block 있는 메시지는 건너뛴다 — 질문 텍스트 판정과 같은 메시지를 봐야 한다', () => {
  const msgs = [QC('Q2', CARDS), { text: '미리보기 카드', isAI: true, block: 'preview', choices: [] }];
  assert.deepEqual(resolveRestoreChoiceOptions(msgs, [{}], 10), CARDS);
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

test('🔴 [공유 게이트] 답변 완료 상태에서는 카드도 되살리지 않는다 — 질문 판정과 같은 스캔을 쓴다', () => {
  // T3 가드를 findRestoreQuestionMessage(공유 스캔)에 두었기 때문에 카드 경로에도 자동 적용된다.
  // 따로 두면 한쪽만 고쳐져 질문은 안 뜨는데 카드만 뜨는 어긋남이 생긴다.
  const msgs = [QC('Q4 누구랑 갈까?', CARDS), U('토끼랑'), BLK('그림 보여줄까?')];
  assert.equal(resolveRestoreChoicePrompt(msgs, [{}, {}, {}, {}], 10), null);
  assert.equal(resolveRestoreChoiceOptions(msgs, [{}, {}, {}, {}], 10), null);
});

// ── resolveReplayPlan / dropReplayedQuestion — 미답변 턴 서버 재생 (안 C, 2026-08-04) ──
// 스냅샷 복원을 대체하는 계획 수립. 답변 수 + 1이 곧 "아직 답하지 않은 턴"이다.
// [ADR-0045] 번호 인자는 사라졌다 — 판정은 **카드 존재**(hasUnconsumedCharacterReveal) 하나다.
//   리빌은 자리가 고정이 아니라(Q1 뒤 또는 Q2 뒤) 번호로 경계를 잡을 수 없기 때문이다.
/** 리빌 편지 카드 — 보류 번호를 스스로 들고 다닌다. */
const RVL = (heldQuestion: number) => ({
  text: '작가님의 동화 주인공을 만나봐!', isAI: true, block: 'character-reveal',
  characterReveal: { heldQuestion },
});

test('재생 계획: 답변 수 + 1을 다시 요청하고, 저장분의 그 질문은 걷어낸다', () => {
  const msgs = [Q('Q1'), U('숲으로'), Q('Q2 어디로 갈까?')];
  const plan = resolveReplayPlan(msgs, [{}], 10);
  assert.deepEqual(plan, { questionNumber: 2, dropIndex: 2 });
  assert.deepEqual(dropReplayedQuestion(msgs, plan!.dropIndex), [Q('Q1'), U('숲으로')]);
});

test('🔴 재생 계획: 이미 답한 질문만 남은 저장본도 다음 턴을 만든다 — 결함2(카드 0장) 해소', () => {
  // 질문 대기 중 수동 저장(나가기·저장 버튼) = 마지막 AI 질문 뒤에 아이 답변이 있는 상태.
  // T3 가드가 스냅샷 복원을 막아 탭할 카드가 0장이던 죽은 화면 — 재생은 Q3을 새로 받아온다.
  const msgs = [Q('Q1'), U('숲으로'), Q('Q2'), U('토끼랑')];
  const plan = resolveReplayPlan(msgs, [{}, {}], 10);
  assert.deepEqual(plan, { questionNumber: 3, dropIndex: null });
  // dropIndex null = 걷어낼 질문 없음 → 저장분 그대로 두고 새 턴만 덧붙인다
  assert.deepEqual(dropReplayedQuestion(msgs, null), msgs);
});

test('🔴 재생 금지: 미소비 리빌 편지가 남아 있으면 재생하지 않는다 — 사건을 건너뛰지 않는다', () => {
  // 편지가 살아 있는 한 다음 질문 배달은 flushHeldQuestion 소관이다.
  const msgs = [Q('Q1'), U('토끼랑'), RVL(2)];
  assert.equal(hasUnconsumedCharacterReveal(msgs), true);
  assert.equal(resolveReplayPlan(msgs, [{}], 10), null);
});

test('🔴 [ADR-0045] 카드 없이 그 턴에서 저장된 세션은 **재생한다** — 사건 하나를 지키려다 이야기를 죽이지 않는다', () => {
  // 옛 판정은 "다음 번호 = 오퍼 경계면 금지"라 이 상태에서 스냅샷 복원으로 떨어졌고,
  // 그 스냅샷엔 탭할 카드가 0장이었다(입력창이 없는 제품 = 막다른 화면).
  const msgs = [Q('Q1'), U('토끼랑')];
  assert.deepEqual(resolveReplayPlan(msgs, [{}], 10), { questionNumber: 2, dropIndex: null });
});

test('재생 허용: 편지가 소비된 뒤(다음 질문 배달됨)에는 정상 재생', () => {
  const msgs = [Q('Q1'), U('토끼랑'), RVL(2), Q('Q2 질문')];
  assert.equal(hasUnconsumedCharacterReveal(msgs), false);
  assert.deepEqual(resolveReplayPlan(msgs, [{}], 10), {
    questionNumber: 2,
    dropIndex: 3,
  });
});

test('🔴 재생 금지: 완주 저장본은 제목 선택이 이어져야 한다 (재생하면 11번째 질문)', () => {
  const msgs = [Q('Q10 마지막'), U('안녕!')];
  assert.equal(resolveReplayPlan(msgs, Array(10).fill({}), 10), null);
});

test('재생 계획: 답변 0개(Q1 화면)면 1번 턴을 재생한다', () => {
  assert.deepEqual(resolveReplayPlan([Q('Q1 인사')], [], 10), {
    questionNumber: 1,
    dropIndex: 0,
  });
});

test('걷어내기: 질문 뒤에 남은 재시도 안내(block)까지 함께 자른다 — 재생된 질문이 마지막이어야 카드가 붙는다', () => {
  const msgs = [Q('Q3 질문'), { text: '다시 해볼까?', isAI: true, block: 'retry-notice' }];
  const plan = resolveReplayPlan(msgs, [{}, {}], 10);
  assert.deepEqual(plan, { questionNumber: 3, dropIndex: 0 });
  assert.deepEqual(dropReplayedQuestion(msgs, plan!.dropIndex), []);
});

test('걷어내기: 범위 밖 인덱스는 원본 유지 (저장분과 화면이 어긋나도 파괴 금지)', () => {
  const msgs = [Q('Q1'), U('숲으로')];
  assert.deepEqual(dropReplayedQuestion(msgs, 9), msgs);
  assert.deepEqual(dropReplayedQuestion(msgs, -1), msgs);
});

test('미소비 오퍼: 오퍼가 아예 없으면 false (일반 턴 재생 막지 않음)', () => {
  assert.equal(hasUnconsumedCharacterReveal([Q('Q2'), U('숲으로')]), false);
  assert.equal(hasUnconsumedCharacterReveal([]), false);
  assert.equal(hasUnconsumedCharacterReveal(null), false);
});

// ── [ADR-0042] 게임 제안 오퍼 ──────────────────────────────────────────
const GOFF = (question: number) => ({ text: '좋아! 그럼 지금 진짜로 같이 해 볼까?', isAI: true, block: 'game-offer', gameOffer: { question } });

test('[ADR-0042] 게임 오퍼: 뒤에 질문이 없으면 미소비', () => {
  assert.equal(hasUnconsumedOffer([Q('Q5'), U('폴짝'), GOFF(5)], 'game-offer'), true);
  assert.equal(hasUnconsumedOffer([Q('Q5'), U('폴짝'), GOFF(5), Q('Q6')], 'game-offer'), false);
  assert.equal(hasUnconsumedOffer([Q('Q5'), U('폴짝')], 'game-offer'), false);
  // 블록별로 따로 본다 — 편지가 소비됐어도 게임 오퍼는 별개
  assert.equal(hasUnconsumedOffer([RVL(2), Q('Q5'), U('폴짝'), GOFF(5)], 'character-reveal'), false);
});

test('[ADR-0042] 재생 금지: 미소비 게임 오퍼가 있으면 재생하지 않는다 — 버튼을 건너뛰면 아이의 거절권이 사라진다', () => {
  const msgs = [Q('Q5'), U('폴짝'), GOFF(5)];
  assert.equal(resolveReplayPlan(msgs, [{}, {}, {}, {}, {}], 10), null);
});

test('[ADR-0042·0044] 보류 번호 복원: 둘 다 **메시지가 번호를 들고 있다**', () => {
  // 🔴 리빌은 자리가 고정이 아니다 — Q1 뒤에 열렸으면 2, Q2 뒤면 3. 상수로 되찾으면
  //    Q2에서 열린 리빌이 새로고침 뒤 Q2를 한 번 더 배달한다.
  assert.equal(heldQuestionNumber([Q('Q1'), U('토끼랑'), RVL(2)]), 2);
  assert.equal(heldQuestionNumber([Q('Q2'), U('토끼랑'), RVL(3)]), 3);
  assert.equal(heldQuestionNumber([Q('Q5'), U('폴짝'), GOFF(5)]), 6);
  // 재시도 안내가 오퍼 뒤에 있어도 오퍼가 진실이다
  assert.equal(heldQuestionNumber([Q('Q5'), U('폴짝'), GOFF(5), { text: '다시?', isAI: true, block: 'retry-notice' }]), 6);
  // 다음 질문이 배달됐으면 보류가 없다
  assert.equal(heldQuestionNumber([Q('Q5'), U('폴짝'), GOFF(5), Q('Q6')]), null);
  assert.equal(heldQuestionNumber([Q('Q2'), U('숲으로')]), null);
  assert.equal(heldQuestionNumber(null), null);
  // 번호 없는 옛 저장본은 null — 조용히 보류 없음으로 떨어지고 answers 재구성 경로가 잇는다
  assert.equal(heldQuestionNumber([Q('Q1'), U('토끼랑'), { text: '편지', isAI: true, block: 'character-reveal' }]), null);
});

/**
 * [2026-08-31 검수] 복원 뒤 «아이가 이미 얼굴을 만났는가».
 * 이 판정이 빠지면 새로고침 한 번에 마스코트 리액션이 세션 내내 죽는다(무증상 회귀).
 */
test('hasDeliveredCharacterReveal: 리빌 카드가 있으면 true — 소비 여부와 무관', () => {
  const opened = [
    { isAI: true, text: '질문1' },
    { isAI: false, text: '답' },
    { isAI: true, text: '', block: 'character-reveal' },
    { isAI: true, text: '질문2' }, // 이미 소비됨
  ];
  assert.equal(hasDeliveredCharacterReveal(opened), true);
  assert.equal(hasUnconsumedCharacterReveal(opened), false); // 두 판정은 서로 다른 질문이다

  const pending = [
    { isAI: true, text: '질문1' },
    { isAI: true, text: '작가님의 동화 주인공을 만나봐!', block: 'character-reveal' },
  ];
  assert.equal(hasDeliveredCharacterReveal(pending), true);
});

test('hasDeliveredCharacterReveal: 카드가 없으면 false — 거둬진 편지 포함', () => {
  // abandonRevealCard가 메시지를 지운 뒤의 모습 = 초상이 끝내 없다 = 리액션이 띄울 얼굴도 없다
  assert.equal(hasDeliveredCharacterReveal([{ isAI: true, text: '질문1' }, { isAI: false, text: '답' }]), false);
  assert.equal(hasDeliveredCharacterReveal([]), false);
  assert.equal(hasDeliveredCharacterReveal(undefined), false);
  // 다른 블록(게임 제안)에 오탐하지 않는다
  assert.equal(hasDeliveredCharacterReveal([{ isAI: true, text: '', block: 'game-offer' }]), false);
});


// ── resolveCharacterFaceBox — 초상과 «짝»인 얼굴 상자 (2026-09-02) ──
/**
 * 🔴 이 함수의 유일한 계약은 **짝**이다. 상자는 `storyBible.visualAnchor.appearance`에만 사는데
 * URL은 `customCharacter.avatarImageUrl`이 이길 수 있다(우선순위 1). 둘이 다른 초상을 가리키면
 * 다른 그림의 좌표로 확대해 **엉뚱한 곳을 크게 보여준다** — 그림이 깨지지 않고 조용히 틀린다.
 * 라이브 경로에서는 `patchPortraitUrl`이 둘을 같은 값으로 쓰지만, 그 불변식을 여기서 잠근다.
 */
const BOX = { x: 0.3, y: 0.06, w: 0.4, h: 0.32 };
/** ⚠️ 기본 인자를 쓰지 않는다 — `undefined`를 넘겨 «상자 없음»을 시험하려다 기본값이 켜졌다. */
const BIBLE_WITH_BOX = (url: unknown, faceBox: unknown) => ({
  visualAnchor: { selectedImageUrl: url, appearance: { faceBox } },
});

test('얼굴 상자: URL과 초상이 같으면 상자를 준다', () => {
  assert.deepEqual(resolveCharacterFaceBox({}, BIBLE_WITH_BOX('https://b/q.png', BOX)), BOX);
  // avatarImageUrl이 같은 초상을 가리키는 경우도 짝이 맞는다
  assert.deepEqual(
    resolveCharacterFaceBox({ avatarImageUrl: 'https://b/q.png' }, BIBLE_WITH_BOX('https://b/q.png', BOX)),
    BOX,
  );
});

test('얼굴 상자: 🔴 avatarImageUrl이 storyBible과 다른 초상이면 상자를 버린다', () => {
  // 쓰이는 그림은 a/p.png인데 상자는 b/q.png의 것 — 틀린 확대보다 픽셀 폴백이 낫다.
  assert.equal(
    resolveCharacterFaceBox({ avatarImageUrl: 'https://a/p.png' }, BIBLE_WITH_BOX('https://b/q.png', BOX)),
    undefined,
  );
});

test('얼굴 상자: 상자가 없는 옛 초상은 undefined — 픽셀 폴백으로 내려간다', () => {
  assert.equal(resolveCharacterFaceBox({}, BIBLE_WITH_BOX('https://b/q.png', undefined)), undefined);
  // appearance 자체가 없는 더 옛 기록
  assert.equal(resolveCharacterFaceBox({}, BIBLE('https://b/q.png')), undefined);
});

test('얼굴 상자: 초상 URL 자체가 없으면 undefined (짝지을 그림이 없다)', () => {
  assert.equal(resolveCharacterFaceBox({}, BIBLE_WITH_BOX(undefined, BOX)), undefined);
  assert.equal(resolveCharacterFaceBox(undefined, null), undefined);
  assert.equal(resolveCharacterFaceBox({}, BIBLE_WITH_BOX('   ', BOX)), undefined);
});
