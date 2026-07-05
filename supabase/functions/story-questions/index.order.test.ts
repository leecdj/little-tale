/**
 * index.order.test.ts — TDZ 회귀 가드 (reviewer 실측 버그).
 *
 * `const baseUserContent = companionNative ? (() => { ... companionState ... })() : ...`는
 * 선언 시점에 즉시 실행되므로, `const companionState`가 그보다 **뒤에** 선언되면
 * companionNative 요청 전부가 ReferenceError(TDZ)로 죽는다 — edge 본체는 node 유닛테스트
 * 그물 밖이라(2026-07-05 실측: 524 pass인데 런타임 전면 붕괴) 소스 순서를 정적으로 고정한다.
 * 런타임 검증은 deno serve + curl 스모크(401 도달 = 조립 통과)로 별도 수행.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.ts"), "utf8");

test("TDZ 가드: companionState 선언이 baseUserContent(즉시실행 IIFE)보다 앞", () => {
  const stateIdx = src.indexOf("const companionState");
  const baseIdx = src.indexOf("const baseUserContent");
  assert.ok(stateIdx >= 0 && baseIdx >= 0, "선언을 찾지 못함 — 리네이밍 시 이 테스트도 갱신");
  assert.ok(
    stateIdx < baseIdx,
    `companionState(${stateIdx})가 baseUserContent(${baseIdx})보다 뒤 — companionNative 전면 TDZ ReferenceError`,
  );
});
