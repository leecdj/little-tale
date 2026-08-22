import test from "node:test";
import assert from "node:assert/strict";
import { extractCharacterAppearance } from "./characterLock.ts";

/**
 * [2026-08-22] **락은 책당 한 번만 뽑히고 15쪽 전부에 박힌다.**
 * 그래서 여기서 한 번 잘못 나오면 그 책은 통째로 그 상태로 나간다 — 경계에서 거른다.
 * 실측: 같은 초상으로 다섯 판을 뽑았더니 한 판이 한국어로 왔고("별이는 번트 오렌지색의…"),
 * 그 글이 영어 이미지 프롬프트에 그대로 박혔다.
 */
const ENGLISH = {
  hair: "Dark chestnut brown, medium length",
  eyes: "Large round dark brown eyes",
  face: "Round with rosy cheeks",
  build: "Small and childlike",
  outfit: "A mustard yellow knitted sweater over rust orange corduroy overalls",
  accessories: "None",
  signature: "Mustard sweater with rust overalls",
};
const PORTRAIT = "data:image/png;base64,AAAA";

/** Gemini 응답 한 건을 만든다. */
const reply = (obj: unknown) => ({
  ok: true,
  json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] }),
});

function stubFetch(queue: Array<unknown>) {
  const orig = globalThis.fetch;
  let i = 0;
  globalThis.fetch = (async () => reply(queue[Math.min(i++, queue.length - 1)])) as typeof fetch;
  return () => { globalThis.fetch = orig; };
}

test("외모 락: 한국어가 섞여 오면 받지 않고 다시 뽑는다", async () => {
  const korean = { ...ENGLISH, outfit: "번트 오렌지색 긴팔 니트 스웨터 위에 멜빵바지" };
  const restore = stubFetch([korean, ENGLISH]);
  try {
    const got = await extractCharacterAppearance(PORTRAIT, "별이", "key");
    assert.equal(got.outfit, ENGLISH.outfit, "두 번째 영어 응답이 채택돼야 한다");
  } finally { restore(); }
});

test("외모 락: 값 안의 **아이가 지은 이름**은 한국어라도 통과한다", async () => {
  const withName = { ...ENGLISH, signature: "별이 is recognisable by the mustard sweater" };
  const restore = stubFetch([withName]);
  try {
    const got = await extractCharacterAppearance(PORTRAIT, "별이", "key");
    assert.match(got.signature, /별이/, "이름은 거르지 않는다 — 거르면 정상 응답이 전부 반려된다");
  } finally { restore(); }
});

test("외모 락: 영어 응답은 그대로 통과하고 fullDescription을 채운다", async () => {
  const restore = stubFetch([ENGLISH]);
  try {
    const got = await extractCharacterAppearance(PORTRAIT, "별이", "key");
    assert.equal(got.outfit, ENGLISH.outfit);
    assert.ok(got.fullDescription.includes("mustard yellow"), "빠진 fullDescription은 조합해 채운다");
  } finally { restore(); }
});
