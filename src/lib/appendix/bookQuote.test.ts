import { test } from "node:test";
import assert from "node:assert/strict";
import { bookQuoteFor, clozeFor } from "./bookQuote.ts";

const P = (number: number, content: string) => ({ number, content });

test("낱말이 든 문장 한 줄과 쪽 번호를 낸다 — '네 책에 이렇게 나왔어'의 근거", () => {
  const q = bookQuoteFor(
    [P(3, "숲이 조용했어요.\n찰방찰방, 지호가 시냇물로 뛰어들었어요."), P(4, "또 찰방찰방.")],
    "찰방찰방",
  );
  assert.equal(q?.page, 3);
  assert.equal(q?.sentence, "찰방찰방, 지호가 시냇물로 뛰어들었어요.");
});

test("한 줄 안에 문장이 여럿이면 그 낱말이 든 문장만 집는다 — 쪽 전체를 붙이면 인용이 아니다", () => {
  const q = bookQuoteFor([P(5, "바람이 불었어요. 지호가 둥지를 보았어요. 새가 울었어요.")], "둥지");
  assert.equal(q?.sentence, "지호가 둥지를 보았어요.");
});

test("가장 앞 쪽을 고른다 — 배열 순서가 쪽 순서라는 보장이 없다", () => {
  const q = bookQuoteFor([P(9, "둥지가 흔들렸어요."), P(4, "둥지를 처음 만났어요.")], "둥지");
  assert.equal(q?.page, 4);
});

/**
 * 없는데 지어내면 부록 전체의 주장("네 책에서 걸어 나왔어요")이 거짓이 된다.
 * 호출부는 이 null을 받아 뜻풀이로 물러선다.
 */
test("못 찾으면 null — 지어내지 않는다", () => {
  assert.equal(bookQuoteFor([P(3, "숲이 조용했어요.")], "시냇물"), null);
  assert.equal(bookQuoteFor([], "시냇물"), null);
  assert.equal(bookQuoteFor([P(3, "시냇물이 흘렀어요.")], ""), null);
});

test("content가 없는 쪽은 조용히 건너뛴다 — 이미지만 있는 쪽이 있다", () => {
  const q = bookQuoteFor([{ number: 3 }, P(4, "시냇물이 반짝였어요.")], "시냇물");
  assert.equal(q?.page, 4);
});

// ── 빈칸(슬롯 2) ────────────────────────────────────────────────────────────
test("낱말 자리를 판다 — 앞·낱말·뒤로 갈라 쪽 번호를 함께 낸다", () => {
  const c = clozeFor({ sentence: "지호가 둥지를 보았어요.", page: 4 }, "둥지");
  assert.deepEqual(c, { before: "지호가 ", word: "둥지", after: "를 보았어요.", page: 4 });
});

test("낱말이 문장 맨 앞이어도 뒤에 맥락이 남으면 판다", () => {
  const c = clozeFor({ sentence: "찰방찰방, 지호가 뛰어들었어요.", page: 3 }, "찰방찰방");
  assert.equal(c?.before, "");
  assert.equal(c?.after, ", 지호가 뛰어들었어요.");
});

/**
 * 🔴 이 케이스가 빈칸을 폴백시키는 이유다 — 실측 240건 중 34건(14.2%)이 여기 해당한다.
 *    `___!`만 남으면 아이가 채울 자리에 맥락이 0이다. 호출부는 문장을 그대로 보여준다.
 */
test("낱말이 곧 문장 전체면 null — 빈칸을 뚫으면 남는 게 문장부호뿐이다", () => {
  assert.equal(clozeFor({ sentence: "해냈다!", page: 11 }, "해냈다"), null);
  assert.equal(clozeFor({ sentence: "짝짝짝!", page: 9 }, "짝짝짝"), null);
  assert.equal(clozeFor({ sentence: "“고마워!”", page: 14 }, "고마워"), null);
});

test("문장에 그 낱말이 없으면 null — 지어내지 않는다", () => {
  assert.equal(clozeFor({ sentence: "숲이 조용했어요.", page: 3 }, "둥지"), null);
});

/**
 * [2026-10-07] **영어 문장도 빈칸이 파인다** — 가드가 `/[가-힣]/`이던 동안 영어는 전건 `null`이었다.
 *
 * 🔴 이 테스트가 재는 것은 「영어가 되는가」가 아니라 **가드의 뜻이 언어 중립인가**다:
 *    남는 쪽에 **읽을 글자**가 있으면 판다, 없으면 안 판다. 그래서 한국어 쪽 두 줄을 같이 둔다 —
 *    고치면서 한국어 동작이 바뀌지 않았다는 것이 이 묶음의 절반이다.
 */
test("clozeFor: 언어를 안 가린다 — 남는 쪽에 글자가 있으면 판다", () => {
  const en = clozeFor({ sentence: "The blue stone shone so bright!", page: 9 }, "blue stone");
  assert.ok(en, "영어 문장에서 빈칸이 안 파였다 — 가드가 다시 한글만 보고 있다");
  assert.equal(en!.before, "The ");
  assert.equal(en!.after, " shone so bright!");

  // 한국어는 종전 그대로다(한글은 Letter의 부분집합).
  const ko = clozeFor({ sentence: "가슴이 쿵쾅쿵쾅 뛰었어요.", page: 7 }, "쿵쾅쿵쾅");
  assert.ok(ko);
  assert.equal(ko!.before, "가슴이 ");
});

/**
 * 🔴 **원래 뜻은 그대로 남아야 한다** — 낱말이 곧 문장 전부면 빈칸을 파지 않는다.
 * 두 언어 모두에서 성립해야 한다: 남는 것이 문장부호뿐이면 채울 맥락이 없다.
 */
test("clozeFor: 남는 쪽에 글자가 없으면 여전히 null — 두 언어 다", () => {
  assert.equal(clozeFor({ sentence: "뿌잉뿌잉!", page: 5 }, "뿌잉뿌잉"), null);
  assert.equal(clozeFor({ sentence: "Wow!", page: 1 }, "Wow"), null);
  // 낱말이 문장에 없으면(자리 자체가 없으면) 그것도 null이다 — 종전 계약.
  assert.equal(clozeFor({ sentence: "Water drops rang.", page: 1 }, "lantern"), null);
});
