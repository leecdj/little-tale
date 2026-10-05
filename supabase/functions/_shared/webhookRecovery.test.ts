/**
 * 웹훅 복구 계약 — «돈은 나갔는데 책이 안 열린» 주문을 되살리는 전이가 `failed`를 포함하는가.
 *
 * 🔴 왜 소스를 읽어 검사하나: `toss-webhook/index.ts`는 Deno 런타임 의존(createClient·Deno.env)이
 *    많아 node:test에서 import할 수 없다. 그래서 전이 가드의 **문자열 계약**을 잠근다.
 *    (같은 방식이 이 리포의 다른 배선 테스트들에도 쓰인다.)
 *
 * 사고 경위(2026-10-03 01:13 KST · 9,900원): 토스는 결제를 승인했고 `confirm-payment`가
 * 실패해 주문이 `failed`로 굳었다. 그런데 웹훅의 전이가 `.eq("status","pending")`이라
 * **복구 대상에서 제외**됐고, 유일한 복구 경로가 정작 그 케이스를 못 고쳤다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "../toss-webhook/index.ts"), "utf8");

/** 주석·빈 줄을 걷어낸 실행 코드만 — 주석에 든 옛 코드가 검사를 통과시키지 않도록. */
const code = src
  .split("\n")
  .filter((l) => {
    const t = l.trim();
    return t && !t.startsWith("//") && !t.startsWith("*") && !t.startsWith("/*");
  })
  .join("\n");

test("복구 전이가 failed 주문을 포함한다 — 이게 이 함수의 존재 이유다", () => {
  assert.ok(
    /\.in\(\s*["']status["']\s*,\s*\[[^\]]*["']failed["'][^\]]*\]\s*\)/.test(code),
    "복구 전이에 failed가 없다 — confirm 실패로 굳은 주문을 웹훅이 못 살린다(2026-10-03 사고)",
  );
});

test("복구 전이가 pending도 여전히 포함한다 — 정상 경로를 잃지 않았다", () => {
  assert.ok(
    /\.in\(\s*["']status["']\s*,\s*\[[^\]]*["']pending["'][^\]]*\]\s*\)/.test(code),
    "pending이 빠졌다 — 평상시 복구가 죽는다",
  );
});

test("전이가 status 조건 없이 돌지 않는다 — 조건이 사라지면 아무 주문이나 confirmed가 된다", () => {
  const upd = code.indexOf('status: "confirmed"');
  assert.ok(upd > 0, "confirmed 전이를 못 찾았다 — 이름이 바뀌었으면 이 테스트도 고친다");
  const window = code.slice(upd, upd + 400);
  assert.ok(
    /\.in\(\s*["']status["']/.test(window) || /\.eq\(\s*["']status["']/.test(window),
    "confirmed 전이에 status 가드가 없다",
  );
});

test("3중 대조(assessTossApiResult)를 거친 뒤에만 전이한다 — 가드를 건너뛰지 않았다", () => {
  const check = code.indexOf("assessTossApiResult");
  const upd = code.indexOf('status: "confirmed"', check);
  assert.ok(check > 0, "토스 응답 대조가 사라졌다 — 금액·상태·주문번호 검증 없이 복구하면 안 된다");
  assert.ok(upd > check, "대조보다 전이가 앞선다 — 검증 없이 되살린다");
});

test("confirmed는 전이 목록에 없다 — payment_key unique와 싸우지 않는다", () => {
  const m = code.match(/\.in\(\s*["']status["']\s*,\s*\[([^\]]*)\]\s*\)/);
  assert.ok(m, "전이 목록을 못 찾았다");
  assert.ok(
    !/["']confirmed["']/.test(m[1]),
    "confirmed가 전이 목록에 있다 — 이미 멱등 수렴으로 처리되고, 덮어쓰면 payment_key unique에 걸린다",
  );
});
