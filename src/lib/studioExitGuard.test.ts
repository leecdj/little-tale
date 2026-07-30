import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldGuardStudioExit, shouldInterceptBrowserBack } from './studioExitGuard.ts';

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

// ── [S20 배치2] 브라우저 뒤로가기/스와이프백 인터셉트 ───────────────────────

test("shouldInterceptBrowserBack: 답변 있고 오버레이 없음 → 가로챈다 (스와이프백 1회 소실 방지)", () => {
  assert.equal(shouldInterceptBrowserBack({ answeredCount: 1, overlayActive: false }), true);
  assert.equal(shouldInterceptBrowserBack({ answeredCount: 7, overlayActive: false }), true);
});

test("shouldInterceptBrowserBack: 답변 0이면 잃을 게 없다 → 통과", () => {
  assert.equal(shouldInterceptBrowserBack({ answeredCount: 0, overlayActive: false }), false);
});

test("shouldInterceptBrowserBack: 오버레이(게임·결제) 중이면 그 화면 닫기가 기대 → 통과", () => {
  assert.equal(shouldInterceptBrowserBack({ answeredCount: 5, overlayActive: true }), false);
});
