import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { boardSlotFilled, boardSlotState } from "./stageBoardFill.ts";

/**
 * [살아 있는 무대] 조각은 **날아가면서** 칸을 채운다 — 편집장 2026-10-01.
 *
 * 🔴 이 파일의 절반은 **「칸이 영영 비지 않는다」**를 지킨다. 대기 상태를 만들었으니,
 *    그 상태에서 빠져나오는 길이 하나라도 끊기면 아이의 선택이 **화면에서 사라진다.**
 */

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const studioSrc = readFileSync(join(repoRoot, "src", "pages", "StoryStudio.tsx"), "utf8");
const studioCode = studioSrc.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

test("🔴 날아오는 중인 칸은 **아직 안 찬다** — 이게 결함의 본체였다", () => {
  assert.equal(
    boardSlotFilled({ hasPiece: true, index: 2, pendingSlot: 2 }),
    false,
    "여기서 true 를 돌려주면 조각이 이미 찬 칸으로 날아간다 — 도착해도 화면이 안 바뀐다",
  );
  assert.equal(boardSlotState({ hasPiece: true, index: 2, pendingSlot: 2 }), "arriving");
});

test("🔴 도착하면(대기 없음) 곧바로 찬다", () => {
  assert.equal(boardSlotFilled({ hasPiece: true, index: 2, pendingSlot: null }), true);
  assert.equal(boardSlotState({ hasPiece: true, index: 2, pendingSlot: null }), "filled");
});

test("다른 칸은 날아오는 중에도 그대로 차 있다 — 지난 선택이 사라지면 안 된다", () => {
  for (const i of [0, 1, 3, 9]) {
    assert.equal(boardSlotFilled({ hasPiece: true, index: i, pendingSlot: 2 }), true, `칸 ${i}`);
  }
});

test("아직 안 고른 칸은 언제나 잠겨 있다", () => {
  assert.equal(boardSlotState({ hasPiece: false, index: 2, pendingSlot: 2 }), "locked");
  assert.equal(boardSlotState({ hasPiece: false, index: 2, pendingSlot: null }), "locked");
  assert.equal(boardSlotFilled({ hasPiece: false, index: 2, pendingSlot: null }), false);
});

test("🔴 이상한 pendingSlot 에 갇히지 않는다 — NaN 이면 그냥 찬다", () => {
  assert.equal(boardSlotFilled({ hasPiece: true, index: 2, pendingSlot: NaN }), true);
  assert.equal(boardSlotFilled({ hasPiece: true, index: 2, pendingSlot: -1 }), true);
  assert.equal(boardSlotFilled({ hasPiece: true, index: 2, pendingSlot: 99 }), true);
});

/* ── 아래는 「영영 비지 않는다」를 소스로 지키는 가드 ──────────────────────────── */

test("🔴 `pendingSlot` 은 **`moment` 에 매여 있다** — 그래야 안전망이 걷을 때 같이 풀린다", () => {
  /**
   * `momentSlot` 을 그대로 넘기면(= `moment` 를 안 보면) 연출이 끝나도 그 칸이 계속 대기로
   * 남는다. `moment` 는 `landPiece` 가 null 로 되돌리고, 그 `landPiece` 는 애니 콜백이
   * 안 와도 안전망 타이머가 강제로 부른다 — 그 사슬에 매달아야 영영 비는 경로가 없다.
   */
  assert.match(
    studioCode,
    /pendingSlot=\{moment !== null \? momentSlot : null\}/,
    "pendingSlot 이 moment 를 안 보면 칸이 영영 빌 수 있다",
  );
});

test("🔴 `landPiece` 가 `moment` 를 **지운다** — 대기에서 빠져나오는 유일한 길", () => {
  assert.match(
    studioCode,
    /const landPiece[\s\S]{0,400}?setMoment\(/,
    "landPiece 가 moment 를 안 지우면 착지해도 칸이 안 찬다",
  );
});

test("🔴 연출이 안 끝나도 **강제 착지하는 안전망**이 있다", () => {
  assert.match(
    studioCode,
    /MOMENT_DURATION_MS/,
    "안전망이 없으면 애니 콜백 유실 시 칸이 영영 빈다",
  );
});

test("🔴 보드는 판정을 **직접 하지 않는다** — 같은 사실을 두 곳에 적으면 어긋난다", () => {
  const board = readFileSync(
    join(repoRoot, "src", "components", "studio", "StagePieceBoard.tsx"),
    "utf8",
  ).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.match(board, /boardSlotState\(/, "보드가 이 함수를 써야 한다");
  assert.ok(
    !/const on = !!piece/.test(board),
    "보드가 다시 «카드가 있으면 찼다»로 판정하고 있다 — 결함이 그대로 돌아온다",
  );
});
