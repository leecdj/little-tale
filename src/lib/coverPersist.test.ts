import { test } from "node:test";
import assert from "node:assert/strict";
import { coverUrlForPersist } from "./coverPersist.ts";
import { COVER_SOURCE_PAGE, FREE_PREVIEW_PAGES } from "./storyConstants.ts";

const page = (n: number, url?: string | null) => ({ pageNumber: n, imageUrl: url ?? null });
const book = (n = 10) => Array.from({ length: n }, (_, i) => page(i + 1, `https://cdn/p${i + 1}.webp`));

test("저장 표지는 COVER_SOURCE_PAGE 쪽이다 — 1쪽이 아니다", () => {
  // 🔴 이 테스트가 없어서, 상수를 1→3으로 올렸을 때 «화면은 3쪽 · DB는 1쪽»이
  //    npm test 초록인 채 통과했다(2026-09-04 reviewer가 코드 추적으로 잡았다).
  assert.equal(coverUrlForPersist(book()), `https://cdn/p${COVER_SOURCE_PAGE}.webp`);
});

test("쪽 순서가 뒤섞여도 번호로 찾는다 — 배열 인덱스에 기대지 않는다", () => {
  const shuffled = [page(7, "https://cdn/p7"), page(COVER_SOURCE_PAGE, "https://cdn/hit"), page(1, "https://cdn/p1")];
  assert.equal(coverUrlForPersist(shuffled), "https://cdn/hit");
});

test("dataURL은 저장하지 않는다 — row가 폭증한다", () => {
  const pages = book().map((p) =>
    p.pageNumber === COVER_SOURCE_PAGE ? page(p.pageNumber, "data:image/png;base64,AAAA") : p,
  );
  assert.equal(coverUrlForPersist(pages), null);
});

test("표지 쪽 그림이 아직 없으면 null — 다른 쪽으로 몰래 대체하지 않는다", () => {
  const pages = book().map((p) => (p.pageNumber === COVER_SOURCE_PAGE ? page(p.pageNumber, null) : p));
  assert.equal(coverUrlForPersist(pages), null);
});

test("빈 배열·null 입력에 던지지 않는다 (저장 경로는 부분 배열로도 불린다)", () => {
  assert.equal(coverUrlForPersist([]), null);
  assert.equal(coverUrlForPersist(null), null);
  assert.equal(coverUrlForPersist(undefined), null);
});

test("표지 쪽은 무료 구간 안이다 — 아니면 미결제 표지가 영영 글자 표지로 굳는다", () => {
  // 상수 자체의 가드(storyConstants의 throw)와 한 쌍. 여기서는 «부분 배열»로 재확인한다:
  // 무료 배치만 저장된 순간에도 표지가 잡혀야 한다.
  const freeOnly = book(FREE_PREVIEW_PAGES);
  assert.equal(coverUrlForPersist(freeOnly), `https://cdn/p${COVER_SOURCE_PAGE}.webp`);
});
