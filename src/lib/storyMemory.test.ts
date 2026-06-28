import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInitialStoryMemory,
  mergeStoryMemory,
  renderStoryMemoryForPrompt,
} from './storyMemory.ts';

const base = buildInitialStoryMemory({
  protagonistName: '깡총이',
  protagonistType: '토끼',
  theme: 'adventure',
  level: 'sprout',
});

test('buildInitial: 빈 누적 + phase A + Q0', () => {
  assert.equal(base.protagonistName, '깡총이');
  assert.deepEqual(base.locations, []);
  assert.deepEqual(base.actions, []);
  assert.equal(base.phase, 'A');
  assert.equal(base.questionNumber, 0);
});

test('merge: 새 장소/인물/한일 누적 + 중복 제거', () => {
  const s1 = mergeStoryMemory(
    base,
    { newLocations: ['달빛 숲'], newSideCharacters: ['다람쥐'], newActions: ['뛰었다'] },
    { questionNumber: 1, phase: 'B', intent: 'WORLD', opener: '어디' },
  );
  const s2 = mergeStoryMemory(
    s1,
    { newLocations: ['달빛 숲', '강가'] },
    { questionNumber: 2, phase: 'B', intent: 'ACTION' },
  );
  assert.deepEqual(s2.locations, ['달빛 숲', '강가']); // 중복 '달빛 숲' 제거
  assert.deepEqual(s2.sideCharacters, ['다람쥐']);
  assert.deepEqual(s2.actions, ['뛰었다']);
});

test('merge: 약속 도입 → 회수 (체호프의 총)', () => {
  const s1 = mergeStoryMemory(
    base,
    { newCommitments: ['잃어버린 친구'] },
    { questionNumber: 3, phase: 'C', intent: 'CONFLICT_SEED' },
  );
  assert.equal(s1.commitments[0].element, '잃어버린 친구');
  assert.equal(s1.commitments[0].resolved, false);
  assert.equal(s1.commitments[0].introducedAtQ, 3);
  const s2 = mergeStoryMemory(
    s1,
    { resolvedCommitments: ['잃어버린 친구'] },
    { questionNumber: 9, phase: 'E', intent: 'ACTION' },
  );
  assert.equal(s2.commitments[0].resolved, true);
  // 원본 불변 (commitments 배열도)
  assert.equal(base.commitments.length, 0);
  assert.equal(s1.commitments[0].resolved, false); // s1 도 안 바뀜
});

test('merge: 다룬 의도/도입어 트래킹 (드리프트 방지) 중복 없음', () => {
  let s = base;
  s = mergeStoryMemory(s, {}, { questionNumber: 1, phase: 'A', intent: 'WORLD', opener: '어떤' });
  s = mergeStoryMemory(s, {}, { questionNumber: 2, phase: 'B', intent: 'WORLD', opener: '어떤' });
  assert.deepEqual(s.coveredIntents, ['WORLD']);
  assert.deepEqual(s.usedOpeners, ['어떤']);
});

test('merge: 답변 사실 기록 + 원본 불변', () => {
  const s1 = mergeStoryMemory(
    base,
    { answerKeywords: ['빨간 모자', '용감'] },
    { questionNumber: 1, phase: 'A', intent: 'CHARACTER' },
  );
  assert.equal(s1.answeredFacts.length, 1);
  assert.deepEqual(s1.answeredFacts[0].keywords, ['빨간 모자', '용감']);
  assert.equal(base.answeredFacts.length, 0); // 원본 불변
});

test('merge: 빈 delta {} 안전', () => {
  const s = mergeStoryMemory(base, {}, { questionNumber: 1, phase: 'A', intent: 'WORLD' });
  assert.equal(s.questionNumber, 1);
  assert.deepEqual(s.locations, []);
  assert.deepEqual(s.coveredIntents, ['WORLD']);
});

test('render: 핵심 사실 + 안 풀린 약속 표시', () => {
  const s = mergeStoryMemory(
    base,
    { newLocations: ['달빛 숲'], newCommitments: ['잃어버린 친구'] },
    { questionNumber: 1, phase: 'B', intent: 'WORLD' },
  );
  const out = renderStoryMemoryForPrompt(s);
  assert.match(out, /깡총이/);
  assert.match(out, /달빛 숲/);
  assert.match(out, /잃어버린 친구/);
  assert.match(out, /안 풀린 약속/);
});
