import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldCelebrateBookComplete } from "./bookCompleteCelebration.ts";

const base = { totalPages: 20, hasPaidDigital: true };

test("[완성 축하] 마지막 삽화가 도착하는 전환에서 축하한다", () => {
  assert.equal(
    shouldCelebrateBookComplete({ ...base, prevImagesDone: 19, imagesDone: 20 }),
    true,
  );
});

test("[완성 축하] 🔴 완성된 책을 다시 열 때는 축하하지 않는다", () => {
  // 첫 관측은 기준선일 뿐이다. 이게 깨지면 책장에서 완성본을 열 때마다 컨페티가 터진다 —
  // 축하가 아니라 소음이 되고, 재열람은 아무 일도 일어나지 않은 시점이다.
  assert.equal(
    shouldCelebrateBookComplete({ ...base, prevImagesDone: null, imagesDone: 20 }),
    false,
  );
});

test("[완성 축하] 이미 완성이던 상태의 재렌더는 전환이 아니다", () => {
  assert.equal(
    shouldCelebrateBookComplete({ ...base, prevImagesDone: 20, imagesDone: 20 }),
    false,
  );
});

test("[완성 축하] 진행 중에는 축하하지 않는다", () => {
  for (const done of [0, 1, 4, 12, 19]) {
    assert.equal(
      shouldCelebrateBookComplete({ ...base, prevImagesDone: done - 1, imagesDone: done }),
      false,
      `${done}/20에서 축하가 터졌다`,
    );
  }
});

test("[완성 축하] 미결제는 축하 대상이 아니다 — 무료는 4장이 끝이라 '완성'이 성립 안 한다", () => {
  assert.equal(
    shouldCelebrateBookComplete({
      totalPages: 20,
      hasPaidDigital: false,
      prevImagesDone: 19,
      imagesDone: 20,
    }),
    false,
  );
});

test("[완성 축하] 한 번에 여러 장이 도착해 총량을 넘겨도 1회 판정된다", () => {
  // 배달 경로가 뒤늦게 여러 장을 한꺼번에 반영하는 경우(completePaidBookInBackground).
  assert.equal(
    shouldCelebrateBookComplete({ ...base, prevImagesDone: 16, imagesDone: 20 }),
    true,
  );
  // 그 다음 렌더는 전환이 아니므로 다시 터지지 않는다.
  assert.equal(
    shouldCelebrateBookComplete({ ...base, prevImagesDone: 20, imagesDone: 20 }),
    false,
  );
});

test("[완성 축하] totalPages가 0이면(계약 붕괴) 축하하지 않는다", () => {
  assert.equal(
    shouldCelebrateBookComplete({
      totalPages: 0,
      hasPaidDigital: true,
      prevImagesDone: 0,
      imagesDone: 0,
    }),
    false,
  );
});
