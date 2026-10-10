import { test } from "node:test";
import assert from "node:assert/strict";
import { saveFreePageImage, loadFreePageImages } from "./freePageImageCache.ts";

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const PAGES = [{ number: 1, imagePrompt: "girl in forest" }, { number: 2, imagePrompt: "fairy crying" }];

test("같은 책·같은 그림 설명이면 다시 열려도 그린 쪽을 그대로 꽂는다 — 새로 그리지 않는다", () => {
  const s = mem();
  saveFreePageImage(s, "꼭대기 별", 1, "girl in forest", "data:image/jpeg;base64,AAA");
  saveFreePageImage(s, "꼭대기 별", 2, "fairy crying", "https://x.supabase.co/p2.webp");
  const got = loadFreePageImages(s, "꼭대기 별", PAGES);
  assert.equal(got.get(1), "data:image/jpeg;base64,AAA");
  assert.equal(got.get(2), "https://x.supabase.co/p2.webp");
});

test("🔴 같은 제목의 다른 책(그림 설명이 다름)에는 옛 그림을 꽂지 않는다(검수 지적)", () => {
  const s = mem();
  saveFreePageImage(s, "꼭대기 별", 1, "girl in forest", "data:image/jpeg;base64,AAA");
  assert.equal(loadFreePageImages(s, "꼭대기 별", [{ number: 1, imagePrompt: "boy on a hill" }]).size, 0);
  assert.equal(loadFreePageImages(s, "소원 꽃", PAGES).size, 0);
});

test("너무 큰 그림·용량 초과는 조용히 넘어간다", () => {
  const s = mem();
  saveFreePageImage(s, "t", 1, "x", "data:image/png;base64," + "A".repeat(500_000));
  assert.equal(loadFreePageImages(s, "t", [{ number: 1, imagePrompt: "x" }]).size, 0);
  const full = { getItem: () => null, setItem: () => { throw new Error("QuotaExceeded"); } };
  assert.doesNotThrow(() => saveFreePageImage(full, "t", 1, "x", "data:image/jpeg;base64,A"));
});
