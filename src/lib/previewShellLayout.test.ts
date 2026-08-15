import { test } from "node:test";
import assert from "node:assert/strict";
import { previewShellLayoutClass, shellBlocksScroll } from "./previewShellLayout.ts";

test("🔴 회귀 잠금: 결제한 모바일 사용자의 스크롤을 막으면 안 된다 (완성 섹션이 화면 밖에 갇힌다)", () => {
  const cls = previewShellLayoutClass({ isMobile: true, hasPaidDigital: true });
  assert.equal(
    shellBlocksScroll(cls),
    false,
    "모바일·결제 후에 overflow-hidden을 다시 넣으면 내 책장·공유·서베이가 전부 도달 불가가 된다",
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

test("크게 보기 = 결제 여부와 무관하게 뷰포트 고정 (아래에 아무것도 없으므로 밀 곳이 없다)", () => {
  for (const hasPaidDigital of [true, false]) {
    const cls = previewShellLayoutClass({ isMobile: true, hasPaidDigital, immersive: true });
    assert.equal(shellBlocksScroll(cls), true, "크게 보기는 완성 섹션을 렌더하지 않으므로 스크롤을 열면 빈 화면이 나온다");
  }
});

test("🔴 회귀 잠금: 크게 보기를 끄면 결제자의 스크롤이 **반드시** 돌아온다", () => {
  // 잠금의 근거는 "축소 버튼이라는 출구"다. 출구를 눌러 immersive가 내려갔는데도 잠금이
  // 남아 있으면 2026-07-11(완성 섹션 도달 불가)이 그대로 재현된다.
  const cls = previewShellLayoutClass({ isMobile: true, hasPaidDigital: true, immersive: false });
  assert.equal(shellBlocksScroll(cls), false);
});

test("데스크탑은 immersive를 무시한다 (크게 보기 토글이 없는 경로)", () => {
  assert.equal(
    previewShellLayoutClass({ isMobile: false, hasPaidDigital: true, immersive: true }),
    "min-h-screen",
  );
});
