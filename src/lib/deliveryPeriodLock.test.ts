/**
 * 제공기간 표기 잠금 — **토스가 묶음 판매를 허락한 조건이 이 값이다.**
 *
 * ## 왜 있나 (2026-10-06 토스페이먼츠 1:1 회신)
 *
 * 묶음(3·5권) 추가가 재심사 대상인지 물었더니 처음엔 *"상품 제공기간이 기존과 상이하여
 * 검토 필요할 것으로 보입니다"* 였다. 우리가 **제공기간은 기존과 같다**고 되물었다 —
 * 묶음도 결제와 동시에 N권분 권한이 **전부** 부여되고 그 뒤에 추가로 제공되는 것이 없으며,
 * 180일은 제공기간이 아니라 **이미 제공된 권한의 사용 기한**이다(단권의 「다시 읽기 무제한」을
 * 제공기간으로 적지 않는 것과 같은 구조).
 *
 * 회신: *"**동일하시다면** 별도 검토 없이 판매 가능하실 것으로 사료됩니다."*
 *
 * 🔴 **그래서 조건이 우리 쪽에 걸렸다.** 이 라벨이 묶음에서 달라지는 순간
 *    「동일하다」는 전제가 깨지고 우리가 받은 답이 무효가 된다 — 즉 **재심사 사유를 우리가 만든다.**
 *    계획서 Task 11의 「번들에 맞게 재작성」 항목은 이 회신으로 **금지로 뒤집혔다.**
 *
 * 유효기간 180일은 **상품 설명과 약관**에 적는다. 이 필드에는 절대 넣지 않는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { SERVICE_DELIVERY_PERIOD_LABEL } from "./checkoutProduct.ts";

const SRC = readFileSync(new URL("./checkoutProduct.ts", import.meta.url), "utf8");

test("🔴 제공기간 표기는 「결제 즉시」 하나뿐이다", () => {
  assert.equal(SERVICE_DELIVERY_PERIOD_LABEL, "결제 즉시");
});

test("🔴 이 라벨은 묶음 플래그를 타지 않는다 — 타면 두 상품이 다른 제공기간을 말하게 된다", () => {
  const at = SRC.indexOf("export const SERVICE_DELIVERY_PERIOD_LABEL");
  assert.ok(at > 0, "라벨 선언을 못 찾았다 — 이름이 바뀌었으면 이 테스트도 고친다");
  const decl = SRC.slice(at, SRC.indexOf("\n", at) + 1);

  assert.ok(
    !/isBundleEnabled|bundleFlag|\?|ternary/.test(decl),
    `라벨이 분기를 탄다: ${decl.trim()} — 토스 회신의 「동일하시다면」 조건이 깨진다`,
  );
  assert.match(decl, /=\s*"결제 즉시";/);
});

test("🔴 제공기간 표기에 유효기간을 섞지 않는다 — 그게 「상이」의 정체였다", () => {
  for (const banned of ["180", "유효기간", "이용권", "만료"]) {
    assert.ok(
      !SERVICE_DELIVERY_PERIOD_LABEL.includes(banned),
      `제공기간 표기에 「${banned}」가 들어갔다 — 상품 설명·약관에만 적는다`,
    );
  }
});

test("라벨이 왜 고정인지 근거가 코드에 남아 있다 — 지우면 다음 사람이 바꾼다", () => {
  // 이 주석이 사라지면 「번들이니 바꿔야지」가 합리적으로 보인다. 실제로 계획서에 그렇게 적혀 있었다.
  const at = SRC.indexOf("export const SERVICE_DELIVERY_PERIOD_LABEL");
  const before = SRC.slice(Math.max(0, at - 2600), at);
  assert.ok(
    before.includes("토스") && /심사|검토/.test(before),
    "라벨 위 주석에 토스 심사 근거가 없다 — 근거 없는 상수는 다음 사람이 바꾼다",
  );
});
