import { test } from "node:test";
import assert from "node:assert/strict";
import {
  savePendingStoryStart,
  readPendingStoryStart,
  clearPendingStoryStart,
  PENDING_START_KEY,
  PENDING_START_TTL_MS,
  readPendingHeroName,
} from "./pendingStoryStart.ts";
import { withSubjectParticle } from "./libraryCardArt.ts";

function memStore(initial: Record<string, string> = {}) {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    _dump: () => Object.fromEntries(m),
  };
}

const SAMPLE = {
  character: { name: "루비", kind: "rabbit" },
  theme: "adventure",
  language: "ko",
  level: "sprout",
  variationSeed: 2,
};

test("저장한 시작 의도를 그대로 되찾는다 — 로그인 왕복의 전제", () => {
  const s = memStore();
  savePendingStoryStart(SAMPLE, s, 1000);
  assert.deepEqual(readPendingStoryStart(s, 1000), SAMPLE);
});

test("readPendingHeroName: 로그인 화면이 부를 주인공 이름을 꺼낸다", () => {
  const s = memStore();
  savePendingStoryStart(SAMPLE, s, 1000);
  assert.equal(readPendingHeroName(s, 1000), "루비");
});

test("🔴 readPendingHeroName: 작가 이름(=아이 실명)은 절대 나오지 않는다", () => {
  const s = memStore();
  savePendingStoryStart(
    { ...SAMPLE, character: { name: "루비", authorName: "지민" } },
    s, 1000,
  );
  const out = readPendingHeroName(s, 1000);
  assert.equal(out, "루비");
  assert.notEqual(out, "지민", "아이 실명이 화면 문구로 새면 안 된다");
});

test("readPendingHeroName: 없음·비문자열·공백·과길이는 null (이름 없는 문구로 폴백)", () => {
  assert.equal(readPendingHeroName(memStore(), 1000), null, "저장 자체가 없음");
  const cases: unknown[] = [
    { kind: "rabbit" },              // name 없음
    { name: 123 },                   // 문자열 아님
    { name: "   " },                 // 공백뿐
    { name: "가".repeat(13) },       // 상한 초과
    "문자열 캐릭터",                  // 객체 아님
  ];
  for (const character of cases) {
    const s = memStore();
    savePendingStoryStart({ ...SAMPLE, character }, s, 1000);
    assert.equal(readPendingHeroName(s, 1000), null, `폴백해야 한다: ${JSON.stringify(character)}`);
  }
});

test("readPendingHeroName: 만료되면 null — 옛 주인공 이름을 부르지 않는다", () => {
  const s = memStore();
  savePendingStoryStart(SAMPLE, s, 1000);
  assert.equal(readPendingHeroName(s, 1000 + PENDING_START_TTL_MS + 1), null);
});

test("🔴 주격 조사 — 받침 있는 이름에 '가'를 붙이면 '달콩가'가 된다", () => {
  // ChatStartGate가 `${name}가`로 하드코딩해 실제로 깨져 있던 자리(2026-08-03 수정).
  // 로그인 화면이 같은 문장을 쓰게 되면서 두 화면이 같은 헬퍼를 보도록 통일했다.
  assert.equal(withSubjectParticle("달콩"), "달콩이", "받침 있음 → 이");
  assert.equal(withSubjectParticle("루비"), "루비가", "받침 없음 → 가");
  assert.equal(withSubjectParticle("별이"), "별이가", "받침 없음 → 가");
  assert.equal(withSubjectParticle("Ruby"), "Ruby가", "비한글은 '가' 폴백");
});

test("만료되면 null — 로그인하다 말고 한참 뒤 돌아온 건 '이어서'가 아니다", () => {
  const s = memStore();
  savePendingStoryStart(SAMPLE, s, 1000);
  assert.notEqual(readPendingStoryStart(s, 1000 + PENDING_START_TTL_MS - 1), null);
  assert.equal(readPendingStoryStart(s, 1000 + PENDING_START_TTL_MS + 1), null);
});

test("시계가 뒤로 간 값은 믿지 않는다", () => {
  const s = memStore();
  savePendingStoryStart(SAMPLE, s, 5000);
  assert.equal(readPendingStoryStart(s, 4000), null);
});

test("🔴 캐릭터가 없으면 null — 조각만 남은 채로 시작하면 더 뒤에서 터진다", () => {
  const s = memStore({ [PENDING_START_KEY]: JSON.stringify({ ...SAMPLE, character: null, savedAtMs: 1 }) });
  assert.equal(readPendingStoryStart(s, 2), null);
});

test("손상·포맷 변경은 조용히 옛 값을 쓰지 않고 null", () => {
  assert.equal(readPendingStoryStart(memStore({ [PENDING_START_KEY]: "{{{" }), 1), null);
  assert.equal(readPendingStoryStart(memStore({ [PENDING_START_KEY]: '"문자열"' }), 1), null);
  assert.equal(readPendingStoryStart(memStore({ [PENDING_START_KEY]: "null" }), 1), null);
  // savedAtMs 누락 = 옛 포맷
  assert.equal(readPendingStoryStart(memStore({ [PENDING_START_KEY]: JSON.stringify(SAMPLE) }), 1), null);
});

test("필수 필드 타입이 어긋나면 null (엉뚱한 캐릭터로 시작하는 것보다 튕기는 게 낫다)", () => {
  const bad = [
    { ...SAMPLE, theme: "" },
    { ...SAMPLE, language: 3 },
    { ...SAMPLE, level: null },
    { ...SAMPLE, variationSeed: "2" },
    { ...SAMPLE, variationSeed: 1.5 },
  ];
  for (const b of bad) {
    const s = memStore({ [PENDING_START_KEY]: JSON.stringify({ ...b, savedAtMs: 1 }) });
    assert.equal(readPendingStoryStart(s, 2), null, `통과하면 안 되는 값: ${JSON.stringify(b)}`);
  }
});

test("variationSeed 0은 유효하다 — falsy라고 버리면 시드 0 이야기가 못 살아난다", () => {
  const s = memStore();
  savePendingStoryStart({ ...SAMPLE, variationSeed: 0 }, s, 1);
  assert.equal(readPendingStoryStart(s, 2)?.variationSeed, 0);
});

test("소비 후 지우면 다음 이야기에 안 끼어든다", () => {
  const s = memStore();
  savePendingStoryStart(SAMPLE, s, 1);
  clearPendingStoryStart(s);
  assert.equal(readPendingStoryStart(s, 2), null);
});

test("storage가 막혀도 죽지 않는다 (프라이빗 모드)", () => {
  const blocked = {
    getItem() { throw new Error("blocked"); },
    setItem() { throw new Error("blocked"); },
    removeItem() { throw new Error("blocked"); },
  };
  assert.doesNotThrow(() => savePendingStoryStart(SAMPLE, blocked, 1));
  assert.equal(readPendingStoryStart(blocked, 1), null);
  assert.doesNotThrow(() => clearPendingStoryStart(blocked));
  assert.doesNotThrow(() => savePendingStoryStart(SAMPLE, undefined, 1));
});
