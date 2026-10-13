import { test } from "node:test";
import assert from "node:assert/strict";
import { ttsLanguageForText } from "./ttsLanguage.ts";
import { resolveVoice, PERSONA_VOICE } from "./personas.ts";
import { ttsCacheKey } from "./ttsHelpers.ts";
import { typecastAdapter } from "./typecastAdapter.ts";

/**
 * [2026-08-23] 영어 책을 한국어 목소리가 읽던 결함.
 * 라이브 실측: `language:"kor"`로 영어를 합성했더니 이름이 깨졌다
 * ("Dangdang" → "Zhang Dang", "Byeoli" → "Violi"). 아이가 지은 이름이 다른 이름이 된다.
 */

test("언어 판정: 한글이 한 글자라도 있으면 한국어", () => {
  assert.equal(ttsLanguageForText("별이는 부엌으로 달려갔어요."), "kor");
  // 한국어 본문에 영어 낱말이 섞이는 일은 흔하다 — 그건 여전히 한국어 문장이다.
  assert.equal(ttsLanguageForText("별이가 OK라고 말했어요."), "kor");
});

test("언어 판정: 한글이 없고 라틴 문자가 있으면 영어", () => {
  assert.equal(ttsLanguageForText("Dangdang wagged his tail on the sofa."), "eng");
  assert.equal(ttsLanguageForText("“Byeoli!” Grandma called."), "eng");
});

test("언어 판정: 모호하면 오늘의 동작(kor)으로 떨어진다", () => {
  assert.equal(ttsLanguageForText("3, 2, 1!"), "kor", "숫자·기호뿐이면 판정하지 않는다");
  assert.equal(ttsLanguageForText(""), "kor");
});

test("resolveVoice: 언어를 안 주면 기존 한국어 설정 그대로 — 값이 한 글자도 안 바뀐다", () => {
  for (const p of ["grandma", "grandpa", "mom", "dad", "child"] as const) {
    const v = resolveVoice(p);
    assert.deepEqual({ ...v, language: undefined }, { ...PERSONA_VOICE[p], language: undefined });
    assert.equal(v.language, "kor");
  }
});

test("resolveVoice: 영어 엄마·아빠는 원어민 배우(2026-10-13), 나머지는 한국어 배우가 language만 바꿔 읽는다", () => {
  const mom = resolveVoice("mom", "eng");
  assert.equal(mom.language, "eng");
  assert.notEqual(mom.actorId, PERSONA_VOICE.mom.actorId, "영어 엄마는 교체표의 원어민 배우");
  assert.notEqual(resolveVoice("dad", "eng").actorId, PERSONA_VOICE.dad.actorId);
  for (const p of ["grandma", "grandpa", "child"] as const) {
    assert.equal(resolveVoice(p, "eng").actorId, PERSONA_VOICE[p].actorId, `${p}는 교체표에 없다 — 한국어 배우가 읽는다`);
  }
  assert.equal(resolveVoice("mom", "kor").actorId, PERSONA_VOICE.mom.actorId, "한국어 책 엄마는 그대로");
});

test("캐시 키: 한국어 키는 byte-동일(기존 mp3가 orphan이 되면 안 된다)", () => {
  assert.equal(ttsCacheKey("s1", 3, "grandma", "deadbeefdeadbeef"), "s1/3-grandma-deadbeefdeadbeef.mp3");
  assert.equal(
    ttsCacheKey("s1", 3, "grandma", "deadbeefdeadbeef", "kor"),
    ttsCacheKey("s1", 3, "grandma", "deadbeefdeadbeef"),
  );
});

test("캐시 키: 영어는 배우 교체 다이얼을 담은 별도 세그먼트를 쓴다", () => {
  assert.equal(ttsCacheKey("s1", 3, "grandma", "deadbeefdeadbeef", "eng"), "s1/3-grandma-eng3-deadbeefdeadbeef.mp3");
});

/** Typecast 왕복을 가로채 body와 호출 횟수를 본다. */
function captureFetch(statuses: number[]) {
  const orig = globalThis.fetch;
  const bodies: Array<Record<string, unknown>> = [];
  let i = 0;
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    const status = statuses[Math.min(i++, statuses.length - 1)];
    return {
      ok: status < 400,
      status,
      text: async () => "nope",
      arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
    } as unknown as Response;
  }) as typeof fetch;
  return { bodies, restore: () => { globalThis.fetch = orig; } };
}

test("어댑터: voice.language를 그대로 보낸다 — 하드코딩 kor이 사라졌는지", async () => {
  const cap = captureFetch([200]);
  try {
    await typecastAdapter("k").synthesize("Dangdang wagged his tail.", resolveVoice("mom", "eng"));
    assert.equal(cap.bodies[0].language, "eng");
  } finally { cap.restore(); }
});

test("어댑터: 배우가 그 언어를 거절하면 한국어로 한 번 되돌린다 — 무음보다 사투리", async () => {
  const cap = captureFetch([400, 200]);
  try {
    const bytes = await typecastAdapter("k").synthesize("Dangdang wagged his tail.", resolveVoice("mom", "eng"));
    assert.equal(cap.bodies.length, 2, "되돌림 재시도가 없으면 아이는 아무것도 못 듣는다");
    assert.equal(cap.bodies[0].language, "eng");
    assert.equal(cap.bodies[1].language, "kor");
    assert.equal(bytes.length, 3);
  } finally { cap.restore(); }
});

test("어댑터: 제공사 장애(429·5xx)에는 되돌리지 않는다 — 아픈 서비스를 두 배로 때리지 않는다", async () => {
  for (const status of [429, 500, 503]) {
    const cap = captureFetch([status]);
    try {
      await assert.rejects(
        () => typecastAdapter("k").synthesize("Dangdang wagged his tail.", resolveVoice("mom", "eng")),
        new RegExp(`Typecast TTS ${status}`),
      );
      assert.equal(cap.bodies.length, 1, `${status}는 언어 거절이 아니다 — 재시도하면 장애 중 트래픽이 배가된다`);
    } finally { cap.restore(); }
  }
});

test("어댑터: 한국어가 실패하면 그건 언어 문제가 아니므로 재시도하지 않는다", async () => {
  const cap = captureFetch([500]);
  try {
    await assert.rejects(
      () => typecastAdapter("k").synthesize("별이는 달렸어요.", resolveVoice("mom")),
      /Typecast TTS 500/,
    );
    assert.equal(cap.bodies.length, 1, "같은 요청을 두 번 보내면 실패한 합성에 비용만 두 배 든다");
  } finally { cap.restore(); }
});
