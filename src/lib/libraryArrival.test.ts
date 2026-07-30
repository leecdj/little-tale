import test from "node:test";
import assert from "node:assert/strict";
import { newlyArrivedBookIds, markBooksSeen, LIBRARY_SEEN_KEY } from "./libraryArrival.ts";

function fakeStorage(initial?: Record<string, string>) {
  const map = new Map(Object.entries(initial ?? {}));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    dump: () => Object.fromEntries(map),
  };
}

test("newlyArrivedBookIds: 첫 방문(기록 없음)은 연출 0 — 전 권 동시 반짝 방지", () => {
  const s = fakeStorage();
  assert.deepEqual(newlyArrivedBookIds(["a", "b"], s), []);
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

test("newlyArrivedBookIds: 손상된 JSON·스토리지 없음 → 조용히 연출 0", () => {
  assert.deepEqual(newlyArrivedBookIds(["a"], fakeStorage({ [LIBRARY_SEEN_KEY]: "{{{" })), []);
  assert.deepEqual(newlyArrivedBookIds(["a"], undefined), []);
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
