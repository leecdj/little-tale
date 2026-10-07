import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * [결제 배달 · 다른 책 본문] 책장에서 연 책에 **방금 만든 다른 책의 뒷이야기**가 저장되는 것을 막는다.
 *
 * ## 무슨 사고였나 (실측 2026-10-07 · story be81eae5 ← 5c20d2bd)
 * 같은 탭에서 동섭 책을 만든 뒤 책장의 로라 책(결제됨 · 쪽 모자람)을 열었더니, 로라 책 4~10쪽이
 * 동섭 책 4~10쪽과 글자 하나까지 같아졌고 그림도 그 글로 그려졌다. `deliverPaidText` 가
 * 탭 전역 `storyGenRequestBase`(동섭 책 base · `storyId` 포함)를 **대조 없이** 서버에 보냈고,
 * 서버는 그 `storyId` 로 본문을 만들어 줬으며, 클라는 그것을 `dbStoryId`(로라 책)에 저장했다.
 * 같은 탭 전역 키 `generatedStorybook` 은 이미 `canRestoreFromSession` 으로 막혀 있었다 —
 * 사본 하나만 막고 옆 사본을 놓친 것이다.
 *
 * ## 이 파일이 쥐는 것
 * 판정 자체는 `previewAsync.test.ts` 의 `paidDeliveryBase` 테스트가 쥔다. 여기서는
 * **배달 함수가 그 판정을 실제로 거치는지**만 본다 — 배선이 끊기면 판정 테스트는 초록인 채로 샌다.
 */
const srcDir = dirname(fileURLToPath(import.meta.url));
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

const preview = codeOnly(readFileSync(join(srcDir, "PreviewStory.tsx"), "utf8"));

function deliverBody(): string {
  const at = preview.indexOf("const deliverPaidText");
  assert.ok(at > 0, "deliverPaidText 가 사라졌다 — 이 가드의 대상이 없다");
  const end = preview.indexOf("}, [callGenerateStoryPages]);", at);
  assert.ok(end > at, "deliverPaidText 본문의 끝을 못 찾았다");
  return preview.slice(at, end);
}

test("[결제배달] deliverPaidText 는 탭 전역 base를 paidDeliveryBase 로 대조한 뒤에만 쓴다", () => {
  const body = deliverBody();
  assert.match(body, /paidDeliveryBase\(/, "base 대조가 빠지면 다른 책 본문이 이 책에 저장된다");
  assert.doesNotMatch(
    body,
    /const base = rawBase \?/,
    "rawBase 를 그대로 base 로 쓰는 종전 형태가 되살아났다",
  );
});
