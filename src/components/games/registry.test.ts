import test from "node:test";
import assert from "node:assert/strict";
import { GAME_LOADERS, loadWithRetry } from "./registry.ts";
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

// ── loadWithRetry — 일시 실패 1회는 흡수하고, 계속 실패면 원래대로 던진다(boundary 몫) ──

test("loadWithRetry: 첫 실패 후 재시도가 성공하면 게임이 산다", async () => {
  let calls = 0;
  const flaky = () => (++calls === 1 ? Promise.reject(new Error("net")) : Promise.resolve("ok"));
  assert.equal(await loadWithRetry(flaky, 0), "ok");
  assert.equal(calls, 2);
});

test("loadWithRetry: 재시도까지 실패하면 reject — GameErrorBoundary 경로 보존", async () => {
  let calls = 0;
  const dead = () => { calls++; return Promise.reject(new Error("chunk 404")); };
  await assert.rejects(() => loadWithRetry(dead, 0), /chunk 404/);
  assert.equal(calls, 2); // 정확히 1회만 재시도 — 무한 재시도로 아이를 붙잡지 않는다
});

test("loadWithRetry: 에러 메시지에 URL이 있으면 원 로더 대신 캐시버스터 임포트로 재시도", async () => {
  // Chrome은 실패한 import()를 모듈 맵에 캐시하므로(E2E 실측) 원 로더 재호출은 무의미하다.
  // node는 http 임포트를 지원하지 않아 최종 거부되는 건 정상 — 여기서 보는 건
  // **원 로더가 두 번 불리지 않는다**(= 우회 임포트 경로를 탔다)는 사실이다.
  let calls = 0;
  const dead = () => {
    calls++;
    return Promise.reject(new Error("Failed to fetch dynamically imported module: http://x.test/assets/EchoGame-abc.js"));
  };
  await assert.rejects(() => loadWithRetry(dead, 0));
  assert.equal(calls, 1);
});

test("loadWithRetry: 성공 경로는 1회 호출 그대로 — 지연·부하 0", async () => {
  let calls = 0;
  const fine = () => { calls++; return Promise.resolve(42); };
  assert.equal(await loadWithRetry(fine, 0), 42);
  assert.equal(calls, 1);
});
