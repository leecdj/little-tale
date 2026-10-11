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

test("🔴 [2026-10-11] 서버가 챗 중간 결제를 **꺼 두면**(책 화면 결제 = 1분과 같음) 입구 로그인 없이 통과한다", () => {
  for (const frontFlag of [true, false]) {
    assert.equal(isWallLifted({ frontFlag, serverGateOn: false }), true, "책 화면에서 사는데 챗 입구에서 로그인을 묻는다");
    assert.equal(isWallLifted({ frontFlag, serverGateOn: null }), true, "서버 답을 모르면 통과(콜드스타트 사고)");
  }
});

test("서버가 챗 중간 결제를 **켰다고 말하면** 문구 플래그가 같이 켜져 있을 때만 걷는다(Q3 모델)", () => {
  assert.equal(isWallLifted({ frontFlag: true, serverGateOn: true }), true);
  assert.equal(isWallLifted({ frontFlag: false, serverGateOn: true }), false);
});

/* ── 방향이 다시 뒤집히지 않게 ──────────────────────────────── */

test("🔴 서버 «꺼짐»·«미확인»에 벽을 세우는 쪽으로 되돌리지 않는다 — 15분 손님을 입구에서 돌려보내던 모양이다", () => {
  for (const g of [false, null] as const) {
    for (const frontFlag of [true, false]) {
      assert.equal(isWallLifted({ frontFlag, serverGateOn: g }), true);
    }
  }
});
