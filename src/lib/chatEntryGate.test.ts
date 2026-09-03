import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { resolveChatEntryGate, CHAT_ENTRY_RETURN_TO } from "./chatEntryGate.ts";
import { sanitizeReturnTo } from "./loginReturnTo.ts";

/**
 * [③-A 2026-08-03] 아래 [무장해제] 2건은 옛 계약 2건을 **대체**한 가드다.
 * 지운 것과 왜 지웠는지 남긴다 — 안 남기면 다음 사람이 "가드가 줄었다"로 읽는다:
 *
 * ⑴ `isChatLoginGateEnabled() === true` — 함수가 사라졌다(호출부 0). 상수 하나를 확인하는
 *    테스트라 "끌 수 없음"을 증명하지 못했다(프록시).
 * ⑵ `gateEnabled: false → "proceed"` — 인자가 사라졌다. **도달 불가 분기의 동작을 고정**하던
 *    테스트라, 살려 두면 "끄는 경로"를 계약으로 되살리는 부작용이 있었다.
 *
 * 대체 계약은 "끌 수 있는가"가 아니라 **"어떤 입력으로도 비로그인 사용자가 통과하지 못하는가"**다.
 * 나중에 누가 우회 인자를 다시 넣으면 이 전수 검사가 먼저 깨진다.
 */
/**
 * 🔴 [ADR-0053 2026-09-03] 위 [무장해제] 계약을 **지우지 않고 좁혔다.**
 *
 * ADR-0053이 로그인 벽을 Q3 페이월 안으로 옮기면서 `wallLifted` 인자가 생겼다. 위 주석 ⑵가
 * "인자가 사라졌다 … 살려 두면 끄는 경로를 계약으로 되살리는 부작용"이라고 적어 둔 바로 그
 * 인자가 돌아온 셈이라, **되살리는 쪽에 입증 책임이 있다**:
 *
 * ADR-0031 §5가 그 인자를 지운 이유는 "OFF면 채팅은 되는데 아무것도 저장되지 않는 조용한
 * 붕괴"였다. ADR-0053은 그 침묵을 없앤다 — 벽이 걷힌 구간은 「저장 안 됨」이 아니라
 * 「초안」이고, 로그인 시 플러시가 실제로 서버에 올린다(`StoryStudio.openChatCheckout`). 그리고 그
 * `wallLifted`는 프런트 플래그가 아니라 **서버가 확인해 준 값**이다(`wallLifted.ts`).
 *
 * 그래서 옛 계약은 **`wallLifted: false`(벽이 서 있는 상태)로 좁혀 그대로 유지**한다 —
 * 오늘의 라이브가 바로 그 상태이고, 플래그 OFF에서 라이브가 merge-base와 같아야 한다(S1).
 */
test("🔴 [무장해제] 벽이 서 있으면 어떤 입력으로도 비로그인 사용자가 통과하지 못한다", () => {
  const decisions = new Set<string>();
  for (const authLoading of [true, false]) {
    for (const isLoggedIn of [true, false]) {
      const d = resolveChatEntryGate({ authLoading, isLoggedIn, wallLifted: false });
      decisions.add(d);
      if (!isLoggedIn) {
        assert.notEqual(d, "proceed", `비로그인(authLoading=${authLoading})이 통과했다 — 게이트가 샌다`);
      }
    }
  }
  // 4조합이 세 결정을 전부 만든다 = 죽은 분기 없음
  assert.deepEqual([...decisions].sort(), ["login", "proceed", "wait"]);
});

test("🔴 벽이 걷히면 비로그인도 통과한다 — 그 앞은 초안이다 (ADR-0053)", () => {
  assert.equal(
    resolveChatEntryGate({ authLoading: false, isLoggedIn: false, wallLifted: true }),
    "proceed",
  );
});

test("🔴 벽이 걷혀도 세션 해석 전에는 판정하지 않는다", () => {
  // 여기서 성급히 proceed를 주면 이미 로그인한 사용자가 **초안 경로로 들어간다** —
  // 멀쩡한 DB row 대신 초안이 서고, 그건 조용히 틀린다.
  assert.equal(
    resolveChatEntryGate({ authLoading: true, isLoggedIn: false, wallLifted: true }),
    "wait",
  );
});

test("로그인 사용자는 벽의 상태와 무관하게 통과한다 (S8)", () => {
  for (const wallLifted of [true, false]) {
    assert.equal(
      resolveChatEntryGate({ authLoading: false, isLoggedIn: true, wallLifted }),
      "proceed",
    );
  }
});

test("🔴 [무장해제] 판정이 환경변수를 읽지 않는다 — 롤백 스위치 재도입 차단", () => {
  const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "chatEntryGate.ts"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, ""); // 주석의 옛 변수명 언급은 대상 아님
  assert.ok(!/import\.meta\.env|process\.env/.test(src), "게이트 판정이 환경변수를 읽는다");
});

test("🔴 세션 해석 전에는 판정하지 않는다 — 안 그러면 로그인한 사람이 매번 튕긴다", () => {
  // useAuth는 loading 동안 user=null이라 isLoggedIn을 false로 계산한다.
  assert.equal(resolveChatEntryGate({ authLoading: true, isLoggedIn: false, wallLifted: false }), "wait");
  assert.equal(resolveChatEntryGate({ authLoading: true, isLoggedIn: true, wallLifted: false }), "wait");
});

test("로그인했으면 통과, 아니면 로그인으로", () => {
  assert.equal(resolveChatEntryGate({ authLoading: false, isLoggedIn: true, wallLifted: false }), "proceed");
  assert.equal(resolveChatEntryGate({ authLoading: false, isLoggedIn: false, wallLifted: false }), "login");
});

test("복귀 경로가 오픈 리다이렉트 검증을 통과한다 — 통과 못 하면 로그인 후 책장으로 밀린다", () => {
  assert.equal(sanitizeReturnTo(CHAT_ENTRY_RETURN_TO), CHAT_ENTRY_RETURN_TO);
});
