/**
 * chatPayReturn.test.ts — 챗 결제 복귀 표식의 참/거짓 계약.
 * 지키는 것: ① 손상 입력이 예외가 아니라 null ② 표식이 없으면 **오늘 동작**(챗 복귀 안 함)
 * ③ 다른 책의 결제를 챗으로 끌고 가지 않는다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  parseChatPayReturn,
  serializeChatPayReturn,
  chatPayReturnMatches,
} from "./chatPayReturn.ts";

test("왕복: 직렬화한 것을 그대로 되읽는다", () => {
  const v = { savedId: "local-1", dbStoryId: "db-1" };
  assert.deepEqual(parseChatPayReturn(serializeChatPayReturn(v)), v);
});

test("표식 없음/손상은 null — 착지가 오늘 경로 그대로 간다", () => {
  for (const raw of [null, undefined, "", "{", "null", "[]", '{"savedId":1}', '{"dbStoryId":"x"}']) {
    assert.equal(parseChatPayReturn(raw as string | null), null, `입력: ${String(raw)}`);
  }
});

test("dbStoryId가 없으면 savedId만으로 복원한다 — DB row 없는 세션도 이야기를 잃지 않는다", () => {
  assert.deepEqual(parseChatPayReturn('{"savedId":"local-1"}'), { savedId: "local-1" });
  assert.equal(chatPayReturnMatches({ savedId: "local-1" }, "db-9"), true);
});

test("🔴 다른 책의 결제는 챗으로 돌리지 않는다 — 같은 탭에서 경로가 갈렸을 때의 오배송", () => {
  const marker = { savedId: "local-1", dbStoryId: "db-1" };
  assert.equal(chatPayReturnMatches(marker, "db-1"), true);
  assert.equal(chatPayReturnMatches(marker, "db-2"), false);
  assert.equal(chatPayReturnMatches(marker, undefined), false);
});

test("표식이 아예 없으면 거짓 — 미리보기 결제는 종전대로 책으로 간다", () => {
  assert.equal(chatPayReturnMatches(null, "db-1"), false);
});
