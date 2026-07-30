import test from "node:test";
import assert from "node:assert/strict";
import { canInsertPortraitReveal } from "./portraitReveal.ts";

const quiet = {
  hasUrl: true,
  alreadyInserted: false,
  isLoading: false,
  choicesReady: true,
  gameActive: false,
  lastMessageBlock: undefined as string | undefined,
};

test("canInsertPortraitReveal: 조용한 순간(사고 시간) → 삽입 허용", () => {
  assert.equal(canInsertPortraitReveal(quiet), true);
});

test("canInsertPortraitReveal: URL 없음(생성 실패·미완) → 금지 — fail-open", () => {
  assert.equal(canInsertPortraitReveal({ ...quiet, hasUrl: false }), false);
});

test("canInsertPortraitReveal: 이미 삽입됨 → 금지 — 세션당 1회", () => {
  assert.equal(canInsertPortraitReveal({ ...quiet, alreadyInserted: true }), false);
});

test("canInsertPortraitReveal: 로딩 중 → 금지 — 인디케이터·시퀀서 충돌", () => {
  assert.equal(canInsertPortraitReveal({ ...quiet, isLoading: true }), false);
});

test("canInsertPortraitReveal: 버블 시퀀스 진행 중(choicesReady 전) → 금지 — lastAiIdx 이동 방지", () => {
  assert.equal(canInsertPortraitReveal({ ...quiet, choicesReady: false }), false);
});

test("canInsertPortraitReveal: 마지막 메시지가 티저 오퍼 → 금지 — 전환 순간 침범 금지", () => {
  assert.equal(canInsertPortraitReveal({ ...quiet, lastMessageBlock: "preview-offer" }), false);
});

test("canInsertPortraitReveal: retry-notice 등 다른 block은 삽입 허용", () => {
  assert.equal(canInsertPortraitReveal({ ...quiet, lastMessageBlock: "retry-notice" }), true);
});

test("canInsertPortraitReveal: 게임 오버레이 중 → 금지 — 게임 턴엔 isLoading 인터록이 없고 choicesReady도 true라 이 게이트만이 무음 소모를 막는다", () => {
  assert.equal(canInsertPortraitReveal({ ...quiet, gameActive: true }), false);
});
