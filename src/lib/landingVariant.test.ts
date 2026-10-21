import test from "node:test";
import assert from "node:assert/strict";

const store = new Map<string, string>();
(globalThis as unknown as { sessionStorage: Storage }).sessionStorage = {
  getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); },
  removeItem: (k: string) => { store.delete(k); }, clear: () => store.clear(), key: () => null, length: 0,
} as Storage;
const { readLandingVariant, resetLandingVariantForTest: R } = await import("./landingVariant.ts");

const O = "https://littletale.co.kr";
test("[L12 · ADR-0071] 기본은 옛 가치 랜딩(L7) — 꼬리표만 있어도·직접 입력해도", () => {
  store.clear(); R();
  assert.equal(readLandingVariant("?src=t9a", "", O), "base");
  R(); assert.equal(readLandingVariant("", "", O), "base");
});

test("?lp=e 는 엄마표 영어 메인(L10) — 사이트 안에서 오가면 유지, 밖에서 들어오면 기본으로", () => {
  store.clear(); R();
  assert.equal(readLandingVariant("?lp=e", "https://l.facebook.com/", O), "english");
  assert.equal(readLandingVariant("", "", O), "english", "같은 로드 안 화면 이동");
  R(); assert.equal(readLandingVariant("", O + "/preview/x", O), "english", "책 보고 돌아옴");
  R(); assert.equal(readLandingVariant("", "", O), "base", "주소 직접 입력");
});

test("?lp=a는 옛 가치 랜딩 — 사이트 안에서 오가면 유지, 밖에서 들어오면 기본으로", () => {
  store.clear(); R();
  assert.equal(readLandingVariant("?lp=a", "", O), "base");
  assert.equal(readLandingVariant("", "", O), "base", "같은 로드 안 화면 이동");
  R(); assert.equal(readLandingVariant("", O + "/preview/x", O), "base", "책 보고 돌아옴");
  R(); assert.equal(readLandingVariant("", "", O), "base", "주소 직접 입력");
});

test("[L11] ?lp=k 는 한국어 마음 듣기 랜딩 — 사이트 안에서 오가면 유지, 밖에서 들어오면 기본으로", () => {
  store.clear(); R();
  assert.equal(readLandingVariant("?lp=k&src=t12p", "", O), "korean");
  assert.equal(readLandingVariant("", "", O), "korean", "같은 로드 안 화면 이동");
  R(); assert.equal(readLandingVariant("", O + "/preview/x", O), "korean", "책 보고 돌아옴");
  R(); assert.equal(readLandingVariant("", "", O), "base", "주소 직접 입력");
  R(); assert.equal(readLandingVariant("?lp=a", "", O), "base", "k 뒤에 a 로 오면 a");
});
