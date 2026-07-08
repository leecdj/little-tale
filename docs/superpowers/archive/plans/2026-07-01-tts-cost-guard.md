# TTS 비용 가드 (3겹) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `generate-tts`의 `kind:"question"` 경로에 3겹 비용 가드(전역 일일 예산 + per-IP 윈도우 + per-storyId cap)를 붙여, 공개 엔드포인트 남용으로 인한 Google TTS 비용 폭주를 막는다.

**Architecture:** 순수 헬퍼(`rateLimit.ts`)가 버킷 키 생성 + 한도 판정을 담당(node 테스트). 신규 테이블 `tts_usage` + 원자적 increment RPC(`increment_tts_counters`)가 동시성-안전 카운터. `generate-tts`는 질문 경로의 **캐시 미스 시에만** RPC를 호출해 카운트를 받고, 한도 초과면 429로 graceful 차단(합성 안 함). 책(page/Typecast) 경로·verify_jwt는 무변경.

**Tech Stack:** Supabase Edge Functions (Deno) · Postgres (table + plpgsql RPC + RLS) · node:test(순수 로직).

## Global Constraints

- **질문 경로 한정**: 가드는 `kind:"question"`에만. `kind:"page"`(Typecast 책읽기, 라이브 V1) 경로는 **무변경** — 한 줄도 건드리지 않는다.
- **캐시 우선**: 캐시 히트는 가드를 거치지 않는다(합성 0 = 비용 0). RPC는 캐시 미스 후에만 호출.
- **fail-open**: RPC 호출 자체가 실패(DB 장애)하면 합성을 **막지 않고 통과** + `console.warn`. 가용성 우선.
- **한도(env, 기본값)**: `TTS_Q_GLOBAL_DAILY_MAX`=20000, `TTS_Q_IP_WINDOW_MAX`=60(10분 버킷), `TTS_Q_STORY_MAX`=40. 미설정 시 기본값. 카운트는 **post-increment** 비교(`count > limit` → 차단; 즉 limit번째까지 허용).
- **verify_jwt 변경 없음**(공개 anon 키라 무력 — 스킵).
- **차단 응답**: `errorResponse("TTS_RATE_LIMITED", 429)`. 프론트(`useQuestionAudio`)는 이미 `!res.ok` 시 조용히 무시 → 프론트 변경 0.
- **테스트 러너**: `npm test`(= `node --test`). vitest 금지. 순수 로직만 유닛 테스트; SQL/엣지는 배포 후 curl 검증(Deno·DB 의존이라 node 테스트 불가 — 정당한 예외).
- **브랜치 격리**: `feat/tts-cost-guard`. main 직접 커밋 금지. Edge/DB 배포는 사용자(안내만).

---

### Task 1: rateLimit 순수 헬퍼 (버킷 키 + 한도 판정)

**Files:**
- Create: `supabase/functions/_shared/tts/rateLimit.ts`
- Test: `supabase/functions/_shared/tts/rateLimit.test.ts`

**Interfaces:**
- Produces:
  - `globalDayKey(d: Date): string` → `global:YYYY-MM-DD`(UTC).
  - `ipWindowKey(ip: string, d: Date): string` → `ip:${ip}:${YYYYMMDDHHmm}`(분을 10분 단위로 내림).
  - `storyKey(storyId: string): string` → `story:${storyId}`.
  - `type Counts = { global: number; ip: number; story: number }`
  - `type Limits = { global: number; ip: number; story: number }`
  - `isRateLimited(c: Counts, l: Limits): boolean` — 어느 한 차원이라도 `count > limit`이면 true.
  - `resolveLimits(get: (k: string) => string | undefined): Limits` — env getter로 한도 해석(기본 20000/60/40).

- [ ] **Step 1: 실패 테스트 작성**

`supabase/functions/_shared/tts/rateLimit.test.ts`:

```ts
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
  assert.deepEqual(resolveLimits(() => undefined), { global: 20000, ip: 60, story: 40 });
  const get = (k: string) => ({ TTS_Q_GLOBAL_DAILY_MAX: "5", TTS_Q_IP_WINDOW_MAX: "2", TTS_Q_STORY_MAX: "3" } as Record<string, string>)[k];
  assert.deepEqual(resolveLimits(get), { global: 5, ip: 2, story: 3 });
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test supabase/functions/_shared/tts/rateLimit.test.ts`
Expected: FAIL — 모듈/함수 미정의.

- [ ] **Step 3: 구현**

`supabase/functions/_shared/tts/rateLimit.ts`:

```ts
// 질문 읽어주기(kind:question) 비용 가드 — 순수 로직(버킷 키 + 한도 판정).
// 카운터 저장/증가는 DB RPC(increment_tts_counters)가 담당; 여기선 키 생성과 판정만.
export interface Counts { global: number; ip: number; story: number }
export interface Limits { global: number; ip: number; story: number }

function pad(n: number): string { return String(n).padStart(2, "0"); }

/** 전역 일일 버킷 — global:YYYY-MM-DD (UTC). */
export function globalDayKey(d: Date): string {
  return `global:${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** per-IP 10분 버킷 — ip:<ip>:YYYYMMDDHHmm (분을 10분 단위로 내림, UTC). */
export function ipWindowKey(ip: string, d: Date): string {
  const min10 = Math.floor(d.getUTCMinutes() / 10) * 10;
  const stamp = `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(min10)}`;
  return `ip:${ip}:${stamp}`;
}

/** per-story 누적 버킷. */
export function storyKey(storyId: string): string {
  return `story:${storyId}`;
}

/** post-increment 카운트가 어느 한 차원이라도 한도를 초과하면 true. */
export function isRateLimited(c: Counts, l: Limits): boolean {
  return c.global > l.global || c.ip > l.ip || c.story > l.story;
}

/** env getter로 한도 해석(기본 20000/60/40). */
export function resolveLimits(get: (k: string) => string | undefined): Limits {
  const num = (k: string, dflt: number) => {
    const v = Number(get(k));
    return Number.isFinite(v) && v > 0 ? v : dflt;
  };
  return {
    global: num("TTS_Q_GLOBAL_DAILY_MAX", 20000),
    ip: num("TTS_Q_IP_WINDOW_MAX", 60),
    story: num("TTS_Q_STORY_MAX", 40),
  };
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test supabase/functions/_shared/tts/rateLimit.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: 전체 스위트 + 커밋**

Run: `npm test` → 기존 전부 + 신규 통과 확인.
```bash
git add supabase/functions/_shared/tts/rateLimit.ts supabase/functions/_shared/tts/rateLimit.test.ts
git commit -m "feat(tts): 비용 가드 순수 헬퍼(버킷 키 + 한도 판정)"
```

---

### Task 2: 마이그레이션 — tts_usage 테이블 + 원자적 increment RPC

**Files:**
- Create: `supabase/migrations/20260701000000_create_tts_usage.sql`

**Interfaces:**
- Produces:
  - 테이블 `public.tts_usage(bucket text primary key, count int not null default 0, created_at timestamptz not null default now())`, RLS enabled + 정책 없음(= service_role만 접근).
  - RPC `public.increment_tts_counters(p_global text, p_ip text, p_story text) returns table(global_count int, ip_count int, story_count int)` — 세 버킷을 원자적으로 +1, 증가 후 카운트 반환(첫 호출=1).

> SQL/DB 의존이라 node 유닛테스트 불가 — 정당한 예외. 검증 = SQL 자체 점검 + 배포 후 RPC curl(Task 3 Step 5). 로컬 DB 가능 시 `supabase db reset`로 적용 확인.

- [ ] **Step 1: 마이그레이션 작성**

`supabase/migrations/20260701000000_create_tts_usage.sql`:

```sql
-- =============================================================================
-- TTS 비용 가드 — 질문 읽어주기(kind:question) 호출 카운터 (3겹 가드)
-- =============================================================================
-- bucket 예: global:2026-07-01 / ip:1.2.3.4:202607011230 / story:<storyId>
-- 엣지(service_role)만 increment_tts_counters RPC로 증가. 클라이언트 직접 접근 차단(RLS, 정책 없음).
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.tts_usage (
  bucket     TEXT PRIMARY KEY,
  count      INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.tts_usage ENABLE ROW LEVEL SECURITY;
-- 정책 없음 → anon/authenticated 직접 접근 0. service_role(RLS 우회)만 RPC 통해 사용.

-- 세 버킷을 원자적으로 +1 후 카운트 반환. 첫 호출은 1(insert count=1), 이후 conflict 시 +1.
CREATE OR REPLACE FUNCTION public.increment_tts_counters(
  p_global TEXT, p_ip TEXT, p_story TEXT
) RETURNS TABLE(global_count INT, ip_count INT, story_count INT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE g INT; i INT; s INT;
BEGIN
  INSERT INTO public.tts_usage(bucket, count) VALUES (p_global, 1)
    ON CONFLICT (bucket) DO UPDATE SET count = public.tts_usage.count + 1
    RETURNING count INTO g;
  INSERT INTO public.tts_usage(bucket, count) VALUES (p_ip, 1)
    ON CONFLICT (bucket) DO UPDATE SET count = public.tts_usage.count + 1
    RETURNING count INTO i;
  INSERT INTO public.tts_usage(bucket, count) VALUES (p_story, 1)
    ON CONFLICT (bucket) DO UPDATE SET count = public.tts_usage.count + 1
    RETURNING count INTO s;
  RETURN QUERY SELECT g, i, s;
END;
$$;

-- 클라이언트 롤에는 실행권 회수, service_role만 실행.
REVOKE ALL ON FUNCTION public.increment_tts_counters(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_tts_counters(TEXT, TEXT, TEXT) TO service_role;

-- 스테일 행 정리(선택): pg_cron 가능 시 일일 삭제. 행은 작아(텍스트+int) 누적돼도 무해.
-- 미사용 시 운영에서 주기적으로: DELETE FROM public.tts_usage WHERE created_at < now() - INTERVAL '2 days';
```

- [ ] **Step 2: SQL 자체 점검**

다음을 눈으로 확인(체크):
- `count=1`로 insert → 첫 호출 1 반환(0 아님).
- `ON CONFLICT ... count = public.tts_usage.count + 1` — 테이블명 정규화로 모호성 없음.
- RLS enabled + 정책 없음 → 클라이언트 차단.
- `REVOKE`/`GRANT`로 service_role만 실행.

- [ ] **Step 3: 커밋**

```bash
git add supabase/migrations/20260701000000_create_tts_usage.sql
git commit -m "feat(tts): tts_usage 테이블 + increment_tts_counters RPC (비용 가드)"
```

(배포는 Task 3 후 사용자: `supabase db push`.)

---

### Task 3: generate-tts 질문 경로에 가드 배선

**Files:**
- Modify: `supabase/functions/generate-tts/index.ts`

**Interfaces:**
- Consumes: Task1 `globalDayKey`/`ipWindowKey`/`storyKey`/`isRateLimited`/`resolveLimits`, Task2 RPC `increment_tts_counters`.
- 동작: 질문 경로의 **캐시 미스 직후·`synthesizeQuestion` 직전**에 RPC 호출 → 한도 초과면 429, 통과면 기존 합성 진행. 캐시 히트·page 경로 무변경.

> Deno 엣지라 node 유닛테스트 없음 — 배포 후 curl 검증(Step 5).

- [ ] **Step 1: import 추가**

`supabase/functions/generate-tts/index.ts` 상단 import 블록에 추가:

```ts
import { globalDayKey, ipWindowKey, storyKey, isRateLimited, resolveLimits } from "../_shared/tts/rateLimit.ts";
```

- [ ] **Step 2: 가드 삽입**

질문 분기 안에서, 캐시 히트 `return` 블록 **다음**, `let qBytes` **앞**에 삽입(현재 코드 기준 — 캐시 미스 경로에만):

```ts
      // ── 비용 가드(캐시 미스 시에만 = 실제 합성 직전). 캐시 히트는 위에서 이미 반환됨(비용 0). ──
      try {
        const now = new Date();
        const ip = (req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim() || "unknown";
        const { data: counts, error: rlErr } = await supabase.rpc("increment_tts_counters", {
          p_global: globalDayKey(now),
          p_ip: ipWindowKey(ip, now),
          p_story: storyKey(storyId),
        });
        if (rlErr) {
          console.warn("[generate-tts] rate-limit RPC failed, fail-open:", rlErr.message);
        } else {
          const row = Array.isArray(counts) ? counts[0] : counts;
          const limits = resolveLimits((k) => Deno.env.get(k));
          if (row && isRateLimited(
            { global: row.global_count, ip: row.ip_count, story: row.story_count },
            limits,
          )) {
            console.warn(`[generate-tts] rate limited story=${storyId} ip=${ip} counts=`, row);
            return errorResponse("TTS_RATE_LIMITED", 429);
          }
        }
      } catch (e) {
        console.warn("[generate-tts] rate-limit check threw, fail-open:", e instanceof Error ? e.message : e);
      }

      let qBytes: Uint8Array;
```

(기존 `let qBytes: Uint8Array;` 줄은 위 블록 끝의 것으로 합쳐진다 — 중복 선언 금지. 즉 기존 `let qBytes: Uint8Array;`를 위 블록의 마지막 줄로 대체.)

- [ ] **Step 3: 타입 게이트**

Run: `npx tsc --noEmit -p tsconfig.json` (Deno 타입 노이즈로 어려우면 `node --test supabase/functions/_shared/tts/`로 의존 모듈 무결성 확인 + 분기 타입 안전성 리포트에 기술)
Expected: 신규 에러 0.

- [ ] **Step 4: 전체 스위트**

Run: `npm test`
Expected: 기존 전부 통과(엣지 변경은 순수 테스트에 영향 없음).

- [ ] **Step 5: 배포 후 curl 검증 (사용자 배포 후)**

배포 안내: `supabase db push` → `supabase functions deploy generate-tts`.
검증(GOOGLE_TTS_API_KEY 설정 + 한도를 낮춰 테스트, 예 `TTS_Q_STORY_MAX=2`):

```bash
# 같은 storyId로 3회 — 3번째는 429(캐시 미스 유도 위해 text를 매번 다르게)
for i in 1 2 3; do
  curl -s -o /dev/null -w "%{http_code}\n" -X POST "$SUPABASE_URL/functions/v1/generate-tts" \
    -H "Authorization: Bearer $ANON_KEY" -H "Content-Type: application/json" \
    -d "{\"storyId\":\"rl-test\",\"kind\":\"question\",\"persona\":\"child\",\"text\":\"질문 $i 어디로 갈까\"}"
done
```
Expected: `200`, `200`, `429`. 또 **캐시 히트(동일 text 반복)는 카운트 안 오름**(가드 위에서 반환) 확인 — 같은 text 5회 호출해도 모두 200.

- [ ] **Step 6: 커밋**

```bash
git add supabase/functions/generate-tts/index.ts
git commit -m "feat(tts): 질문 경로 3겹 비용 가드 배선(캐시 미스 시 RPC, fail-open)"
```

---

## Reviewer 게이트 + 배포 (작업 종료 시)

- [ ] reviewer 에이전트 호출(DoD). PASS까지.
- [ ] 사용자 보고: 변경 파일·diff·테스트 결과·배포 명령.
- [ ] 배포(사용자): `supabase db push` → `supabase functions deploy generate-tts` → (선택) 한도 env 조정.
- [ ] 이 가드 배포 완료 = 질문 읽어주기 음성 ON의 전제 충족 → 이후 `GOOGLE_TTS_API_KEY` 등록 + 라이브.

## Self-Review (작성자 체크 결과)

- **Spec coverage**: 전역예산/per-IP/per-story(T1 키+판정, T2 RPC, T3 배선)·캐시-우선(T3 가드는 캐시 미스 후)·fail-open(T3 try/catch + rlErr warn)·429 graceful(T3)·질문경로 한정(T3 분기 안)·page 무변경(T3 page 경로 안 건드림)·env 한도(T1 resolveLimits)·RLS 차단(T2)·verify_jwt 스킵(변경 없음) — 전부 매핑.
- **Placeholder scan**: 코드 스텝 전부 실제 코드. SQL/엣지 node-test 부재는 정당한 예외로 명시 + curl 검증.
- **Type consistency**: `Counts/Limits` 필드(global/ip/story), RPC 반환(global_count/ip_count/story_count), `isRateLimited(c,l)`, `resolveLimits(get)` — 태스크 간 일치. RPC 반환 카운트(post-increment)와 `isRateLimited`의 `>` 비교 정합.
