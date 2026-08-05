import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 삭제가 **화면에 즉시 반영**되는가 — 새로고침해야 사라지면 삭제는 실패한 것으로 읽힌다.
 *
 * ## 왜 이 테스트가 있나 (2026-08-05 편집장 보고)
 * 진행중 카드를 지우면 "삭제되었습니다" 토스트만 뜨고 카드는 그 자리에 남았다. DB row는
 * 실제로 지워졌으므로 새로고침하면 사라졌다 — 즉 **데이터가 아니라 화면 state가 안 맞은**
 * 결함이고, 사용자에겐 "안 지워졌다"로 보인다(다시 눌러 재시도하게 만든다).
 *
 * 원인: 목록의 소스가 로컬 배열 → DB(`inProgressCards`)로 바뀌었는데(ADR-0031 §4)
 * 삭제 경로는 옛 배열 둘(`stories`·`completedStorybooks`)만 손보던 코드 그대로였다.
 * 같은 종류의 결함이 재발하려면 "목록 state를 새로 만들고 삭제에서 빼먹으면" 된다.
 *
 * ## 왜 소스 grep인가
 * `MyLibrary`는 Supabase·라우터·토스트에 얽혀 있어 컴포넌트 테스트로 삭제를 재현하려면
 * 모의 계층이 실제 코드보다 커진다. 이 리포는 그런 자리에 소스 배선 검사를 쓴다
 * (`libraryChecklistWiring.test.ts`와 같은 방식). 재는 것은 **모든 목록 state가 삭제
 * 성공 분기에서 갱신되는가** 하나다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

const library = codeOnly(readFileSync(join(srcDir, "pages", "MyLibrary.tsx"), "utf8"));

/** `confirmDelete` 본문만 — 다른 곳(초기 적재)의 setter 호출이 통과시켜 주지 않게 자른다. */
const confirmDeleteBody = (() => {
  const start = library.indexOf("const confirmDelete");
  assert.ok(start >= 0, "confirmDelete가 사라졌다 — 삭제 경로 자체가 바뀌었으면 이 테스트를 다시 써야 한다");
  const end = library.indexOf("\n  };", start);
  assert.ok(end > start, "confirmDelete 본문 끝을 못 찾았다");
  return library.slice(start, end);
})();

test("🔴 삭제 성공 시 화면의 세 목록 state가 모두 갱신된다 (새로고침 없이 사라진다)", () => {
  for (const setter of ["setStories", "setCompletedStorybooks", "setInProgressCards"]) {
    assert.ok(
      confirmDeleteBody.includes(setter),
      `confirmDelete가 ${setter}를 갱신하지 않는다 — 그 탭의 카드가 새로고침 전까지 남는다`,
    );
  }
});

test("진행중 탭이 렌더하는 배열과 삭제가 지우는 배열이 같다", () => {
  // 렌더 소스가 바뀌면(예: 다시 `stories`로) 위 테스트가 통과해도 화면은 안 맞는다.
  assert.ok(
    library.includes("inProgressCards.map("),
    "진행중 탭 렌더 소스가 inProgressCards가 아니다 — 삭제가 지우는 배열도 함께 옮겨야 한다",
  );
  assert.match(
    confirmDeleteBody,
    /setInProgressCards\(\(prev\) => prev\.filter\(\(c\) => c\.id !== pendingDelete\.dbStoryId\)\)/,
    "진행중 카드의 키는 DB row id(dbStoryId)다 — 로컬 id로 거르면 아무것도 안 걸러진다",
  );
});
