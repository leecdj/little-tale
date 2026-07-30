import { test } from "node:test";
import assert from "node:assert/strict";
import { readInvokeError, readInvokeErrorCode } from "./invokeError.ts";

/** functions.invoke가 던지는 형태를 흉내낸다 — context = 소비되지 않은 Response. */
function fakeInvokeError(bodyText: string, status = 409) {
  let consumed = false;
  const res = {
    status,
    clone() {
      // 진짜 Response.clone()처럼 **독립적으로 읽을 수 있는 사본**을 준다.
      return { status, text: async () => bodyText };
    },
    async text() {
      if (consumed) throw new TypeError("body already read");
      consumed = true;
      return bodyText;
    },
  };
  return { context: res };
}

test("[invoke오류] JSON 본문을 파싱해 돌려준다 — 서버가 구분해 보낸 사유가 살아남는다", async () => {
  const e = fakeInvokeError(JSON.stringify({ error: "already_paid", storyId: "abc-123" }));
  const r = await readInvokeError(e);
  assert.equal(r.status, 409);
  assert.equal(r.body?.error, "already_paid");
  assert.equal(r.body?.storyId, "abc-123");
});

test("[invoke오류] 🔴 body를 이미 읽은 뒤에도 clone으로 다시 읽는다 (두 번 읽기 예외 방지)", async () => {
  const e = fakeInvokeError(JSON.stringify({ error: "already_paid" }));
  await (e.context as { text: () => Promise<string> }).text(); // 호출측이 먼저 소비
  const r = await readInvokeError(e);
  assert.equal(r.body?.error, "already_paid", "clone을 안 쓰면 여기서 사유가 사라진다");
});

test("[invoke오류] JSON이 아니면 원문을 남긴다 — 빈 문자열보다 진단에 낫다", async () => {
  const r = await readInvokeError(fakeInvokeError("upstream timeout", 502));
  assert.equal(r.body, null);
  assert.equal(r.raw, "upstream timeout");
  assert.equal(r.status, 502);
});

test("[invoke오류] context가 없거나 Response가 아니면 조용히 빈 값", async () => {
  assert.deepEqual(await readInvokeError(null), { body: null, raw: "" });
  assert.deepEqual(await readInvokeError({}), { body: null, raw: "" });
  assert.deepEqual(await readInvokeError({ context: "nope" }), { body: null, raw: "" });
});

test("[invoke오류] readInvokeErrorCode: error 코드만, 없으면 원문", async () => {
  assert.equal(await readInvokeErrorCode(fakeInvokeError('{"error":"already_paid"}')), "already_paid");
  assert.equal(await readInvokeErrorCode(fakeInvokeError("boom")), "boom");
  assert.equal(await readInvokeErrorCode(null), "");
});

// ── isAlreadyPaidOrder: strict:false 환경에서 narrowing이 안 되는 것을 대신하는 가드 ──
import { isAlreadyPaidOrder } from "./paymentOrder.ts";

test("[이중결제] 이미 결제된 책 응답만 true — 성공/일반실패는 false", () => {
  assert.equal(isAlreadyPaidOrder({ ok: false, alreadyPaid: true, paidStoryId: "s1" }), true);
  assert.equal(isAlreadyPaidOrder({ ok: false, alreadyPaid: true }), true, "storyId가 없어도 막아야 한다");
  assert.equal(isAlreadyPaidOrder({ ok: false }), false, "일반 실패를 이미 결제로 오인하면 안 된다");
  assert.equal(
    isAlreadyPaidOrder({ ok: true, orderId: "o1", storyId: "s1", amount: 9900 }),
    false,
    "성공 주문을 이미 결제로 읽으면 결제창이 안 열린다",
  );
});
