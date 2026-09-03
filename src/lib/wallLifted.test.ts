import test from "node:test";
import assert from "node:assert/strict";
import { isWallLifted } from "./wallLifted.ts";

/**
 * [ADR-0053 §2.5 · S11] 「로그인 벽을 걷어도 되는가」의 계약.
 *
 * 설계검토 R-C가 초안을 반증했다 — 초안은 로그인 벽을 프런트 문구 플래그
 * `VITE_CHAT_PAYWALL_Q3` 하나에 묶고 "이러면 최악 조합을 만들 수 없다"고 적었다. 틀렸다:
 * 게이트의 유일한 진실은 **Edge 시크릿** `CHAT_PAYWALL_Q3`이고 둘은 독립이라,
 * 「프런트 ON + Edge 미설정」이 실수 하나로 만들어진다. 그 상태에서 벽을 걷으면
 * **Q4~Q10이 무인증·무료**로 열린다(1인 268원).
 *
 * 그래서 판정은 **둘 다 참일 때만** 참이고, 모르면 벽을 유지한다(fail-closed).
 */

test("🔴 프런트 플래그만으로는 벽이 걷히지 않는다 — 서버 확인이 있어야 한다 (S11)", () => {
  assert.equal(isWallLifted({ frontFlag: true, serverGateOn: null }), false, "미확인이면 유지");
  assert.equal(isWallLifted({ frontFlag: true, serverGateOn: false }), false, "Edge OFF면 유지");
});

test("서버가 켜졌다 해도 문구 플래그가 꺼져 있으면 벽을 유지한다", () => {
  // 반대 방향도 막는다 — 문구가 옛 모델(무료 미리보기 3장)을 서술하는데 벽만 걷히면
  // 「무료로 어디까지인지」를 아무 데서도 말하지 않는 상태가 된다.
  assert.equal(isWallLifted({ frontFlag: false, serverGateOn: true }), false);
  assert.equal(isWallLifted({ frontFlag: false, serverGateOn: null }), false);
  assert.equal(isWallLifted({ frontFlag: false, serverGateOn: false }), false);
});

test("둘 다 참일 때만 걷힌다", () => {
  assert.equal(isWallLifted({ frontFlag: true, serverGateOn: true }), true);
});

test("🔴 [전수] true는 오직 한 조합에서만 나온다", () => {
  const lifted: string[] = [];
  for (const frontFlag of [true, false]) {
    for (const serverGateOn of [true, false, null]) {
      if (isWallLifted({ frontFlag, serverGateOn })) lifted.push(`${frontFlag}/${serverGateOn}`);
    }
  }
  assert.deepEqual(lifted, ["true/true"]);
});
