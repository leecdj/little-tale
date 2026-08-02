import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * [②-2 · ADR-0030] preview-ready 카드의 producer↔consumer 배선이 살아 있는지.
 *
 * ## 지키는 것
 * ① PreviewStory가 무료 텍스트+제목을 **생성 즉시** DB에 영속한다(카드의 데이터 전제 —
 *    이게 빠지면 카드 판정(pages ≥ 1)이 영원히 거짓이라 카드가 orphan이 된다).
 * ② MyLibrary가 판정을 `libraryCardKind`(순수 함수)로 한다 — 인라인 조건 복제가 생기면
 *    분할 보장(한 책 = 한 카드)이 판정 함수 테스트 밖으로 샌다.
 * ③ 같은 책의 로컬 챗 카드를 걸러 한 책 두 카드를 막는다.
 * (카드 navigate의 FROM_LIBRARY 표식은 previewLibraryEntryWiring.test.ts가 전수로 잡는다.)
 *
 * ## 왜 소스 검사인가
 * 판정 로직 자체는 libraryCardKind.test.ts가 분기 전수로 잠근다(ADR-0030 CI 불변식).
 * 여기서는 그 함수가 실제로 **배선돼 있는지**만 본다 — previewLibraryEntryWiring와 같은 방침.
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

test("🔴 [영속] PreviewStory가 무료 텍스트를 생성 즉시 병합한다 — 삽화 성공과 무관하게", () => {
  const persists = preview.match(/\[preview-persist\]/g) ?? [];
  assert.ok(
    persists.length >= 2,
    `preview-persist 배선이 ${persists.length}곳 — 텍스트 병합·제목 저장 둘 다 있어야 한다`,
  );
  assert.match(
    preview,
    /update\(\{ title: bookTitle, final_title: bookTitle \}\)/,
    "제목을 title·final_title 동시에 쓰지 않는다 — 한 책이 두 이름이 된다(설계검토 경고 13)",
  );
});

test("🔴 [판정] MyLibrary가 libraryCardKind로 카드를 정한다 — 인라인 복제 금지", () => {
  assert.match(
    library,
    /import \{ libraryCardKind, pagesLengthOf \} from '@\/lib\/libraryCardKind'/,
    "판정 함수를 계약 모듈에서 가져오지 않는다",
  );
  assert.match(
    library,
    /libraryCardKind\(\{/,
    "판정 호출이 없다 — 카드가 orphan이거나 조건이 인라인 복제됐다",
  );
});

test("🔴 [분할] preview-ready 책의 로컬 챗 카드를 거른다 — 한 책 두 카드 금지", () => {
  assert.match(
    library,
    /previewReady \? \[previewReady\.id\] : \[\]/,
    "preview-ready 책이 로컬 '이어하기' 카드로도 떠서 죽은 챗으로 유도된다",
  );
});
