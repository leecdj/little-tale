/**
 * paymentSuccessChatReturnWiring.test.ts — [Fix round 1 — Minor 1] 대기 문구는 마커 **존재**가
 * 아니라 실제 대조 결과로 고르고, 마커는 대조 결과와 무관하게 소진된다.
 *
 * ## 왜 소스 검사인가
 * `PaymentSuccess`는 `confirmPayment`(네트워크)·`getSavedStories`·`navigate`·`sfxPaymentSuccess`
 * 등을 전부 갖춘 실렌더가 필요해 비용이 크다 — Minor 등급 회귀 방지엔 `chatPaywallRenderWiring.
 * test.ts`와 같은 소스 검사가 비용 대비 적절하다(관례 동일).
 *
 * ## 지키는 계약 둘
 *  ① 화면 문구는 `chatReturnRef.current`의 **존재**가 아니라 실제 대조 결과
 *     (`showChatReturnCopy` 같은 반응형 값)로 고른다 — 존재만 보면 dbStoryId가 다른 결제에도
 *     "곧 이야기로 돌아가요"를 계속 보여준 채 실제로는 `/preview/:id`(책)로 간다.
 *  ② 마커는 판정이 끝나면(맞았든 틀렸든) 소진한다 — `if (saved)` 성공 분기 안에서만
 *     지우면, 대조가 실패한 결제의 마커가 이 탭의 다음 결제까지 남아 오염시킨다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (s: string) =>
  s.split("\n").filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*")).join("\n");
const page = codeOnly(readFileSync(join(srcDir, "pages", "PaymentSuccess.tsx"), "utf8"));

test("① 렌더 문구가 chatReturnRef.current 존재만으로 고정되지 않는다", () => {
  const iRenderCopy = page.indexOf('"잠시만요, 곧 이야기로 돌아가요."');
  assert.ok(iRenderCopy > 0, "대기 문구 리터럴을 못 찾았다");
  const around = page.slice(Math.max(0, iRenderCopy - 80), iRenderCopy);
  assert.ok(
    !/chatReturnRef\.current\s*\?/.test(around),
    "대기 문구가 여전히 'chatReturnRef.current ?' 삼항으로 고정돼 있다 — 마커 존재와 실제 " +
      "대조 결과(chatPayReturnMatches)가 다를 수 있는데 문구는 존재 여부만 본다",
  );
  assert.ok(
    around.includes("showChatReturnCopy"),
    "대기 문구가 showChatReturnCopy(실제 판정 결과를 담는 상태)를 쓰지 않는다",
  );
});

test("② setShowChatReturnCopy가 chatPayReturnMatches 판정 직후 호출된다", () => {
  const iMatch = page.indexOf("chatPayReturnMatches(chatReturnRef.current, confirmed.storyId)");
  assert.ok(iMatch > 0, "chatPayReturnMatches 호출을 못 찾았다");
  const after = page.slice(iMatch, iMatch + 400);
  assert.ok(
    after.includes("setShowChatReturnCopy("),
    "판정 직후 setShowChatReturnCopy를 부르지 않는다 — 화면 문구가 여전히 최초 추측에 " +
      "고정된다",
  );
});

test("③ 마커 제거가 '맞았을 때만'이 아니라 판정 자체에 걸려 있다", () => {
  const iMatch = page.indexOf("chatPayReturnMatches(chatReturnRef.current, confirmed.storyId)");
  const iSavedBranch = page.indexOf("const saved = getSavedStories()");
  assert.ok(iMatch > 0 && iSavedBranch > iMatch, "판정과 saved 분기 순서를 못 찾았다");
  const between = page.slice(iMatch, iSavedBranch);
  assert.ok(
    between.includes("CHAT_PAY_RETURN_KEY"),
    "마커 제거(removeItem)가 대조 판정과 saved 분기 사이(=판정 직후, 성공 여부 무관)에 없다 " +
      "— 'if (saved)' 안에서만 지우면 불일치 판정일 때 마커가 남아 다음 결제를 오염시킨다",
  );
});
