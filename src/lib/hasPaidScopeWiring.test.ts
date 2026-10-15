import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * [②-0 · 감사 2026-08-02 심각1] `hasPaid` 세션 플래그의 스코프 배선이 양쪽에 살아 있는지.
 *
 * ## 지키는 것
 * 세션 `hasPaid`는 탭 전역인데 결제는 책 단위다. 스코프 장치는 두 개고 **둘 다** 있어야 한다:
 * ① 책장 이어하기가 `clearPerStorySession`을 부른다 — 안 부르면 직전 책의 결제가
 *    다음 책 스튜디오에 전염된다(P0-5의 책장 진입점 판).
 * ② `/preview/:id`가 DB 미결제 판정 시 stale `hasPaid`를 지운다 — 안 지우면 단조 sync
 *    effect가 focus마다 다른 책의 결제를 이 책에 끌어올린다(미결제 책 무료 개방).
 *
 * ## 왜 소스 검사인가
 * 재현엔 결제 상태 + 라우터 + 탭 수명이 전부 필요하다 — `previewLibraryEntryWiring.test.ts`와
 * 같은 방침. 키 목록 자체는 `newStorySession.test.ts`가 순수 테스트로 잠근다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

const library = codeOnly(readFileSync(join(srcDir, "pages", "MyLibrary.tsx"), "utf8"));
const preview = codeOnly(readFileSync(join(srcDir, "pages", "PreviewStory.tsx"), "utf8"));

test("🔴 [hasPaid 스코프] 책장 이어하기가 이야기 1권 세션을 정리한다", () => {
  assert.match(
    library,
    /import \{ clearPerStorySession \} from '@\/lib\/newStorySession'/,
    "정리 함수를 계약 모듈에서 가져오지 않는다",
  );
  const handleContinueBody = library.match(/const handleContinue = [\s\S]*?navigate\('\/story-studio\/new'/)?.[0] ?? "";
  assert.ok(
    handleContinueBody.includes("clearPerStorySession("),
    "이어하기가 세션 정리 없이 스튜디오로 간다 — 직전 책의 hasPaid가 다음 책에 전염된다",
  );
});

test("🔴 [hasPaid 스코프] /preview/:id는 DB 미결제 판정 시 stale hasPaid를 지운다", () => {
  assert.match(
    preview,
    /* [2026-10-14 문 통합] 생 `removeItem('hasPaid')` → `clearTabPaid()`. **계약은 그대로다** —
       「미결제 DB 판정에서 세션 플래그를 지운다」를 여전히 쥔다. 문만 바뀌었다(`lib/tabPaid.ts`). */
    /if \(!dbPaid\)[\s\S]{0,220}clearTabPaid\(\)/,
    "미결제 DB 판정에서 세션 플래그를 안 지운다 — 단조 sync가 다른 책 결제를 끌어올린다",
  );
});
