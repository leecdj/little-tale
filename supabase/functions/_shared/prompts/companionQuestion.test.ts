import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCompanionSystemBase } from "./companionQuestion.ts";

test("system base: 1인칭 강제 + 3인칭 금지 명시", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /1인칭/, "1인칭 규칙");
  assert.match(s, /3인칭|주인공은|주인공이 ~했어/, "3인칭 서술 금지 명시");
});

test("system base: 아이를 이름으로 부름 + 자기 행동을 물음", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /이름.*불러|호명/, "아이 이름 호명");
  assert.match(s, /내가 뭐|나 어떻게|나 이제 뭐|자기(가| ) 할 행동/, "자기 행동을 물음");
});

test("system base: 발견형 질문 금지 + 메타 금지", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /무엇이 있을까|무슨 .*일까|발견형/, "발견형 금지 언급");
  assert.match(s, /이제 마지막 질문|메타|시스템 언어/, "메타 금지");
});

test("system base: Sprout=3문장 형식", () => {
  assert.match(buildCompanionSystemBase("sprout"), /3문장/, "Sprout 3문장");
});

test("system base: Strong=3~4문장 형식", () => {
  assert.match(buildCompanionSystemBase("strong"), /3~4문장/, "Strong 형식");
});

test("system base: per-request 이름 없음(캐시 안정) — '별이'·'지은' 하드코딩 금지", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(!s.includes("별이") && !s.includes("지은"), "구체 이름은 user content에");
});
