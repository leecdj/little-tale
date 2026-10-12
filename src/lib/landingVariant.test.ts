import test from "node:test";
import assert from "node:assert/strict";

const store = new Map<string, string>();
(globalThis as unknown as { sessionStorage: Storage }).sessionStorage = {
  getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); },
  removeItem: (k: string) => { store.delete(k); }, clear: () => store.clear(), key: () => null, length: 0,
} as Storage;
const { readLandingVariant, resetLandingVariantForTest: R } = await import("./landingVariant.ts");

const O = "https://littletale.co.kr";
test("?lp=e로 들어오면 영어 판, 사이트 안에서 오가면 계속 영어 판", () => {
  store.clear(); R();
  assert.equal(readLandingVariant("?src=t8e", "", O), "base");
  R();
  assert.equal(readLandingVariant("?lp=e&src=t8e", "https://l.facebook.com/", O), "english");
  assert.equal(readLandingVariant("", "https://l.facebook.com/", O), "english", "같은 로드 안 화면 이동(referrer는 처음 그대로)");
  R();
  assert.equal(readLandingVariant("", O + "/preview/abc", O), "english", "사이트 안에서 새로 로드돼도 그대로");
});

test("주소를 직접 치거나 밖에서 들어오면 기본 랜딩으로 되돌린다", () => {
  store.clear(); R();
  readLandingVariant("?lp=e", "", O);
  R(); assert.equal(readLandingVariant("", "", O), "base", "직접 입력(이전 페이지 없음)");
  R(); assert.equal(readLandingVariant("", O + "/", O), "base", "되돌린 뒤엔 안에서 오가도 기본");
  R(); readLandingVariant("?lp=e", "", O);
  R(); assert.equal(readLandingVariant("?src=t7a", "https://l.instagram.com/", O), "base", "다른 광고로 들어옴");
});

test("다른 lp 값은 기본 판", () => {
  store.clear(); R();
  assert.equal(readLandingVariant("?lp=x", "", O), "base");
});
