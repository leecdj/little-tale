import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dbRowToSavedStory, seedFromStoryId, shouldOfferDbResume, recoverSeedFromAnswers, excludeCompleted } from './dbResume.ts';
import type { InProgressRow } from './storyPersistence.ts';

const ROW_ID = 'a3f9c210-1234-4abc-9def-000000000001';

function makeRow(overrides: Record<string, unknown> = {}): InProgressRow {
  return {
    id: ROW_ID,
    payment_status: 'unpaid',
    dbUpdatedAt: 1_753_800_000_000,
    row: {
      id: ROW_ID,
      title: '숲속 모험',
      theme: 'adventure',
      language: 'ko',
      current_question: 4,
      messages: [
        { text: '안녕! 어떤 모험을 떠날까?', isAI: true },
        { text: '숲으로 갈래', isAI: false },
      ],
      answers: [{ question: '어디로 갈까?', answer: '숲으로 갈래' }],
      character_data: {
        name: '별이',
        type: 'rabbit',
        characterType: 'animal',
        species: 'rabbit',
        speciesKo: '토끼',
        signatureItem: '빨간 목도리',
        authorName: '민준',
        description: '용감한 토끼',
        personality: '친절하고 호기심이 많아요',
      },
      story_bible: { visualAnchor: { appearance: 'white rabbit' } },
      ...overrides,
    },
  };
}

test('happy path — DB row가 채택 가능한 SavedStory로 매핑된다', () => {
  const s = dbRowToSavedStory(makeRow());
  assert.ok(s, '매핑 결과가 null이면 안 된다');
  assert.equal(s.storyTitle, '숲속 모험');
  assert.equal(s.storyTheme, 'adventure');
  assert.equal(s.storyLanguage, 'ko');
  assert.equal(s.currentQuestion, 4);
  assert.equal(s.messages.length, 2);
  assert.equal(s.answers.length, 1);
  assert.equal(s.dbStoryId, ROW_ID);
  assert.ok(s.storyBible, 'storyBible 복원(초상 재생성 방지)');
  // handleContinue는 customCharacter를 우선 쓴다 — 양쪽 채움 확인
  assert.equal(s.customCharacter?.name, '별이');
  assert.equal(s.customCharacter?.type, 'rabbit');
  assert.equal(s.customCharacter?.authorName, '민준', '지은이 바이라인 보존');
  // 세계관 필드 복원 — 동물 캐릭터가 사람 세계로 떨어지면 안 된다
  assert.equal(s.customCharacter?.characterType, 'animal');
  assert.equal(s.customCharacter?.speciesKo, '토끼');
});

test('fail-closed — messages 없음/빈배열/형태 불량이면 null', () => {
  assert.equal(dbRowToSavedStory(makeRow({ messages: undefined })), null);
  assert.equal(dbRowToSavedStory(makeRow({ messages: [] })), null);
  assert.equal(dbRowToSavedStory(makeRow({ messages: [{ text: 1, isAI: true }] })), null);
});

test('fail-closed — 캐릭터 이름이 없으면 null (StoryStudio가 character 필수)', () => {
  assert.equal(dbRowToSavedStory(makeRow({ character_data: null })), null);
  assert.equal(dbRowToSavedStory(makeRow({ character_data: { name: '  ' } })), null);
});

test('fail-closed — currentQuestion 비정상이면 null', () => {
  assert.equal(dbRowToSavedStory(makeRow({ current_question: undefined })), null);
  assert.equal(dbRowToSavedStory(makeRow({ current_question: 0 })), null);
  assert.equal(dbRowToSavedStory(makeRow({ current_question: NaN })), null);
});

test('프리셋 밖 type은 child 폴백하되 세계관 필드는 보존', () => {
  const s = dbRowToSavedStory(
    makeRow({
      character_data: { name: '뭉치', type: 'dragon-ish', characterType: 'fantasy', species: 'dragon' },
    }),
  );
  assert.ok(s);
  assert.equal(s.customCharacter?.type, 'child');
  assert.equal(s.customCharacter?.characterType, 'fantasy');
  assert.equal(s.customCharacter?.species, 'dragon');
});

test('answers는 형태 불량 항목만 걸러내고 진행한다 (부분 관대)', () => {
  const s = dbRowToSavedStory(
    makeRow({ answers: [{ question: 'q', answer: 'a' }, { question: 1 }, null] }),
  );
  assert.ok(s);
  assert.equal(s.answers.length, 1);
});

test('placeholder 제목("새 이야기")은 비워서 카드 폴백 문구를 쓰게 한다', () => {
  const s = dbRowToSavedStory(makeRow({ title: '새 이야기' }));
  assert.ok(s);
  assert.equal(s.storyTitle, undefined);
});

test('seedFromStoryId — 결정론(같은 id 같은 값) + 0..3 범위', () => {
  const a = seedFromStoryId(ROW_ID);
  assert.equal(a, seedFromStoryId(ROW_ID), '재개할 때마다 같은 시드');
  assert.ok(a >= 0 && a <= 3 && Number.isInteger(a));
  for (const id of ['x', 'yy', 'zzz', '한글-uuid-1234']) {
    const v = seedFromStoryId(id);
    assert.ok(v >= 0 && v <= 3 && Number.isInteger(v), `범위 밖: ${id} -> ${v}`);
  }
});

test('shouldOfferDbResume — 로컬이 이미 그 row를 가리키면 제안하지 않는다', () => {
  assert.equal(shouldOfferDbResume(ROW_ID, [{ dbStoryId: ROW_ID }]), false);
  assert.equal(shouldOfferDbResume(ROW_ID, [{ dbStoryId: 'other' }, {}]), true);
  assert.equal(shouldOfferDbResume(ROW_ID, []), true);
});

test('variationSeed는 dbRowToSavedStory 산출물에 항상 실린다 (StoryStudio 랜덤 재추첨 방지)', () => {
  const s = dbRowToSavedStory(makeRow());
  assert.ok(s);
  assert.equal(typeof s.variationSeed, 'number');
  assert.equal(s.variationSeed, seedFromStoryId(ROW_ID));
});

test('paid in-progress row는 카드 후보에서 제외 — 결제 고객을 챗으로 되돌리지 않는다', () => {
  const row = makeRow();
  assert.equal(dbRowToSavedStory({ ...row, payment_status: 'paid' }), null);
});

test('answers의 optionId·source를 보존한다 — goal 배경 분기·서버 게임상태가 소비', () => {
  const s = dbRowToSavedStory(
    makeRow({
      answers: [
        { question: '목표?', answer: '수정 방을 찾을래', optionId: 'adventure.goal.5', source: 'hint' },
      ],
    }),
  );
  assert.ok(s);
  const a = s.answers[0] as { optionId?: string; source?: string };
  assert.equal(a.optionId, 'adventure.goal.5');
  assert.equal(a.source, 'hint');
});

test('시드 역복원 — goal optionId가 유일 시드에 매칭되면 원 시드를 정확 복원 (ADR-0020 1차)', () => {
  // adventure.goal.5는 GOAL_PAIR "adventure.3"에만 존재 → 시드 3 확정
  const answers = [{ question: '목표?', answer: '수정 방', optionId: 'adventure.goal.5' }];
  assert.equal(recoverSeedFromAnswers('adventure', answers), 3);
  const s = dbRowToSavedStory(makeRow({ answers }));
  assert.ok(s);
  assert.equal(s.variationSeed, 3, '해시 폴백이 아니라 역복원 시드를 쓴다');
});

test('시드 역복원 — 인접 시드가 goal을 공유해 모호하면 복원하지 않고 해시 폴백 (ADR-0020 2차)', () => {
  // adventure.goal.1은 "adventure.0"·"adventure.1" 양쪽에 존재 → 모호 → null
  const answers = [{ question: '목표?', answer: '아기 토끼', optionId: 'adventure.goal.1' }];
  assert.equal(recoverSeedFromAnswers('adventure', answers), null);
  const s = dbRowToSavedStory(makeRow({ answers }));
  assert.ok(s);
  assert.equal(s.variationSeed, seedFromStoryId(ROW_ID));
});

test('시드 역복원 — goal 미답(초반 이탈)·테마 없음이면 null → 해시 폴백', () => {
  assert.equal(recoverSeedFromAnswers('adventure', [{ question: 'q', answer: 'a' }]), null);
  assert.equal(recoverSeedFromAnswers(undefined, [{ question: 'q', answer: 'a', optionId: 'adventure.goal.5' }]), null);
});

// ── excludeCompleted (T7 — 완성책이 진행 중 탭에 동시 노출) ──────────────────

test('excludeCompleted: 완성된 dbStoryId를 가진 로컬 기록은 진행중에서 빠진다', () => {
  const saved = [
    { dbStoryId: 'done-1' },
    { dbStoryId: 'wip-1' },
  ];
  const out = excludeCompleted(saved, new Set(['done-1']));
  assert.deepEqual(out, [{ dbStoryId: 'wip-1' }]);
});

test('excludeCompleted: dbStoryId 없는 구버전 기록은 추측 매칭하지 않고 남긴다', () => {
  const saved = [{ dbStoryId: undefined }, { dbStoryId: 'done-1' }];
  const out = excludeCompleted(saved, new Set(['done-1']));
  assert.deepEqual(out, [{ dbStoryId: undefined }]);
});

test('excludeCompleted: 완성책 목록이 비면(조회 실패·프로필 없음) 아무것도 숨기지 않는다', () => {
  const saved = [{ dbStoryId: 'a' }, { dbStoryId: 'b' }];
  assert.deepEqual(excludeCompleted(saved, new Set()), saved);
});
