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
test("🔴 [무장해제] 어떤 입력으로도 비로그인 사용자가 통과하지 못한다 (ADR-0031 §5)", () => {
  const decisions = new Set<string>();
  for (const authLoading of [true, false]) {
    for (const isLoggedIn of [true, false]) {
      const d = resolveChatEntryGate({ authLoading, isLoggedIn });
      decisions.add(d);
      if (!isLoggedIn) {
        assert.notEqual(d, "proceed", `비로그인(authLoading=${authLoading})이 통과했다 — 게이트가 샌다`);
      }
    }
  }
  // 4조합이 세 결정을 전부 만든다 = 죽은 분기 없음
  assert.deepEqual([...decisions].sort(), ["login", "proceed", "wait"]);
});

test("🔴 [무장해제] 판정이 환경변수를 읽지 않는다 — 롤백 스위치 재도입 차단", () => {
  const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "chatEntryGate.ts"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, ""); // 주석의 옛 변수명 언급은 대상 아님
  assert.ok(!/import\.meta\.env|process\.env/.test(src), "게이트 판정이 환경변수를 읽는다");
});

test("🔴 세션 해석 전에는 판정하지 않는다 — 안 그러면 로그인한 사람이 매번 튕긴다", () => {
  // useAuth는 loading 동안 user=null이라 isLoggedIn을 false로 계산한다.
  assert.equal(resolveChatEntryGate({ authLoading: true, isLoggedIn: false }), "wait");
  assert.equal(resolveChatEntryGate({ authLoading: true, isLoggedIn: true }), "wait");
});

test("로그인했으면 통과, 아니면 로그인으로", () => {
  assert.equal(resolveChatEntryGate({ authLoading: false, isLoggedIn: true }), "proceed");
  assert.equal(resolveChatEntryGate({ authLoading: false, isLoggedIn: false }), "login");
});

test("복귀 경로가 오픈 리다이렉트 검증을 통과한다 — 통과 못 하면 로그인 후 책장으로 밀린다", () => {
  assert.equal(sanitizeReturnTo(CHAT_ENTRY_RETURN_TO), CHAT_ENTRY_RETURN_TO);
});
