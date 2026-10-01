import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { waitsForTap, tapsNeededForTurn } from "./bubbleAdvance.ts";

/**
 * [살아 있는 무대] 「톡!」을 눌러야 다음 줄이 열린다 — 편집장 2026-10-01(두 번째 지적).
 *
 * 🔴 이 파일의 절반은 **갇힘 방지**다. 자동 타이머를 걷어 냈으므로 탭 통로가 유일한 출구이고,
 *    그 통로가 한 군데서라도 빠지면 아이가 말풍선 하나를 보며 영영 멈춰 있는다.
 */

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const seqSrc = readFileSync(join(repoRoot, "src", "hooks", "useBubbleSequencer.ts"), "utf8");
const codeOnly = seqSrc.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

test("무대가 꺼져 있으면 **언제나** 자동 — 종전 경로가 한 글자도 안 바뀐다", () => {
  for (let i = 0; i < 5; i++) {
    assert.equal(waitsForTap({ stageOn: false, nextIndex: i, total: 4 }), false);
  }
});

test("첫 줄은 기다리지 않는다 — 밀리가 스스로 입을 연다", () => {
  assert.equal(waitsForTap({ stageOn: true, nextIndex: 0, total: 3 }), false);
});

test("가운데 줄은 아이가 연다", () => {
  assert.equal(waitsForTap({ stageOn: true, nextIndex: 1, total: 3 }), true);
  assert.equal(waitsForTap({ stageOn: true, nextIndex: 2, total: 3 }), true);
});

test("🔴 마지막 줄 **뒤**는 기다리지 않는다 — 다음은 줄이 아니라 카드다", () => {
  assert.equal(
    waitsForTap({ stageOn: true, nextIndex: 3, total: 3 }),
    false,
    "여기서 탭을 요구하면 질문을 읽고도 한 번 더 눌러야 선택지가 나온다",
  );
});

test("버블 2개 턴 — 탭 1번", () => {
  assert.equal(waitsForTap({ stageOn: true, nextIndex: 1, total: 2 }), true);
  assert.equal(waitsForTap({ stageOn: true, nextIndex: 2, total: 2 }), false);
  assert.equal(tapsNeededForTurn({ stageOn: true, total: 2 }), 1);
});

test("버블 1개 턴(피날레·재시도) — 탭 0번, 갇힐 자리가 없다", () => {
  assert.equal(waitsForTap({ stageOn: true, nextIndex: 1, total: 1 }), false);
  assert.equal(tapsNeededForTurn({ stageOn: true, total: 1 }), 0);
});

test("이상한 값에 갇히지 않는다 — NaN 이면 자동으로 떨어진다", () => {
  assert.equal(waitsForTap({ stageOn: true, nextIndex: NaN, total: 3 }), false);
  assert.equal(waitsForTap({ stageOn: true, nextIndex: 1, total: NaN }), false);
});

/* ── 아래는 시퀀서 소스를 읽는 갇힘 가드 ─────────────────────────────────────── */

test("🔴 타이머를 안 거는 분기마다 **탭 통로**가 같이 있다 — 없으면 아이가 갇힌다", () => {
  /**
   * `waitsForTap(...)` 로 조기 return 하는 블록은 전부 자동 진행을 포기한 자리다.
   * 그 블록 안에 `tapRef.current =` 대입이 없으면 출구가 0개가 된다.
   */
  const blocks = codeOnly.split(/if \(\s*(?:!done &&\s*)?waitsForTap\(/).slice(1);
  assert.ok(blocks.length >= 3, `waitsForTap 분기가 ${blocks.length}곳 — 세 경로(원테이크·텍스트전용·폴백) 전부여야 한다`);
  blocks.forEach((b, i) => {
    const body = b.slice(0, b.indexOf("return;") + 7);
    // 직접 대입하거나, 대입하는 헬퍼(`waitAtBoundary`)에 위임하거나 — 둘 중 하나는 있어야 한다.
    assert.match(
      body,
      /tapRef\.current\s*=|waitAtBoundary\(/,
      `waitsForTap 분기 ${i + 1}에 탭 통로가 없다 — 아이가 갇힌다`,
    );
  });
  /* 위임받은 헬퍼가 실제로 통로를 여는지까지 따라간다 — 여기서 멈추면 가드가 껍데기다. */
  const helper = codeOnly.slice(codeOnly.indexOf("const waitAtBoundary"));
  assert.match(
    helper.slice(0, helper.indexOf("};") + 2),
    /tapRef\.current\s*=/,
    "waitAtBoundary 가 탭 통로를 안 연다 — 경계에서 멈춘 뒤 출구가 0개가 된다",
  );
});

test("🔴 기다리는 동안 **안전망 타이머를 걷는다** — 30초 뒤 조용히 넘어가면 안 된다", () => {
  assert.match(
    codeOnly,
    /clearStallGuard\(\);[\s\S]{0,120}tapRef\.current\s*=/,
    "경계에서 멈출 때 stall 안전망(30s)을 안 걷으면 아이가 30초 안 누를 때 구간이 통째로 건너뛰어진다",
  );
  assert.match(codeOnly, /armStallGuard\(\)/, "재개할 때 안전망을 다시 걸어야 브라우저 stall 에 대비된다");
});

test("🔴 폴백 경로(TURN_MODE OFF)도 같은 계약을 받는다", () => {
  const legacy = codeOnly.slice(codeOnly.indexOf("function startBubble"));
  assert.match(
    legacy,
    /waitsForTap\(/,
    "원테이크만 고치면 TTS 플래그에 따라 「톡!」이 되기도 안 되기도 한다",
  );
});

test("🔴 무대 판정은 **한 곳**에서만 읽는다 — 두 식이 갈리면 경로마다 다르게 동작한다", () => {
  const reads = codeOnly.match(/isLivingStageEnabled\(\)/g) ?? [];
  assert.equal(reads.length, 1, `isLivingStageEnabled() 호출이 ${reads.length}곳 — 상수 하나(STAGE_TAP_MODE)로 모아야 한다`);
  assert.match(codeOnly, /const STAGE_TAP_MODE = isLivingStageEnabled\(\)/);
});
