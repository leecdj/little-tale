import test from "node:test";
import assert from "node:assert/strict";
import { GAME_LOADERS } from "./registry.ts";
import { GAME_SLOTS } from "../../lib/gameSlots.ts";

test("모든 슬롯의 game이 프리페치 로더를 갖는다 — 누락되면 그 슬롯만 커튼 없이 로딩된다", () => {
  const ids = new Set(Object.values(GAME_SLOTS).map((s) => s.game));
  for (const id of ids) {
    assert.equal(typeof GAME_LOADERS[id], "function", `${id}에 로더가 없다`);
  }
});

test("GAME_LOADERS의 키가 GAME_SLOTS가 쓰는 게임을 전부 덮는다", () => {
  const used = new Set(Object.values(GAME_SLOTS).map((s) => s.game));
  const known = new Set(Object.keys(GAME_LOADERS));
  for (const id of used) assert.ok(known.has(id), `${id}가 레지스트리에 없다`);
});
