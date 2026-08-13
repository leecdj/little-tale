import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// ── 이 파일이 잠그는 것 (CPL-P0-005 · AI 기본법 2026-01-22 시행) ──────────────
// 생성형 AI 결과물에는 **사람이 인식할 수 있는 표시**가 있어야 한다. 이 제품은 그 고지가
// 화면 어디에도 0건이었다(처리방침 본문에 1회 언급이 전부). 과태료 3천만원 이하.
//
// 이 표시는 조용히 사라지기 쉽다 — 뒤표지 디자인을 손보다 한 줄이 빠져도 아무것도 안 깨진다.
// 그래서 존재 자체를 테스트로 붙잡는다.

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "BookPages.tsx"), "utf8");

test("책 뒤표지에 AI 생성 고지가 있다", () => {
  const backCover = src.slice(src.indexOf("export const BackCover"));
  const body = backCover.slice(0, backCover.indexOf('BackCover.displayName'));
  assert.match(body, /AI가 만들었어요/, "뒤표지에 AI 생성 고지 문구가 없다");
});

test("🔴 고지가 미리보기와 공유 뷰어 **양쪽**에 간다 — 한쪽만이면 링크 받은 사람이 못 본다", () => {
  // 표시 의무는 "우리 사용자"가 아니라 **결과물을 보는 사람**에 대한 것이다.
  // BackCover를 두 화면이 공유하는 것이 그 성질과 맞는 이유이자, 이 테스트가 지키는 불변식이다.
  const shared = readFileSync(join(here, "..", "..", "pages", "SharedStory.tsx"), "utf8");
  const preview = readFileSync(join(here, "..", "..", "pages", "PreviewStory.tsx"), "utf8");
  assert.match(shared, /<BackCover/, "공유 뷰어가 BackCover를 안 쓰면 고지가 빠진다");
  assert.match(preview, /BackCover/, "미리보기가 BackCover를 안 쓰면 고지가 빠진다");
});

test("고지가 아이의 기여를 지우지 않는다 (사실이면서 아이 것이어야 한다)", () => {
  const backCover = src.slice(src.indexOf("export const BackCover"));
  const line = backCover.slice(backCover.indexOf("AI기본법"));
  const text = line.slice(0, line.indexOf("</p>"));
  // "AI가 다 만들었다"로 읽히면 거짓이다 — 아이가 이야기를 지었다.
  assert.match(text, /이야기를 바탕으로/, "아이의 기여가 문구에 남아야 한다");
  assert.match(text, /\{author\}/, "누구의 이야기인지가 들어가야 한다");
});
