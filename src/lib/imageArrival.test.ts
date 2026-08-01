import { test } from "node:test";
import assert from "node:assert/strict";
import { pickJustArrivedPages, pagesWithImage } from "./imageArrival.ts";

test("[삽화 도착] 새로 온 페이지만 고른다", () => {
  assert.deepEqual(
    pickJustArrivedPages(new Set([1, 2, 3]), new Set([1, 2, 3, 4, 5])),
    [4, 5],
  );
});

test("[삽화 도착] 🔴 첫 관측은 도착이 아니다 — 완성본 재열람에서 전 페이지가 페이드하면 안 된다", () => {
  assert.deepEqual(
    pickJustArrivedPages(null, new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])),
    [],
  );
});

test("[삽화 도착] 변화 없는 재렌더는 아무것도 고르지 않는다", () => {
  assert.deepEqual(pickJustArrivedPages(new Set([1, 2, 3]), new Set([1, 2, 3])), []);
});

test("[삽화 도착] 결제 후 무료 4장 → 전량 20장 배달에서 나머지 16장만 도착으로 친다", () => {
  const free = new Set([1, 2, 3, 4]);
  const all = new Set(Array.from({ length: 20 }, (_, i) => i + 1));
  const arrived = pickJustArrivedPages(free, all);
  assert.equal(arrived.length, 16);
  assert.equal(arrived[0], 5);
  assert.equal(arrived[15], 20);
});

test("[삽화 도착] 페이지가 사라져도(재생성 실패로 URL 소실) 도착으로 오인하지 않는다", () => {
  assert.deepEqual(pickJustArrivedPages(new Set([1, 2, 3]), new Set([1, 2])), []);
});

test("[삽화 도착] 오름차순으로 돌려준다 — 로그·디버깅에서 순서가 뒤죽박죽이면 읽기 어렵다", () => {
  assert.deepEqual(pickJustArrivedPages(new Set(), new Set([7, 2, 19, 5])), [2, 5, 7, 19]);
});

test("[삽화 도착] pagesWithImage: 빈 문자열·undefined는 '없음'으로 친다", () => {
  const set = pagesWithImage([
    { number: 1, imageUrl: "https://x/1.webp" },
    { number: 2, imageUrl: "" },
    { number: 3 },
    { number: 4, imageUrl: "https://x/4.webp" },
  ]);
  assert.deepEqual([...set].sort((a, b) => a - b), [1, 4]);
});
