/**
 * 뒤장 = 속마음 질문 2장(낱말놀이 제거, 편집장 2026-10-09)의 배선 가드 — reviewer FAIL 2건 재발 방지.
 *
 * 규칙은 `PreviewStory.tsx`의 `hasAppendix`·`talkOnlyBack`·`backPageCount` 주석이 진실이다. 여기서는
 * «한 자리만 고치고 다른 자리를 잊는» 모양만 잠근다(소스를 읽는 가드 — 같은 파일의 기존 관례).
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

const SRC = readFileSync("src/pages/PreviewStory.tsx", "utf8");

describe("PreviewStory 뒤장 — 속마음 질문만", () => {
  it("🔴 읽기 위치 바(폰·데스크탑 둘 다)가 같은 낱말놀이 칸 수를 받는다 — 속마음 질문만인 책엔 0", () => {
    /* reviewer #1: 폰 스트립만 `!talkOnlyBack`을 받고 데스크탑 스트립은 2칸이 남아, 없는 쪽(13·14)으로 데려갔다. */
    const all = SRC.match(/appendixCount=\{[^}]*\}/g) ?? [];
    expect(all.length, "PageStrip appendixCount 자리를 못 찾았다").toBeGreaterThanOrEqual(2);
    for (const a of all) expect(a).toBe("appendixCount={hasAppendix && !talkOnlyBack ? appendixSlotCount : 0}");
  });

  it("🔴 쪽 번호 분모는 플래그 ON에서만 뒤장까지 센다 — OFF(롤백)는 prop을 안 넘겨 «n / 10»", () => {
    /* reviewer #2: 무조건 넘기자 OFF에서도 «n / 14»가 되어 롤백 경로가 바뀌었다. */
    expect(SRC).toMatch(/const pageTotalProp = isBookTalkEnabled\(\) \? STORYBOOK_PAGE_COUNT \+ backPageCount : undefined;/);
    expect(SRC).not.toMatch(/pageTotal=\{STORYBOOK_PAGE_COUNT/);
  });

  it("🔴 ON에서 뒤장은 결제가 먼저다 — 미결제 독자에게 속마음 질문이 서지 않는다", () => {
    /* reviewer #3: `talkBook`만으로 열면 본문 10쪽을 다 가진 미결제 행에서 뒤장이 섰다. */
    expect(SRC).toMatch(/!isBookTalkEnabled\(\) \|\| \(hasPaidDigital && \(!!talkBook \|\| storyPages\.length >= STORYBOOK_PAGE_COUNT\)\)/);
  });
});
