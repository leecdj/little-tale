import { test } from "node:test";
import assert from "node:assert/strict";
import { previewShellLayoutClass, shellBlocksScroll } from "./previewShellLayout.ts";

test("🔴 회귀 잠금: 결제한 모바일 사용자의 스크롤을 막으면 안 된다 (완성 섹션이 화면 밖에 갇힌다)", () => {
  const cls = previewShellLayoutClass({ isMobile: true, hasPaidDigital: true });
  assert.equal(
    shellBlocksScroll(cls),
    false,
    "모바일·결제 후에 overflow-hidden을 다시 넣으면 내 책장·PDF·공유·서베이가 전부 도달 불가가 된다",
  );
});

test("모바일 · 미결제는 뷰포트 고정 유지 (2026-07-22 읽기 스크롤 0 의도)", () => {
  const cls = previewShellLayoutClass({ isMobile: true, hasPaidDigital: false });
  assert.equal(shellBlocksScroll(cls), true);
  assert.match(cls, /h-\[100dvh\]/);
});

test("모바일 · 결제 후는 뷰포트 높이를 최소값으로만 쓴다(내용이 더 길면 늘어난다)", () => {
  assert.equal(previewShellLayoutClass({ isMobile: true, hasPaidDigital: true }), "min-h-[100dvh]");
});

test("데스크탑은 결제 여부와 무관하게 평범한 문서 스크롤", () => {
  for (const hasPaidDigital of [true, false]) {
    const cls = previewShellLayoutClass({ isMobile: false, hasPaidDigital });
    assert.equal(cls, "min-h-screen");
    assert.equal(shellBlocksScroll(cls), false);
  }
});
