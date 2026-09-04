/**
 * checkoutCopySplit.test.ts — [점화 Phase 1 Task 2, 2026-09-04] 결제 시트 문구의 화면별 분기.
 *
 * 왜 화면별인가: `CheckoutSheet`는 이제 `PreviewStory`(레거시 즉시인도)와 `StoryStudio`
 * (챗 페이월, Q4)가 함께 쓴다(Task 8). Q4 시점엔 책이 아직 없어 "전체 공개"류 문장이
 * 거짓이 된다 — 그래서 레거시 화면은 플래그와 무관하게 오늘 문장을 그대로 쓰고, 챗
 * 페이월 화면만 플래그가 켜졌을 때 새 문장으로 갈아탄다(`paywallCopy.ts`의
 * `CHAT_PAYWALL_CTA_ACTION`과 같은 패턴 — 소스 가드는 `paywallCtaSplit.test.ts` 참고).
 *
 * 🔴 이 파일은 `node --test`(Vite 밖)로 실행되므로 `import.meta.env`가 `undefined`다 —
 * `isChatPaywallCopyEnabled()`가 항상 OFF로 평가된다. ON 값 자체의 렌더 검증은 vitest 쪽
 * (`chatPaywallFlow.test.tsx`의 "문구 플래그 ON이면 챗 페이월 결제 시트의…" 계열)이 맡는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(join(srcDir, rel), "utf8");

/**
 * 🔴 심사 대상 문장이다. OFF에서 이 값이 바뀌면 라이브가 바뀐 것이다(레거시 화면이
 * `CHECKOUT_VALUE_STACK`을 그대로 쓴다 — 아래 두 번째 테스트가 그 배선을 잠근다).
 */
test("플래그 OFF에서 결제 시트 문구(CHECKOUT_VALUE_STACK)가 현행과 동일하다", async () => {
  const mod = await import("./checkoutProduct.ts");
  assert.equal(mod.CHECKOUT_VALUE_STACK.some((line) => line.includes("전체 공개")), true);
});

test("CHECKOUT_VALUE_STACK_CHAT_PAYWALL은 첫 줄만 다르고 나머지 항목은 레거시와 같다", async () => {
  const mod = await import("./checkoutProduct.ts");
  assert.deepEqual(
    mod.CHECKOUT_VALUE_STACK_CHAT_PAYWALL.slice(1),
    mod.CHECKOUT_VALUE_STACK.slice(1),
    "부록·목소리·공유·소장 항목까지 편집장이 새로 확정한 것은 아니다 — 첫 줄만 바뀐다",
  );
  // 이 프로세스에선 flag가 항상 OFF이므로 첫 줄도 레거시와 같다(위 파일 헤더 주석 참조).
  assert.equal(mod.CHECKOUT_VALUE_STACK_CHAT_PAYWALL[0], mod.CHECKOUT_VALUE_STACK[0]);
});

test("PreviewStory.tsx는 CheckoutSheet를 variant=\"legacy\"로 연다 (플래그를 몰라야 한다)", () => {
  const src = read("pages/PreviewStory.tsx");
  assert.match(src, /variant="legacy"/, "PreviewStory가 레거시 variant를 명시하지 않는다");
});

test("StoryStudio.tsx는 CheckoutSheet를 variant=\"chatPaywall\"로 연다", () => {
  const src = read("pages/StoryStudio.tsx");
  assert.match(src, /variant="chatPaywall"/, "StoryStudio가 챗 페이월 variant를 명시하지 않는다 — 레거시 문구가 뜬다");
});

/**
 * [Fix round 5 · Finding 1]과 같은 이유(paywallCtaSplit.test.ts 참조) — 소비처 grep만으로는
 * `DIALOG_TITLE_CHAT_PAYWALL` 정의 자체가 다시 플래그 없이 무조건 새 문구가 되는 회귀를
 * 못 잡는다. 정의식 자체가 여전히 `isChatPaywallCopyEnabled()`를 참조하는지 확인한다.
 */
test("CheckoutSheet.tsx: DIALOG_TITLE_CHAT_PAYWALL 정의가 여전히 플래그를 게이트로 쓴다", () => {
  const src = read("components/CheckoutSheet.tsx");
  const m = src.match(/const DIALOG_TITLE_CHAT_PAYWALL = ([^\n;]*);/);
  assert.ok(m, "DIALOG_TITLE_CHAT_PAYWALL 정의를 못 찾았다");
  assert.ok(
    m![1].includes("isChatPaywallCopyEnabled()"),
    "DIALOG_TITLE_CHAT_PAYWALL이 플래그를 게이트로 쓰지 않는다 — OFF에서도 새 문구가 뜰 수 있다",
  );
});
