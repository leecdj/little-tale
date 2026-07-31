import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isPurgeableTtsPrefix,
  selectOrphanPrefixes,
  abandonedCutoff,
  TTS_GLOBAL_CACHE_PREFIX,
  ABANDONED_AFTER_DAYS,
} from "./purgePlan.ts";

const ID_A = "903d86f1-936e-4036-90a3-79cf50dbb1b8";
const ID_B = "5b7b44b0-80e4-43c4-b1bd-3b37beb73da6";

// ─── 🚫 전역 캐시 보호 — 이 테스트가 깨지면 배포하지 말 것 ───────────────
test("q9 전역 캐시는 어떤 형태로도 통과하지 않는다", () => {
  for (const n of ["q9", "q9/", " q9 ", TTS_GLOBAL_CACHE_PREFIX]) {
    assert.equal(isPurgeableTtsPrefix(n), false, `${JSON.stringify(n)}가 통과했다`);
  }
});

test("q9는 살아있는 storyId 집합과 무관하게 고아로 잡히지 않는다", () => {
  // 고아 판정은 "DB에 없으면 삭제"다 — q9는 당연히 DB에 없으므로
  // 프리픽스 필터가 없으면 **매 실행마다 전역 코퍼스가 지워진다**.
  assert.deepEqual(selectOrphanPrefixes(["q9", ID_A], new Set()), [ID_A]);
});

// ─── fail-closed — 모르는 이름은 손대지 않는다 ─────────────────────────
test("UUID 모양이 아니면 전부 거부한다 (새 프리픽스 자동 삭제 방지)", () => {
  for (const n of ["", "  ", ".emptyFolderPlaceholder", "tmp", "backup", "2026-07-31", "q10"]) {
    assert.equal(isPurgeableTtsPrefix(n), false, `${JSON.stringify(n)}가 통과했다`);
  }
});

test("UUID 모양이면 통과한다 (대소문자·후행 슬래시 무관)", () => {
  assert.equal(isPurgeableTtsPrefix(ID_A), true);
  assert.equal(isPurgeableTtsPrefix(`${ID_A}/`), true);
  assert.equal(isPurgeableTtsPrefix(ID_A.toUpperCase()), true);
});

// ─── 고아 선별 ────────────────────────────────────────────────────────
test("살아있는 스토리는 고아가 아니다", () => {
  assert.deepEqual(selectOrphanPrefixes([ID_A, ID_B], new Set([ID_A])), [ID_B]);
});

test("살아있는 판정은 대소문자를 가리지 않는다 (스토리지 이름이 대문자여도 안전)", () => {
  // 대소문자 불일치로 "살아있는데 고아로 판정"되면 **쓰는 중인 음성이 지워진다**.
  assert.deepEqual(selectOrphanPrefixes([ID_A.toUpperCase()], new Set([ID_A])), []);
});

test("빈 목록·빈 집합에서 아무것도 고르지 않는다", () => {
  assert.deepEqual(selectOrphanPrefixes([], new Set()), []);
  assert.deepEqual(selectOrphanPrefixes(["q9"], new Set()), []);
});

// ─── 방치 기준 ────────────────────────────────────────────────────────
test("abandonedCutoff는 기본 30일 전을 가리킨다", () => {
  const now = new Date("2026-07-31T00:00:00Z");
  assert.equal(abandonedCutoff(now).toISOString(), "2026-07-01T00:00:00.000Z");
  assert.equal(ABANDONED_AFTER_DAYS, 30);
});

test("abandonedCutoff는 일수를 주입받아 바꿀 수 있다 (복귀 곡선 나오면 조정)", () => {
  const now = new Date("2026-07-31T00:00:00Z");
  assert.equal(abandonedCutoff(now, 7).toISOString(), "2026-07-24T00:00:00.000Z");
});
