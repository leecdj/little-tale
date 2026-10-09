/**
 * confirm-payment의 catch가 try 안 지역 변수(`l`)를 쓰지 않는다 — 쓰면 오류 처리 자체가 ReferenceError로 죽는다.
 * Deno 함수는 `npm run typecheck` 밖이라(deno check만 잡는다) CI가 못 본 자리라 글자로 잠근다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.ts"), "utf8");

test("최상위 catch는 try 안에서 만든 로거 `l`을 쓰지 않는다", () => {
  const i = src.lastIndexOf("} catch (error) {");
  assert.notEqual(i, -1, "최상위 catch를 못 찾았다");
  const body = src.slice(i, src.indexOf("\n  }\n", i));
  assert.ok(!/(^|[^\w.])l\.(error|log|warn)\(/m.test(body), "catch가 try 지역 로거 `l`을 쓴다 — ReferenceError");
  assert.match(body, /logCtx\("confirm-payment"\)\.error/);
});
