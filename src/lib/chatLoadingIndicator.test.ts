import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldShowChatLoadingIndicator } from "./chatLoadingIndicator.ts";

// 전역 로딩 인디케이터("...")는 버블 reveal 대기 인디케이터와 동시에 뜨면 안 된다.
// (2026-07-22 버그: q10 피날레에서 요약 fetch(isLoading)와 마무리 멘트 버블 대기가 겹쳐 "..." 2개).

test("isLoading + 버블 reveal 진행 중 → 전역 로딩 숨김(겹침 방지)", () => {
  assert.equal(
    shouldShowChatLoadingIndicator({ isLoading: true, bubbleRevealActive: true }),
    false,
  );
});

test("isLoading + 버블 reveal 없음(Q1~Q9 일반 로딩) → 전역 로딩 표시", () => {
  assert.equal(
    shouldShowChatLoadingIndicator({ isLoading: true, bubbleRevealActive: false }),
    true,
  );
});

test("로딩 아님 + 버블 reveal 진행 중 → 전역 로딩 숨김(#1만 표시)", () => {
  assert.equal(
    shouldShowChatLoadingIndicator({ isLoading: false, bubbleRevealActive: true }),
    false,
  );
});

test("로딩 아님 + 버블 reveal 없음 → 아무것도 안 뜸", () => {
  assert.equal(
    shouldShowChatLoadingIndicator({ isLoading: false, bubbleRevealActive: false }),
    false,
  );
});
