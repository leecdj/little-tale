/**
 * rateLimit.test.ts — 유료 API 공용 비용 가드(IO 래퍼) 검증.
 * RPC는 가짜 객체로 대체해 순수하게 돌린다(node:test 가능).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  enforceRateLimit,
  limitsFromEnv,
  clientIp,
  IMAGE_LIMITS_DEFAULT,
  CHARACTER_IMAGE_LIMITS_DEFAULT,
} from "./rateLimit.ts";

type Args = Record<string, string>;

/** 호출 인자를 기록하고 지정한 카운트를 돌려주는 가짜 RPC. */
function fakeRpc(counts: { g: number; i: number; s: number }, opts?: { error?: string; noRow?: boolean }) {
  const seen: Args[] = [];
  return {
    seen,
    client: {
      rpc(_name: string, args: Args) {
        seen.push(args);
        if (opts?.error) return Promise.resolve({ data: null, error: { message: opts.error } });
        if (opts?.noRow) return Promise.resolve({ data: [], error: null });
        return Promise.resolve({
          data: [{ global_count: counts.g, ip_count: counts.i, story_count: counts.s }],
          error: null,
        });
      },
    },
  };
}

const req = (ip?: string) =>
  new Request("https://x.test/f", {
    method: "POST",
    headers: ip ? { "x-forwarded-for": ip } : {},
  });

test("clientIp: 프록시 체인의 마지막 홉, 없으면 unknown", () => {
  // [보안 2026-07-28 P1-4] 구 동작은 첫 항목("1.2.3.4")이었다. 그건 요청자가 자유롭게 채우는
  // 값이라 매 요청 랜덤 XFF로 IP 축을 무력화할 수 있었다. 마지막 홉 = 프록시가 붙인 실제 IP.
  assert.equal(clientIp(req("1.2.3.4, 5.6.7.8")), "5.6.7.8");
  assert.equal(clientIp(req()), "unknown");
});

test("clientIp: 앞 홉을 위조해도 같은 실제 IP면 같은 버킷 — 유료 API 7개 공용 가드의 핵심 성질", () => {
  assert.equal(clientIp(req("9.9.9.9, 203.0.113.7")), clientIp(req("1.1.1.1, 203.0.113.7")));
});

test("한도 이하면 통과(null)", async () => {
  const f = fakeRpc({ g: 1, i: 1, s: 1 });
  const r = await enforceRateLimit(f.client, req("1.2.3.4"), "img", IMAGE_LIMITS_DEFAULT, "story-1");
  assert.equal(r, null);
});

test("어느 한 축이라도 초과하면 429", async () => {
  for (const c of [
    { g: 99999, i: 1, s: 1 },
    { g: 1, i: 99999, s: 1 },
    { g: 1, i: 1, s: 99999 },
  ]) {
    const f = fakeRpc(c);
    const r = await enforceRateLimit(f.client, req("1.2.3.4"), "img", IMAGE_LIMITS_DEFAULT, "s");
    assert.ok(r, "차단 Response가 없다");
    assert.equal(r!.status, 429);
  }
});

test("🔒 fail-closed: RPC 오류·무응답·throw는 전부 503(통과 금지)", async () => {
  const err = await enforceRateLimit(
    fakeRpc({ g: 0, i: 0, s: 0 }, { error: "boom" }).client, req("1.1.1.1"), "img", IMAGE_LIMITS_DEFAULT);
  assert.equal(err!.status, 503);

  const noRow = await enforceRateLimit(
    fakeRpc({ g: 0, i: 0, s: 0 }, { noRow: true }).client, req("1.1.1.1"), "img", IMAGE_LIMITS_DEFAULT);
  assert.equal(noRow!.status, 503);

  const thrower = { rpc: () => Promise.reject(new Error("network")) };
  const threw = await enforceRateLimit(thrower, req("1.1.1.1"), "img", IMAGE_LIMITS_DEFAULT);
  assert.equal(threw!.status, 503);
});

test("subject가 있으면 3번째 축이 subject 버킷", async () => {
  const f = fakeRpc({ g: 1, i: 1, s: 1 });
  await enforceRateLimit(f.client, req("1.2.3.4"), "img", IMAGE_LIMITS_DEFAULT, "story-abc");
  assert.equal(f.seen[0].p_story, "subj:img:story-abc");
});

test("subject가 없으면 per-IP 일일 버킷 — 공용 상수를 쓰면 한 명이 전체를 막는다", async () => {
  const f = fakeRpc({ g: 1, i: 1, s: 1 });
  await enforceRateLimit(f.client, req("9.9.9.9"), "img-char", CHARACTER_IMAGE_LIMITS_DEFAULT);
  assert.match(f.seen[0].p_story, /^ipday:img-char:9\.9\.9\.9:\d{4}-\d{2}-\d{2}$/);

  // 빈 문자열·공백도 subject 없음으로 취급
  const f2 = fakeRpc({ g: 1, i: 1, s: 1 });
  await enforceRateLimit(f2.client, req("9.9.9.9"), "img", IMAGE_LIMITS_DEFAULT, "   ");
  assert.match(f2.seen[0].p_story, /^ipday:img:/);
});

test("scope가 다르면 버킷이 겹치지 않는다 — 한쪽 트래픽이 다른 쪽 예산을 못 먹는다", async () => {
  const a = fakeRpc({ g: 1, i: 1, s: 1 });
  const b = fakeRpc({ g: 1, i: 1, s: 1 });
  await enforceRateLimit(a.client, req("1.2.3.4"), "img", IMAGE_LIMITS_DEFAULT, "s1");
  await enforceRateLimit(b.client, req("1.2.3.4"), "img-char", CHARACTER_IMAGE_LIMITS_DEFAULT, "s1");
  const A = a.seen[0], B = b.seen[0];
  assert.notEqual(A.p_global, B.p_global);
  assert.notEqual(A.p_ip, B.p_ip);
  assert.notEqual(A.p_story, B.p_story);
});

test("한 호출 안의 세 버킷 키는 서로 다르다 — 같으면 RPC가 이중 계상한다", async () => {
  const f = fakeRpc({ g: 1, i: 1, s: 1 });
  await enforceRateLimit(f.client, req("1.2.3.4"), "img", IMAGE_LIMITS_DEFAULT, "s1");
  const { p_global, p_ip, p_story } = f.seen[0];
  assert.equal(new Set([p_global, p_ip, p_story]).size, 3);
});

test("limitsFromEnv: prefix별 override, 0·음수·비수치는 기본값 복귀", () => {
  const d = limitsFromEnv(() => undefined, "IMG_RL", IMAGE_LIMITS_DEFAULT);
  assert.deepEqual(d, IMAGE_LIMITS_DEFAULT);

  const env: Record<string, string> = { IMG_RL_IP_WINDOW_MAX: "7", IMG_RL_GLOBAL_DAILY_MAX: "0" };
  const o = limitsFromEnv((k) => env[k], "IMG_RL", IMAGE_LIMITS_DEFAULT);
  assert.equal(o.ip, 7);
  assert.equal(o.global, IMAGE_LIMITS_DEFAULT.global, "0은 기본값으로 되돌아야 한다(서비스 정지 방지)");
});

test("캐릭터 한도가 페이지 한도보다 좁다 — 요청 1건 = 이미지 3장 + Vision 3콜", () => {
  assert.ok(CHARACTER_IMAGE_LIMITS_DEFAULT.ip < IMAGE_LIMITS_DEFAULT.ip);
  assert.ok(CHARACTER_IMAGE_LIMITS_DEFAULT.global < IMAGE_LIMITS_DEFAULT.global);
});
