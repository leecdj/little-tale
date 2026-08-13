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
 * 🔴 표지는 **아이가 미리보기에서 본 그림(티저)** — 편집장 지시 2026-08-13.
 *
 * 결제 직전 백업·결제 후 sync·완성 저장 셋 다 `pages[0].imageUrl ?? 티저` 순서였다.
 * 그래서 결제 버튼을 누르는 순간 표지가 본문 첫 장 그림으로 바뀌었다
 * (프로덕션 실측: 미결제 row의 cover가 결제 시도 시각에 page-1 URL로 교체됨).
 * 우선순위를 한 곳(`coverUrlForPersist`)에서만 정하고, 세 자리가 그걸 쓰는지 잠근다.
 */
test("🔴 [표지 = 티저] 세 write 경로가 우선순위를 한 함수에서 가져온다", () => {
  assert.match(preview, /const coverUrlForPersist = /, "우선순위 함수 자체가 없다");
  const calls = preview.match(/coverUrlForPersist\(/g) ?? [];
  assert.ok(
    calls.length >= 3,
    `호출이 ${calls.length}곳 — 결제 직전 백업·결제 후 sync·완성 저장 셋 다 이 함수를 써야 한다`,
  );
});

test("🔴 [표지 = 티저] 1페이지 삽화를 표지로 먼저 집는 자리가 없다", () => {
  assert.ok(
    !/pages\[0\]\?\.imageUrl\s*\?\?/.test(preview) && !/pagesForDb\[0\]\?\.imageUrl\s*\?\?/.test(preview),
    "1페이지 삽화 우선 폴백이 남아 있다 — 결제하면 표지가 다시 바뀐다",
  );
});
