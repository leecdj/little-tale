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

/* ─── 얼굴 상자(faceBox) — 원형 아바타 크롭용 좌표 ────────────────────────
 * 🔴 이 필드의 계약은 **«있으면 좋고, 없어도 락은 산다»**이다.
 * 여기서 throw하면 상자 하나 때문에 CHARACTER LOCK 전체가 날아가고, 그건 제품 1번 차별점
 * (15쪽 캐릭터 일관성, 절대룰 #8)의 소실이다. 그래서 «조용히 지운다»를 테스트로 잠근다.
 */
const GOOD_BOX = { x: 0.3, y: 0.06, w: 0.4, h: 0.32 };

test("얼굴 상자: 정상 상자는 그대로 실려 온다", async () => {
  const restore = stubFetch([{ ...ENGLISH, faceBox: GOOD_BOX }]);
  try {
    const got = await extractCharacterAppearance(PORTRAIT, "별이", "key");
    assert.deepEqual(got.faceBox, GOOD_BOX);
  } finally { restore(); }
});

test("얼굴 상자: 쓸 수 없는 값은 **조용히 지운다** — 락은 그대로 산다", async () => {
  const bad: Array<unknown> = [
    { x: 0.3, y: 0.1, w: 0.9, h: 0.3 },          // 오른쪽으로 넘친다(x+w>1)
    { x: -0.1, y: 0.1, w: 0.4, h: 0.3 },          // 음수
    { x: 30, y: 10, w: 40, h: 35 },               // 정규화 안 된 px 좌표
    { x: 0.3, y: 0.1, w: 0 as number, h: 0.3 },   // 넓이 0
    { x: 0.3, y: 0.1, w: 0.4 },                   // h 누락
    "0.3,0.1,0.4,0.3",                            // 문자열
  ];
  for (const b of bad) {
    const restore = stubFetch([{ ...ENGLISH, faceBox: b }]);
    try {
      const got = await extractCharacterAppearance(PORTRAIT, "별이", "key");
      assert.equal(got.faceBox, undefined, `이 값은 버려야 한다: ${JSON.stringify(b)}`);
      assert.equal(got.outfit, ENGLISH.outfit, "상자를 버려도 외모 락은 온전해야 한다");
    } finally { restore(); }
  }
});

test("얼굴 상자: 모델이 필드를 아예 빼도 나머지 락은 정상 반환된다 (옛 응답 호환)", async () => {
  const restore = stubFetch([ENGLISH]);
  try {
    const got = await extractCharacterAppearance(PORTRAIT, "별이", "key");
    assert.equal(got.faceBox, undefined);
    assert.ok(!("faceBox" in got), "쓸 수 없는 키는 남기지 않는다 — 저장소에 undefined가 굳는다");
    assert.equal(got.hair, ENGLISH.hair);
  } finally { restore(); }
});
