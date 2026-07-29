import { test } from "node:test";
import assert from "node:assert/strict";
import { shareUrlFromToken } from "./shareUrl.ts";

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
