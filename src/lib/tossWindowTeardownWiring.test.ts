import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * [축 B · 2026-09-05] 결제창 정리의 **호출부 전수**를 잠근다.
 *
 * 거동은 `tossPaymentWindow.test.tsx`가 jsdom으로 증명한다. 이 파일이 지키는 것은 다른 것 —
 * **그 장치가 실제로 배선돼 있는가**. 모듈만 있고 아무도 안 부르면 결함은 그대로 살아 있고,
 * 테스트는 초록이다(producer만 있고 consumer 0건 = orphan).
 */

const PAYMENTS = readFileSync("src/lib/payments.ts", "utf8");
const SHEET = readFileSync("src/components/CheckoutSheet.tsx", "utf8");

test("🔴 결제창을 띄우자마자 정리 책임을 넘긴다", () => {
  // 넘기지 않으면 뒤로가기로 나간 창의 디머가 남아 화면 전체의 클릭을 먹는다(재현됨).
  assert.match(PAYMENTS, /import \{ trackTossPaymentWindow \} from "\.\/tossPaymentWindow\.ts"/);
  // 앵커는 **인자를 포함하지 않는다** — 2026-10-05에 `variantKey`를 넘기기 시작하면서
  // 빈 괄호를 찾던 옛 앵커가 깨졌다. 이 테스트가 지키는 것은 «순서»(렌더 → 핸들 인계)이고,
  // 인자 모양은 `payments.test.ts`가 따로 잠근다.
  const iRender = PAYMENTS.indexOf("widgets.renderPaymentWindow(");
  const iTrack = PAYMENTS.indexOf("trackTossPaymentWindow(paymentWindow)");
  assert.ok(iRender > 0, "renderPaymentWindow 호출이 없다");
  assert.ok(iTrack > iRender, "핸들을 넘기는 자리가 렌더보다 앞이거나 없다");
});

test("🔴 시트가 닫힐 때와 사라질 때 둘 다 걷는다", () => {
  // 하나만 있으면 나머지 경로로 창이 살아남는다 — 시트는 조건부 마운트라 둘이 다른 사건이다
  // (`StoryStudio`의 `{(chatPaywallOpen || checkoutOpen) && <CheckoutSheet …>}`).
  assert.match(SHEET, /import \{ closeTossPaymentWindow \} from "@\/lib\/tossPaymentWindow"/);
  assert.match(SHEET, /useEffect\(\(\) => \{\s*if \(open\) return;\s*closeTossPaymentWindow\(\);\s*\}, \[open\]\);/);
  assert.match(SHEET, /useEffect\(\(\) => \(\) => closeTossPaymentWindow\(\), \[\]\);/);
});

test("🔴 열려 있는 동안에는 걷지 않는다 — 우리가 결제창을 죽이면 안 된다", () => {
  // `if (open) return;` 가드가 사라지면 시트가 열리는 순간 방금 띄운 창을 우리가 지운다.
  const i = SHEET.indexOf("closeTossPaymentWindow();\n  }, [open]);");
  assert.ok(i > 0, "open 가드가 붙은 정리 effect를 못 찾았다");
  assert.match(SHEET.slice(Math.max(0, i - 200), i), /if \(open\) return;/);
});

test("🔴 정리 입구는 하나 — 컴포넌트가 DOM을 직접 지우지 않는다", () => {
  // 노드를 직접 지우면 SDK가 들고 있는 리스너·상태가 남고, 정리 규칙이 두 곳으로 갈린다.
  assert.doesNotMatch(SHEET, /__tosspayments/);
  assert.doesNotMatch(PAYMENTS, /__tosspayments_payment_widget/);
});
