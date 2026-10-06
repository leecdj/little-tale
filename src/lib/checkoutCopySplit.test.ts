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

/**
 * [2026-09-04 코디네이터 지시 — 배달기간(SERVICE_DELIVERY_PERIOD_DETAIL) 누출 수정]
 *
 * 왜 별도 축인가: `SERVICE_DELIVERY_PERIOD_DETAIL`(플래그 전역, `/product`·홈 전용)은
 * 그대로 두고, `CheckoutSheet`(레거시·챗 페이월이 공유하는 **특정 결제 화면**)만
 * `variant`로 갈라 `SERVICE_DELIVERY_PERIOD_DETAIL_LEGACY`/`_CHAT_PAYWALL`을 새로 뒀다.
 * 새 문장은 짓지 않았다 — 둘 다 기존 `DELIVERY_DETAIL_PREVIEW`/`DELIVERY_DETAIL_CHAT_PAYWALL`
 * 리터럴을 재사용한다(아래 첫 테스트가 그 재사용을 확인한다).
 */
test("checkoutProduct.ts: 레거시 배달기간 문구는 무조건 리터럴이다 (플래그를 보지 않는다)", () => {
  const src = read("lib/checkoutProduct.ts");
  const m = src.match(/export const SERVICE_DELIVERY_PERIOD_DETAIL_LEGACY = ([^\n;]*);/);
  assert.ok(m, "SERVICE_DELIVERY_PERIOD_DETAIL_LEGACY 정의를 못 찾았다");
  assert.ok(
    !m![1].includes("isChatPaywallCopyEnabled"),
    "SERVICE_DELIVERY_PERIOD_DETAIL_LEGACY가 플래그를 참조한다 — 레거시(PreviewStory) 결제 " +
      "시트는 플래그와 무관하게 오늘 문장('전체 동화책이 열려요')이어야 한다",
  );
});

test("checkoutProduct.ts: 챗 페이월 배달기간 문구는 새 문장을 짓지 않고 기존 리터럴을 재사용한다", async () => {
  const mod = await import("./checkoutProduct.ts");
  // 두 상수 다 같은 원본 두 문장(DELIVERY_DETAIL_CHAT_PAYWALL/PREVIEW) 중 하나여야 한다 —
  // 새 문자열을 만들었다면 이 assert가 깨진다.
  const KNOWN = [
    "결제와 동시에 남은 이야기가 모두 열려요. 이야기를 마치면 동화책이 완성되고, 삽화 생성까지 통상 5분 이내에 완료됩니다.",
    "결제와 동시에 전체 동화책이 열려요. 삽화 생성까지 통상 5분 이내에 완료됩니다.",
  ];
  assert.ok(KNOWN.includes(mod.SERVICE_DELIVERY_PERIOD_DETAIL_LEGACY));
  assert.ok(KNOWN.includes(mod.SERVICE_DELIVERY_PERIOD_DETAIL_CHAT_PAYWALL));
  // 이 프로세스에선 flag가 항상 OFF이므로 둘 다 레거시 문장과 같다.
  assert.equal(mod.SERVICE_DELIVERY_PERIOD_DETAIL_CHAT_PAYWALL, mod.SERVICE_DELIVERY_PERIOD_DETAIL_LEGACY);
});

/**
 * 🔴 **핵심 회귀 가드** — `CheckoutSheet.tsx`가 서비스 제공기간 줄에서 `variant`로
 * 실제로 분기하는지. 이게 없으면 플래그 전역 상수(`SERVICE_DELIVERY_PERIOD_DETAIL`)로
 * 되돌아가는 회귀가 타입체크·다른 테스트 어디에도 안 걸린다(실제로 Task 2에서 그렇게
 * 났었다 — task-1-report.md "Found but out of scope" 참조).
 */
test("CheckoutSheet.tsx: 서비스 제공기간 줄이 variant로 분기한다 (플래그 전역 상수를 직접 쓰지 않는다)", () => {
  const src = read("components/CheckoutSheet.tsx");
  /* 종전 앵커는 `{SERVICE_DELIVERY_PERIOD_LABEL} —` 였다(라벨 뒤에 대시가 붙던 한 문단).
     2026-10-06 에 그 줄이 **`<details>`** 로 바뀌면서 대시가 사라졌다 — 라벨은 `summary` 에
     **펼치지 않아도 보이게** 남고, 뒤따르는 설명 문장만 접힌다(편집장 「구지 필요 없는 말이 많다」).
     🔴 잠그는 것은 **마크업이 아니라 두 가지**다: ⑴라벨이 이 파일에 실제로 렌더된다
     ⑵설명은 `variant` 로 갈린다. 그래서 앵커를 라벨 참조 하나로 느슨하게 둔다 —
     마크업을 다시 바꿔도 이 가드가 거짓 실패를 내지 않게. */
  assert.ok(
    src.includes("{SERVICE_DELIVERY_PERIOD_LABEL}"),
    "서비스 제공기간 **라벨**이 시트에서 사라졌다 — 토스 가맹 심사 요건이다(deliveryPeriodLock.test.ts 참조)",
  );
  assert.ok(
    src.includes("SERVICE_DELIVERY_PERIOD_DETAIL_CHAT_PAYWALL") &&
      src.includes("SERVICE_DELIVERY_PERIOD_DETAIL_LEGACY"),
    "CheckoutSheet.tsx가 화면별 배달기간 상수를 둘 다 참조하지 않는다",
  );
  assert.ok(
    !/\{SERVICE_DELIVERY_PERIOD_DETAIL\}/.test(src),
    "CheckoutSheet.tsx가 플래그 전역 SERVICE_DELIVERY_PERIOD_DETAIL을 렌더에 직접 쓴다 — " +
      "레거시 시트에도 챗 페이월 문구가 샌다(이번에 고친 바로 그 결함의 재발)",
  );
});

test("ProductInfo.tsx·HomePage.tsx는 플래그 전역 SERVICE_DELIVERY_PERIOD_DETAIL을 그대로 쓴다 (화면 분기 아님)", () => {
  // [코디네이터 판정] 이 둘은 특정 결제 화면이 아니라 상품 자체를 설명하는 정적 페이지라
  // variant가 아니라 플래그만 본다 — 되돌리지 않는다는 것을 명시적으로 잠근다.
  for (const f of ["pages/ProductInfo.tsx", "pages/HomePage.tsx"]) {
    const src = read(f);
    assert.match(src, /SERVICE_DELIVERY_PERIOD_DETAIL[,\s]/, `${f}가 SERVICE_DELIVERY_PERIOD_DETAIL을 안 쓴다`);
  }
});

/**
 * [Fix round 1, 2026-09-04 검수 지적 — CRITICAL] `RefundNotice`도 같은 축(variant)으로
 * 갈렸는지 소스에서 잠근다. 이 검사가 없으면 누군가 `<RefundNotice />`(variant 생략,
 * 기본값 "legacy")로 되돌려도 타입체크는 안 걸린다 — prop이 optional이라서다.
 */
test("CheckoutSheet.tsx: 공유 STEP 2가 RefundNotice에 variant를 넘긴다 (안 넘기면 기본값 legacy로 떨어진다)", () => {
  const src = read("components/CheckoutSheet.tsx");
  assert.match(
    src,
    /<RefundNotice variant=\{variant\}/,
    "CheckoutSheet.tsx가 RefundNotice에 variant를 안 넘긴다 — 기본값(legacy)으로 떨어져 " +
      "챗 페이월 화면에서도 레거시 환불 고지가 뜬다",
  );
});

test("ChatPaywall.tsx: RefundNotice를 variant=\"chatPaywall\"로 고정한다", () => {
  const src = read("components/ChatPaywall.tsx");
  assert.match(
    src,
    /<RefundNotice variant="chatPaywall"/,
    "ChatPaywall.tsx가 RefundNotice에 variant=\"chatPaywall\"을 안 준다 — 기본값(legacy)으로 " +
      "떨어지면 챗 페이월 패널에 레거시 환불 고지가 뜬다",
  );
});

test("TermsConsent.tsx: RefundNotice가 variant와 플래그를 함께 게이트한다 (플래그만으로 되돌아가지 않는다)", () => {
  const src = read("components/TermsConsent.tsx");
  assert.match(
    src,
    /variant === "chatPaywall" && isChatPaywallCopyEnabled\(\)/,
    "RefundNotice 정의가 variant를 안 보고 플래그만 본다 — 레거시 화면에 챗 페이월 " +
      "환불 고지가 새는 회귀(이번에 고친 CRITICAL)가 재발할 수 있다",
  );
});
