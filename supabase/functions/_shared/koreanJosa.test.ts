// supabase/functions/_shared/koreanJosa.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { josa, endsWithHangul } from "./koreanJosa.ts";

test("받침 있는 말: 이/을/은/과/이랑", () => {
  assert.equal(josa("버섯", "이/가"), "버섯이");
  assert.equal(josa("버섯", "을/를"), "버섯을");
  assert.equal(josa("버섯", "은/는"), "버섯은");
  assert.equal(josa("버섯", "과/와"), "버섯과");
  assert.equal(josa("버섯", "이랑/랑"), "버섯이랑");
});
test("받침 없는 말: 가/를/는/와/랑", () => {
  assert.equal(josa("벌레", "이/가"), "벌레가");
  assert.equal(josa("벌레", "이랑/랑"), "벌레랑");
});
test("으로/로 — ㄹ받침은 '로'", () => {
  assert.equal(josa("막대기", "으로/로"), "막대기로"); // 무받침
  assert.equal(josa("연필", "으로/로"), "연필로");     // ㄹ받침 예외
  assert.equal(josa("장갑", "으로/로"), "장갑으로");   // 일반 받침
});
test("아/야 호격", () => {
  assert.equal(josa("지은", "아/야"), "지은아");
  assert.equal(josa("코코", "아/야"), "코코야");
});
test("endsWithHangul", () => {
  assert.equal(endsWithHangul("보물"), true);
  assert.equal(endsWithHangul("map3"), false);
  assert.equal(endsWithHangul(""), false);
});
