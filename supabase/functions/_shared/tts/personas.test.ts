import { test } from "node:test";
import assert from "node:assert/strict";
import { PERSONAS, isPersona, resolveVoice, PERSONA_VOICE, PERSONA_LABEL } from "./personas.ts";

test("PERSONAS = 5종 고정 (child 포함, narrator 아님)", () => {
  assert.deepEqual(PERSONAS, ["grandma", "grandpa", "mom", "dad", "child"]);
});

test("라벨 5종 한국어", () => {
  assert.equal(PERSONA_LABEL.grandma, "할머니");
  assert.equal(PERSONA_LABEL.child, "아이");
});

test("isPersona 가드", () => {
  assert.equal(isPersona("grandma"), true);
  assert.equal(isPersona("child"), true);
  assert.equal(isPersona("narrator"), false);
  assert.equal(isPersona(null), false);
});

test("resolveVoice: 모든 persona가 config 구조 보유(값은 제공사 확정 후)", () => {
  for (const p of PERSONAS) {
    const v = resolveVoice(p);
    assert.equal(typeof v.actorId, "string");
    assert.equal(typeof v.emotion, "string");
    assert.equal(typeof v.tempo, "number");
    assert.equal(typeof v.pitch, "number");
    assert.equal(typeof v.volume, "number");
    assert.ok(p in PERSONA_VOICE);
  }
});
