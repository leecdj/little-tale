/**
 * index.order.test.ts — TDZ 회귀 가드 (reviewer 실측 버그, Task 10 갱신).
 *
 * companionNative 요청은 shared attempt loop 앞에서 **early-return**한다(턴 조립 분기).
 * 이 분기는 그 위에서 선언된 `memChar`/`lastAnswer`/`lastAttemptFetchMs`/
 * `totalAttempts`를 참조하므로, 이 선언들이 분기보다 **뒤에** 오면
 * companionNative 요청 전부가 ReferenceError(TDZ)로 죽는다 — edge 본체는 node 유닛테스트
 * 그물 밖이라(2026-07-05 실측: 524 pass인데 런타임 전면 붕괴) 소스 순서를 정적으로 고정한다.
 * (구 가드는 V1 companionState 즉시실행 IIFE용 — Task 10에서 그 패턴 자체가 제거되어 갱신.)
 * 런타임 검증은 deno serve + curl 스모크(401 도달 = 조립 통과)로 별도 수행.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.ts"), "utf8");

const memCharIdx = src.indexOf("const memChar");
const lastAnswerIdx = src.indexOf("const lastAnswer");
const attemptTelemetryIdx = src.indexOf("let lastAttemptFetchMs");
// "if (companionNative) {" — 첫 매치 = 턴 조립 early-return(response_format 곁가지 if보다 앞).
// (구 planOnly 분기 가드는 2026-07-28 보안 조치로 그 분기가 제거되어 함께 삭제 —
//  재도입 방지는 securitySurface.test.ts가 맡는다.)
const turnBlockIdx = src.indexOf("if (companionNative) {");

test("TDZ 가드: memChar/lastAnswer/attempt telemetry 선언이 companion 턴 조립 분기보다 앞", () => {
  assert.ok(
    memCharIdx >= 0 && lastAnswerIdx >= 0 && attemptTelemetryIdx >= 0,
    "선언을 찾지 못함 — 리네이밍 시 이 테스트도 갱신",
  );
  assert.ok(turnBlockIdx >= 0, "턴 조립 분기 마커를 찾지 못함 — 리네이밍 시 이 테스트도 갱신");
  assert.ok(memCharIdx < turnBlockIdx, "memChar가 턴 조립 분기보다 뒤 — TDZ ReferenceError");
  assert.ok(lastAnswerIdx < turnBlockIdx, "lastAnswer가 턴 조립 분기보다 뒤 — TDZ ReferenceError");
  assert.ok(attemptTelemetryIdx < turnBlockIdx, "attempt telemetry가 턴 조립 분기보다 뒤 — TDZ ReferenceError");
});
