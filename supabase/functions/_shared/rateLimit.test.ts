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
  actorFromAuthHeader,
  IMAGE_LIMITS_DEFAULT,
  CHARACTER_IMAGE_LIMITS_DEFAULT,
} from "./rateLimit.ts";
import { ipWindowKey } from "./tts/rateLimit.ts";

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

const req = (ip?: string, auth?: string) => {
  const headers: Record<string, string> = {};
  if (ip) headers["x-forwarded-for"] = ip;
  if (auth) headers["Authorization"] = auth;
  return new Request("https://x.test/f", { method: "POST", headers });
};

/** 서명 없는 가짜 JWT — 가드는 payload만 읽으므로 테스트에 충분하다(Node·Deno 공용 인코딩). */
function jwt(payload: Record<string, unknown>): string {
  const b64 = (o: unknown) => {
    const bytes = new TextEncoder().encode(JSON.stringify(o));
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64(payload)}.sig`;
}

const UID = "11111111-2222-3333-4444-555555555555";
const userJwt = (sub = UID) => `Bearer ${jwt({ role: "authenticated", sub })}`;
/** Supabase publishable(anon) 키 JWT — role이 anon이고 sub가 없다. */
const anonKeyJwt = () => `Bearer ${jwt({ iss: "supabase", ref: "proj", role: "anon" })}`;

test("clientIp: 프록시 체인의 첫 홉, 없으면 unknown", () => {
  // [2026-07-30 실측 정정] 2026-07-28에 마지막 홉으로 바꿨다가 되돌렸다 —
  // 프로덕션에서 마지막 홉이 회전하는 플랫폼 프록시(99.82.168.x)라 IP 축이 전면 무효였다.
  assert.equal(clientIp(req("1.2.3.4, 5.6.7.8")), "1.2.3.4");
  assert.equal(clientIp(req()), "unknown");
});

test("clientIp: 같은 클라이언트의 연속 요청은 뒤 홉이 달라도 같은 버킷 — 유료 API 7개 공용 가드의 핵심 성질", () => {
  assert.equal(clientIp(req("203.0.113.7, 99.82.168.52")), clientIp(req("203.0.113.7, 99.82.168.77")));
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

test("subject도 계정도 없으면 per-IP 일일 버킷 — 공용 상수를 쓰면 한 명이 전체를 막는다", async () => {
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

test("캐릭터 예산이 페이지 예산보다 좁다 — 권당 요청이 3~10건으로 21장짜리 페이지보다 적다", () => {
  /**
   * 🔴 [2026-09-03 · ADR-0053] **`ip` 비교를 뺐다. 지운 게 아니라 좁혔다.**
   *
   * 옛 계약은 `char.ip < page.ip`도 함께 봤다. 그때는 **두 한도가 같은 축**(계정)에 걸려
   * 있어서 비교가 성립했다. ADR-0053이 로그인 벽을 Q3 페이월 안으로 옮기면서 그 전제가
   * 한쪽만 깨진다:
   *   - `img-char`는 **무료 구간**에서 불린다 → 무세션 → 축2·축3이 **IP**로 떨어진다
   *   - `generate-images`(페이지)는 **결제 뒤**라 언제나 세션이 있다 → **계정 축** 그대로
   * 즉 `char.ip`는 「CGNAT 공유 IP 하나」에, `page.ip`는 「계정 하나」에 걸린다 —
   * 서로 다른 것을 재는 두 수를 비교하는 셈이라, 그 대소는 아무것도 보장하지 않는다.
   * (`char.ip`를 낮게 유지하려다 CGNAT 뒤 가족을 막은 것이 2026-07-30 실사고다.)
   *
   * **`global`은 남긴다.** 그 축은 양쪽 다 「하루 전체」이고 인증과 무관해서 여전히 같은 것을
   * 재고, 이 계약이 원래 지키려던 것 — «캐릭터 생성이 페이지 생성보다 지갑을 덜 연다» — 을
   * 실제로 지키는 축도 그쪽이다. IP 축을 연 대가로 global이 **유일한 적대적 방어선**이 된 지금은
   * 오히려 더 중요해졌다.
   *
   * 축별 값의 근거·전제 잠금 = `imgCharLimits.test.ts`.
   */
  assert.ok(CHARACTER_IMAGE_LIMITS_DEFAULT.global < IMAGE_LIMITS_DEFAULT.global);
});

// ─────────────────────────────────────────────────────────────────────────────
// 계정(actor) 축 — 2026-07-31. IP 축은 CGNAT(한국 모바일)에서 무고한 사용자를 막는다.
// ─────────────────────────────────────────────────────────────────────────────

test("actorFromAuthHeader: role=authenticated + UUID sub만 계정으로 인정", () => {
  assert.equal(actorFromAuthHeader(userJwt()), UID);
  assert.equal(actorFromAuthHeader(jwt({ role: "authenticated", sub: UID })), UID, "Bearer 접두사 없어도 인정");
  // 익명 로그인 사용자도 role은 authenticated다 — 자기 축을 가져야 한다.
  assert.equal(
    actorFromAuthHeader(`Bearer ${jwt({ role: "authenticated", sub: UID, is_anonymous: true })}`),
    UID,
  );
});

test("🔒 actorFromAuthHeader: anon 키·비JWT·형식오류는 전부 null → IP 축 폴백", () => {
  // 이게 뚫리면 전 방문자가 버킷 하나를 공유해 IP 축보다 나빠진다(프런트 상당수가 anon 키를 싣는다).
  assert.equal(actorFromAuthHeader(anonKeyJwt()), null, "role=anon은 계정이 아니다");
  assert.equal(actorFromAuthHeader(`Bearer ${jwt({ role: "service_role" })}`), null);
  assert.equal(actorFromAuthHeader(`Bearer ${jwt({ role: "authenticated", sub: "not-a-uuid" })}`), null);
  assert.equal(actorFromAuthHeader(`Bearer ${jwt({ role: "authenticated" })}`), null, "sub 없음");
  assert.equal(actorFromAuthHeader("Bearer sb_publishable_abc123"), null, "신형 키는 JWT가 아니다");
  assert.equal(actorFromAuthHeader("Bearer a.b.c"), null, "payload 디코드 실패");
  assert.equal(actorFromAuthHeader(null), null);
  assert.equal(actorFromAuthHeader(""), null);
  assert.equal(actorFromAuthHeader(`Bearer ${"x".repeat(5000)}`), null, "거대 헤더는 파싱 전에 거른다");
});

test("actorFromAuthHeader: payload에 한글(user_metadata)이 있어도 파싱된다", () => {
  // atob 결과를 그대로 JSON.parse하면 UTF-8이 깨져 계정 축이 통째로 죽는다.
  const t = `Bearer ${jwt({ role: "authenticated", sub: UID, user_metadata: { name: "이준서" } })}`;
  assert.equal(actorFromAuthHeader(t), UID);
});

test("계정이 있으면 2번째 축이 IP가 아니라 계정 10분 창", async () => {
  const f = fakeRpc({ g: 1, i: 1, s: 1 });
  await enforceRateLimit(f.client, req("9.9.9.9", userJwt()), "img-char", CHARACTER_IMAGE_LIMITS_DEFAULT);
  assert.match(f.seen[0].p_ip, new RegExp(`^usr:img-char:${UID}:\\d{12}$`));
  assert.ok(!f.seen[0].p_ip.includes("9.9.9.9"), "IP가 키에 남으면 CGNAT 문제가 그대로다");
});

test("계정이 있고 subject가 없으면 3번째 축이 계정 일일 버킷", async () => {
  const f = fakeRpc({ g: 1, i: 1, s: 1 });
  await enforceRateLimit(f.client, req("9.9.9.9", userJwt()), "img-char", CHARACTER_IMAGE_LIMITS_DEFAULT);
  assert.match(f.seen[0].p_story, new RegExp(`^usrday:img-char:${UID}:\\d{4}-\\d{2}-\\d{2}$`));
});

test("🔴 CGNAT 회귀 가드: 같은 IP·다른 계정은 어떤 버킷도 공유하지 않는다", () => {
  // 실측 사고(2026-07-30): ipday:img-char:<IP> 카운트 32 → 한도 20 초과로 429.
  // 한국 모바일은 CGNAT라 수백 명이 IP 하나를 공유한다 — 남의 사용량이 무고한 사용자를 막았다.
  const A = "aaaaaaaa-1111-2222-3333-444444444444";
  const B = "bbbbbbbb-1111-2222-3333-444444444444";
  return Promise.all([fakeRpc({ g: 1, i: 1, s: 1 }), fakeRpc({ g: 1, i: 1, s: 1 })].map(async (f, i) => {
    await enforceRateLimit(
      f.client, req("203.0.113.9", userJwt(i === 0 ? A : B)), "img-char", CHARACTER_IMAGE_LIMITS_DEFAULT);
    return f.seen[0];
  })).then(([a, b]) => {
    assert.notEqual(a.p_ip, b.p_ip);
    assert.notEqual(a.p_story, b.p_story);
    assert.equal(a.p_global, b.p_global, "전역 축은 공유가 맞다(비용 백스톱)");
  });
});

test("subject가 있으면 계정보다 subject가 3번째 축을 이긴다 — 스토리당 상한 유지", async () => {
  const f = fakeRpc({ g: 1, i: 1, s: 1 });
  await enforceRateLimit(f.client, req("1.2.3.4", userJwt()), "img", IMAGE_LIMITS_DEFAULT, "story-abc");
  assert.equal(f.seen[0].p_story, "subj:img:story-abc");
});

test("계정 요청도 세 버킷 키가 서로 다르다 — 같으면 RPC가 이중 계상한다", async () => {
  const f = fakeRpc({ g: 1, i: 1, s: 1 });
  await enforceRateLimit(f.client, req("1.2.3.4", userJwt()), "img-char", CHARACTER_IMAGE_LIMITS_DEFAULT);
  const { p_global, p_ip, p_story } = f.seen[0];
  assert.equal(new Set([p_global, p_ip, p_story]).size, 3);
});

test("계정 10분 창 경계가 IP 10분 창 경계와 같다 — 드리프트 가드", async () => {
  const f = fakeRpc({ g: 1, i: 1, s: 1 });
  await enforceRateLimit(f.client, req("1.2.3.4", userJwt()), "img", IMAGE_LIMITS_DEFAULT);
  const stamp = f.seen[0].p_ip.split(":").pop();
  assert.equal(stamp, ipWindowKey("1.2.3.4", new Date(), "img").split(":").pop());
});

// ═══ [성공 축 2026-08-02] subject 예산이 시도가 아니라 성공을 세는가 ═══
//
// 배경(실장애 2026-08-02 새벽): Gemini 선불 크레딧 소진 → 전 호출 429. 그때 enforceRateLimit이
// 호출 **앞**에서 subject 버킷을 올려서, 장애 중 재시도가 쌓인 책은 크레딧 복구 후에도
// 영구 429였다(subj 버킷 만료 없음). 아래는 그 재발을 막는 계약이다.

import { enforceRateLimitSuccessAxis } from "./rateLimit.ts";

/** rpc + tts_usage select를 둘 다 흉내내는 가짜 클라이언트. */
function fakeSuccessClient(cfg: {
  rpcCounts: { g: number; i: number; s: number };
  successCount: number | null;          // subj 버킷 현재값 (null = 행 없음)
  selectError?: string;
}) {
  const rpcSeen: Args[] = [];
  const selectSeen: string[] = [];
  return {
    rpcSeen,
    selectSeen,
    client: {
      rpc(_name: string, args: Args) {
        rpcSeen.push(args);
        return Promise.resolve({
          data: [{ global_count: cfg.rpcCounts.g, ip_count: cfg.rpcCounts.i, story_count: cfg.rpcCounts.s }],
          error: null,
        });
      },
      from(_table: string) {
        return {
          select(_cols: string) {
            return {
              eq(_col: string, bucket: string) {
                selectSeen.push(bucket);
                return {
                  maybeSingle() {
                    if (cfg.selectError) return Promise.resolve({ data: null, error: { message: cfg.selectError } });
                    return Promise.resolve({
                      data: cfg.successCount === null ? null : { count: cfg.successCount },
                      error: null,
                    });
                  },
                };
              },
            };
          },
        };
      },
    },
  };
}

const REQ = new Request("https://x.test", { headers: { "x-forwarded-for": "1.2.3.4" } });
const LIM = { global: 3000, ip: 90, story: 60 };

test("[성공축] 진입 RPC는 subject를 att: 버킷으로 센다 — subj:는 건드리지 않는다", async () => {
  const f = fakeSuccessClient({ rpcCounts: { g: 1, i: 1, s: 1 }, successCount: 0 });
  await enforceRateLimitSuccessAxis(f.client as never, REQ, "img", LIM, "S1");
  assert.equal(f.rpcSeen.length, 1);
  assert.equal(f.rpcSeen[0].p_story, "att:img:S1", "시도는 att: 버킷으로 가야 한다");
  assert.ok(!Object.values(f.rpcSeen[0]).includes("subj:img:S1"), "진입에서 subj:를 증가시키면 시도를 세는 옛 결함이다");
});

test("[성공축·핵심] 시도가 아무리 쌓여도 성공이 한도 미만이면 통과 — 장애 재시도가 책을 죽이지 않는다", async () => {
  // 옛 코드라면 story_count(시도)=500에서 429. 새 계약: subj(성공)=3 < 60 → 통과.
  const f = fakeSuccessClient({ rpcCounts: { g: 10, i: 5, s: 500 }, successCount: 3 });
  const r = await enforceRateLimitSuccessAxis(f.client as never, REQ, "img", LIM, "S1");
  assert.equal(r.blocked, null, "성공 3장짜리 책이 시도 수 때문에 막혔다 — 영구 429 결함 재발");
});

test("[성공축] 성공이 한도에 닿으면 429 — 권당 청구 상한은 그대로다", async () => {
  const f = fakeSuccessClient({ rpcCounts: { g: 10, i: 5, s: 500 }, successCount: 60 });
  const r = await enforceRateLimitSuccessAxis(f.client as never, REQ, "img", LIM, "S1");
  assert.equal(r.blocked?.status, 429);
});

test("[성공축] subj 행이 아직 없으면(첫 이미지) 0으로 취급하고 통과", async () => {
  const f = fakeSuccessClient({ rpcCounts: { g: 1, i: 1, s: 1 }, successCount: null });
  const r = await enforceRateLimitSuccessAxis(f.client as never, REQ, "img", LIM, "S1");
  assert.equal(r.blocked, null);
});

test("[성공축] 성공 버킷 조회 실패는 fail-closed(503) — 못 세는 상태로 과금하지 않는다", async () => {
  const f = fakeSuccessClient({ rpcCounts: { g: 1, i: 1, s: 1 }, successCount: 0, selectError: "boom" });
  const r = await enforceRateLimitSuccessAxis(f.client as never, REQ, "img", LIM, "S1");
  assert.equal(r.blocked?.status, 503);
});

test("[성공축] global·ip 축은 여전히 시도 기준으로 막는다 — DoS·지갑 백스톱 불변", async () => {
  // isRateLimited는 post-increment `>` 계약 — 3000번째는 통과, 3001번째부터 차단(현행과 동일).
  const f = fakeSuccessClient({ rpcCounts: { g: 3001, i: 5, s: 1 }, successCount: 0 });
  const r = await enforceRateLimitSuccessAxis(f.client as never, REQ, "img", LIM, "S1");
  assert.equal(r.blocked?.status, 429, "global 시도 한도가 풀리면 장애 중 재시도 폭주가 지갑을 태운다");
});

test("[성공축] recordSuccess가 subj: 버킷을 올린다 — 서로 다른 3키(RPC 계약)", async () => {
  const f = fakeSuccessClient({ rpcCounts: { g: 1, i: 1, s: 1 }, successCount: 0 });
  const r = await enforceRateLimitSuccessAxis(f.client as never, REQ, "img", LIM, "S1");
  await r.recordSuccess();
  assert.equal(f.rpcSeen.length, 2, "성공 기록 RPC가 안 나갔다");
  const args = f.rpcSeen[1];
  assert.equal(args.p_story, "subj:img:S1", "성공은 subj: 버킷으로 가야 한다(운영 SQL·메모리가 이 키를 본다)");
  assert.equal(new Set(Object.values(args)).size, 3, "같은 키를 두 슬롯에 넣으면 이중 증가한다(RPC 계약)");
});

test("[성공축] recordSuccess는 던지지 않는다 — 생성은 이미 성공했다, 카운트 실패로 응답을 죽이지 않는다", async () => {
  const f = fakeSuccessClient({ rpcCounts: { g: 1, i: 1, s: 1 }, successCount: 0 });
  const r = await enforceRateLimitSuccessAxis(f.client as never, REQ, "img", LIM, "S1");
  (f.client as { rpc: unknown }).rpc = () => Promise.reject(new Error("down"));
  await assert.doesNotReject(() => r.recordSuccess());
});

test("[성공축] subject가 없으면 현행과 동일 동작 + recordSuccess는 no-op", async () => {
  const f = fakeSuccessClient({ rpcCounts: { g: 1, i: 1, s: 1 }, successCount: 0 });
  const r = await enforceRateLimitSuccessAxis(f.client as never, REQ, "img", LIM, undefined);
  assert.equal(r.blocked, null);
  assert.equal(f.selectSeen.length, 0, "subject 없으면 성공 버킷 조회 자체가 없어야 한다");
  assert.match(f.rpcSeen[0].p_story, /^(usrday|ipday):/, "subject 없으면 3축은 현행(계정/IP 일일)이다");
  await r.recordSuccess();
  assert.equal(f.rpcSeen.length, 1, "subject 없으면 성공 기록도 없다(일일 키는 자연 만료)");
});

test("[성공축·배선] generate-images가 성공 축 가드를 쓰고 성공 지점에서 기록한다", async () => {
  const src = await import("node:fs").then((fs) =>
    fs.readFileSync(new URL("../generate-images/index.ts", import.meta.url), "utf8"),
  );
  assert.ok(src.includes("guardPaidCallSuccessAxis("), "generate-images가 성공 축 가드로 이관되지 않았다");
  const successBump = src.indexOf('bumpFunnel("image_generated")');
  const record = src.indexOf(".recordSuccess()");
  assert.ok(successBump > 0 && record > 0, "성공 지점(image_generated) 또는 recordSuccess 호출이 없다");
  assert.ok(Math.abs(record - successBump) < 600, "recordSuccess는 성공 계측과 같은 지점(생성 성공 직후)에 있어야 한다");
});
