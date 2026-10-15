/**
 * tabPaid.test.ts — 문 하나의 동작 고정.
 *
 * 특히 **던지는 저장소**를 고정한다. 사생활 모드에서 `sessionStorage`가 던지면
 * 결제 성공 경로가 멈추는데, 그 조합은 수동 테스트로 재현되지 않아 영영 안 보인다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { TAB_PAID_KEY, markTabPaid, tabPaid, clearTabPaid } from "./tabPaid.ts";

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

const throwingStorage = {
  getItem() { throw new Error("private mode"); },
  setItem() { throw new Error("private mode"); },
  removeItem() { throw new Error("private mode"); },
};

test("[문] 세우고 읽고 지운다", () => {
  const s = fakeStorage();
  assert.equal(tabPaid(s), false);
  markTabPaid(s);
  assert.equal(s.map.get(TAB_PAID_KEY), "true", "저장소에 들어간 값이 'true'가 아니다");
  assert.equal(tabPaid(s), true);
  clearTabPaid(s);
  assert.equal(tabPaid(s), false);
  assert.equal(s.map.has(TAB_PAID_KEY), false, "지웠는데 키가 남았다");
});

test("[문] 멱등 — 두 번 세워도 같다", () => {
  const s = fakeStorage();
  markTabPaid(s);
  markTabPaid(s);
  assert.equal(s.map.size, 1);
  assert.equal(tabPaid(s), true);
});

test("🔴 [사생활 모드] 저장소가 던져도 **던지지 않는다** — 결제 흐름이 플래그 때문에 멈추면 안 된다", () => {
  assert.doesNotThrow(() => markTabPaid(throwingStorage));
  assert.doesNotThrow(() => clearTabPaid(throwingStorage));
  assert.doesNotThrow(() => tabPaid(throwingStorage));
});

test("🔴 [읽기 실패] 모르면 **미결제**로 접는다 — 틀려도 무료 구간만 보이는 쪽으로", () => {
  assert.equal(tabPaid(throwingStorage), false);
});

test("[저장소 없음] null이면 조용히 통과하고 false다 (SSR·테스트 환경)", () => {
  assert.doesNotThrow(() => markTabPaid(null));
  assert.doesNotThrow(() => clearTabPaid(null));
  assert.equal(tabPaid(null), false);
});

test("[값] 'true' 외의 값은 결제로 치지 않는다", () => {
  for (const v of ["1", "TRUE", "yes", "", "false"]) {
    assert.equal(tabPaid(fakeStorage({ [TAB_PAID_KEY]: v })), false, `${v}가 결제로 읽혔다`);
  }
});
