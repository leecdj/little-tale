/**
 * 🔴 **첫 로그인은 Q4 결제 전환 때 한 번뿐이다** — 그 전에는 묻지 않는다.
 *    (편집장 지시 2026-10-06: 「절대 안 돼. 무조건 로그인은 첫 로그인은 q4 결제 전환할 때 묻는 거야.
 *     그리고 로그인되어 있으면 항상 로그인되어 있는 거지」)
 *
 * ## 실제로 일어난 일
 *
 * 제보: 「처음 들어온 컴퓨터면 가끔 3단계 뒤, 챗 진입 **전**에 로그인을 묻는다」.
 * 원인은 **경주**였다:
 *
 *   ① 홈에 들어오면 warmup 이 `story-questions` 를 쳐서 서버 게이트 상태를 받아 온다
 *   ② 그 값은 `sessionStorage` 에 담긴다(`rememberServerGateOn`)
 *   ③ 「이야기 시작!」 판정은 `readServerGateOn()` 을 보는데, **아직 안 왔으면 `null`**
 *   ④ 옛 `isWallLifted` 는 `serverGateOn === true` 일 때만 참이라 `null` → false
 *   ⑤ `resolveChatEntryGate` 가 **"login"** 을 돌려준다
 *
 * 처음 방문이 유독 그런 이유는 DNS·Edge 콜드스타트로 ①이 느리기 때문이고,
 * ①이 **실패**하면 그 탭은 계속 로그인을 물었다.
 *
 * ## 지금의 계약 — 「모르면 걷는다」
 *
 * `isWallLifted` 가 `serverGateOn !== false` 로 바뀌었다. 즉 **「꺼졌다」가 확인된 때만**
 * 벽을 세우고, **모르면 통과**시킨다. 기다리지 않는다 — 기다리면 그만큼 버튼이 멈춘다.
 *
 * 🔴 이 파일이 지키는 것은 **그 뒤집힌 방향이 다시 뒤집히지 않는 것**이다.
 *    `=== true` 로 되돌리면 제보된 사고가 그대로 재발한다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { resolveChatEntryGate } from "./chatEntryGate.ts";
import { isWallLifted } from "./wallLifted.ts";

/* ── 「모른다」는 로그인 요구가 아니다 ───────────────────────── */

test("🔴 서버 답을 모르면(null) **통과**한다 — 이게 login 으로 번역되던 자리다", () => {
  assert.equal(
    isWallLifted({ frontFlag: true, serverGateOn: null }),
    true,
    "모르는데 벽을 세운다 — 첫 방문자가 콜드스타트 때문에 로그인을 요구받는다",
  );
  assert.equal(
    resolveChatEntryGate({ authLoading: false, isLoggedIn: false, wallLifted: true }),
    "proceed",
  );
});

test("🔴 「꺼졌다」가 확인된 때만 벽을 세운다", () => {
  assert.equal(isWallLifted({ frontFlag: true, serverGateOn: false }), false);
  assert.equal(
    resolveChatEntryGate({ authLoading: false, isLoggedIn: false, wallLifted: false }),
    "login",
  );
});

test("우리 스위치가 꺼져 있으면 서버 답과 무관하게 옛 흐름", () => {
  for (const g of [true, false, null]) {
    assert.equal(isWallLifted({ frontFlag: false, serverGateOn: g }), false);
  }
});

test("🔴 이미 로그인한 사람은 **무엇과도 무관하게** 통과한다 — 다시 묻지 않는다", () => {
  for (const wallLifted of [true, false]) {
    assert.equal(
      resolveChatEntryGate({ authLoading: false, isLoggedIn: true, wallLifted }),
      "proceed",
      "로그인한 사람에게 다시 로그인을 묻는다",
    );
  }
});

test("세션 해석 중에는 판정을 미룬다 — 서두르면 로그인한 사람이 튕긴다", () => {
  assert.equal(
    resolveChatEntryGate({ authLoading: true, isLoggedIn: false, wallLifted: true }),
    "wait",
  );
});

/* ── 방향이 다시 뒤집히지 않게 ──────────────────────────────── */

test("🔴 `serverGateOn === true` 로 되돌리지 않는다 — 그게 사고의 모양이었다", () => {
  const src = readFileSync(new URL("./wallLifted.ts", import.meta.url), "utf8");
  const at = src.indexOf("export function isWallLifted");
  assert.ok(at > 0, "isWallLifted 를 못 찾았다");
  const body = src.slice(at, at + 600);
  const code = body
    .split("\n")
    .filter((l) => {
      const t = l.trim();
      return t && !t.startsWith("//") && !t.startsWith("*") && !t.startsWith("/*");
    })
    .join("\n");
  assert.ok(
    /serverGateOn\s*!==\s*false/.test(code),
    "「모르면 걷는다」가 아니다 — 첫 방문자가 콜드스타트로 로그인을 요구받는다",
  );
  assert.ok(
    !/serverGateOn\s*===\s*true/.test(code),
    "「확인됐을 때만 걷는다」로 되돌아갔다 — 제보된 사고가 그대로 재발한다",
  );
});
