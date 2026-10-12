import test from "node:test";
import assert from "node:assert/strict";

const store = new Map<string, string>();
(globalThis as unknown as { sessionStorage: Storage }).sessionStorage = {
  getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); },
  removeItem: (k: string) => { store.delete(k); }, clear: () => store.clear(), key: () => null, length: 0,
} as Storage;
const { readLandingVariant } = await import("./landingVariant.ts");

test("?lp=e로 들어오면 영어 판, 그 탭에선 주소에 lp가 없어도 계속 영어 판", () => {
  store.clear();
  assert.equal(readLandingVariant("?src=t8e"), "base");
  assert.equal(readLandingVariant("?lp=e&src=t8e"), "english");
  assert.equal(readLandingVariant(""), "english");
});

test("다른 lp 값은 기본 판", () => {
  store.clear();
  assert.equal(readLandingVariant("?lp=x"), "base");
});
