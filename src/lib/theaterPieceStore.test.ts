import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { THEATER_MAX_PIECES } from "./pieceTheater.ts";
import { loadTheaterPieces, saveTheaterPieces } from "./theaterPieceStore.ts";

/**
 * [조각 극장 보관] 결제 후·재열람에서 조각이 살아남는지 — 이 저장소가 없으면 삽화가 가장
 * 오래 도는 구간(결제 후 나머지 전부)이 옛 `ImageGenLoader`로 떨어진다(모듈 주석의 실사고).
 *
 * localStorage는 node에 없으므로 최소 스텁을 심는다(모듈이 호출 시점에 전역을 읽는다).
 */
const store = new Map<string, string>();
const stub = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
(globalThis as { localStorage?: unknown }).localStorage = stub;

beforeEach(() => store.clear());

test("🔴 [왕복] 저장한 조각이 같은 책 id로 복원된다 — 결제 후에도 무대가 유지된다", () => {
  saveTheaterPieces("story-1", [
    { id: "adventure.advance.2", label: "숲길로 더 깊이" },
    { id: "adventure.celebrate.0", label: "손뼉 마주치기" },
  ]);
  assert.deepEqual(loadTheaterPieces("story-1"), [
    { id: "adventure.advance.2", label: "" },
    { id: "adventure.celebrate.0", label: "" },
  ]);
});

test("🔴 [최소저장] label은 저장하지 않는다 — 화면이 안 쓰는 문자열을 브라우저에 남기지 않는다", () => {
  saveTheaterPieces("story-2", [{ id: "magic.goal.1", label: "아이가 고른 문구" }]);
  assert.ok(
    !(store.get("lt-theater-pieces:story-2") ?? "").includes("아이가 고른 문구"),
    "label이 저장됐다 — 무대는 id만 읽는다(theaterPieceStore 모듈 주석)",
  );
});

test("🔴 [빈값 금지] 빈 목록·id 없는 조각은 기존 저장을 덮어쓰지 않는다", () => {
  saveTheaterPieces("story-3", [{ id: "nature.explore.0", label: "a" }]);
  saveTheaterPieces("story-3", []); // 챗 경로가 아직 안 채워진 순간
  saveTheaterPieces("story-3", [{ label: "글리프만" }]); // 아트 키 없는 조각뿐
  assert.equal(loadTheaterPieces("story-3").length, 1, "빈 값이 실제 값을 이겼다");
});

test("🔴 [상한] 무대 슬롯 수를 넘겨 저장·복원하지 않는다", () => {
  const many = Array.from({ length: THEATER_MAX_PIECES + 3 }, (_, i) => ({ id: `t.${i}`, label: "" }));
  saveTheaterPieces("story-4", many);
  assert.equal(loadTheaterPieces("story-4").length, THEATER_MAX_PIECES);
});

test("🔴 [격리] 책마다 따로 보관된다 — 다른 책의 조각이 새어 들어오지 않는다", () => {
  saveTheaterPieces("story-a", [{ id: "family.goal.0", label: "" }]);
  assert.deepEqual(loadTheaterPieces("story-b"), []);
});

test("🔴 [폴백] id 없음·깨진 값·잘못된 타입은 빈 배열 — 기존 로더 폴백(회귀 0)", () => {
  assert.deepEqual(loadTheaterPieces(null), []);
  assert.deepEqual(loadTheaterPieces(""), []);
  store.set("lt-theater-pieces:broken", "{not json");
  assert.deepEqual(loadTheaterPieces("broken"), []);
  store.set("lt-theater-pieces:obj", JSON.stringify({ id: "x" }));
  assert.deepEqual(loadTheaterPieces("obj"), []);
  store.set("lt-theater-pieces:mixed", JSON.stringify(["ok.1", 3, null, ""]));
  assert.deepEqual(loadTheaterPieces("mixed"), [{ id: "ok.1", label: "" }]);
});
