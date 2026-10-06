import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chatPayReturnMatches, parseChatPayReturn } from "../lib/chatPayReturn.ts";

/**
 * [보너스 2 · 2026-09-05] **결제를 취소한 부모가 아직 없는 책으로 떨어지지 않는다.**
 *
 * `PaymentFail`은 「내 책으로 돌아가기」를 `/preview/{id}` 또는 `/story-studio/preview`로만
 * 보냈다. Q3 페이월에서 취소한 부모에게 그 주소는 **아직 한 쪽도 쓰이지 않은 책**이다 —
 * 아이가 답한 것은 Q1~Q4뿐이다. 성공 착지는 이미 챗으로 돌아가는 배선을 갖고 있었는데
 * (`paymentSuccessChatReturnWiring.test.ts`) 실패 쪽에만 없었다.
 *
 * ## 성공과 무엇이 다른가 — 대조 대상이 다르다
 * 성공 착지는 **서버가 승인한** storyId와 표식을 대조한다(`confirmed.storyId`).
 * 실패 착지에는 승인이 없다. 대신 이 탭이 **결제창을 열기 직전에** 적어 둔
 * `sessionStorage.dbStoryId`(`CheckoutSheet`)가 «이 결제가 붙으려던 책»이다.
 * 그래서 대조 함수는 같은 것을 쓰고 넘기는 값만 다르다 — 판정을 두 벌 만들지 않는다.
 */

const SRC = readFileSync("src/pages/PaymentFail.tsx", "utf8");

test("🔴 실패 착지도 챗 복귀 표식을 읽는다", () => {
  assert.match(SRC, /parseChatPayReturn/, "표식을 읽지 않는다 — 챗에서 온 취소를 구분할 수 없다");
  assert.match(SRC, /CHAT_PAY_RETURN_KEY/);
});

test("🔴 대조는 chatPayReturnMatches 하나 — 실패 전용 판정을 새로 만들지 않는다", () => {
  assert.match(SRC, /chatPayReturnMatches\(/);
  // 표식의 dbStoryId를 직접 비교하는 자체 판정이 생기면 두 착지가 갈린다.
  assert.doesNotMatch(SRC, /marker\.dbStoryId\s*===/);
});

test("🔴 대조 상대는 이 탭이 결제창 직전에 적어 둔 dbStoryId다", () => {
  // 승인이 없는 착지라 서버 값이 없다. 이 값이 «이 결제가 붙으려던 책»의 유일한 근거다.
  assert.match(SRC, /getItem\("dbStoryId"\)/);
});

test("🔴 표식은 챗으로 실제로 돌아갈 때만 소진한다", () => {
  // 마운트에서 지우면, 부모가 이 화면을 그냥 뒤로가기로 떠난 뒤 다시 결제해 성공했을 때
  // 성공 착지가 표식을 잃어 또 «빈 책»으로 떨어진다.
  const iRemove = SRC.indexOf("removeItem(CHAT_PAY_RETURN_KEY)");
  const iNav = SRC.indexOf('navigate("/story-studio/new"');
  assert.ok(iRemove > 0, "표식 소진이 없다 — 다음 결제가 이번 표식을 물고 온다");
  assert.ok(iNav > 0, "챗으로 돌아가는 navigate가 없다");
  assert.ok(iRemove < iNav, "소진이 복귀 navigate와 같은 자리에 없다");
});

test("🔴 복원은 책장 '이어 만들기'와 같은 입구 — resumeStory state를 싣는다", () => {
  assert.match(SRC, /resumeStory: saved/);
  assert.match(SRC, /replace: true/);
});

test("🔴 표식이 없으면 착지는 한 글자도 안 바뀐다 (플래그 OFF 동결)", () => {
  // 종전 목적지 두 갈래가 그대로 살아 있어야 한다.
  assert.match(SRC, /\/preview\/\$\{storyId\}/);
  assert.match(SRC, /"\/story-studio\/preview"/);
});

/* ── 대조 함수 자체의 계약 (실패 착지가 기대는 것) ────────────────────────── */

test("표식에 dbStoryId가 있으면 이 탭의 결제 대상과 같을 때만 참", () => {
  const marker = parseChatPayReturn('{"savedId":"s1","dbStoryId":"row-a"}');
  assert.equal(chatPayReturnMatches(marker, "row-a"), true);
  assert.equal(chatPayReturnMatches(marker, "row-b"), false, "다른 책 결제를 챗으로 끌고 간다");
  assert.equal(chatPayReturnMatches(marker, undefined), false, "대조할 근거가 없으면 끌고 가지 않는다");
});

test("표식에 dbStoryId가 없으면(챗이 row를 못 만든 세션) 표식을 신뢰한다", () => {
  const marker = parseChatPayReturn('{"savedId":"s1"}');
  assert.equal(chatPayReturnMatches(marker, undefined), true);
});

test("표식이 없으면 언제나 거짓 — 종전 착지로 간다", () => {
  assert.equal(chatPayReturnMatches(null, "row-a"), false);
  assert.equal(chatPayReturnMatches(parseChatPayReturn("깨진 값"), "row-a"), false);
});
