/**
 * 묶음 **서버 게이트** 가드.
 *
 * 🔴 이 테스트가 왜 있나: 게이트를 만든 뒤에도 **지우면 아무도 모르는** 상태였다.
 *    검수자가 `create-payment-order`에서 게이트 3줄을 통째로 지우고 돌렸더니
 *    5,831개가 전부 초록이었다(2026-10-06 재검수 [심각]). 그건 이 라운드 사고의 원인
 *    (「프런트 플래그가 서버를 막는 줄 알았다」)과 **같은 성질**이다 —
 *    장치가 있다는 사실과 그 장치가 지켜진다는 사실은 다르다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { parseBundleGate } from "./bundleGate.ts";

test("켜는 말은 on/true/1 — 프런트 플래그와 **같은 어휘**", () => {
  for (const on of ["on", "true", "1", "ON", " On ", "TRUE"]) {
    assert.equal(parseBundleGate(on), true, `${JSON.stringify(on)}가 안 켜졌다`);
  }
});

test("🔴 그 밖에는 전부 꺼짐 — 시크릿이 없으면 묶음은 존재하지 않는다", () => {
  for (const off of ["", "off", "false", "0", "yes", "enabled", undefined, null, {}]) {
    assert.equal(parseBundleGate(off as unknown), false, `${JSON.stringify(off)}가 켜졌다`);
  }
});

test("🔴 두 스위치가 같은 어휘를 쓴다 — 다르면 한쪽만 켜진다", () => {
  const front = readFileSync(new URL("../../../src/lib/bundleFlag.ts", import.meta.url), "utf8");
  const server = readFileSync(new URL("./bundleGate.ts", import.meta.url), "utf8");
  const vocab = /\["on",\s*"true",\s*"1"\]/;
  assert.match(front, vocab, "프런트 플래그의 어휘가 바뀌었다");
  assert.match(server, vocab, "서버 게이트의 어휘가 바뀌었다");
});

test("🔴 서버 게이트는 Deno 런타임 env 를 읽는다 — 프런트 방식이 섞이면 안 된다", () => {
  const server = readFileSync(new URL("./bundleGate.ts", import.meta.url), "utf8");
  // 주석은 걷어낸다 — 이 파일의 주석은 「왜 import.meta.env 가 안 되는지」를 **설명**하므로
  // 그대로 검사하면 설명문이 결함으로 잡힌다(실제로 한 번 걸렸다).
  const code = server
    .split("\n")
    .filter((l) => {
      const t = l.trim();
      return t && !t.startsWith("//") && !t.startsWith("*") && !t.startsWith("/*");
    })
    .join("\n");

  assert.match(
    code,
    /Deno\.env\.get\("BUNDLE_ENABLED"\)/,
    "서버 게이트가 Deno.env 를 안 읽는다 — 이 사고의 원인이 정확히 그것이었다",
  );
  assert.ok(
    !/import\.meta\.env/.test(code),
    "서버 게이트가 import.meta.env 를 읽는다 — Deno 에 그 값이 없어 게이트가 항상 꺼진다",
  );
});
