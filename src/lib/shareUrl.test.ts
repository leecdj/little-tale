import { test } from "node:test";
import assert from "node:assert/strict";
import { shareUrlFromToken, messageForError } from "./shareUrl.ts";

test("[F9] 공유 URL은 /s/:token 형태 — 라우트와 유일한 짝", () => {
  assert.equal(
    shareUrlFromToken("BPu0MxWbCfkZ-4zig9LLHMLr4dBoU_IkGsRrxmHxrIs", "https://littletale.co.kr"),
    "https://littletale.co.kr/s/BPu0MxWbCfkZ-4zig9LLHMLr4dBoU_IkGsRrxmHxrIs",
  );
});

test("[F9] 토큰이 URL 경로에 그대로 들어간다 — base64url이라 인코딩 불필요", () => {
  const token = "abc-DEF_123";
  const url = shareUrlFromToken(token, "https://x.test");
  assert.ok(url.endsWith(`/s/${token}`), "토큰이 변형되면 링크가 죽는다");
});

test("[F9] 서버 사유 번역 — 409 3종이 일반 문구로 뭉개지지 않는다(검수 지적 2026-07-31)", () => {
  // Edge가 실제로 돌려주는 사유 문자열(_shared/shareLink.ts assessShareEligibility)
  assert.match(messageForError("book illustrations incomplete", 409), /그림이 아직/);
  assert.match(messageForError("book not completed", 409), /완성되지 않았어요/);
  assert.match(messageForError("book pages incomplete", 409), /완성되지 않았어요/);
  assert.match(messageForError("book not purchased", 402), /결제한 책만/);
});

test("[F9] 사유를 못 읽어도 402면 결제 문구 — 본문 파싱 실패 폴백", () => {
  assert.match(messageForError("", 402), /결제한 책만/);
});

test("[F9] 모르는 사유는 일반 문구 — 내부 코드가 화면에 새지 않는다", () => {
  const msg = messageForError("story lookup failed", 500);
  assert.match(msg, /잠시 후 다시/);
  assert.ok(!msg.includes("lookup"), "서버 내부 문자열이 노출되면 안 된다");
});
