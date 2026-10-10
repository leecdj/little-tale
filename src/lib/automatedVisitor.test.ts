import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isAutomatedVisitor, AUTOMATED_UA } from "./automatedVisitor.ts";

test("메타 크롤러·자동화 브라우저는 세지 않고, 폰·인스타·카톡 사람은 센다", () => {
  for (const ua of [
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    "meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0 Safari/537.36",
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  ]) assert.equal(isAutomatedVisitor(ua, false), true, ua);
  for (const ua of [
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22A3354 Instagram 350.0.0.0.0",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.8.5",
    "Mozilla/5.0 (Linux; Android 14; CUBOT P80) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36",
  ]) assert.equal(isAutomatedVisitor(ua, false), false, ua);
  assert.equal(isAutomatedVisitor("anything", true), true);
});

test("서버(_shared)와 클라가 같은 정규식을 쓴다", () => {
  const server = readFileSync(new URL("../../supabase/functions/_shared/automatedVisitor.ts", import.meta.url), "utf8");
  assert.ok(server.includes(AUTOMATED_UA.source), "서버 정규식이 클라와 다르다");
});
