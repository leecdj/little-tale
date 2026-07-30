import test from "node:test";
import assert from "node:assert/strict";
import { newlyArrivedBookIds, markBooksSeen, LIBRARY_SEEN_KEY, FIRST_VISIT_CELEBRATE_LIMIT } from "./libraryArrival.ts";

function fakeStorage(initial?: Record<string, string>) {
  const map = new Map(Object.entries(initial ?? {}));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    dump: () => Object.fromEntries(map),
  };
}

test("newlyArrivedBookIds: 첫 방문에도 **가장 최근 1권**은 축하 (사용자 결정 2026-07-31)", () => {
  const s = fakeStorage();
  assert.deepEqual(newlyArrivedBookIds(["a", "b", "c"], s), ["a"]);
});

test("newlyArrivedBookIds: 첫 방문 전 권 동시 반짝은 여전히 금지 — 상한 1권", () => {
  const s = fakeStorage();
  assert.equal(newlyArrivedBookIds(["a", "b", "c", "d"], s).length, FIRST_VISIT_CELEBRATE_LIMIT);
});

test("newlyArrivedBookIds: 첫 완성 1권뿐이면 그 책이 축하 대상 (뒤집힌 순서 제거)", () => {
  assert.deepEqual(newlyArrivedBookIds(["only"], fakeStorage()), ["only"]);
});

test("newlyArrivedBookIds: 책이 없으면 빈 배열", () => {
  assert.deepEqual(newlyArrivedBookIds([], fakeStorage()), []);
});

test("newlyArrivedBookIds: 기록 이후 추가된 책만 신규", () => {
  const s = fakeStorage({ [LIBRARY_SEEN_KEY]: JSON.stringify(["a"]) });
  assert.deepEqual(newlyArrivedBookIds(["a", "b"], s), ["b"]);
});

test("newlyArrivedBookIds: 재방문 시 같은 책은 더 이상 신규 아님 (1회성)", () => {
  const s = fakeStorage({ [LIBRARY_SEEN_KEY]: JSON.stringify(["a"]) });
  const first = newlyArrivedBookIds(["a", "b"], s);
  markBooksSeen(["a", "b"], s);
  assert.deepEqual(first, ["b"]);
  assert.deepEqual(newlyArrivedBookIds(["a", "b"], s), []);
});

test("markBooksSeen: 기존 기록과 병합 (삭제된 책 id도 무해하게 잔존)", () => {
  const s = fakeStorage({ [LIBRARY_SEEN_KEY]: JSON.stringify(["a"]) });
  markBooksSeen(["b"], s);
  assert.deepEqual(JSON.parse(s.dump()[LIBRARY_SEEN_KEY]), ["a", "b"]);
});

test("newlyArrivedBookIds: 손상된 JSON·스토리지 없음 → 기록 없음으로 간주(첫 방문 규칙 적용)", () => {
  assert.deepEqual(newlyArrivedBookIds(["a"], fakeStorage({ [LIBRARY_SEEN_KEY]: "{{{" })), ["a"]);
  assert.deepEqual(newlyArrivedBookIds(["a"], undefined), ["a"]);
});

test("markBooksSeen: 스토리지 없음/실패해도 throw 안 함 (여정 영향 0)", () => {
  assert.doesNotThrow(() => markBooksSeen(["a"], undefined));
  assert.doesNotThrow(() =>
    markBooksSeen(["a"], {
      getItem: () => null,
      setItem: () => { throw new Error("quota"); },
    }),
  );
});

test("newlyArrivedBookIds: 스토리지 상시 실패 환경은 매 방문 1권 반복 축하 — 의도된 트레이드오프", () => {
  // 구형 프라이빗 모드 등: setItem이 던지고 getItem은 항상 null → 기록이 영속되지 않는다.
  const brokenStorage = {
    getItem: () => null,
    setItem: () => { throw new Error("quota"); },
  };
  const books = ["latest", "older"];
  // 1회차
  assert.deepEqual(newlyArrivedBookIds(books, brokenStorage), ["latest"]);
  markBooksSeen(books, brokenStorage); // 저장 실패(throw를 삼킴)
  // 2회차 — 기록이 없으므로 같은 판정. 손해는 ring+shimmer 1회 반복뿐.
  assert.deepEqual(newlyArrivedBookIds(books, brokenStorage), ["latest"]);
});
