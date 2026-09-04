import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { bookShellCopy } from "../../lib/bookShellCopy.ts";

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

test("책 뒤표지 지면이 AI 생성 고지를 그린다", () => {
  /*
   * ⚠️ **문구가 이 파일에서 사라졌다** [2026-09-04]. 고지는 이제 두 언어로 존재하므로
   *    원문이 `bookShellCopy`(KO/EN)로 옮겨 갔다 — 여기서는 지면이 그것을 **그리는지**만 본다.
   *    문구 자체는 아래 「두 언어 모두」 테스트가 언어 표에서 직접 잠근다.
   */
  assert.match(faceBody, /fill\(shell\.aiDisclosure/, "뒤표지 지면이 AI 생성 고지를 렌더하지 않는다");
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

/**
 * 🔴 **두 언어 모두** 잠근다 [2026-09-04].
 *
 * 종전 게이트는 한국어 리터럴(`AI가 만들었어요`) 하나만 봤고, 그래서 **영어 책 뒤표지에
 * 한국어 고지가 박혀 있는 상태로도 초록**이었다(세 화면 전부 — 미리보기·공유 링크·랜딩
 * 샘플북 팝업). 「존재를 잠근다」는 이 파일의 취지가 언어 하나에만 걸려 있었던 것이다.
 *
 * 표시 의무의 «사람»은 결과물을 보는 사람이므로, 영어 독자에게는 영어여야 표시가 된다.
 */
test("고지가 두 언어 모두에 있고, 둘 다 아이의 기여를 지우지 않는다", () => {
  const ko = bookShellCopy("ko").aiDisclosure;
  const en = bookShellCopy("en").aiDisclosure;

  // ① 사실 — 글과 그림을 AI가 만들었다
  assert.match(ko, /AI가 만들었어요/, "한국어 고지에 «AI가 만들었다»가 없다");
  assert.match(en, /made by AI/i, "영어 고지에 «AI가 만들었다»가 없다");

  // ② 아이의 기여 — "AI가 다 만들었다"로 읽히면 거짓이다. 아이가 이야기를 지었다.
  assert.match(ko, /이야기를 바탕으로/, "한국어 고지에서 아이의 기여가 지워졌다");
  assert.match(en, /based on/i, "영어 고지에서 아이의 기여가 지워졌다");

  // ③ 누구의 이야기인지
  for (const [lang, text] of [["ko", ko], ["en", en]] as const) {
    assert.match(text, /\{author\}/, `${lang} 고지에 작가 자리가 없다`);
  }

  // ④ 🔴 영어 고지에 한글이 섞이지 않는다 — 반쪽이면 표시가 아니다
  assert.ok(!/[가-힣]/.test(en), `영어 고지에 한글이 남아 있다: ${en}`);
});
