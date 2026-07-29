/**
 * 가격 이원화 가드 — 서버 청구액(_shared/pricing.ts)과 프런트 표시가격
 * (src/lib/checkoutProduct.ts)이 어긋나면 "화면엔 9,900원인데 청구는 다른 금액"이 된다.
 * 두 파일을 소스로 읽어 숫자가 같음을 강제한다(가격 변경은 두 곳 같은 커밋).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const here = dirname(fileURLToPath(import.meta.url));

test("서버 청구액 == 프런트 표시가격", () => {
  const server = readFileSync(join(here, "pricing.ts"), "utf8");
  const client = readFileSync(join(here, "../../../src/lib/checkoutProduct.ts"), "utf8");

  const serverPrice = server.match(/DIGITAL_STORY_PRICE_KRW\s*=\s*(\d+)/)?.[1];
  const clientPrice = client.match(/price:\s*(\d+)/)?.[1];

  assert.ok(serverPrice, "pricing.ts에서 DIGITAL_STORY_PRICE_KRW 파싱 실패 — 정규식/파일 확인");
  assert.ok(clientPrice, "checkoutProduct.ts에서 price 파싱 실패 — 정규식/파일 확인");
  assert.equal(
    serverPrice,
    clientPrice,
    `서버 청구액 ${serverPrice} ≠ 프런트 표시가 ${clientPrice} — 두 파일을 같은 커밋에서 맞출 것`,
  );
});
