import { test } from "node:test";
import assert from "node:assert/strict";
import {
  globalDayKey, ipWindowKey, storyKey, isRateLimited, resolveLimits,
} from "./rateLimit.ts";

const d = new Date("2026-07-01T12:34:56Z");

test("globalDayKey: UTC 날짜", () => {
  assert.equal(globalDayKey(d), "global:2026-07-01");
});

test("ipWindowKey: 10분 버킷 내림(34 → 30)", () => {
  assert.equal(ipWindowKey("1.2.3.4", d), "ip:1.2.3.4:202607011230");
});

test("storyKey", () => {
  assert.equal(storyKey("abc"), "story:abc");
});

test("isRateLimited: 한도 이하 통과 / 초과 차단(post-increment)", () => {
  const limits = { global: 20000, ip: 60, story: 40 };
  assert.equal(isRateLimited({ global: 1, ip: 1, story: 40 }, limits), false); // story 40 = limit, 허용
  assert.equal(isRateLimited({ global: 1, ip: 1, story: 41 }, limits), true);  // 41 > 40, 차단
  assert.equal(isRateLimited({ global: 20001, ip: 1, story: 1 }, limits), true);
  assert.equal(isRateLimited({ global: 1, ip: 61, story: 1 }, limits), true);
});

test("resolveLimits: 기본값 + env override", () => {
  assert.deepEqual(resolveLimits(() => undefined), { global: 20000, ip: 60, story: 200 });
  const get = (k: string) => ({ TTS_Q_GLOBAL_DAILY_MAX: "5", TTS_Q_IP_WINDOW_MAX: "2", TTS_Q_STORY_MAX: "3" } as Record<string, string>)[k];
  assert.deepEqual(resolveLimits(get), { global: 5, ip: 2, story: 3 });
});
