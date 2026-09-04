import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 🔴 결제 전 미리보기 표지가 **책 row에 남는지** — 2026-08-13 재발 방지.
 *
 * ## 무엇이 깨졌었나
 * 티저 표지는 챗에서 Storage로 올라가지만 URL은 sessionStorage에만 있었고,
 * `stories.cover_image_url`에 쓰는 코드는 셋 다 결제 시점이었다
 * (`backupPagesBeforeCheckout` · `syncPagesToDb` · `completeStory`).
 * 책장에서 여는 `/preview/:id`는 표지를 **DB 컬럼에서만** 읽으므로(세션 폴백 분기 앞에서 return),
 * 결제 전에 미리보기만 보고 나간 책은 다시 열 때 표지가 영구히 사라졌다.
 * DB 실측(2026-08-13): 미결제 진행중 8행 전부 `cover_image_url IS NULL`.
 *
 * ## 왜 소스 검사인가
 * 지켜야 할 것이 "판정"이 아니라 **호출의 존재**다 — 이 write가 통째로 사라지면
 * 타입도 테스트도 아무것도 붉어지지 않고, 증상은 결제 전 재열람에서만 보인다.
 * previewReadyCardWiring / previewLibraryEntryWiring와 같은 방침.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

const preview = codeOnly(readFileSync(join(srcDir, "pages", "PreviewStory.tsx"), "utf8"));

test("🔴 [영속] 표지 URL이 확정되면 stories.cover_image_url에 쓴다", () => {
  assert.match(
    preview,
    /update\(\{ cover_image_url: coverImageUrl \}\)/,
    "표지 영속 write가 없다 — 결제 전 재열람에서 표지가 다시 사라진다",
  );
});

test("🔴 [비파괴] 표지 write는 비어 있을 때만 — 기존 표지를 덮지 않는다", () => {
  assert.match(
    preview,
    /\.is\("cover_image_url", null\)/,
    "빈 칸 조건이 없다 — DB에서 복원한 표지나 결제 경로가 쓴 1페이지 삽화를 덮어쓸 수 있다",
  );
});

test("🔴 [폭증방지] base64는 row에 싣지 않는다 — http URL만 영속한다", () => {
  assert.match(
    preview,
    /coverImageUrl\.startsWith\("http"\)/,
    "dataURL 가드가 없다 — 업로드 실패 폴백(data:)이 그대로 row에 실리면 행이 수백 KB가 된다",
  );
});

/**
 * 🔴 표지 규칙은 **한 곳에서만** 정한다 — 2026-08-13 사고의 재발 방지.
 *
 * 결제 직전 백업·결제 후 sync·완성 저장 셋 다 각자 표지를 골랐고, 그래서 결제 버튼을 누르는
 * 순간 표지가 바뀌었다(프로덕션 실측: 미결제 row의 cover가 결제 시각에 다른 URL로 교체됨).
 *
 * ⚠️ **규칙의 집이 옮겨졌다** [2026-09-04]: `PreviewStory` 안의 클로저 → `src/lib/coverPersist.ts`.
 *    옮긴 이유는 그 클로저에 **테스트가 0건**이어서다 — 표지 쪽을 1 → 3(`COVER_SOURCE_PAGE`)으로
 *    올렸을 때 «화면은 3쪽인데 DB에는 1쪽이 저장되는» 회귀가 `npm test` 초록인 채 통과했다.
 *    이제 규칙 자체는 `coverPersist.test.ts`가 값으로 잠그고, **여기서는 배선만** 잠근다.
 */
test("🔴 [표지] 세 write 경로가 규칙을 한 함수에서 가져온다", () => {
  assert.match(
    preview,
    /import \{ coverUrlForPersist \} from "@\/lib\/coverPersist"/,
    "규칙 함수를 import하지 않는다 — 규칙 사본이 이 파일 안에 되살아났을 수 있다",
  );
  const calls = preview.match(/coverUrlForPersist\(/g) ?? [];
  assert.ok(
    calls.length >= 3,
    `호출이 ${calls.length}곳 — 결제 직전 백업·결제 후 sync·완성 저장 셋 다 이 함수를 써야 한다`,
  );
});

test("🔴 [표지] 호출부가 쪽을 직접 고르지 않는다 — 배열을 통째로 넘긴다", () => {
  /*
   * 🔴 이 가드가 이번 사고의 핵심이다. 호출부가 `pages[0]?.imageUrl`처럼 **쪽을 뽑아** 넘기면,
   *    `COVER_SOURCE_PAGE`를 바꿔도 저장 경로만 옛 쪽에 남는다(실제로 그렇게 났다).
   *    인덱스로 뽑아 넘기는 모양 자체를 금지한다.
   */
  assert.ok(
    !/coverUrlForPersist\(\s*(pages|pagesForDb)\s*\[/.test(preview),
    "호출부가 쪽을 인덱스로 뽑아 넘긴다 — 표지 쪽을 바꾸면 DB만 옛 쪽에 남는다",
  );
  assert.match(
    preview,
    /coverUrlForPersist\(\s*pagesForDb\s*\)/,
    "완성 저장이 배열을 넘기지 않는다",
  );
});
