import { test } from "node:test";
import assert from "node:assert/strict";
import { saveQuickPayAuto, takeQuickPayAuto, QUICK_PAY_AUTO_TTL_MS } from "./quickPayAuto.ts";

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

test("카카오에서 돌아오면 고른 상품을 한 번만 꺼낸다 — 새로고침이 결제창을 또 띄우지 않는다", () => {
  const s = mem();
  saveQuickPayAuto(s, "bundle3", 1_000);
  assert.equal(takeQuickPayAuto(s, 2_000), "bundle3");
  assert.equal(takeQuickPayAuto(s, 2_000), null);
});

test("오래된 표식·깨진 표식은 결제창을 열 근거가 못 된다", () => {
  const s = mem();
  saveQuickPayAuto(s, "single", 0);
  assert.equal(takeQuickPayAuto(s, QUICK_PAY_AUTO_TTL_MS + 1), null);
  s.setItem("quick_pay_auto_v1", "{oops");
  assert.equal(takeQuickPayAuto(s, 0), null);
  assert.equal(takeQuickPayAuto(null, 0), null);
});
