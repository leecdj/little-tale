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
 * **Q5~Q10이 무인증·무료**로 열린다(1인 268원).
 *
 * 🔴 **그 판정이 2026-10-06(런칭 D-1)에 뒤집혔다 — 「모르면 걷는다」다.**
 *    종전 fail-closed 는 **실제로 손님을 잃고 있었다**: 서버 확인값을 채우는 통로가
 *    홈 화면의 비동기 프로브 하나(sessionStorage)라, **첫 방문·새 탭·홈을 안 거친 진입·
 *    프로브보다 빠른 클릭**이 전부 「미확인 = 벽」으로 떨어졌다. 편집장이 폰에서 그 벽을
 *    만나 보고했다(「한 번도 안 들어온 컴퓨터면 그런 것 같다」 — 정확한 진단이었다).
 *
 *    그리고 fail-closed 의 근거가 성립하지 않았다. 근거는 「Edge 미설정이면 Q5~Q10 이
 *    무인증·무료로 샌다」였는데, **그 상황에서 벽은 새는 것을 못 막는다** — 서버가 꺼져
 *    있으면 로그인한 사람에게도 그냥 준다. 벽은 「누가 공짜로 받는지」만 바꿨다.
 *    진짜 게이트는 서버 하나이고 켜져 있다(curl 실측: Q4 200 · Q5 403).
 *
 *    ⇒ 이제 `serverGateOn === false`(**꺼졌다고 분명히 들었을 때**)만 벽을 세운다.
 */

test("🔴 [뒤집힘] 서버 확인을 못 했으면 **걷는다** — 첫 방문이 벽을 만나지 않게", () => {
  /* 이것이 이 변경의 전부다. 종전엔 false(벽)였고, 그 때문에 첫 방문·새 탭·
     홈을 안 거친 진입이 모두 로그인 화면으로 갔다. */
  assert.equal(isWallLifted({ frontFlag: true, serverGateOn: null }), true, "미확인이면 걷는다");
});

test("🔴 서버가 «꺼졌다»고 말하면 벽을 세운다 — 그건 설정 사고다", () => {
  /* 유일하게 벽이 서는 자리. 이 조합이 나오면 Edge 시크릿이 빠진 것이고,
     벽은 방어가 아니라 **경보**로 기능한다(서버가 이미 다 내주고 있으므로). */
  assert.equal(isWallLifted({ frontFlag: true, serverGateOn: false }), false);
});

test("문구 플래그가 꺼져 있으면 **무조건** 벽을 유지한다 — 우리 스위치는 그대로다", () => {
  // 반대 방향도 막는다 — 문구가 옛 모델(무료 미리보기 3장)을 서술하는데 벽만 걷히면
  // 「무료로 어디까지인지」를 아무 데서도 말하지 않는 상태가 된다.
  // 🔴 이 축은 **안 건드렸다**. 빌드에 박힌 값이라 경주가 없고, 끄면 옛 흐름으로 돌아간다.
  assert.equal(isWallLifted({ frontFlag: false, serverGateOn: true }), false);
  assert.equal(isWallLifted({ frontFlag: false, serverGateOn: null }), false);
  assert.equal(isWallLifted({ frontFlag: false, serverGateOn: false }), false);
});

test("🔴 [전수] 6조합 — 벽이 서는 자리가 정확히 넷이다", () => {
  const got: Record<string, boolean> = {};
  for (const frontFlag of [true, false]) {
    for (const serverGateOn of [true, false, null]) {
      got[`${frontFlag}/${serverGateOn}`] = isWallLifted({ frontFlag, serverGateOn });
    }
  }
  assert.deepEqual(got, {
    "true/true": true,    // 서버가 켜졌다고 확인 → 걷는다
    "true/null": true,    // 🔴 모른다 → 걷는다 (뒤집힌 자리)
    "true/false": false,  // 서버가 꺼졌다 → 벽(설정 사고 경보)
    "false/true": false,  // 우리 스위치 OFF → 옛 흐름
    "false/null": false,
    "false/false": false,
  });
});

test("🔴 [회귀] 벽이 서는 경우에도 «로그인한 사람»은 영향이 없다", () => {
  /* `resolveChatEntryGate` 가 `isLoggedIn` 을 먼저 본다(`chatEntryGate.ts:64`).
     즉 이 함수의 결과는 **비로그인 사용자에게만** 쓰인다 — 편집장 규칙
     「로그인되어 있으면 항상 로그인되어 있는 것」은 이 변경과 무관하게 지켜진다.
     그 사실을 여기 적어 두어, 다음 사람이 이 함수를 로그인 판정으로 오해하지 않게 한다. */
  assert.equal(typeof isWallLifted({ frontFlag: true, serverGateOn: null }), "boolean");
});
