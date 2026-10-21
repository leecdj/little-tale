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

/* ── 묶음까지 — 세 상품 전부 (2026-10-06) ─────────────────────────────────
   단권만 보던 가드로는 「화면엔 23,700인데 청구는 다른 금액」을 못 잡는다.
   서버 `PRODUCTS` 와 프런트 `CHECKOUT_PRODUCTS` 를 **소스 문자열로** 대조한다
   (프런트는 Deno 를 모르고 서버는 Vite 를 모르므로, import 가 아니라 텍스트로 읽는다). */

/** `{ key: "bundle3", books: 3, price: 23700, …}` 같은 줄에서 key→price 를 뽑는다. */
function frontPrices(src: string): Record<string, number> {
  const out: Record<string, number> = {};
  const re = /key:\s*"(single|bundle3|bundle5)"[^}]*?price:\s*(\d+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) out[m[1]] = Number(m[2]);
  return out;
}

/** `single: { amount: 9900, books: 1 }` 같은 줄에서 key→amount 를 뽑는다. */
function serverPrices(src: string): Record<string, number> {
  const out: Record<string, number> = {};
  const re = /(single|bundle3|bundle5):\s*\{\s*amount:\s*(\d+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) out[m[1]] = Number(m[2]);
  return out;
}

function frontBooks(src: string): Record<string, number> {
  const out: Record<string, number> = {};
  const re = /key:\s*"(single|bundle3|bundle5)"[^}]*?books:\s*(\d+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) out[m[1]] = Number(m[2]);
  return out;
}

function serverBooks(src: string): Record<string, number> {
  const out: Record<string, number> = {};
  const re = /(single|bundle3|bundle5):\s*\{[^}]*?books:\s*(\d+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) out[m[1]] = Number(m[2]);
  return out;
}

test("🔴 세 상품의 **금액**이 서버·프런트에서 같다", () => {
  const server = serverPrices(readFileSync(join(here, "pricing.ts"), "utf8"));
  const client = frontPrices(readFileSync(join(here, "../../../src/lib/checkoutProduct.ts"), "utf8"));
  assert.deepEqual(
    Object.keys(server).sort(),
    ["bundle3", "bundle5", "single"],
    "서버 카탈로그 파싱 실패 — 모양이 바뀌었으면 이 정규식도 고친다",
  );
  assert.deepEqual(
    client,
    server,
    "화면 금액과 청구 금액이 다르다 — 두 파일을 같은 커밋에서 맞출 것",
  );
});

test("🔴 세 상품의 **권수**도 같다 — 권수가 갈리면 적립 권수가 갈린다", () => {
  const server = serverBooks(readFileSync(join(here, "pricing.ts"), "utf8"));
  const client = frontBooks(readFileSync(join(here, "../../../src/lib/checkoutProduct.ts"), "utf8"));
  assert.deepEqual(client, server, "권수가 다르다 — 화면이 3권이라 하고 서버가 5권을 적립할 수 있다");
});

test("🔴 **주문 발급 요청**에 금액을 싣지 않는다 — 실으면 위조가 열린다", () => {
  /**
   * ⚠️ 거친 검사(「파일에 `amount:` 가 있나」)는 쓸 수 없다 — 시트에는 금액을 쓰는 자리가
   *    정당하게 여럿 있다: 결제창에 넘기는 `order.amount`(**서버 원장 값**)와
   *    mock 경로(키 미주입 환경이라 원장 자체가 없다).
   *    위험한 것은 **주문을 발급해 달라는 요청**에 금액을 넣는 것 하나다.
   */
  const code = readFileSync(join(here, "../../../src/lib/storyPersistence.ts"), "utf8")
    .split("\n")
    .filter((l) => {
      const t = l.trim();
      return t && !t.startsWith("//") && !t.startsWith("*") && !t.startsWith("/*");
    })
    .join("\n");
  const at = code.indexOf("create-payment-order");
  assert.ok(at > 0, "주문 발급 호출부를 못 찾았다 — 파일이 바뀌었으면 이 테스트도 고친다");
  const body = code.slice(at, at + 260);
  assert.ok(
    !/\bamount\b/.test(body),
    "주문 발급 요청에 금액을 싣는다 — 금액은 서버가 상품 키로 정한다",
  );
  assert.ok(
    /productKey/.test(body),
    "상품 키를 안 보낸다 — 묶음을 골라도 서버가 단권으로 발급한다",
  );
});

/* ── [ADR-0070] 책 없는 상품 `report` — 서버 카탈로그와 프런트 `REPORT_CHECKOUT_PRODUCT` 가 같은 금액 ── */
test("🔴 리포트 금액이 서버·프런트에서 같다", () => {
  const server = readFileSync(join(here, "pricing.ts"), "utf8").match(/report:\s*\{\s*amount:\s*(\d+),\s*books:\s*0/)?.[1];
  const client = readFileSync(join(here, "../../../src/lib/checkoutProduct.ts"), "utf8")
    .match(/REPORT_CHECKOUT_PRODUCT[^;]*?key:\s*"report"[^;]*?price:\s*(\d+)/)?.[1];
  assert.ok(server, "서버 카탈로그에서 report 를 못 읽었다 — books 는 0 이어야 한다");
  assert.ok(client, "프런트 REPORT_CHECKOUT_PRODUCT 를 못 읽었다");
  assert.equal(client, server, "리포트 화면 금액과 청구 금액이 다르다");
});
