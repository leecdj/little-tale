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

/**
 * ⚠️ 앵커가 `BackCover` → `BackCoverFace`로 옮겨졌다(2026-08-15).
 * 뒤표지 **지면**이 별도 컴포넌트로 갈렸기 때문이다 — 덮기 연출(`BookClosing`)이 접히는 면과
 * 덮인 면에 같은 지면을 그려야 해서다. 고지문이 사는 곳은 이제 `BackCoverFace`이고,
 * `BackCover`는 그것을 리프에 담는 껍데기다. 그래서 **둘 다** 잠근다:
 *   ① 지면에 고지문이 있다  ② 껍데기가 그 지면을 실제로 그린다
 * ②가 없으면 지면만 남고 리프가 다른 걸 그리는 상태를 놓친다.
 */
const face = src.slice(src.indexOf("export function BackCoverFace"));
const faceBody = face.slice(0, face.indexOf("export const BackCover"));

test("책 뒤표지 지면에 AI 생성 고지가 있다", () => {
  assert.match(faceBody, /AI가 만들었어요/, "뒤표지 지면에 AI 생성 고지 문구가 없다");
});

test("🔴 뒤표지 리프가 그 지면을 실제로 그린다 — 지면만 있고 안 쓰이면 화면엔 고지가 없다", () => {
  const wrapper = src.slice(src.indexOf("export const BackCover"));
  const body = wrapper.slice(0, wrapper.indexOf("BackCover.displayName"));
  assert.match(body, /<BackCoverFace/, "BackCover가 BackCoverFace를 렌더하지 않는다");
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
  const line = faceBody.slice(faceBody.indexOf("AI기본법"));
  const text = line.slice(0, line.indexOf("</p>"));
  // "AI가 다 만들었다"로 읽히면 거짓이다 — 아이가 이야기를 지었다.
  assert.match(text, /이야기를 바탕으로/, "아이의 기여가 문구에 남아야 한다");
  assert.match(text, /\{author\}/, "누구의 이야기인지가 들어가야 한다");
});
