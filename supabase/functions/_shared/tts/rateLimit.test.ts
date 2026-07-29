import { test } from "node:test";
import assert from "node:assert/strict";
import { globalDayKey, ipWindowKey, storyKey, isRateLimited, resolveLimits, resolvePageLimits, clientIpFromXff } from "./rateLimit.ts";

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


// ── scope 네임스페이스 (감사 P0-3: page 경로에 가드가 없던 문제) ──

test("🔒 회귀가드: scope 생략 = 질문 경로 기존 키와 byte-동일", () => {
  const d = new Date(Date.UTC(2026, 6, 1, 12, 34));
  // 이 세 값이 바뀌면 프로덕션의 누적 카운터가 끊긴다(한도가 리셋되어 방어가 잠시 사라짐)
  assert.equal(globalDayKey(d), "global:2026-07-01");
  assert.equal(ipWindowKey("1.2.3.4", d), "ip:1.2.3.4:202607011230");
  assert.equal(storyKey("abc"), "story:abc");
});

test("scope='page'는 별도 네임스페이스 — 질문 예산을 갉아먹지 않는다", () => {
  const d = new Date(Date.UTC(2026, 6, 1, 12, 34));
  assert.equal(globalDayKey(d, "page"), "global:page:2026-07-01");
  assert.equal(ipWindowKey("1.2.3.4", d, "page"), "ip:page:1.2.3.4:202607011230");
  assert.equal(storyKey("abc", "page"), "story:page:abc");
});

test("두 경로의 버킷은 절대 겹치지 않는다 (같은 시각·같은 IP·같은 story)", () => {
  const d = new Date(Date.UTC(2026, 6, 1, 12, 34));
  const q = [globalDayKey(d), ipWindowKey("1.2.3.4", d), storyKey("abc")];
  const p = [globalDayKey(d, "page"), ipWindowKey("1.2.3.4", d, "page"), storyKey("abc", "page")];
  for (const a of q) for (const b of p) assert.notEqual(a, b);
  // RPC가 세 버킷을 각각 증가시키므로 한 호출 안에서도 세 키가 서로 달라야 한다
  assert.equal(new Set([...q, ...p]).size, 6);
});

test("resolvePageLimits: 기본값 + env override", () => {
  const d = resolvePageLimits(() => undefined);
  assert.equal(d.global, 20000);
  assert.equal(d.ip, 120);
  assert.equal(d.story, 300);

  const env: Record<string, string> = { TTS_PAGE_IP_WINDOW_MAX: "5", TTS_PAGE_STORY_MAX: "7" };
  const o = resolvePageLimits((k) => env[k]);
  assert.equal(o.ip, 5);
  assert.equal(o.story, 7);
  assert.equal(o.global, 20000); // 미지정은 기본값 유지
});

test("resolvePageLimits: 0·음수·비수치는 기본값으로 되돌린다(한도 0으로 서비스 정지 방지)", () => {
  for (const bad of ["0", "-1", "abc", ""]) {
    assert.equal(resolvePageLimits((k) => (k === "TTS_PAGE_IP_WINDOW_MAX" ? bad : undefined)).ip, 120);
  }
});

// ── clientIpFromXff — [보안 2026-07-28 P1-4] IP 축 스푸핑 차단 ──

test("clientIpFromXff: 공격자가 XFF 앞에 심은 값이 아니라 프록시가 붙인 마지막 홉을 쓴다", () => {
  // 공격자가 `X-Forwarded-For: 1.2.3.4`를 보내면 프록시가 뒤에 실제 IP를 append한다.
  assert.equal(clientIpFromXff("1.2.3.4, 203.0.113.7"), "203.0.113.7");
  // 여러 홉이어도 항상 마지막(= 우리에게 가장 가까운 = 위조 불가) 홉.
  assert.equal(clientIpFromXff("1.2.3.4, 5.6.7.8, 203.0.113.7"), "203.0.113.7");
});

test("clientIpFromXff: 회귀 가드 — 첫 홉을 쓰면 랜덤 XFF로 버킷이 매번 새로 생긴다", () => {
  // 같은 실제 IP에서 온 두 요청은 공격자가 앞 홉을 바꿔도 **같은 키**여야 한다.
  const a = clientIpFromXff("9.9.9.9, 203.0.113.7");
  const b = clientIpFromXff("1.1.1.1, 203.0.113.7");
  assert.equal(a, b, "앞 홉이 다르면 다른 IP로 계수된다 — IP 축 무력화(구 .split(',')[0] 동작)");
});

test("clientIpFromXff: 단일 홉·공백·빈 값", () => {
  assert.equal(clientIpFromXff("203.0.113.7"), "203.0.113.7"); // 플랫폼이 전면 교체하는 경우
  assert.equal(clientIpFromXff("  203.0.113.7  "), "203.0.113.7");
  assert.equal(clientIpFromXff(""), "unknown");
  assert.equal(clientIpFromXff(null), "unknown");
  assert.equal(clientIpFromXff(undefined), "unknown");
  assert.equal(clientIpFromXff(" , , "), "unknown", "쉼표만 있는 값도 unknown");
});

test("clientIpFromXff: 길이 상한 64 — tts_usage.bucket이 PK라 무한 문자열은 테이블을 팽창시킨다", () => {
  const huge = "a".repeat(500);
  assert.equal(clientIpFromXff(huge).length, 64);
});

test("clientIpFromXff: IPv6도 키로 그대로 통과(유일성만 중요)", () => {
  assert.equal(clientIpFromXff("2001:db8::1"), "2001:db8::1");
});
