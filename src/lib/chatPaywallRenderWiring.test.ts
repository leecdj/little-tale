/**
 * chatPaywallRenderWiring.test.ts — [Task 8] **플래그 OFF 동결**과 **재개 경로 단일성**을
 * 소스로 잠근다.
 *
 * ## 왜 소스 검사인가
 * `StoryStudio.tsx`는 3,600줄이라 렌더 테스트로 이 배선을 재기 어렵다 —
 * `chatPaywallCallSiteWiring.test.ts`·`gameOfferWiring.test.ts`와 같은 사정이고 관례도 같다
 * (codeOnly 필터 + indexOf).
 *
 * ## 여기서 지키는 계약 넷
 *  ① **OFF 동결**: 페이월 상태를 켜는 곳은 403 분기뿐이다. 서버 플래그가 꺼져 있으면
 *     403이 오지 않으므로 이 화면은 오늘과 동작이 같다 — 다른 곳에서 `setChatPaywallOpen(true)`가
 *     생기는 순간 그 성질이 깨진다(예: "테스트하려고" 임시로 연 코드가 남는 사고).
 *  ② **입력 영역 대체**: 페이월이 떠 있는 동안 선택 카드가 함께 서 있으면 그게 곧 우회로다
 *     (카드 탭 = 다음 턴 요청). 두 카드 분기에 `!chatPaywallOpen`이 걸려 있어야 한다.
 *  ③ **재개는 flushHeldQuestion 하나**: 결제 성공 후 story-questions를 **새로** 부르는 코드가
 *     생기면 403 분기·재시도 가드·프리페치가 두 벌이 된다.
 *  ④ **막힌 턴 보존**: 세 호출부가 `chatPaywallHeldRef`를 세워야 결제 후 재개할 번호가 있다.
 *     Q3 답변 직후의 페이월은 `heldQuestionNumber`(블록 메시지 전용)로 되도출되지 않는다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (s: string) =>
  s.split("\n").filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*")).join("\n");
const studio = codeOnly(readFileSync(join(srcDir, "pages", "StoryStudio.tsx"), "utf8"));

test("① [OFF 동결] 페이월을 여는 곳은 403 분기 셋뿐이다", () => {
  const opens = studio.match(/setChatPaywallOpen\(true\)/g) ?? [];
  assert.equal(
    opens.length,
    3,
    `setChatPaywallOpen(true) 호출이 ${opens.length}곳이다 — 403 분기 3곳이어야 한다. ` +
      `늘었다면 서버 플래그와 무관하게 페이월이 뜰 수 있다는 뜻이고, 그러면 "플래그 OFF에서 ` +
      `오늘과 동일"이 더 이상 참이 아니다`,
  );
  // 각 호출이 실제로 403 판정 뒤에 있는지는 chatPaywallCallSiteWiring.test.ts가 본다.
  const judgements = studio.match(/isChatPaywallResponse\(response\)/g) ?? [];
  assert.equal(judgements.length, 3, "403 판정 수와 페이월 열기 수가 어긋난다");
});

test("② 페이월이 떠 있으면 선택 카드가 함께 서지 않는다 (카드 탭 = 다음 턴 요청)", () => {
  const hintGrid = studio.indexOf("branchHintsOpen && choicesReady");
  assert.ok(hintGrid > 0, "힌트 카드 분기를 못 찾았다 — 리네이밍되면 이 가드를 갱신할 것");
  const line = studio.slice(studio.lastIndexOf("{", hintGrid), hintGrid);
  assert.ok(
    line.includes("!chatPaywallOpen"),
    "힌트 카드 분기에 !chatPaywallOpen이 없다 — 페이월 뒤에 탭 가능한 카드가 깔린다(우회로)",
  );
  const bulb = studio.indexOf("showBranchHintBulb && !isCompanionChatEnabled()");
  assert.ok(bulb > 0, "갈래 힌트 전구 분기를 못 찾았다");
  assert.ok(
    studio.slice(studio.lastIndexOf("{", bulb), bulb).includes("!chatPaywallOpen"),
    "갈래 힌트 전구 분기에 !chatPaywallOpen이 없다",
  );
  assert.ok(studio.includes("<ChatPaywall"), "ChatPaywall이 마운트돼 있지 않다 — 상태만 있고 화면이 없다");
  assert.ok(studio.includes("<CheckoutSheet"), "CheckoutSheet가 마운트돼 있지 않다 — 결제로 갈 길이 없다");
});

test("③ 결제 후 재개는 flushHeldQuestion 하나다 — 새 story-questions 호출을 만들지 않는다", () => {
  const iResume = studio.indexOf("const resumeChatAfterPayment");
  assert.ok(iResume > 0, "resumeChatAfterPayment를 못 찾았다");
  const body = studio.slice(iResume, iResume + 1600);
  const end = body.indexOf("\n  };");
  const fn = end > 0 ? body.slice(0, end) : body;
  assert.ok(
    fn.includes("flushHeldQuestion()"),
    "재개가 flushHeldQuestion을 부르지 않는다 — 재개 경로를 새로 만들면 403 분기가 두 벌이 된다",
  );
  assert.ok(
    !fn.includes("functions/v1/story-questions"),
    "재개 경로가 story-questions를 직접 부른다 — 403 분기·재시도 가드·프리페치가 두 벌이 된다",
  );
  assert.ok(
    fn.includes("heldQuestionRef.current = chatPaywallHeldRef.current"),
    "막힌 턴을 heldQuestionRef로 올리지 않는다 — flush가 되돌릴 번호를 못 찾아 조용히 no-op이 된다",
  );
});

test("④ 세 호출부가 막힌 턴을 보존한다 — 없으면 결제 후 재개할 번호가 사라진다", () => {
  const holds = studio.match(/chatPaywallHeldRef\.current = /g) ?? [];
  assert.ok(
    holds.length >= 3,
    `막힌 턴 보존이 ${holds.length}곳뿐이다 — 403 분기 3곳 모두에 있어야 한다. ` +
      `Q3 답변 직후의 페이월은 heldQuestionNumber(블록 메시지 전용)로 되도출되지 않는다`,
  );
});

test("⑤ 결제 복귀 표식은 챗이 심고 착지가 소비한다 — 오펀 금지", () => {
  assert.ok(
    studio.includes("CHAT_PAY_RETURN_KEY"),
    "StoryStudio가 복귀 표식을 남기지 않는다 — 토스 리다이렉트 뒤 부모가 빈 책으로 떨어진다",
  );
  const landing = codeOnly(readFileSync(join(srcDir, "pages", "PaymentSuccess.tsx"), "utf8"));
  assert.ok(
    landing.includes("chatPayReturnMatches("),
    "착지가 표식을 읽지 않는다 — producer만 있고 consumer 0건 = orphan",
  );
  assert.ok(
    landing.includes('navigate("/story-studio/new"'),
    "착지가 챗으로 돌려보내지 않는다 — 승인 후 아직 안 쓰인 책이 열린다",
  );
  assert.ok(
    !landing.includes("clearPerStorySession"),
    "착지가 clearPerStorySession을 부른다 — 방금 세운 hasPaid·dbStoryId를 지워 결제가 무효화된다",
  );
});
