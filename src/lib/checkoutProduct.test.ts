import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DIGITAL_STORY_PRODUCT,
  checkoutDisplayName,
  checkoutOrderName,
  CHECKOUT_VALUE_STACK,
  CHECKOUT_VALUE_LINE,
} from "./checkoutProduct.ts";
import { FALLBACK_AUTHOR_NAME } from "./paywallCopy.ts";
import { STORYBOOK_PAGE_COUNT } from "./storyConstants.ts";
import { PERSONA_UI } from "./voicePersonas.ts";

test("checkoutDisplayName: 제목+실명 → 《제목》 — {이름} 작가의 동화책", () => {
  assert.equal(
    checkoutDisplayName("루비와 숲속 친구들", "지우"),
    "《루비와 숲속 친구들》 — 지우 작가의 동화책",
  );
});

test("checkoutDisplayName: 폴백 매트릭스 (제목/이름 각각 없음)", () => {
  // 이름 없음·폴백명 → "우리 아이" 프레임 ("어린 작가 작가" 방지)
  assert.equal(
    checkoutDisplayName("루비와 숲속 친구들", undefined),
    "《루비와 숲속 친구들》 — 우리 아이의 동화책",
  );
  assert.equal(
    checkoutDisplayName("루비와 숲속 친구들", FALLBACK_AUTHOR_NAME),
    "《루비와 숲속 친구들》 — 우리 아이의 동화책",
  );
  // 제목 없음 → 이름만으로
  assert.equal(checkoutDisplayName("", "지우"), "지우 작가의 동화책");
  assert.equal(checkoutDisplayName("   ", "지우"), "지우 작가의 동화책");
  // 둘 다 없음 → 기본 상품명
  assert.equal(checkoutDisplayName(undefined, undefined), DIGITAL_STORY_PRODUCT.name);
  assert.equal(checkoutDisplayName("", FALLBACK_AUTHOR_NAME), DIGITAL_STORY_PRODUCT.name);
});

test("checkoutDisplayName: 공백 정규화 + 긴 제목 말줄임", () => {
  assert.equal(
    checkoutDisplayName("  루비와   숲속  친구들  ", "지우"),
    "《루비와 숲속 친구들》 — 지우 작가의 동화책",
  );
  const long = "가".repeat(60);
  const out = checkoutDisplayName(long, "지우");
  assert.ok(out.includes("…"), "긴 제목은 말줄임된다");
  assert.ok(out.length < 60, "말줄임 후 전체 길이가 원제보다 짧다");
});

test("checkoutOrderName: 제목만 개인화 — 아이 이름은 절대 미포함 (제3자 결제 기록 PII 최소화)", () => {
  const order = checkoutOrderName("루비와 숲속 친구들");
  assert.equal(order, "《루비와 숲속 친구들》 — 우리 아이의 동화책");
  // 시그니처 자체가 authorName을 받지 않는다 — 이름이 들어갈 경로가 타입으로 차단됨
  assert.equal(checkoutOrderName.length, 1);
});

test("checkoutOrderName: 제목 없으면 기본 상품명 · Toss 100자 상한 보장", () => {
  assert.equal(checkoutOrderName(undefined), DIGITAL_STORY_PRODUCT.name);
  assert.equal(checkoutOrderName("   "), DIGITAL_STORY_PRODUCT.name);
  const long = "아주 긴 제목 ".repeat(30);
  assert.ok(checkoutOrderName(long).length <= 100, "Toss orderName 100자 상한");
});

test("가치 스택: 수량이 상수를 따른다 (복제 금지 불변식)", () => {
  const joined = CHECKOUT_VALUE_STACK.join(" / ") + " / " + CHECKOUT_VALUE_LINE;
  assert.ok(joined.includes(`${STORYBOOK_PAGE_COUNT}페이지`), "페이지 수 = STORYBOOK_PAGE_COUNT");
  assert.ok(joined.includes(`${STORYBOOK_PAGE_COUNT}장`), "삽화 수 = STORYBOOK_PAGE_COUNT");
  assert.ok(joined.includes(`${PERSONA_UI.length}가지`) || joined.includes(`${PERSONA_UI.length}종`),
    "목소리 수 = PERSONA_UI.length");
});

test("순번 주장 금지 — '첫 책/첫 동화책'은 두 번째 책에서 거짓이 된다 (2026-07-31 편집장 결정)", () => {
  const all = [
    DIGITAL_STORY_PRODUCT.name,
    checkoutDisplayName("루비와 숲속 친구들", "지우"),
    checkoutDisplayName("루비와 숲속 친구들", undefined),
    checkoutDisplayName("", "지우"),
    checkoutOrderName("루비와 숲속 친구들"),
    checkoutOrderName(undefined),
    ...CHECKOUT_VALUE_STACK,
    CHECKOUT_VALUE_LINE,
  ].join(" / ");
  for (const banned of ["첫 책", "첫책", "첫 동화책", "첫 번째 책", "생애 첫"]) {
    assert.ok(!all.includes(banned), `결제 카피에 "${banned}"가 있다 — 재구매 유저에게 거짓`);
  }
});

test("가치 스택: 미제공 항목 미포함 — 언어는 책 생성 시 1개 선택이라 '5개 언어'는 허위(F3 교훈)", () => {
  const joined = CHECKOUT_VALUE_STACK.join(" / ") + " / " + CHECKOUT_VALUE_LINE;
  assert.ok(!joined.includes("언어"), "결제 가치 스택에 언어 항목 없음");
  assert.ok(!joined.includes("이메일"), "이메일 발송 문구 없음(F3 재발 방지)");
});
