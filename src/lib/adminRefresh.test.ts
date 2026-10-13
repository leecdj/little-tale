import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { shouldRefetchOnReturn } from "./adminRefresh.ts";

/**
 * adminRefresh.test.ts — 「안 보는 탭은 긁지 않는다」를 잠근다.
 *
 * ## 왜 (2026-10-07)
 * 계기판은 한 번 돌 때 집계 RPC를 한 묶음으로 쏜다. 덮어 둔 탭에서 그게 하루 종일 돌던 것을
 * Supabase Disk IO 경고를 쫓다 발견했다. 고치는 건 쉽지만 **되돌아가기도 쉽다** —
 * `setInterval` 한 줄로 되돌리면 아무도 모른다. 그래서 기계가 본다.
 */
const DASH = readFileSync("src/pages/AdminDashboard.tsx", "utf8");
const MIN = 60_000;

test("한 주기가 안 지났으면 돌아와도 안 당긴다 — 탭 전환이 연타가 되면 안 된다", () => {
  const t = 1_000_000;
  assert.equal(shouldRefetchOnReturn(t, t + 1_000, MIN), false);
  assert.equal(shouldRefetchOnReturn(t, t + 59_999, MIN), false);
});

test("한 주기가 지났으면 당긴다 — 「켜 두면 최신」 약속은 지켜야 한다", () => {
  const t = 1_000_000;
  assert.equal(shouldRefetchOnReturn(t, t + MIN, MIN), true);
  assert.equal(shouldRefetchOnReturn(t, t + 10 * MIN, MIN), true);
});

test("한 번도 못 받았으면 당긴다 — 빈 화면을 들고 기다릴 이유가 없다", () => {
  assert.equal(shouldRefetchOnReturn(0, 1_000_000, MIN), true);
  assert.equal(shouldRefetchOnReturn(Number.NaN, 1_000_000, MIN), true);
});

test("시계가 거꾸로 가도 연타하지 않는다 — 타이머가 따로 돌고 있다", () => {
  assert.equal(shouldRefetchOnReturn(2_000_000, 1_000_000, MIN), false);
});

test("🔴 계기판은 안 보일 때 자동 갱신을 멈춘다 — 한 번 돌 때 집계 RPC가 여러 개 나간다", () => {
  /* 🔴 파일 전체에서 문자열만 찾으면 **공허해진다**(검수 2026-10-07): "N초 전" 시계 effect에도
     `visibilitychange`가 있어서, 자동 갱신 쪽만 되돌려도 통과해 버린다.
     그래서 **자동 갱신 effect 블록만 잘라서** 본다. */
  const from = DASH.indexOf("if (!isLoggedIn || forbidden || NO_RANGE_TABS.includes(tab)) return;");
  const to = DASH.indexOf("}, [isLoggedIn, forbidden, tab, load]);", from);
  assert.ok(from > 0 && to > from, "자동 갱신 effect를 못 잘랐다 — 이 가드가 빈 검사가 됐다");
  const EFFECT = DASH.slice(from, to);
  assert.ok(EFFECT.length > 200, "잘라낸 블록이 너무 짧다 — 앵커가 어긋났다");

  assert.match(EFFECT, /document\.hidden/,
    "자동 갱신이 document.hidden을 보지 않는다 — 덮어 둔 탭에서도 계속 긁는다");
  assert.match(EFFECT, /visibilitychange/,
    "자동 갱신이 visibilitychange를 듣지 않는다 — 한번 시작하면 멈출 길이 없다");
  assert.match(EFFECT, /shouldRefetchOnReturn\(/,
    "돌아올 때 주기 판정을 안 한다 — 탭 전환이 곧 연타가 된다");
  assert.match(EFFECT, /clearInterval\(/,
    "타이머를 끄는 길이 없다 — 멈추라고 해도 못 멈춘다");
});
