# Q3 챗 페이월 구현 플랜

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 결제 전환 시점을 챗 Q3 직후로 옮긴다 — 플래그 뒤에 짓고 켜지 않는다.

**Architecture:** 게이트는 Edge `story-questions` 한 곳(서버가 대본의 유일한 출처). 미결제 q≥4는 **403 `chat_paywall_required`**. 프런트는 그 신호를 받아 폴백·재시도 대신 페이월을 띄운다. 법적 문구는 별도 프런트 플래그로 갈라 OFF에서 화면이 현행과 동일하게 유지된다.

**Tech Stack:** Deno Edge Functions(Supabase) · React 18 + TS(Vite) · zod · node:test(`*.test.ts`) · vitest(`*.test.tsx`)

**Spec:** `docs/superpowers/specs/2026-08-30-chat-paywall-q3.md`

## Global Constraints

- **플래그 OFF = 현행과 byte-동일.** 화면 문구 포함. 이걸 깨면 토스 심사가 깨진다.
- **403만 쓴다.** 402는 "AI 크레딧 부족"으로 점유돼 있고 `recoverTurnInWorld()`(되감기+재시도)를 부른다.
- **첫 유료 질문 = 4.** 상수 `CHAT_PAYWALL_FIRST_PAID_Q = 4`. 숫자를 문구·약관에 쓰지 않는다.
- **화자는 부모.** 아바타·말풍선 라운딩 금지(`PaywallGate.tsx:96-106` 계약, MON-P0-001).
- **가격 변경은 이 브랜치 밖.** 토스 회신 후 별도 브랜치.
- 검증: `npm test` · `npm run typecheck`(tsconfig.app.json = CI 동일). 커밋 전 `npm run verify`.
- 브랜치 `feat/chat-paywall-q3`. main 직접 커밋·본인 머지 금지. 브랜치에서 `supabase functions deploy` 금지.

---

## 실행 방식

**서브에이전트 구동** — 태스크마다 새 에이전트, 사이에서 검수. 커밋은 태스크마다,
**push는 전 페이즈 완료 후 한 번**(편집장 지시 2026-08-30).

| 페이즈 | 태스크 | 한 줄 목표 |
|---|---|---|
| **P1 잠금** | 1·2 | 서버가 미결제 q≥4를 막는다 |
| **P2 신호** | 3 | 403이 폴백·재시도로 새지 않는다 |
| **P3 화면** | 4·5 | 부모만 결제창에 닿는다 |
| **P4 문구·계측** | 6·7 | 문구가 일관되고 퍼널이 두 모델을 가른다 |
| **P5 통합** | 8 | 결제하면 Q4가 이어진다 |

각 페이즈는 **거기서 멈춰도 안전**하다 — 플래그 OFF가 전 구간 유지되므로 라이브 영향이 0이다.

---

## Phase 1 — 잠금 (Task 1·2)

**목표:** 대본을 쥔 서버가 미결제 q≥4를 거절한다. 이게 없으면 나머지는 전부 장식이다.

**성공기준**
1. `CHAT_PAYWALL_Q3` OFF에서 q=1~10 전부 현행과 동일하게 통과한다 (게이트 코드가 no-op)
2. ON + 미결제 + q=4 → `403 {"error":"chat_paywall_required"}`
3. ON + 결제완료 + q=4 → 정상 턴
4. ON + 남의 storyId → 미결제와 **같은 응답**(존재 비노출)
5. `node --test`로 위 4개가 코드 없이 재현된다 (DB 스텁)
6. `npm run typecheck` 클린

**멈춰도 안전한 이유:** 플래그 미설정 = 게이트 진입 자체가 없다.

---

### Task 1: Edge 게이트 판정 모듈

게이트의 판단 로직만. 배선은 Task 2.

**Files:**
- Create: `supabase/functions/_shared/chatPaywallGate.ts`
- Test: `supabase/functions/_shared/chatPaywallGate.test.ts`
- Modify: `supabase/functions/_shared/featureFlags.ts` (파일 끝에 추가)

**Interfaces:**
- Consumes: `resolveOwnedStoryId(admin, userId, storyId, { fallbackPaymentStatus })` from `./storyOwnership.ts`
- Produces: `CHAT_PAYWALL_ERROR`, `CHAT_PAYWALL_FIRST_PAID_Q`, `isPaidGatedQuestion(q, flagOn)`, `verifyChatPaid(admin, userId, storyId)` → `{ ok: true } | { ok: false; reason: string }`

- [ ] **Step 1: 플래그 추가**

`supabase/functions/_shared/featureFlags.ts` 끝에 붙인다:

```ts
/**
 * [Q3 페이월] 챗 유료 게이트 토글. OFF(기본) = 현행 byte-동일(q 제한 없음).
 * ON = q>=4에 신원·소유권·결제 확인, 미결제는 403 chat_paywall_required.
 * env CHAT_PAYWALL_Q3=on. 🔴 이 플래그가 게이트의 **유일한 진실**이다 —
 * 프런트는 403을 보고 반응하므로 프런트 플래그와 어긋나도 챗은 정상 동작한다.
 */
export function isChatPaywallQ3Enabled(env?: EnvLike): boolean {
  return readFlag(env, "CHAT_PAYWALL_Q3");
}
```

- [ ] **Step 2: 실패하는 테스트를 쓴다**

`supabase/functions/_shared/chatPaywallGate.test.ts`:

```ts
/**
 * Q3 페이월 게이트 계약. 여기서 잠그는 것 셋:
 *   ① 플래그 OFF면 어떤 q도 게이트되지 않는다(현행 byte-동일 보증)
 *   ② q>=4만 게이트된다 (무료 구간 Q1~Q3)
 *   ③ 결제 상태를 **직접** 본다 — 소유권 통과 ≠ 결제 통과
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { isPaidGatedQuestion, verifyChatPaid, CHAT_PAYWALL_FIRST_PAID_Q } from "./chatPaywallGate.ts";

type Row = { id: string; child_profile_id: string; payment_status: string; status: string };

function makeAdmin(rows: Row[], profiles: Array<{ id: string }>) {
  const from = (table: string) => {
    const filters: Record<string, unknown> = {};
    let inList: string[] | null = null;
    const builder = {
      select: () => builder,
      order: () => builder,
      limit: () => builder,
      eq(col: string, val: unknown) { filters[col] = val; return builder; },
      in(col: string, vals: string[]) { if (col === "child_profile_id") inList = vals; return builder; },
      maybeSingle() {
        if (table === "child_profiles") return Promise.resolve({ data: null, error: null });
        const matched = rows.filter((r) =>
          (inList === null || inList.includes(r.child_profile_id)) &&
          Object.entries(filters).every(([k, v]) => (r as unknown as Record<string, unknown>)[k] === v)
        );
        return Promise.resolve({ data: matched[0] ?? null, error: null });
      },
      then(resolve: (v: { data: unknown; error: null }) => unknown) {
        return Promise.resolve({ data: profiles, error: null }).then(resolve);
      },
    };
    return builder;
  };
  return { from } as unknown as Parameters<typeof verifyChatPaid>[0];
}

const PROFILES = [{ id: "p1" }];
const PAID: Row = { id: "s-paid", child_profile_id: "p1", payment_status: "paid", status: "in-progress" };
const UNPAID: Row = { id: "s-unpaid", child_profile_id: "p1", payment_status: "unpaid", status: "in-progress" };

test("첫 유료 질문은 4다", () => {
  assert.equal(CHAT_PAYWALL_FIRST_PAID_Q, 4);
});

test("플래그 OFF면 어떤 q도 게이트되지 않는다", () => {
  for (const q of [1, 3, 4, 7, 10]) {
    assert.equal(isPaidGatedQuestion(q, false), false, `q=${q}가 OFF에서 게이트됐다`);
  }
});

test("플래그 ON이면 q>=4만 게이트된다", () => {
  assert.equal(isPaidGatedQuestion(1, true), false);
  assert.equal(isPaidGatedQuestion(3, true), false);
  assert.equal(isPaidGatedQuestion(4, true), true);
  assert.equal(isPaidGatedQuestion(10, true), true);
});

test("정수가 아닌 q는 게이트하지 않는다 — 판정 불능은 현행 흐름으로", () => {
  assert.equal(isPaidGatedQuestion(NaN, true), false);
  assert.equal(isPaidGatedQuestion(4.5, true), false);
});

test("결제된 책이면 통과한다", async () => {
  const v = await verifyChatPaid(makeAdmin([PAID], PROFILES), "u1", "s-paid");
  assert.deepEqual(v, { ok: true });
});

test("소유는 맞지만 미결제면 막는다 — 소유권 통과 ≠ 결제 통과", async () => {
  const v = await verifyChatPaid(makeAdmin([UNPAID], PROFILES), "u1", "s-unpaid");
  assert.equal(v.ok, false);
  assert.equal(v.ok === false && v.reason, "unpaid");
});

test("남의 책이면 미결제와 같은 결과를 준다 — 존재를 노출하지 않는다", async () => {
  const other: Row = { id: "s-other", child_profile_id: "p-other", payment_status: "paid", status: "in-progress" };
  const v = await verifyChatPaid(makeAdmin([other], PROFILES), "u1", "s-other");
  assert.equal(v.ok, false);
});

test("storyId 없으면 최근 in-progress로 폴백하고 그 책의 결제 상태를 본다", async () => {
  const v = await verifyChatPaid(makeAdmin([UNPAID], PROFILES), "u1", undefined);
  assert.equal(v.ok, false);
  const v2 = await verifyChatPaid(makeAdmin([PAID], PROFILES), "u1", undefined);
  assert.deepEqual(v2, { ok: true });
});
```

- [ ] **Step 3: 테스트가 실패하는지 확인**

```bash
node --test supabase/functions/_shared/chatPaywallGate.test.ts
```
Expected: FAIL — `Cannot find module './chatPaywallGate.ts'`

- [ ] **Step 4: 구현**

`supabase/functions/_shared/chatPaywallGate.ts`:

```ts
/**
 * Q3 페이월 게이트 — "이 질문을 줘도 되는가"의 판정.
 *
 * 🔴 왜 402가 아니라 403인가 — 클라이언트에서 402는 이미 **"AI 크레딧 부족"**이고
 * 그 분기가 `recoverTurnInWorld()`(되감기 + 재시도 버블)를 부른다. 페이월에 402를 쓰면
 * 아이에게 "크레딧 부족" 토스트가 뜨고 재시도 무한 루프가 된다.
 * 클라가 쓰는 status 전수 = 402·422·429·501. 403이 비어 있다.
 *
 * 🔴 왜 `fallbackPaymentStatus: "any"`인가 — 이 게이트가 결제 상태를 **직접** 판정한다.
 * 해석 단계에서 unpaid로 좁히면 결제된 책이 "없는 책"이 되고, paid로 좁히면 미결제 책이
 * 404가 되어 **페이월이 아니라 오류**로 보인다. 해석은 넓게, 판정은 여기서.
 */
import { resolveOwnedStoryId } from "./storyOwnership.ts";

/** 프런트가 이 문자열로 페이월을 식별한다. 바꾸면 `src/lib/chatPaywallResponse.ts`도 함께. */
export const CHAT_PAYWALL_ERROR = "chat_paywall_required";

/** 무료 구간은 Q1~Q3. 여기가 유일한 정의 — 문구·약관에 숫자를 복제하지 않는다. */
export const CHAT_PAYWALL_FIRST_PAID_Q = 4;

type DbClient = Parameters<typeof resolveOwnedStoryId>[0];

export type PaywallVerdict =
  | { ok: true }
  | { ok: false; reason: "not-owned" | "unpaid" | "lookup-failed" };

export function isPaidGatedQuestion(q: number, flagOn: boolean): boolean {
  if (!flagOn) return false;
  if (!Number.isInteger(q)) return false;
  return q >= CHAT_PAYWALL_FIRST_PAID_Q;
}

export async function verifyChatPaid(
  admin: DbClient,
  userId: string,
  storyId: string | undefined,
): Promise<PaywallVerdict> {
  const owned = await resolveOwnedStoryId(admin, userId, storyId, { fallbackPaymentStatus: "any" });
  if (!owned.ok) return { ok: false, reason: "not-owned" };

  const { data: story, error } = await admin
    .from("stories")
    .select("payment_status")
    .eq("id", owned.storyId)
    .maybeSingle();
  if (error) {
    console.error("[chatPaywallGate] payment lookup failed — fail closed", error);
    return { ok: false, reason: "lookup-failed" };
  }
  if (!story || (story as { payment_status?: string }).payment_status !== "paid") {
    return { ok: false, reason: "unpaid" };
  }
  return { ok: true };
}
```

- [ ] **Step 5: 테스트 통과 확인**

```bash
node --test supabase/functions/_shared/chatPaywallGate.test.ts
```
Expected: PASS (8 tests)

- [ ] **Step 6: 커밋**

```bash
git add supabase/functions/_shared/chatPaywallGate.ts supabase/functions/_shared/chatPaywallGate.test.ts supabase/functions/_shared/featureFlags.ts
git commit -m "feat(페이월): Q3 게이트 판정 모듈 — 402가 이미 크레딧부족이라 403을 쓴다"
```

---

### Task 2: story-questions에 게이트 배선

**Files:**
- Modify: `supabase/functions/_shared/validateRequestBody.ts:58-74`
- Modify: `supabase/functions/story-questions/index.ts:96-100` (레이트리밋 직후)
- Test: `supabase/functions/_shared/validateRequestBody.test.ts` (있으면 추가, 없으면 생성)

**Interfaces:**
- Consumes: Task 1의 `isPaidGatedQuestion` · `verifyChatPaid` · `CHAT_PAYWALL_ERROR` · `isChatPaywallQ3Enabled`
- Produces: 403 `{ error: "chat_paywall_required" }` 응답

- [ ] **Step 1: 스키마에 storyId 추가**

`validateRequestBody.ts`의 `storyQuestionsBodySchema`에서 `variationSeed` 줄 **다음**에 넣는다:

```ts
    /** [Q3 페이월] 결제 게이트의 소유권 대조 대상. 없으면 서버가 최근 in-progress로 폴백한다. */
    storyId: z.string().uuid().optional(),
```

- [ ] **Step 2: 실패하는 테스트를 쓴다**

`supabase/functions/_shared/validateRequestBody.test.ts`에 추가(파일이 없으면 아래 헤더로 생성):

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { storyQuestionsBodySchema } from "./validateRequestBody.ts";

const BASE = {
  previousAnswers: [],
  currentQuestionNumber: 4,
  character: { name: "토끼" },
};

test("storyQuestions: storyId는 선택이고 uuid여야 한다", () => {
  assert.equal(storyQuestionsBodySchema.safeParse(BASE).success, true, "없어도 통과해야 한다");

  const withId = storyQuestionsBodySchema.safeParse({
    ...BASE, storyId: "0f9d3c2a-1111-4222-8333-444455556666",
  });
  assert.equal(withId.success, true);
  assert.equal(withId.success && withId.data.storyId, "0f9d3c2a-1111-4222-8333-444455556666");

  assert.equal(
    storyQuestionsBodySchema.safeParse({ ...BASE, storyId: "not-a-uuid" }).success,
    false,
    "uuid가 아니면 거절해야 한다 — 게이트 조회에 임의 문자열이 들어가면 안 된다",
  );
});
```

- [ ] **Step 3: 테스트 실행**

```bash
node --test supabase/functions/_shared/validateRequestBody.test.ts
```
Expected: PASS (Step 1을 이미 했으므로 통과. 실패하면 Step 1이 안 붙은 것)

- [ ] **Step 4: 게이트를 index.ts에 배선**

`supabase/functions/story-questions/index.ts` — import 블록에 추가:

```ts
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  isPaidGatedQuestion,
  verifyChatPaid,
  CHAT_PAYWALL_ERROR,
} from "../_shared/chatPaywallGate.ts";
```

`featureFlags.ts` import에 `isChatPaywallQ3Enabled`를 추가한다(기존 import 블록에 이름만 추가).

그리고 `const rlBlocked = await guardPaidCall(...); if (rlBlocked) return rlBlocked;` **바로 다음**에:

```ts
    // ── [Q3 페이월] 유료 구간 게이트 — 레이트리밋 직후, 유료 LLM 호출 **전**.
    //    플래그 OFF면 이 블록 전체가 no-op이고 현행과 byte-동일하다.
    if (isPaidGatedQuestion(parsedBody.data.currentQuestionNumber, isChatPaywallQ3Enabled())) {
      const paywalled = () => errorResponse(CHAT_PAYWALL_ERROR, 403);

      const supabaseUrl = Deno.env.get("SUPABASE_URL");
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
      if (!supabaseUrl || !serviceKey || !anonKey) {
        console.error("[story-questions] paywall gate: env missing — fail closed");
        return paywalled();
      }

      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
      });
      const { data: { user }, error: userErr } = await userClient.auth.getUser();
      // 세션이 없으면 결제 상태를 알 수 없다 → 미결제로 본다(fail closed).
      if (userErr || !user) return paywalled();

      const verdict = await verifyChatPaid(
        createClient(supabaseUrl, serviceKey),
        user.id,
        parsedBody.data.storyId,
      );
      // 미결제·미소유·조회실패를 **같은 응답**으로 준다 — 책의 존재를 노출하지 않는다.
      if (!verdict.ok) return paywalled();
    }
```

- [ ] **Step 5: 타입체크 + 전체 테스트**

```bash
npm run typecheck && npm test
```
Expected: 둘 다 PASS

- [ ] **Step 6: 커밋**

```bash
git add supabase/functions/_shared/validateRequestBody.ts supabase/functions/_shared/validateRequestBody.test.ts supabase/functions/story-questions/index.ts
git commit -m "feat(페이월): story-questions에 q>=4 결제 게이트 — 플래그 OFF면 no-op"
```

---

## Phase 2 — 신호 (Task 3)

**목표:** 403이 기존 오류 경로로 새지 않는다. **이 페이즈가 바이패스를 막는 자리다.**

**성공기준**
1. 403 + `chat_paywall_required`만 페이월로 인정한다 (402·다른 403·비JSON은 아니다)
2. 판별이 응답을 소비하지 않는다 (호출부가 본문을 다시 읽는다)
3. 호출부 3곳(1348·2049·2585)에 분기가 있고, **복원 경로(2049)에 신설**됐다
4. 세 곳 모두 `storyId`를 함께 보낸다
5. 403 분기가 `recoverTurnInWorld()`·폴백 카드를 **부르지 않는다**
6. `npm run typecheck` 클린

**멈춰도 안전한 이유:** 플래그 OFF면 403이 오지 않아 분기가 죽은 코드다.

---

### Task 3: 프런트 403 판별 + 호출부 배선

`story-questions` 호출부 4곳 중 3곳에 403 분기를 넣는다(q=1 경로는 제외).
🔴 `2049`(복원)는 현재 status 분기가 **없고** 그냥 throw한다 — 새로고침으로 Q7 직행하는 경로다.

**Files:**
- Create: `src/lib/chatPaywallResponse.ts`
- Test: `src/lib/chatPaywallResponse.test.ts`
- Modify: `src/pages/StoryStudio.tsx` (1368 · 2049 · 2603 부근)

**Interfaces:**
- Produces: `CHAT_PAYWALL_ERROR`, `isChatPaywallResponse(res: Response): Promise<boolean>`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`src/lib/chatPaywallResponse.test.ts`:

```ts
/**
 * 403 페이월 신호의 판별 계약.
 * 🔴 status만 보면 안 된다 — Supabase 게이트웨이가 다른 이유로 403을 줄 수 있다.
 *    본문 discriminator까지 맞아야 페이월로 인정한다(fail-safe: 모르면 페이월 아님 = 기존 오류 경로).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { isChatPaywallResponse, CHAT_PAYWALL_ERROR } from "./chatPaywallResponse.ts";

const res = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

test("403 + chat_paywall_required면 페이월이다", async () => {
  assert.equal(await isChatPaywallResponse(res(403, { error: CHAT_PAYWALL_ERROR })), true);
});

test("402는 페이월이 아니다 — AI 크레딧 부족으로 이미 점유돼 있다", async () => {
  assert.equal(await isChatPaywallResponse(res(402, { error: CHAT_PAYWALL_ERROR })), false);
});

test("403이어도 다른 이유면 페이월이 아니다", async () => {
  assert.equal(await isChatPaywallResponse(res(403, { error: "forbidden" })), false);
});

test("본문이 JSON이 아니어도 던지지 않는다", async () => {
  assert.equal(
    await isChatPaywallResponse(new Response("nope", { status: 403 })),
    false,
  );
});

test("응답을 소비하지 않는다 — 호출부가 본문을 다시 읽을 수 있다", async () => {
  const r = res(403, { error: CHAT_PAYWALL_ERROR });
  await isChatPaywallResponse(r);
  const body = await r.json();
  assert.equal(body.error, CHAT_PAYWALL_ERROR);
});
```

- [ ] **Step 2: 실패 확인**

```bash
node --test src/lib/chatPaywallResponse.test.ts
```
Expected: FAIL — 모듈 없음

- [ ] **Step 3: 구현**

`src/lib/chatPaywallResponse.ts`:

```ts
/**
 * Q3 페이월 신호 판별 — `story-questions`가 미결제 q>=4에 돌려주는 403.
 *
 * 🔴 왜 status만으로 판정하지 않나 — 403은 게이트웨이·프록시도 쓸 수 있다.
 *    본문 discriminator까지 맞을 때만 페이월로 본다. 모르면 false = 기존 오류 경로(안전).
 * 🔴 `clone()` 필수 — 호출부가 뒤에서 본문을 다시 읽는다(에러 메시지 추출).
 *
 * 서버 단일 소스: `supabase/functions/_shared/chatPaywallGate.ts` CHAT_PAYWALL_ERROR.
 */
export const CHAT_PAYWALL_ERROR = "chat_paywall_required";

export async function isChatPaywallResponse(res: Response): Promise<boolean> {
  if (res.status !== 403) return false;
  try {
    const body = await res.clone().json();
    return body?.error === CHAT_PAYWALL_ERROR;
  } catch {
    return false;
  }
}
```

- [ ] **Step 4: 테스트 통과 확인**

```bash
node --test src/lib/chatPaywallResponse.test.ts
```
Expected: PASS (5 tests)

- [ ] **Step 5: StoryStudio 3곳에 분기 + storyId 전송**

세 호출부 모두 `body: JSON.stringify({ ... })`에 아래 한 줄을 추가한다(1348 · 2049 · 2585):

```ts
            ...(dbStoryIdRef.current ? { storyId: dbStoryIdRef.current } : {}),
```

그리고 각 `if (!response.ok) {` 블록의 **맨 앞**(429 분기보다 위)에 넣는다:

```ts
        if (await isChatPaywallResponse(response)) {
          // 🔴 폴백·재시도 금지 — 여기서 recoverTurnInWorld()나 폴백 카드로 빠지면
          //    아이가 결제 없이 진행하거나 무한 재시도에 갇힌다.
          setChatPaywallOpen(true);
          setIsLoading(false);
          void trackFunnel("chat_paywall_shown");
          return;
        }
```

`2049`(복원 경로)는 현재 `if (!response.ok) throw new Error(...)` 한 줄이다. 이렇게 바꾼다:

```ts
      if (!response.ok) {
        if (await isChatPaywallResponse(response)) {
          setChatPaywallOpen(true);
          setIsLoading(false);
          void trackFunnel("chat_paywall_shown");
          return;
        }
        throw new Error(`story-questions ${response.status}`);
      }
```

import 추가:

```ts
import { isChatPaywallResponse } from "@/lib/chatPaywallResponse";
```

상태 선언은 `dbStoryIdRef` 선언부(599) 근처에 추가한다:

```ts
  const [chatPaywallOpen, setChatPaywallOpen] = useState(false);
```

- [ ] **Step 6: 타입체크**

```bash
npm run typecheck
```
Expected: PASS. (`trackFunnel("chat_paywall_shown")`이 타입 에러면 Task 8을 먼저 하고 돌아온다)

- [ ] **Step 7: 커밋**

```bash
git add src/lib/chatPaywallResponse.ts src/lib/chatPaywallResponse.test.ts src/pages/StoryStudio.tsx
git commit -m "feat(페이월): 403을 폴백·재시도와 분리 — 복원 경로에 없던 분기 신설"
```

---

## Phase 3 — 화면 (Task 4·5)

**목표:** 아이가 몰입한 한가운데에 뜨는 화면이지만, 결제에 닿는 것은 어른뿐이다.

**성공기준**
1. 문제가 항상 두 자리 + 두 자리이고 **받아올림이 있다** (일의 자리 합 ≥ 10)
2. 오답이면 결제 버튼이 렌더되지 않는다 (숨김이 아니라 없음)
3. 아바타 없음 · 말풍선 라운딩(`rounded-[18px`) 없음 · "작가님" 호칭 없음 — 테스트가 강제
4. 문구는 O4 확정본과 글자 그대로 일치한다
5. `npx vitest run`으로 위가 재현된다

**멈춰도 안전한 이유:** 컴포넌트가 아직 어디에도 마운트되지 않는다.

---

### Task 4: 부모 게이트 (두 자리 덧셈)

**Files:**
- Create: `src/components/ParentGate.tsx`
- Test: `src/components/ParentGate.test.tsx`

**Interfaces:**
- Produces: `<ParentGate onPass={() => void} />`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`src/components/ParentGate.test.tsx`:

```tsx
/**
 * 부모 게이트 계약 — 아이가 결제창에 닿지 못하게 하는 유일한 장치.
 * 근거: docs/REFUND-OPS.md:24 (민법 5조 미성년자 계약 취소 — 다투면 진다).
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ParentGate, makeParentGateProblem } from "./ParentGate";

describe("ParentGate", () => {
  it("두 자리끼리 더한다 — 한 자리면 아이가 푼다", () => {
    for (let i = 0; i < 200; i++) {
      const p = makeParentGateProblem();
      expect(p.a).toBeGreaterThanOrEqual(10);
      expect(p.b).toBeGreaterThanOrEqual(10);
      expect(p.a + p.b).toBe(p.answer);
    }
  });

  it("받아올림이 반드시 있다 — 없으면 자릿수 덧셈으로 풀린다", () => {
    for (let i = 0; i < 200; i++) {
      const p = makeParentGateProblem();
      expect((p.a % 10) + (p.b % 10)).toBeGreaterThanOrEqual(10);
    }
  });

  it("정답을 넣어야 onPass가 불린다", () => {
    const onPass = vi.fn();
    render(<ParentGate onPass={onPass} problem={{ a: 27, b: 15, answer: 42 }} />);
    fireEvent.change(screen.getByLabelText("답"), { target: { value: "41" } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    expect(onPass).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("답"), { target: { value: "42" } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    expect(onPass).toHaveBeenCalledTimes(1);
  });

  it("어른에게 말한다 — 아이에게 지시하지 않는다", () => {
    render(<ParentGate onPass={() => {}} problem={{ a: 27, b: 15, answer: 42 }} />);
    const text = document.body.textContent ?? "";
    expect(text).toMatch(/보호자|부모/);
    expect(text).not.toMatch(/엄마|아빠를 불러/);
  });
});
```

- [ ] **Step 2: 실패 확인**

```bash
npx vitest run src/components/ParentGate.test.tsx
```
Expected: FAIL — 모듈 없음

- [ ] **Step 3: 구현**

`src/components/ParentGate.tsx`:

```tsx
/**
 * 부모 게이트 — 결제창 앞의 어른 확인.
 *
 * 🔴 왜 필요한가 — `docs/REFUND-OPS.md:24`: "부모 동의 없는 아이의 결제 = 민법 5조
 *    미성년자 계약 취소. **다투면 진다.** 아동 앱 심사에서 가장 아픈 사고 유형."
 *    Q3 페이월은 아이가 몰입한 한가운데에 뜨므로 이 장치가 없으면 그 사고가 구조적으로 난다.
 *
 * 🔴 받아올림을 강제하는 이유 — 27+15는 8세도 어렵지만 20+30은 푼다.
 *    일의 자리 합이 10 이상이어야 자릿수 덧셈으로 안 풀린다.
 */
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";

export type ParentGateProblem = { a: number; b: number; answer: number };

export function makeParentGateProblem(): ParentGateProblem {
  // 일의 자리 합이 10 이상이 되도록 뽑는다(받아올림 보장).
  const aOnes = 3 + Math.floor(Math.random() * 6);        // 3..8
  const bOnes = (10 - aOnes) + Math.floor(Math.random() * 3); // 합 10..12
  const a = (1 + Math.floor(Math.random() * 8)) * 10 + aOnes;
  const b = (1 + Math.floor(Math.random() * 8)) * 10 + bOnes;
  return { a, b, answer: a + b };
}

export const ParentGate = ({
  onPass,
  problem,
}: {
  onPass: () => void;
  problem?: ParentGateProblem;
}) => {
  const p = useMemo(() => problem ?? makeParentGateProblem(), [problem]);
  const [value, setValue] = useState("");
  const [wrong, setWrong] = useState(false);

  const submit = () => {
    if (Number(value) === p.answer) { onPass(); return; }
    setWrong(true);
  };

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <p className="text-sm text-ink break-keep text-center">
        보호자 확인이 필요해요. 아래 계산의 답을 적어 주세요.
      </p>
      <p className="text-2xl font-semibold tabular-nums">{p.a} + {p.b} =</p>
      <label className="sr-only" htmlFor="parent-gate-answer">답</label>
      <input
        id="parent-gate-answer"
        inputMode="numeric"
        value={value}
        onChange={(e) => { setValue(e.target.value); setWrong(false); }}
        onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
        className={cn(
          "w-28 rounded-lg border px-3 py-2 text-center text-lg tabular-nums",
          wrong ? "border-destructive" : "border-border",
        )}
      />
      {wrong && <p className="text-xs text-destructive">답이 맞지 않아요.</p>}
      <button
        type="button"
        onClick={submit}
        className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground"
      >
        확인
      </button>
    </div>
  );
};
```

- [ ] **Step 4: 테스트 통과 확인**

```bash
npx vitest run src/components/ParentGate.test.tsx
```
Expected: PASS (4 tests)

- [ ] **Step 5: 커밋**

```bash
git add src/components/ParentGate.tsx src/components/ParentGate.test.tsx
git commit -m "feat(페이월): 부모 게이트 — 받아올림 있는 두 자리 덧셈"
```

---

### Task 5: ChatPaywall 패널

**Files:**
- Create: `src/components/ChatPaywall.tsx`
- Test: `src/components/ChatPaywall.test.tsx`

**Interfaces:**
- Consumes: Task 4의 `ParentGate`; `DIGITAL_PRICE_LABEL`·`PAYWALL_CTA_ACTION`
- Produces: `<ChatPaywall portraitUrl? onPay onDismiss />`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`src/components/ChatPaywall.test.tsx`:

```tsx
/**
 * Q3 페이월의 **화자 계약**. PaywallGate.tsx:96-106을 이식한다.
 * MON-P0-001로 뜯어낸 구조를 되돌리지 않는다: 아바타·말풍선 라운딩이 있으면
 * 문구가 무엇이든 아이 눈엔 캐릭터의 말이다.
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ChatPaywall } from "./ChatPaywall";

const setup = (over = {}) =>
  render(<ChatPaywall onPay={vi.fn()} onDismiss={vi.fn()} {...over} />);

describe("ChatPaywall", () => {
  it("부모 게이트를 통과하기 전에는 결제 버튼이 없다", () => {
    setup();
    expect(screen.queryByRole("button", { name: /결제|받기/ })).toBeNull();
    expect(screen.getByLabelText("답")).toBeTruthy();
  });

  it("게이트를 통과하면 결제 버튼이 나타난다", () => {
    const onPay = vi.fn();
    const { container } = render(
      <ChatPaywall onPay={onPay} onDismiss={vi.fn()} problem={{ a: 27, b: 15, answer: 42 }} />,
    );
    fireEvent.change(screen.getByLabelText("답"), { target: { value: "42" } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    const pay = screen.getByRole("button", { name: /받기/ });
    fireEvent.click(pay);
    expect(onPay).toHaveBeenCalledTimes(1);
    expect(container).toBeTruthy();
  });

  it("말풍선 라운딩을 쓰지 않는다 — 꼬리가 붙으면 캐릭터의 말이 된다", () => {
    const { container } = setup();
    expect(container.innerHTML).not.toMatch(/rounded-\[18px/);
  });

  it("아이 이름으로 부르지 않는다", () => {
    setup();
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/작가님/);
  });
});
```

- [ ] **Step 2: 실패 확인**

```bash
npx vitest run src/components/ChatPaywall.test.tsx
```
Expected: FAIL — 모듈 없음

- [ ] **Step 3: 구현**

`src/components/ChatPaywall.tsx`:

```tsx
/**
 * Q3 페이월 — 챗 한가운데에서 뜨는 결제 패널.
 *
 * ⚠️ 화자는 **부모**다. `PaywallGate.tsx:96-106`의 계약을 그대로 이식한다:
 *   - 캐릭터 아바타 금지
 *   - 말풍선 라운딩(rounded-[18px_18px_18px_5px]) 금지 — 꼬리가 붙는 순간 캐릭터의 말이 된다
 *   - 아이 호칭("{이름} 작가님") 금지
 * 근거: docs/audits/2026-07-31-monetization.md MON-P0-001 (EU AI Act Art.5(1)(b) pester-power)
 *
 * 감정 연출은 주인공 초상(ADR-0045 리빌 편지)이 담당한다 — 무료 구간이 사라져
 * 이것이 유일한 시각 자산이다.
 */
import { useState } from "react";
import { ParentGate, type ParentGateProblem } from "./ParentGate";
import { DIGITAL_PRICE_LABEL } from "@/lib/checkoutProduct";
import { PAYWALL_CTA_ACTION } from "@/lib/paywallCopy";
import { RefundNotice } from "./TermsConsent";

/** [편집장 확정 2026-08-30 O4] 부모에게 말한다. 아이 이름을 넣지 않는다. */
export const CHAT_PAYWALL_COPY =
  "여기까지가 무료 체험이에요. 이야기를 끝까지 만들고 동화책 한 권으로 완성하려면 결제가 필요합니다.";

export const ChatPaywall = ({
  portraitUrl,
  onPay,
  onDismiss,
  problem,
}: {
  portraitUrl?: string;
  onPay: () => void;
  onDismiss: () => void;
  problem?: ParentGateProblem;
}) => {
  const [passed, setPassed] = useState(false);

  return (
    <div className="flex w-full flex-col items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
      {portraitUrl && (
        <img
          src={portraitUrl}
          alt=""
          className="h-32 w-24 rounded-xl object-cover"
        />
      )}

      {/* 안내 카드 — 말풍선이 아니다. 라운딩은 rounded-2xl만 쓴다. */}
      <p className="w-full rounded-2xl border border-border bg-background px-3.5 py-2.5 text-center text-sm leading-snug text-ink break-keep">
        {CHAT_PAYWALL_COPY}
      </p>

      {passed ? (
        <button
          type="button"
          onClick={onPay}
          className="w-full rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
        >
          {PAYWALL_CTA_ACTION} · {DIGITAL_PRICE_LABEL}
        </button>
      ) : (
        <ParentGate onPass={() => setPassed(true)} problem={problem} />
      )}

      <RefundNotice />

      <button
        type="button"
        onClick={onDismiss}
        className="text-xs text-muted-foreground underline underline-offset-2"
      >
        나중에 할게요
      </button>
    </div>
  );
};
```

- [ ] **Step 4: 테스트 통과 확인**

```bash
npx vitest run src/components/ChatPaywall.test.tsx
```
Expected: PASS (4 tests)

- [ ] **Step 5: 커밋**

```bash
git add src/components/ChatPaywall.tsx src/components/ChatPaywall.test.tsx
git commit -m "feat(페이월): ChatPaywall — 부모 화자 계약을 PaywallGate에서 이식"
```

---

## Phase 4 — 문구·계측 (Task 6·7)

**목표:** 플래그를 켜는 순간 법적 문구가 **원자적으로 함께** 바뀌고, 퍼널이 두 모델을 안 섞는다.

**성공기준**
1. `VITE_CHAT_PAYWALL_Q3` 미설정에서 제공기간·환불고지·약관 8조가 **현행과 글자 그대로 동일**
2. 설정 시 세 곳이 **동시에** 새 문구가 된다 (한 곳만 바뀌는 상태가 없다)
3. `legalDocs.test.ts`의 `/제17조 제2항 제5호/` · `/청약철회가 제한/` · `/전액 환불/` 3개 assert가 계속 통과
4. 환불 고지에 세 요소(귀책 환불 · 제공 개시 후 제한 · 시험 사용)가 모두 있고 **숫자가 없다**
5. 새 스테이지 3종이 `funnelClient.ts`(타입)와 `clientFunnelStages.ts`(**서버 화이트리스트**) **양쪽**에 있다
6. `docs/DASHBOARD.md` 순서표에서 챗 페이월이 `preview_reached` **앞**에 온다
7. `npm test && npm run typecheck && npm run docs-lint` 클린

**멈춰도 안전한 이유:** 프런트 플래그 미설정 = 현행 문구 그대로.

---

### Task 6: 법적 문구 3종 (플래그 분기)

🔴 문구를 플래그로 안 가르면 **플래그 OFF인데 화면이 바뀐다** — 심사원이 다른 문구를 보고,
현행 모델에서 새 문구는 틀린 설명이 된다.

**Files:**
- Create: `src/lib/chatPaywallFlag.ts`
- Modify: `src/lib/checkoutProduct.ts:38-40` · `src/components/TermsConsent.tsx:28-33` · `src/pages/Terms.tsx:115-145`
- Modify: `docs/REFUND-OPS.md` (§1 아래에 시나리오 추가)
- Test: `src/lib/legalDocs.test.ts` (기존 3개 assert가 계속 통과해야 한다)

- [ ] **Step 1: 프런트 플래그**

`src/lib/chatPaywallFlag.ts`:

```ts
/**
 * [Q3 페이월] **문구** 플래그. 게이트의 진실은 Edge `CHAT_PAYWALL_Q3`이고
 * 이쪽은 제공기간·환불 고지·약관 8조가 어느 모델을 서술하는지만 정한다.
 *
 * 왜 나뉘어 있나 — 프런트는 403을 보고 페이월을 띄우므로 게이트에 플래그가 필요 없다.
 * 챗 동작은 어느 조합에서도 정상이다(게이트는 서버가 단독 결정).
 * 🔴 둘은 **한 배포 창에서 함께 켠다**(2026-08-31 정정). 실제 주석 원문은 파일 참조 —
 *    어긋난 창이 만드는 두 노출(제공기간 표기 vs 실제 제공물 / 약관 8조 ② 귀책 한정 누락)이
 *    거기 적혀 있다.
 */
export const isChatPaywallCopyEnabled = (): boolean =>
  ["on", "true", "1"].includes(String(import.meta.env.VITE_CHAT_PAYWALL_Q3 ?? "").trim().toLowerCase());
```

- [ ] **Step 2: 제공기간 (O1)**

`src/lib/checkoutProduct.ts` — 기존 `SERVICE_DELIVERY_PERIOD_DETAIL` 상수를 아래로 교체한다.
`SERVICE_DELIVERY_PERIOD_LABEL`("결제 즉시")은 **건드리지 않는다** — 결제 순간 제공이 개시되므로 두 모델 모두 참이다.

```ts
/** [Q3 페이월 O1] 결제 시점에 책이 아직 없다 — "전체 동화책이 열려요"가 거짓이 된다. */
const DELIVERY_DETAIL_CHAT_PAYWALL =
  "결제와 동시에 남은 이야기가 모두 열려요. 이야기를 마치면 동화책이 완성되고, 삽화 생성까지 통상 5분 이내에 완료됩니다.";
const DELIVERY_DETAIL_PREVIEW =
  "결제와 동시에 전체 동화책이 열려요. 삽화 생성까지 통상 5분 이내에 완료됩니다.";

export const SERVICE_DELIVERY_PERIOD_DETAIL = isChatPaywallCopyEnabled()
  ? DELIVERY_DETAIL_CHAT_PAYWALL
  : DELIVERY_DETAIL_PREVIEW;
```

import 추가: `import { isChatPaywallCopyEnabled } from "./chatPaywallFlag";`

- [ ] **Step 3: 환불 고지 (O2)**

`src/components/TermsConsent.tsx`의 `RefundNotice` 본문을 분기한다. **세 요소를 하나도 빼지 않는다**
(① 회사 귀책 전액 환불 ② 제공 개시 후 제한 ③ 시험 사용 안내):

```tsx
export const RefundNotice = () => (
  <p className="rounded-lg bg-muted/50 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
    {isChatPaywallCopyEnabled() ? (
      <>
        그림이 빠지는 등 책이 잘못 만들어지면 <strong className="text-foreground/80">전액 환불</strong>해
        드려요. 결제 즉시 다음 이야기가 열리므로{" "}
        <strong className="text-foreground/80">단순 변심 환불은 제한</strong>돼요. 결제 전 무료 대화로
        먼저 확인해 주세요.
      </>
    ) : (
      <>
        책이 잘못 만들어지면 <strong className="text-foreground/80">전액 환불</strong>해 드려요.
        결제하면 전체가 바로 열려 그 외에는{" "}
        <strong className="text-foreground/80">환불이 제한</strong>되니, 무료 미리보기로 먼저
        확인해 주세요.
      </>
    )}
  </p>
);
```

- [ ] **Step 4: 약관 8조 (O5 a·b·c)**

`src/pages/Terms.tsx` 제8조에서 세 곳을 분기한다.

(a) 제공 개시 문장:
```tsx
{isChatPaywallCopyEnabled()
  ? "결제가 완료되는 즉시 이용자에게 남은 이야기 만들기와 완성될 동화책 전체의 이용 권한이 부여되어 "
  : "결제가 완료되는 즉시 이용자에게 전체 콘텐츠의 열람 권한이 부여되어 "}
```

(b) 시험 사용 문장 — `무료 미리보기를 제공` 문단 전체를 교체:
```tsx
{isChatPaywallCopyEnabled() ? (
  <>회사는 이용자가 결제 전에 서비스의 내용을 확인할 수 있도록{" "}
  <strong>이야기 만들기 대화의 앞부분을 무료로 제공</strong>하며, 결제 화면에서 위 환불 제한 사실을
  안내합니다. 이용자는 무료 구간을 통해 구매 여부를 충분히 판단하신 후 결제해 주시기 바랍니다.</>
) : (
  <>회사는 이용자가 결제 전에 완성될 동화책의 내용을 확인할 수 있도록{" "}
  <strong>무료 미리보기를 제공</strong>하며, 결제 화면에서 위 환불 제한 사실을 안내합니다.
  이용자는 무료 미리보기를 통해 구매 여부를 충분히 판단하신 후 결제해 주시기 바랍니다.</>
)}
```

(c) 8조 ② 첫 항목 — `LegalList` items 첫 줄:
```tsx
isChatPaywallCopyEnabled()
  ? "회사의 귀책사유로 결제한 동화책이 완성되지 않은 경우"
  : "결제한 동화책이 완성되지 않은 경우",
```

- [ ] **Step 5: REFUND-OPS에 새 시나리오**

`docs/REFUND-OPS.md`의 `### 🟡 1회 재량 환불` 표에 한 줄 추가:

```markdown
| **결제 후 아이가 이야기를 끝내지 않아 책이 없음** | Q3 페이월 도입으로 **새로 생긴 경로**. 회사 귀책이 아니므로 8조 ②가 아니다(항목이 "회사의 귀책사유로"로 한정됨). 다만 부모 입장에선 "돈 냈는데 책이 없다"라 1회 재량 대상으로 둔다. `[확인법]` stories.current_question < 10 && payment_status = paid |
```

- [ ] **Step 6: 검증**

```bash
npm test && npm run typecheck
```
Expected: PASS. 특히 `legalDocs.test.ts`의 `/제17조 제2항 제5호/` · `/청약철회가 제한/` · `/전액 환불/` 세 assert가 계속 통과해야 한다(개정해도 이 표현들은 남는다).

- [ ] **Step 7: 커밋**

```bash
git add src/lib/chatPaywallFlag.ts src/lib/checkoutProduct.ts src/components/TermsConsent.tsx src/pages/Terms.tsx docs/REFUND-OPS.md
git commit -m "feat(페이월): 법적 문구 3종을 플래그로 분기 — OFF면 화면 문구도 현행 동일"
```

---

### Task 7: 계측 — 스테이지 3종 + 순서표

🔴 `funnelClient.ts`(타입)와 `_shared/clientFunnelStages.ts`(**서버 화이트리스트**) **양쪽**에 넣어야 한다.
한쪽만 하면 서버가 조용히 버린다.

**Files:**
- Modify: `src/lib/funnelClient.ts` · `supabase/functions/_shared/clientFunnelStages.ts` · `docs/DASHBOARD.md:48,74`

- [ ] **Step 1: 클라 타입에 추가**

`src/lib/funnelClient.ts`의 `ClientFunnelStage` union에서 `'paywall_shown'` **다음**에:

```ts
  /**
   * [Q3 페이월 2026-08-30] 챗 한가운데 페이월. `paywall_shown`(미리보기 뒤)과 **다른 축**이라
   * 재사용하지 않는다 — 합치면 두 모델이 섞여 어느 쪽 전환인지 영영 못 가린다.
   * 순서도 뒤집힌다: 이건 `preview_reached` **앞**에 온다.
   */
  | 'chat_paywall_shown'
  /** 부모 게이트 통과 = 어른이 실제로 관여했다. shown 대비 비율이 게이트 난이도의 실측이다. */
  | 'chat_paywall_gate_passed'
  /** "나중에 할게요". dismissed/shown이 높으면 Q3이 이르다는 뜻이다. */
  | 'chat_paywall_dismissed'
```

- [ ] **Step 2: 서버 화이트리스트에 추가**

`supabase/functions/_shared/clientFunnelStages.ts`의 `CLIENT_FUNNEL_STAGES` 배열에서 `"paywall_shown",` 다음:

```ts
  // [Q3 페이월] 챗 중간 페이월. paywall_shown과 별도 축 — 순서가 뒤집히므로 합치면 안 된다.
  "chat_paywall_shown",
  "chat_paywall_gate_passed",
  "chat_paywall_dismissed",
```

- [ ] **Step 3: DASHBOARD 순서표**

`docs/DASHBOARD.md:48` 근처 `WHEN` 목록에서 `'preview_reached'` **앞**에 넣는다:

```sql
    WHEN 'chat_paywall_shown'    THEN '5a. 챗 페이월 열림'
    WHEN 'chat_paywall_gate_passed' THEN '5b. 부모 확인 통과'
```

그리고 `:74`의 서수 줄을 고친다:

```sql
    WHEN 'chat_paywall_shown' THEN 9 WHEN 'chat_paywall_gate_passed' THEN 9.5
    WHEN 'preview_reached' THEN 10 WHEN 'paywall_shown' THEN 11
```

- [ ] **Step 4: ChatPaywall·StoryStudio에 발화 배선**

`ChatPaywall`의 `onPass`에 `void trackFunnel("chat_paywall_gate_passed")`, `onDismiss` 호출부에
`void trackFunnel("chat_paywall_dismissed")`를 붙인다. `chat_paywall_shown`은 Task 3에서 이미 붙었다.

- [ ] **Step 5: 검증**

```bash
npm test && npm run typecheck && npm run docs-lint
```
Expected: 전부 PASS

- [ ] **Step 6: 커밋**

```bash
git add src/lib/funnelClient.ts supabase/functions/_shared/clientFunnelStages.ts docs/DASHBOARD.md src/components/ChatPaywall.tsx src/pages/StoryStudio.tsx
git commit -m "feat(페이월): 챗 페이월 스테이지 3종 + 퍼널 순서 정정"
```

---

## Phase 5 — 통합 (Task 8)

**목표:** 부모가 결제하면 아이가 하던 이야기가 그 자리에서 이어진다.

**성공기준** — 로컬에서 두 플래그를 켜고 실측
1. Q1·Q2·Q3이 정상 진행된다
2. Q3 답변 후 Q4 요청에서 페이월이 뜬다
3. 부모 게이트 오답 → 결제 버튼 없음
4. 페이월 상태에서 **새로고침** → 다시 페이월 (Q4 진행 불가)
5. 페이월 상태에서 **오프라인** → 폴백 카드로 진행되지 않는다
6. 결제 완료 → **새로고침 없이** Q4가 이어진다
7. 두 플래그를 끄면 Q1~Q10 전부 진행되고 문구가 현행과 동일
8. `npm run verify` 클린 + reviewer PASS

**여기까지 끝나면 push 1회 + PR.**

---

### Task 8: StoryStudio 통합 — 렌더와 결제 후 재개

**Files:**
- Modify: `src/pages/StoryStudio.tsx`
- Test: 수동 시나리오(아래)

> 🔴 **착수 전 사이징 1회 필요.** 아래 사실이 이 태스크의 크기를 정한다 —
> 다른 태스크와 달리 여기만 미확정이다. Task 1~7을 먼저 하고 이걸 마지막에 연다.

**확인된 사실**
- 결제 시트는 **별도 컴포넌트가 아니라 `PreviewStory` 안에 인라인**이다(가격 렌더 `PreviewStory.tsx:4273,4339`, 게이트 판정 `:2101`). `src/components/`에 재사용 가능한 시트가 없다.
- 결제 라이브러리는 이미 분리돼 있다 — `payments.ts:requestPayment`(85) · `storyPersistence.ts`의 주문 발급(146). **Toss 결제위젯**은 DOM 마운트 지점을 요구한다(`payments.ts:140` — `setAmount → renderPaymentWindow → on('paymentRequest') → requestPayment`).
- ✅ **로그인 단계는 필요 없다.** ADR-0026이 챗 진입에 로그인을 요구하므로 Q3 시점엔 항상 정식 계정 세션이다. 익명 로그인은 2026-08-14에 폐지됐다(`signInAnonymously` 호출부 0건). `resolvePayGate`는 방어로만 통과시킨다.
- 초상은 `resolveCharacterPortraitUrl(customCharacter, storyBible)`로 얻는다 — `StoryStudio.tsx:595`가 `character` 조립에 쓰는 것과 같은 함수다.

**두 갈래 — 추천은 A**

| | 내용 | 대가 |
|---|---|---|
| **A. 시트를 컴포넌트로 추출** (추천) | `PreviewStory`의 결제 시트를 `src/components/CheckoutSheet.tsx`로 빼고 두 화면이 같은 것을 쓴다 | PreviewStory 회귀 위험. 단 **결제 코드가 한 벌로 유지된다** |
| B. StoryStudio에 결제 진입 별도 구현 | 라이브러리 함수를 직접 부른다 | **결제 경로가 두 벌**이 된다 — 심사·환불·원장이 갈리는 최악 |

B는 결제 코드 이원화라 안전 요구와 정면 충돌한다. **A로 간다.**

- [ ] **Step 1: 결제 시트 추출**

`PreviewStory`의 결제 시트를 `src/components/CheckoutSheet.tsx`로 옮긴다.
**동작 변경 0** — props로 받는 것만 바꾸고 내부 로직·문구·게이트 판정은 그대로 옮긴다.
`PreviewStory`가 먼저 그 컴포넌트를 쓰도록 바꾸고, **이 시점에 PreviewStory 결제가 현행과 동일한지 확인한 뒤** 다음 단계로 간다.

- [ ] **Step 2: 페이월 렌더**

`chatPaywallOpen`이 true면 챗 입력 영역 대신 `<ChatPaywall>`을 띄운다.

```tsx
{chatPaywallOpen && (
  <ChatPaywall
    portraitUrl={resolveCharacterPortraitUrl(customCharacter, storyBible) ?? undefined}
    onPay={() => { void trackFunnel("payment_started"); setCheckoutOpen(true); }}
    onDismiss={() => { void trackFunnel("chat_paywall_dismissed"); navigate("/library"); }}
  />
)}
{checkoutOpen && <CheckoutSheet storyId={dbStoryIdRef.current} onClose={() => setCheckoutOpen(false)} />}
```

- [ ] **Step 3: 결제 후 재개**

결제 성공 콜백에서 `chatPaywallOpen`·`checkoutOpen`을 내리고 막혔던 질문을 다시 요청한다.
`flushPendingQuestion`(1348 경로)이 이미 "보류된 질문을 다시 쏘는" 장치다 — **새 재개 경로를 만들지 않고 그것을 부른다.**
서버는 이제 `payment_status = paid`를 보므로 같은 요청이 통과한다.

- [ ] **Step 3: 수동 검증 시나리오**

로컬에서 `CHAT_PAYWALL_Q3=on` + `VITE_CHAT_PAYWALL_Q3=on`으로 각각 확인한다.

1. **무료 구간** — Q1·Q2·Q3이 정상 진행된다
2. **게이트** — Q3 답변 후 Q4 요청에서 페이월이 뜬다
3. **부모 게이트** — 오답이면 결제 버튼이 안 나온다
4. **복원 바이패스** — 페이월 상태에서 새로고침 → 다시 페이월(Q4 진행 불가)
5. **네트워크 바이패스** — 페이월 상태에서 오프라인 → 폴백 카드로 진행되지 않는다
6. **플래그 OFF** — 두 플래그를 끄면 Q1~Q10이 전부 진행되고 문구가 현행과 동일하다

- [ ] **Step 4: 최종 검증**

```bash
npm run verify
```
Expected: PASS

- [ ] **Step 5: reviewer 통과 후 커밋·PR**

```bash
git add src/pages/StoryStudio.tsx
git commit -m "feat(페이월): Q3 페이월 렌더 + 결제 후 재개 (플래그 OFF 기본)

Reviewed-by: reviewer (PASS)"
git push -u origin feat/chat-paywall-q3
gh pr create --base main --title "feat(페이월): Q3 챗 페이월 — 플래그 뒤 배선" --body "..."
```

---

## 배포 (머지 후, WORKFLOW §8.0)

```bash
node scripts/edge_deps.ts supabase/functions/_shared/chatPaywallGate.ts \
  supabase/functions/_shared/featureFlags.ts supabase/functions/_shared/validateRequestBody.ts \
  supabase/functions/_shared/clientFunnelStages.ts
# 위가 뱉은 함수 전부를 --project-ref your-project-ref 로 배포
# (실행하면 chat-summary-titles·generate-story-pages·generate-tts·story-hints·
#  story-questions·track-funnel 6개가 나온다 — 아래는 그중 놓치기 쉬운 한 곳을 못박아 둔다)
```

🔴 **`track-funnel`을 빠뜨리지 않는다.** `supabase/functions/_shared/clientFunnelStages.ts`는
`track-funnel`의 의존 파일이다 — 이 함수를 재배포하지 않으면 이번에 추가한 퍼널 스테이지 3종
(`chat_paywall_shown`·`chat_paywall_gate_passed`·`chat_paywall_dismissed`)이 배포된 `track-funnel`의
낡은 화이트리스트엔 없어서 **"unknown stage"로 조용히 400 거부**된다 — `clientFunnelStages.ts`
자신의 주석이 2026-08-01에 기록한 것과 같은 실패 모양이다.

🔴 **플래그는 켜지 않는다.** 토스 회신 전까지 `CHAT_PAYWALL_Q3`·`VITE_CHAT_PAYWALL_Q3` 둘 다 미설정.
배포 후 실측 = "플래그 OFF에서 챗 Q1~Q10이 정상 진행되고 결제 화면 문구가 현행과 같다".

---

## 🔑 플래그를 켤 때 (체크리스트 — 이 문서가 정본)

> **왜 여기 있나** — 이 기능은 «짓고 끄고 머지»했으므로, 실제로 켜는 사람은 **몇 주 뒤의 다른
> 세션**이다. 켤 때 해야 할 일이 코드 주석·리뷰 원장(`.superpowers/`, 세션 스크래치라 다음
> 세션이 읽을 이유가 없다)·PR 대화에 흩어져 있으면 그 사람은 **켜는 스위치만 보고 켠다.**
> 아래는 그 흩어진 것을 한 곳에 모은 것이고, 출처는 전부 코드 주석과 이 브랜치의 원장이다.
> 새 항목을 지어내지 않았다 — 여기 없는 것이 필요해지면 그 자리 주석부터 고칠 것.

### A. 켜기 **전**에 끝나 있어야 하는 것 (편집장 소관 — AI가 대신 정하지 않는다)

- [x] **미리 구운 사물 샷을 계속 쓸지 판정 — 종결(ADR-0051)** (2026-09-02) — 인물이 없는 쪽
      31쪽을 화풍 3벌씩 미리 구워 두었고(93장), **켜는 날에도 모든 쪽에서 그대로 쓴다.**
      한때 「무료 구간(p2)만」으로 좁혀 두었으나 **되돌렸다** — 그 분기의 근거(«무료 쪽이라
      정적으로 내줘도 안 샌다»)는 **이 플래그가 켜지는 순간 뜻을 잃기** 때문이다(무료 미리보기
      3장이 폐지되면 책의 모든 쪽이 결제 뒤가 된다). 편집장 판정: **지금 유저가 0이고 유저는
      켜는 날 온다 — 오늘의 모델에 맞춰 가르면 낡을 코드를 미리 쓰는 것.**
      ⇒ **이 플래그를 켤 때 사물 샷 쪽에서 할 일은 없다.** 감수한 것(URL을 훑으면 결제 없이
      «글자도 인물도 이야기도 없는 사물 그림» 한 장을 받을 수 있다)과 되돌리는 법은 ADR-0051.
      `[확인법]` `grep -c 'ADR-0051' src/lib/objectShotArt.ts` 가 1 이상이면 판정이 코드에 박혀 있다.

- [ ] **결제 시트 카피 재저작** — `CheckoutSheet.tsx` STEP 2의 `DialogTitle`("전체 동화책 받기")·
      `DialogDescription`(sr-only, "전체 N페이지 삽화를 완성해 내 책장에 저장합니다")·**서비스
      제공기간 줄**, 그리고 `CheckoutValueStack`(`checkoutProduct.ts`의 `CHECKOUT_VALUE_STACK`).
      넷 다 **레거시 즉시인도 모델**의 문장이다 — Q4 결제 시점엔 책이 아직 없다(Q1~Q3만 답한
      상태). `PAYWALL_CTA_ACTION`이 라운드 3~5에서 겪은 것과 같은 오도이고, 처방도 같다:
      화면별로 쪼개거나(레거시 화면은 그대로, `ChatPaywall` 경유는 새 문장) 편집장이 재저작.
      근거 주석 = `CheckoutSheet.tsx` STEP 2 상단 · `checkoutProduct.ts`.
- [ ] **`_PENDING_EDITOR` 상수 전수 확정** — `grep -rn "_PENDING_EDITOR" src/`가 진실.
      현재 다섯: `CHAT_PAYWALL_CTA_ACTION_ON_PENDING_EDITOR`("끝까지 만들고 책 받기" — **결제
      결정이 일어나는 그 버튼**) · `CHAT_CHECKOUT_SAVE_PENDING_TITLE/DESC_PENDING_EDITOR`(저장
      대기 가드 토스트, 2개) · `CHAT_CHECKOUT_OPEN_FAILED_TITLE/DESC_PENDING_EDITOR`(결제 화면
      열기 실패 토스트, 2개). 전부 AI가 임시로 지은 문구라 편집장 확인 없이는 부모에게 보이면
      안 된다. 확정되면 그 상수 한 줄씩만 바꾼다.
- [ ] **부모 게이트 재무장 사각지대 — `canOpenChatCheckout` 실패 시** — `chatPaywallGateKey`
      (`useReopenKey(!checkoutOpen)`, `StoryStudio.tsx:661`)는 **시트가 닫히는 전이**에서만
      올라간다(선언부 주석 근거). 부모가 덧셈을 풀어 `ChatPaywall`의 `passed`가 true가 된 뒤
      `openChatCheckout`이 `canOpenChatCheckout(dbStoryIdRef.current)`에서 실패하면
      (`StoryStudio.tsx:3135` — 예: DB row 생성이 아직 안 끝남) 시트는 **한 번도 안 열려서**
      `checkoutOpen`이 true였던 적이 없다 → 재무장 key가 그대로고, `ChatPaywall` 인스턴스도
      죽지 않아 `passed`가 true로 남는다. 즉 ₩9,900 결제 버튼이 **재확인 없이 노출된 채**
      방치된다 — 코드 주석은 이 상태를 "부모가 버튼을 다시 누를 수 있는 복구 가능한 상태"라
      부르지만, 그 창에서 화면을 만지는 사람이 아이일 위험은 이 재무장 key 자체를 만든 이유와
      같다. 나중에 `canOpenChatCheckout`이 성공해 시트가 열리면 `adultVerifiedInitially`
      (`StoryStudio.tsx:3896`)를 그대로 물려받아 **두 번째 확인도 없이** 통과한다. 의도적으로
      선택된 경로다(지금 고치자는 게 아니다) — 켤 때 편집장이 의식적으로 판정할 것: 이 실패
      창이 실제로 얼마나 자주·얼마나 길게 열리는지, 그리고 그동안 버튼이 노출된 채 방치되는
      위험을 감수할지 아니면 (예: `passed`도 함께 리셋하는) 별도 처방을 먼저 넣을지.
- [ ] **편집장 실기기 육안 판정** — **실제 챗 로그 위에 얹힌** 페이월을 폰에서 본다.
      task-8의 스크린샷 3장은 `ChatPaywall` **단독 중앙 렌더**라 배치가 다르다(하네스 한계,
      `task-8-report.md`에 명시). 볼 것: 주인공 초상 + 안내 카드가 세로로 붙어 있는 배치가
      «이 캐릭터가 말한다»로 읽히지 않는가(MON-P0-001로 페이월을 한 번 철거한 전례가 있다) ·
      입력 영역을 대체한 자리가 막다른 길로 보이지 않는가.

### B. 켜는 커밋에 **함께** 들어가야 하는 코드 변경

- [ ] **`LEGAL_VERSION` 범프 + 공지.** 플래그 ON은 약관 **2조 정의 · 7조 ③ · 8조 ②**를 함께
      바꾸고, 그중 8조 ② 1항을 «회사의 귀책사유로» 한정해 **이용자에게 불리하게 좁힌다** —
      `legalVersion.ts`의 판단 기준("이용자의 권리·의무가 실질적으로 바뀌었다")에 정확히
      해당한다. `LEGAL_VERSION`과 `LEGAL_EFFECTIVE_DATE`를 함께 올리고(같은 날짜여야 한다),
      약관 3조가 요구하는 공지를 낸다.
      🔴 **지금(플래그 OFF 상태) 범프하면 안 된다** — OFF 약관은 안 바뀌었으므로 시행일이
      거짓이 된다. 그래서 이 항목이 «켤 때»로 옮겨져 있다(리뷰 원장 Ruling).
      ⚠️ 범프 = **전 유저 재동의**다. 지금은 계정이 몇 개뿐이라 사실상 0원이지만, 미룰수록
      비싸진다는 것이 `legalVersion.ts` 주석의 교훈이다.

### C. 켜는 순서 — **둘을 한 배포 창에서 함께**

- [ ] `VITE_CHAT_PAYWALL_Q3`(문구) **+ 프런트 재배포** 와 `CHAT_PAYWALL_Q3`(Edge 게이트)를
      **같은 작업 창**에서 켠다. `VITE_`는 번들에 박히므로 재배포해야 반영된다.
      🔴 **어느 한쪽만 켜지 않는다.** 종전 이 문서와 `chatPaywallFlag.ts`에 적혀 있던
      *"프런트 먼저 → Edge 나중"* 은 **틀렸다**(2026-08-31 정정). 두 방향 모두 실제 노출을 만든다:
      - **문구 ON · 게이트 OFF** → 제공기간이 «결제와 동시에 **남은 이야기**가 모두 열려요»로
        바뀌는데 상품은 여전히 완성된 책을 즉시 준다. 그 문장이 뜨는 자리가 `/product-info`
        (**토스 심사가 보는 판매 상품 안내**)·`HomePage`·`PreviewStory` 결제 시트다.
        `RefundNotice`(전상법 17조 6항 고지)도 같은 모양으로 어긋난다.
      - **게이트 ON · 문구 OFF** → 약관 8조 ②가 «회사 귀책» 한정 없이 남는다. 현행 모델에선
        발생 불가라 무해했지만, 게이트가 켜지면 아이가 챗을 안 끝내는 것만으로 정상 발생한다 —
        O5-c가 존재하는 이유가 정확히 그 노출을 없애는 것이다.
      **롤백도 같은 규율**(한쪽만 되돌리면 위 두 상태 중 하나로 곧장 들어간다).

### D. 배포 — `track-funnel`을 빠뜨리지 않는다

- [ ] 위 §배포의 `edge_deps` 목록 전부를 `--project-ref your-project-ref`로 올린다.
      **`track-funnel`이 그중 가장 놓치기 쉽고, 놓치면 조용히 실패한다** — 배포된 함수의 낡은
      화이트리스트에 새 스테이지 3종이 없어 `400 "unknown stage"`로 거부되고, 화면엔 아무 일도
      안 일어난다. 그러면 페이월의 유일한 계기판이 **0으로 켜진다**(계측은 소급 수정 불가).

### E. 켠 **직후** 실측 (AI가 직접 — 사람에게 넘기지 않는다)

- [ ] `/product-info`와 결제 시트의 **제공기간 문장**이 새 모델 문장인지 (문구 플래그 반영 확인 =
      번들에 박혔는지의 실측. env 등록만 보지 말 것 — 번들을 열어 확인하는 전례가 있다)
- [ ] `/terms` **2조·7조③·8조**가 셋 다 새 문안이고 시행일이 방금 올린 값인지
- [ ] 미결제 계정으로 Q4를 시도해 **403 → 페이월**이 뜨고, 새로고침·이어하기·재시도 어느
      경로로도 Q4를 못 받는지 (성공기준 2)
- [ ] 결제 후 **Q4가 이어지는지**(새로고침 불필요 — 성공기준 3)
- [ ] `/admin` 계기판에 `5a. 챗 페이월 열림`이 실제로 잡히는지 (= D가 됐다는 증거)
