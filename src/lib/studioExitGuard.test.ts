import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldGuardStudioExit } from './studioExitGuard.ts';

test('shouldGuardStudioExit: 답변 1개 이상 = 진행 중 → 확인 필요', () => {
  assert.equal(shouldGuardStudioExit(1), true);
  assert.equal(shouldGuardStudioExit(9), true);
});

test('shouldGuardStudioExit: 답변 0개 = 잃을 것 없음 → 바로 이탈', () => {
  assert.equal(shouldGuardStudioExit(0), false);
});

test('shouldGuardStudioExit: 음수/NaN 방어 → 가드 안 함', () => {
  assert.equal(shouldGuardStudioExit(-1), false);
  assert.equal(shouldGuardStudioExit(Number.NaN), false);
});
