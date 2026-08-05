import { test } from "node:test";
import assert from "node:assert/strict";
import {
  shouldReloadForChunkError,
  CHUNK_RELOAD_WINDOW_MS,
  type ChunkReloadDeps,
} from "./chunkReloadCore.ts";

/** 저장소를 흉내내는 최소 하네스. `fail`을 켜면 차단된 스토리지가 된다. */
function harness(opts: {
  now: number; stored?: string | null; failRead?: boolean; failWrite?: boolean;
  offline?: boolean; onlineThrows?: boolean;
}) {
  let stored = opts.stored ?? null;
  const written: string[] = [];
  const deps: ChunkReloadDeps = {
    isOnline: () => {
      if (opts.onlineThrows) throw new Error("unsupported");
      return !opts.offline;
    },
    now: () => opts.now,
    read: () => {
      if (opts.failRead) throw new Error("blocked");
      return stored;
    },
    write: (v) => {
      if (opts.failWrite) throw new Error("blocked");
      stored = v;
      written.push(v);
    },
  };
  return { deps, written, get stored() { return stored; } };
}

test("기록이 없으면 새로고침한다 — 첫 청크 실패는 배포 때문일 공산이 크다", () => {
  const h = harness({ now: 1_000_000, stored: null });
  assert.equal(shouldReloadForChunkError(h.deps), true);
  assert.deepEqual(h.written, ["1000000"], "다음 판정을 위해 시각을 남긴다");
});

test("창 안에서 두 번째 실패는 새로고침하지 않는다 — 무한 새로고침 방지", () => {
  const now = 1_000_000;
  const h = harness({ now, stored: String(now - (CHUNK_RELOAD_WINDOW_MS - 1)) });
  assert.equal(shouldReloadForChunkError(h.deps), false);
  assert.deepEqual(h.written, [], "억제됐으면 기록도 갱신하지 않는다");
});

test("창을 지나면 다시 새로고침한다 — 다음 배포는 별개 사건이다", () => {
  const now = 1_000_000;
  const h = harness({ now, stored: String(now - CHUNK_RELOAD_WINDOW_MS) });
  assert.equal(shouldReloadForChunkError(h.deps), true);
});

test("저장값이 미래면 믿지 않는다 — 기기 시계가 뒤로 간 경우 영구 잠김 방지", () => {
  const now = 1_000_000;
  const h = harness({ now, stored: String(now + 60_000) });
  assert.equal(shouldReloadForChunkError(h.deps), true);
});

test("숫자가 아닌 값은 0으로 본다 — 손상된 기록이 기능을 죽이지 않는다", () => {
  const h = harness({ now: 1_000_000, stored: "이상한값" });
  assert.equal(shouldReloadForChunkError(h.deps), true);
});

test("읽기가 막히면 새로고침하지 않는다 (fail-closed) — 억제 창을 못 지키므로", () => {
  const h = harness({ now: 1_000_000, failRead: true });
  assert.equal(shouldReloadForChunkError(h.deps), false);
});

test("기록이 막히면 새로고침하지 않는다 (fail-closed) — 이게 없으면 무한 루프다", () => {
  const h = harness({ now: 1_000_000, stored: null, failWrite: true });
  assert.equal(
    shouldReloadForChunkError(h.deps),
    false,
    "쓰기가 안 되면 매번 true가 되어 화면이 영원히 깜빡인다",
  );
});

test("오프라인이면 새로고침하지 않는다 — 재적재하면 SPA가 통째로 사라진다", () => {
  const h = harness({ now: 1_000_000, stored: null, offline: true });
  assert.equal(shouldReloadForChunkError(h.deps), false);
  assert.deepEqual(h.written, [], "억제됐으면 창 기록을 소모하지 않는다 — 온라인 복귀 후 1회가 살아 있어야 한다");
});

test("온라인 판정이 throw하면 온라인으로 보고 진행한다 — 지원 안 되는 브라우저에서 기능이 죽지 않게", () => {
  const h = harness({ now: 1_000_000, stored: null, onlineThrows: true });
  assert.equal(shouldReloadForChunkError(h.deps), true);
});

test("억제된 뒤에도 원래 기록은 살아 있다 — 창 계산의 기준점이 밀리지 않는다", () => {
  const now = 1_000_000;
  const first = String(now - 1_000);
  const h = harness({ now, stored: first });
  shouldReloadForChunkError(h.deps);
  assert.equal(h.stored, first);
});
