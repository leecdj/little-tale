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
  /**
   * [2026-08-15] 옛 단언은 import 줄 **전체**를 문자열로 고정했다
   * (`{ libraryCardKind, pagesLengthOf }`). 그런데 이 테스트가 지키려는 계약은
   * "판정을 계약 모듈에서 가져온다" 하나이고, `pagesLengthOf`는 곁다리였다 —
   * 목록 쿼리가 `pages`를 안 받게 되면서(계산 필드 `page_count`로 대체) 그 헬퍼는
   * MyLibrary에서 쓰이지 않는데, 줄 전체를 고정한 탓에 **쓰지도 않는 import를
   * 남겨야만 테스트가 통과**하는 상태가 됐다. 계약만 남기고 좁힌다.
   */
  assert.match(
    library,
    /import \{[^}]*\blibraryCardKind\b[^}]*\} from '@\/lib\/libraryCardKind'/,
    "판정 함수를 계약 모듈에서 가져오지 않는다",
  );
  assert.match(
    library,
    /libraryCardKind\(\{/,
    "판정 호출이 없다 — 카드가 orphan이거나 조건이 인라인 복제됐다",
  );
});

test("🔴 [분할] 진행중 카드의 소스는 DB 하나 — 한 책 두 카드가 구조적으로 불가능", () => {
  // 🔴 [2026-08-03 강화] 옛 계약은 `previewReady ? [previewReady.id] : []` **필터의 존재**였다.
  // 소스가 둘이었기 때문이다 — localStorage 배열(목록) + DB 단일행(preview-ready·다른기기).
  // 같은 책이 양쪽에 있으면 두 카드가 되니 필터로 뺐다.
  //
  // 이제 소스가 DB 하나다(ADR-0031 §4). 한 row가 `libraryCardKind` 판정을 거쳐 **정확히 한 장**을
  // 만든다 — 겹칠 목록이 없으므로 필터가 아니라 **구조가** 분할을 보장한다. 그래서 검사 대상을
  // "필터의 존재"에서 **"두 번째 소스의 부재"**로 올린다.
  assert.match(library, /loadAllInProgress\(/, "진행중 목록을 DB에서 읽지 않는다");
  assert.ok(
    !/excludeCompleted|shouldOfferDbResume/.test(library),
    "로컬-DB 이중목록 조정 로직이 남아 있다 — 소스가 둘이면 한 책 두 카드가 다시 가능해진다",
  );
  assert.ok(
    !/setDbResume|setPreviewReady/.test(library),
    "별도 카드 state가 남아 있다 — 통합 목록 밖에서 카드를 또 만들면 분할이 깨진다",
  );
});
