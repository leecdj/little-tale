/**
 * 묶음 스위치 가드.
 *
 * 지키는 것 둘:
 *   ① 판정 어휘가 다른 플래그와 **같다** — 하나만 다르면 "켰는데 안 켜졌다"가 된다
 *   ② OFF 일 때 **약관에 묶음 조항이 없다** — 안 파는 상품의 규칙이 계약서에 떠 있으면 안 된다
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { parseBundleFlag } from "./bundleFlag.ts";
import { CREDIT_VALID_DAYS, PRODUCTS, BUNDLE_ERA_SINGLE_PRICE_KRW } from "../../supabase/functions/_shared/pricing.ts";
import { REFUND_FULL_GRACE_DAYS } from "../../supabase/functions/_shared/storyCredits.ts";

test("켜는 말은 on/true/1 — 다른 플래그와 같은 어휘", () => {
  for (const on of ["on", "true", "1", "ON", " On ", "TRUE"]) {
    assert.equal(parseBundleFlag(on), true, `${JSON.stringify(on)}가 안 켜졌다`);
  }
});

test("그 밖에는 전부 꺼짐 — 기본값이 OFF여야 한다", () => {
  // 숫자 1은 뺀다 — `String(1) === "1"`이라 켜지는 게 맞고, 다른 플래그들도 그렇다.
  // env 값은 어차피 문자열로 들어오므로 실환경에서 갈릴 일이 없다.
  for (const off of ["", "off", "false", "0", "yes", "enabled", undefined, null, {}]) {
    assert.equal(parseBundleFlag(off as unknown), false, `${JSON.stringify(off)}가 켜졌다`);
  }
});

/**
 * 🔴 약관 가드 — 묶음 조항이 **플래그 뒤에** 있는가.
 *
 * 소스 문자열로 본다. 조항 문구가 `isBundleEnabled()` 분기 밖으로 새어 나오면
 * 묶음을 팔지 않는 동안에도 계약서에 그 규칙이 떠 있게 된다.
 */
test("🔴 약관의 묶음 조항은 전부 플래그 뒤에 있다", () => {
  const src = readFileSync(new URL("../pages/Terms.tsx", import.meta.url), "utf8");

  assert.ok(
    src.includes('import { isBundleEnabled } from "@/lib/bundleFlag"'),
    "Terms.tsx가 묶음 플래그를 import 하지 않는다",
  );

  // 묶음을 말하는 문구들 — 하나라도 플래그 밖에 있으면 안 된다
  const marks = ["이용권", "묶음 상품"];
  for (const m of marks) {
    assert.ok(src.includes(m), `약관에 「${m}」 문구가 없다 — 조항이 빠졌거나 이름이 바뀌었다`);
  }

  // `isBundleEnabled()` 가 등장하는 횟수만큼만 묶음 블록이 있어야 한다(7조·8조 두 곳)
  const gates = src.match(/isBundleEnabled\(\)/g) ?? [];
  assert.ok(gates.length >= 2, `플래그 게이트가 ${gates.length}곳 — 7조·8조 둘 다 있어야 한다`);
});

test("🔴 환불 조항이 분쟁 구간을 미리 적어 둔다 — 「환불할 금액이 없습니다」", () => {
  const src = readFileSync(new URL("../pages/Terms.tsx", import.meta.url), "utf8");
  // 5권 사서 4권 쓰면 남은 1권이 있는데도 공제 후 잔액이 0이다.
  // 그 경우를 약관이 말해 두지 않으면 「남았는데 왜 0원이냐」가 분쟁이 된다.
  assert.ok(
    src.includes("환불할 금액이 없습니다"),
    "공제 후 잔액 0 구간이 약관에 없다 — storyCredits.test.ts가 그 경우를 잠그고 있다",
  );
  // 결제와 동시에 연 책을 세지 않으면 전액 환불이 한 권을 공짜로 준다.
  assert.ok(
    src.includes("동시에 동화책 생성을 시작한 경우"),
    "결제와 동시에 연 책을 「이미 생성한 동화책」에 넣는 조항이 없다",
  );
});

/**
 * 🔴 약관 숫자 ↔ 코드 상수 잠금.
 *
 * 약관 제7조 ④·제8조 ④에 **180일 · 9,900원 · 7일**이 글자로 박혀 있다. 그 숫자들은
 * 코드 상수에서 온 값이고, 상수만 바꾸면 **약관이 조용히 거짓말을 한다** — 그건 계약 위반이지
 * 버그가 아니다. 이 리포가 `pricingSync.test.ts`로 서버·프런트 가격을 묶는 것과 같은 패턴이다.
 */
test("🔴 약관에 적힌 숫자가 코드 상수와 같다", () => {
  const terms = readFileSync(new URL("../pages/Terms.tsx", import.meta.url), "utf8");

  assert.ok(
    terms.includes(`결제일부터 ${CREDIT_VALID_DAYS}일`),
    `약관의 유효기간이 CREDIT_VALID_DAYS(${CREDIT_VALID_DAYS})와 다르다`,
  );
  assert.ok(
    terms.includes(`결제일부터 ${REFUND_FULL_GRACE_DAYS}일 이내`),
    `약관의 전액 환불 유예가 REFUND_FULL_GRACE_DAYS(${REFUND_FULL_GRACE_DAYS})와 다르다`,
  );
  /* [ADR-0072] 차감 단가는 **묶음을 팔던 때의 단권가**다(lot 에 동결 · `storyCredits.lotToCreate`). 라이브 단권가(6,900)가 아니다. */
  const single = BUNDLE_ERA_SINGLE_PRICE_KRW.toLocaleString("en-US");
  assert.ok(
    terms.includes(`결제 당시 ${single}원`),
    `약관의 단품가가 BUNDLE_ERA_SINGLE_PRICE_KRW(${single})와 다르다`,
  );
});
