import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import {
  FALLBACK_AUTHOR_NAME,
  paywallAuthorLabel,
  coverByline,
  paywallParentFrame,
  lockedPageNumbers,
} from "./paywallCopy.ts";

test("paywallAuthorLabel: 실명은 '{이름} 작가님'", () => {
  assert.equal(paywallAuthorLabel("하늘"), "하늘 작가님");
  assert.equal(paywallAuthorLabel("  하늘  "), "하늘 작가님");
});

test("paywallAuthorLabel: 미입력·폴백은 '우리 작가님' ('어린 작가 작가님' 방지)", () => {
  assert.equal(paywallAuthorLabel(undefined), "우리 작가님");
  assert.equal(paywallAuthorLabel(""), "우리 작가님");
  assert.equal(paywallAuthorLabel("   "), "우리 작가님");
  assert.equal(paywallAuthorLabel(FALLBACK_AUTHOR_NAME), "우리 작가님");
});

test("paywallParentFrame: 실명/폴백", () => {
  assert.equal(paywallParentFrame("하늘"), "하늘의 책");
  assert.equal(paywallParentFrame(undefined), "우리 아이의 책");
  assert.equal(paywallParentFrame(FALLBACK_AUTHOR_NAME), "우리 아이의 책");
});

test("lockedPageNumbers: 무료 2/전체 20 → 3..20 (18장)", () => {
  const pages = lockedPageNumbers(2, 20);
  assert.equal(pages.length, 18);
  assert.equal(pages[0], 3);
  assert.equal(pages[pages.length - 1], 20);
});

test("lockedPageNumbers: 경계값은 빈 배열", () => {
  assert.deepEqual(lockedPageNumbers(20, 20), []);
  assert.deepEqual(lockedPageNumbers(25, 20), []);
  assert.deepEqual(lockedPageNumbers(Number.NaN, 20), []);
});

test("lockedPageNumbers: 무료 0장이면 1..total", () => {
  const pages = lockedPageNumbers(0, 3);
  assert.deepEqual(pages, [1, 2, 3]);
});

test("coverByline: 폴백은 '어린 작가' ('어린 작가 작가' 방지), 이름 있으면 '{이름} 작가'", () => {
  assert.equal(coverByline(undefined), "어린 작가");
  assert.equal(coverByline("  "), "어린 작가");
  assert.equal(coverByline("어린 작가"), "어린 작가");
  assert.equal(coverByline("초코"), "초코 작가");
});

// ─── MON-P0-001 후속: CTA 문구 단일 소스 ──────────────────────────────
// 왜 테스트인가: 페이월 CTA가 두 곳(잠금 지면 패널 · 이미지 진행바 옆 해제 버튼)에 있어
// 한 곳만 고쳐 문구가 갈라진 사고가 실제로 났다(라이브 번들 실측으로 발견).
// 소스 문자열 검사로 "두 곳이 같은 상수를 쓰는가"를 강제한다.
test("페이월 CTA 문구가 두 호출부에서 같은 상수를 쓴다", () => {
  const read = (p: string) =>
    readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
  for (const f of ["src/components/PaywallGate.tsx", "src/pages/PreviewStory.tsx"]) {
    const src = read(f);
    assert.ok(src.includes("PAYWALL_CTA_ACTION"), `${f}가 CTA 상수를 쓰지 않는다`);
    assert.ok(
      !/끝까지 읽어주기 ·/.test(src),
      `${f}에 옛 CTA 문구가 하드코딩돼 있다 — 아이가 조르는 말로 읽힌다`,
    );
  }
});
