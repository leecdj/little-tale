import { test } from "node:test";
import assert from "node:assert/strict";
import { companionWrapUpText, WRAP_UP_THEMES } from "./companionWrapUp.ts";

test("6개 저작 테마 전부 서로 다른 마무리 문구 (전 테마 '모험' 획일 회귀 방지)", () => {
  const texts = WRAP_UP_THEMES.map((t) => companionWrapUpText(t, "민준"));
  assert.equal(texts.length, 6, "저작 테마는 6개");
  assert.equal(new Set(texts).size, 6, `중복 발생: ${texts.join(" | ")}`);
});

test("테마 정합 — 집 이야기에 '모험', 도전 이야기에 '산책' 같은 어긋남 없음", () => {
  assert.match(companionWrapUpText("adventure", "민준"), /모험/);
  assert.match(companionWrapUpText("family", "민준"), /오늘 하루/);
  assert.match(companionWrapUpText("growth", "민준"), /도전/);
  assert.match(companionWrapUpText("nature", "민준"), /산책/);
  assert.doesNotMatch(companionWrapUpText("family", "민준"), /모험/);
  assert.doesNotMatch(companionWrapUpText("growth", "민준"), /모험/);
});

test("아이 이름 호명 — 있으면 앞에 붙고 없으면 생략 (기존 동작 유지)", () => {
  assert.equal(
    companionWrapUpText("adventure", "민준"),
    "민준, 너와 함께한 모험 최고였어! 이제 우리 이야기를 멋진 그림책으로 만들자!",
  );
  assert.equal(
    companionWrapUpText("adventure"),
    "너와 함께한 모험 최고였어! 이제 우리 이야기를 멋진 그림책으로 만들자!",
  );
  assert.equal(companionWrapUpText("adventure", "   "), companionWrapUpText("adventure"));
});

test("미지 테마·undefined는 중립 폴백 (크래시 없음)", () => {
  for (const t of [undefined, "", "unknown-theme"]) {
    const s = companionWrapUpText(t, "민준");
    assert.match(s, /최고였어!/);
    assert.match(s, /그림책으로 만들자!/);
  }
});

test("문장 뼈대는 전 테마 공통 (보이스바이블 C1 — 형식 반복은 자산)", () => {
  for (const t of WRAP_UP_THEMES) {
    assert.match(companionWrapUpText(t, "민준"), /^민준, 너와 함께.+ 최고였어! 이제 우리 이야기를 멋진 그림책으로 만들자!$/);
  }
});
