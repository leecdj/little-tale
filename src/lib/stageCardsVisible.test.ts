import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { stageCardsVisible } from "./stageCardsVisible.ts";

/**
 * [살아 있는 무대] 「카드가 지금 화면에 있는가」 — 검수 FAIL 2026-09-30 이 만든 가드.
 *
 * 결함의 모양: 밀리의 물러남을 `choicesReady` 로 걸었더니, 아이가 카드를 탭한 직후
 * **카드는 사라졌는데 밀리만 물러난 채로** AI 응답(최대 45s)까지 얼어 있었다.
 * `choicesReady` 는 「게이트가 열렸는가」이고 탭 시점에 이미 true 라 값이 안 바뀐다.
 */

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

test("카드 두 장이 손에 있으면 떠 있다", () => {
  assert.equal(stageCardsVisible({ choicesReady: true, fetching: false, optionCount: 2 }), true);
});

test("받아오는 중이면 떠 있다 — 로더가 그 자리를 채운다", () => {
  assert.equal(stageCardsVisible({ choicesReady: true, fetching: true, optionCount: 0 }), true);
});

test("🔴 아이가 탭한 직후 — 허가는 남았는데 카드는 없다. **떠 있지 않다**", () => {
  /* 이게 그 결함이다: `setBranchHintOptions([])` + `setBranchHintsFetching(false)` 인데
     `choicesReady` 는 true 그대로. 종전 코드는 이 상태를 「카드가 떴다」로 읽었다. */
  assert.equal(
    stageCardsVisible({ choicesReady: true, fetching: false, optionCount: 0 }),
    false,
    "이걸 true 로 읽으면 밀리가 카드 없이 물러난 채 얼어 있는다(최대 45s)",
  );
});

test("허가가 없으면 카드가 있어도 안 뜬다 — 버블이 도는 중이다", () => {
  assert.equal(stageCardsVisible({ choicesReady: false, fetching: false, optionCount: 2 }), false);
  assert.equal(stageCardsVisible({ choicesReady: false, fetching: true, optionCount: 0 }), false);
});

test("🔴 한 장만 온 중간 상태는 «떴다»가 아니다 — 카드는 늘 두 장이 한 쌍이다", () => {
  assert.equal(
    stageCardsVisible({ choicesReady: true, fetching: false, optionCount: 1 }),
    false,
    "반쪽 그리드가 선 채 밀리가 물러난다",
  );
});

test("🔴 카드를 그리는 조건과 밀리의 물러남이 **같은 함수**를 쓴다", () => {
  /**
   * 이 결함의 근본원인은 「같은 사실을 두 곳에 따로 적은 것」이었다.
   * 한쪽만 고쳐져 또 어긋나는 것을 막으려고, 두 호출부가 이 함수를 쓰는지 소스로 잠근다.
   */
  const src = readFileSync(join(repoRoot, "src", "pages", "StoryStudio.tsx"), "utf8");
  const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  const calls = codeOnly.match(/stageCardsVisible\(/g) ?? [];
  assert.ok(
    calls.length >= 2,
    `stageCardsVisible 호출이 ${calls.length}건 — 카드 렌더 조건과 밀리의 cardsUp 둘 다 써야 한다`,
  );
  assert.ok(
    !/cardsUp=\{choicesReady\}/.test(codeOnly),
    "밀리가 다시 `choicesReady` 를 바로 받고 있다 — 탭 직후 카드 없이 물러난다",
  );
});
