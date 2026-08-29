/**
 * characterLock.model.test.ts — 외형 추출 모델이 **조용히 되돌아가는 것**을 막는 가드.
 *
 * 이 모델은 아이가 기다리는 시간의 절반을 차지한다(2026-08-30 실측: 초상 총 15~17초 중
 * Vision이 7.7~12.1초). 그리고 그 산출물은 본문 삽화 전 페이지 프롬프트에 실려(절대룰 #8)
 * 품질 회귀가 **에러 없이** 온다 — 그래서 교체에 사람 게이트가 필요했고, 되돌릴 때도
 * 같은 게이트를 거쳐야 한다.
 *
 * 검사하는 것은 "모델명이 하드코딩으로 흩어지지 않았는가"와 "종료 예고 모델이 아닌가"이다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { APPEARANCE_VISION_MODEL } from "./characterLock.ts";

const src = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "characterLock.ts"),
  "utf8",
);
/** 주석 제외 — 근거 주석에 옛 모델명이 인용돼 있어도 통과해야 한다. */
const code = src
  .split("\n")
  .filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*") && !l.trim().startsWith("/*"))
  .join("\n");

test("모델명은 상수 하나에서만 온다 — endpoint에 하드코딩 금지", () => {
  const hardcoded = code.match(/models\/gemini-[a-z0-9.-]+:generateContent/g) ?? [];
  assert.deepEqual(
    hardcoded,
    [],
    `endpoint에 모델명이 박혀 있다(${hardcoded.join(", ")}) — APPEARANCE_VISION_MODEL을 쓸 것`,
  );
  assert.match(code, /\$\{APPEARANCE_VISION_MODEL\}/, "endpoint가 상수를 참조하지 않는다");
});

test("종료 예고·구세대 모델을 쓰지 않는다", () => {
  // gemini-2.5-flash는 이 자리에서 3배 느렸고(11,949ms vs 3,942ms), 2.5 계열은 순차 종료 중이다.
  assert.notEqual(
    APPEARANCE_VISION_MODEL,
    "gemini-2.5-flash",
    "구 모델로 되돌아갔다 — 되돌릴 이유가 있다면 사람 게이트(외형 JSON 육안 비교)를 다시 거칠 것",
  );
  assert.ok(
    !/-image$|-image-|tts/.test(APPEARANCE_VISION_MODEL),
    `"${APPEARANCE_VISION_MODEL}"은 이미지·TTS 모델이다 — 여기는 Vision(멀티모달 입력) 자리다`,
  );
});
