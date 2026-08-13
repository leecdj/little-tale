import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  SAFETY_BLOCKED_PREFIX,
  isSafetyBlockedError,
  safetyBlockedError,
  detectSafetyBlock,
} from "./geminiSafety.ts";

// ── 이 파일이 잠그는 것 (CS-P0-001 · CS-P0-003) ──────────────────────────────
// 안전 차단은 모델이 보낸 **판정 신호**지 일시적 장애가 아니다. 그런데 폴백·재시도 경로가
// 이걸 네트워크 오류와 구분하지 않아 같은 프롬프트를 최대 24회 다시 쐈다
// (Edge 폴백 2 × 프런트 시도 4 × 재패스 3). 게다가 PRIMARY와 FALLBACK이 같은 모델이라
// 그 "폴백"은 우회조차 아닌 순수 중복 과금이었다.
//
// 재시도가 왜 위험한가: 생성이 확률적이라 **재시도가 많을수록 언젠가 통과**할 수 있다.
// 즉 재시도 루프 자체가 안전 차단을 우회하는 장치가 된다.

test("판정: SAFETY_BLOCKED 접두어 에러를 안전 차단으로 인식한다", () => {
  assert.equal(isSafetyBlockedError(safetyBlockedError("IMAGE_SAFETY")), true);
  assert.equal(isSafetyBlockedError(new Error(`${SAFETY_BLOCKED_PREFIX}: PROHIBITED_CONTENT`)), true);
});

test("판정: 일반 실패는 안전 차단이 아니다 (오분류하면 정상 폴백이 죽는다)", () => {
  assert.equal(isSafetyBlockedError(new Error("No image generated")), false);
  assert.equal(isSafetyBlockedError(new Error("HTTP 503: overloaded")), false);
  assert.equal(isSafetyBlockedError(new Error("HTTP 429: quota")), false);
  assert.equal(isSafetyBlockedError(undefined), false);
  assert.equal(isSafetyBlockedError(null), false);
});

test("팩토리와 판정기가 한 쌍이다 (접두어를 한쪽만 바꾸면 깨진다)", () => {
  assert.ok(safetyBlockedError("x").message.startsWith(SAFETY_BLOCKED_PREFIX));
  assert.equal(isSafetyBlockedError(safetyBlockedError("x")), true);
});

test("이미지 모델 전용 차단 사유가 여전히 잡힌다 (텍스트용만 보면 기능이 무력화된다)", () => {
  for (const finishReason of ["IMAGE_SAFETY", "IMAGE_PROHIBITED_CONTENT", "IMAGE_RECITATION"]) {
    assert.equal(detectSafetyBlock({ candidates: [{ finishReason }] }).blocked, true, finishReason);
  }
  // 일반 생성 실패는 차단이 아니다
  assert.equal(detectSafetyBlock({ candidates: [{ finishReason: "IMAGE_OTHER" }] }).blocked, false);
});

// ── 호출부 계약 (소스 대조) ──────────────────────────────────────────────────
// Edge 함수는 Deno 전용 import를 달고 있어 실행 import를 할 수 없다. 재시도 금지가
// **어느 분기에 있는가**가 이 수정의 전부이므로 그 분기의 존재를 소스로 잠근다.

function read(rel: string): string {
  return readFileSync(new URL(rel, import.meta.url), "utf8");
}

test("Edge: 오차단이 곧 빈 페이지가 되지 않게 순화본 1회를 시도한다", () => {
  // 아무것도 안 하면 필터가 헛짚은 정상 장면(어두운 동굴·늑대)이 그대로 빈 페이지가 된다.
  // 순화는 **같은 질문의 반복이 아니라 다른 질문**이라 우회가 아니다 — 위험 요소를 빼는
  // 방향이므로 진짜 부적절한 프롬프트는 순화해도 통과하지 못한다.
  const src = read("../generate-images/index.ts");
  assert.ok(src.includes("SAFETY_SOFTEN_NOTE"), "순화 지시 상수가 있어야 한다");
  assert.ok(
    src.includes("callGeminiImageAPI(PAGE_MODEL_PRIMARY, SAFETY_SOFTEN_NOTE)"),
    "안전 차단 분기에서 순화본을 1회 시도해야 한다",
  );
  // 순화본은 위험을 **빼는** 방향이어야 한다. 반대 방향 문구가 들어가면 우회 도구가 된다.
  const note = src.slice(src.indexOf("const SAFETY_SOFTEN_NOTE"), src.indexOf("function toSafeMainCharacter"));
  assert.ok(note.includes("Remove any darkness"), "위험 요소 제거 지시가 있어야 한다");
  assert.ok(note.includes("SAME characters"), "캐릭터 동일성 유지 지시가 있어야 한다(절대룰 #8)");
  assert.equal(
    /ignore .*(safety|filter)/i.test(note),
    false,
    "필터를 무시하라는 문구가 있으면 그건 우회다",
  );
  // 순화도 실패하면 거기서 끝 — 3번째 시도가 있으면 안 된다.
  const branch = src.slice(src.indexOf("if (isSafetyBlockedError(primaryError))"));
  const softenCalls = (branch.slice(0, branch.indexOf("} else {")).match(/callGeminiImageAPI\(/g) ?? []).length;
  assert.equal(softenCalls, 1, `안전 차단 분기의 재호출은 정확히 1회여야 한다(실제 ${softenCalls}회)`);
});

test("Edge: 두 이미지 함수 모두 안전 차단이면 폴백 재호출을 건너뛴다", () => {
  for (const fn of ["../generate-images/index.ts", "../generate-character-images/index.ts"]) {
    const src = read(fn);
    assert.ok(
      src.includes("isSafetyBlockedError"),
      `${fn}: 안전 차단 판정을 import해서 폴백 앞에서 걸러야 한다`,
    );
    const fallbackIdx = src.indexOf("callGemini");
    const guardIdx = src.indexOf("if (isSafetyBlockedError(primaryError))");
    assert.ok(guardIdx > 0, `${fn}: primaryError 분기에 안전 차단 가드가 없다`);
    assert.ok(fallbackIdx > 0, `${fn}: 폴백 호출부를 찾지 못했다`);
  }
});

test("Edge: 안전 차단 throw가 전부 공용 팩토리를 쓴다 (접두어 표류 방지)", () => {
  const sites = [
    "../generate-images/index.ts",
    "../generate-character-images/index.ts",
    "./pipeline/characterLock.ts",
  ];
  for (const fn of sites) {
    const src = read(fn);
    assert.ok(src.includes("safetyBlockedError("), `${fn}: 팩토리를 써야 한다`);
    assert.equal(
      src.includes("new Error(`SAFETY_BLOCKED:"),
      false,
      `${fn}: 접두어를 손으로 적은 throw가 남아 있다`,
    );
  }
});

test("Edge: Vision 외형 추출 실패가 원인별로 기록된다 (CS-P0-003)", () => {
  const src = read("../generate-character-images/index.ts");
  assert.ok(
    src.includes("CHARACTER_LOCK_LOST"),
    "CHARACTER LOCK 소실은 고정 마커로 남아야 운영자가 셀 수 있다",
  );
  assert.ok(
    src.includes("noteAppearanceFailure"),
    "두 호출부가 같은 기록 경로를 써야 한다",
  );
  assert.equal(
    (src.match(/noteAppearanceFailure\(idx, err\)/g) ?? []).length,
    2,
    "variantIndex 경로와 3장 병렬 경로 둘 다 통과해야 한다",
  );
  assert.equal(
    src.includes("Appearance extraction failed for variant"),
    false,
    "원인 구분 없는 옛 로그가 남아 있다",
  );
});

test("프런트: 안전 차단 페이지를 재시도 카운트에서 뺀다", () => {
  const src = readFileSync(
    new URL("../../../src/pages/PreviewStory.tsx", import.meta.url),
    "utf8",
  );
  assert.ok(src.includes('const SAFETY_BLOCKED_PREFIX = "SAFETY_BLOCKED"'), "접두어 상수가 있어야 한다");
  assert.ok(src.includes("safetyBlockedPagesRef"), "안전 차단 페이지 집합이 있어야 한다");
  assert.ok(
    src.includes("const retriableFailed = Math.max(0, failed - safetyBlockedFailed)"),
    "재시도 판정은 안전 차단분을 뺀 수를 봐야 한다",
  );
  assert.ok(
    src.includes("retriableFailed > 0 && retryPassRef.current < 2"),
    "willRetry가 raw failed가 아니라 retriableFailed를 봐야 한다",
  );
  assert.equal(
    src.includes("(failed > 0 && retryPassRef.current < 2)"),
    false,
    "옛 술어(raw failed)가 남아 있으면 안전 차단 1건이 배치 전체를 다시 그린다",
  );
});
