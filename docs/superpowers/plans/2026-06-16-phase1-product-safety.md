# Phase 1 — 즉효 제품안전 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development 또는 superpowers:executing-plans. Steps use checkbox (`- [ ]`). **비자명 변경은 commit 전 reviewer 에이전트 호출 (DoD).**

**Goal:** 싸고 임팩트 큰 P0 4개로 제품을 즉시 더 안전하게 — ①키 health-check(throttle/소진 탐지) ②`FREE_QUESTION_LIMIT` 상수화(수익누수 방지) ③배포추적(edited-not-deployed) ④dead code 삭제.

**Architecture:** 대부분 국소 변경 + 신규 edge function 1개(health-check) + CI step 1개. Phase 0 안전망(CI/typecheck/test/husky/reviewer) 아래서 진행 — 각 변경 후 `npm run typecheck` + `npm test` 증거 첨부.

**Tech Stack:** Vite+React+TS(프런트), Supabase Edge(Deno), node:test, GitHub Actions.

**근거:** 리스크 재분류 — F(키 무탐지, 오늘 수시간 손실)·E(FREE 하드코딩 수익누수)·G(미배포 반복)·P(dead code). 전부 비용 下.

**순서:** Task 1(dead code, 즉효) → 2(FREE 상수) → 3(배포추적) → 4(health-check, 가장 큼).

---

## File Structure

| 파일 | 책임 | 신규/수정/삭제 |
|---|---|---|
| `supabase/functions/guided-chat/` | DEPRECATED 함수 | **삭제** |
| `supabase/functions/_shared/pipeline/data/koreanRhythm.ts` / `koreanMasterworkPatterns.ts` | import 0 | **삭제** |
| `src/lib/storyConstants.ts` | `FREE_QUESTION_LIMIT` + 검증 | 수정 |
| `src/pages/StoryStudio.tsx` | 하드코딩 5/4 → 상수 | 수정 |
| `.github/workflows/deploy-reminder.yml` | 변경된 edge function 배포 리마인더 | 신규 |
| `supabase/functions/health-check/index.ts` | 키 유효·지연 점검 | 신규 |

---

## Task 1: Dead code 삭제 (즉효, 위험 0)

**Files:** 삭제 — `supabase/functions/guided-chat/`, `_shared/pipeline/data/koreanRhythm.ts`, `_shared/pipeline/data/koreanMasterworkPatterns.ts`

- [ ] **Step 1: 사용처 0 재확인 (삭제 전 안전)**

Run:
```bash
grep -rn "guided-chat" src/ supabase/functions/ | grep -v "supabase/functions/guided-chat/"
grep -rn "koreanRhythm\|koreanMasterworkPatterns" supabase/functions/ --include="*.ts" | grep -vE "data/koreanRhythm.ts:|data/koreanMasterworkPatterns.ts:"
```
Expected: **둘 다 출력 0줄** (참조 없음). 한 줄이라도 나오면 그 파일은 삭제 보류.

- [ ] **Step 2: 삭제**

```bash
git rm -r supabase/functions/guided-chat
git rm supabase/functions/_shared/pipeline/data/koreanRhythm.ts
git rm supabase/functions/_shared/pipeline/data/koreanMasterworkPatterns.ts
```

- [ ] **Step 3: 검증 (남은 코드가 깨지지 않음)**

Run: `npm test`
Expected: 44 pass (koreanRhythm 등 테스트가 있었다면 같이 사라졌을 수 있음 — fail 0이면 OK)

Run: `npm run typecheck`
Expected: exit 0

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: delete dead code (guided-chat, koreanRhythm, koreanMasterworkPatterns)"
```

---

## Task 2: `FREE_QUESTION_LIMIT` 상수화 + Sprout/Strong 검증

**Files:**
- Modify: `src/lib/storyConstants.ts` (상수 + 검증)
- Modify: `src/pages/StoryStudio.tsx:368` (하드코딩 5 → import), `:843` (`=== 4` → 파생)

- [ ] **Step 1: 상수 + 개발용 검증 추가 (storyConstants.ts)**

`src/lib/storyConstants.ts`의 `STORYBOOK_PAGE_COUNT` 정의 아래에 추가:

```ts
/**
 * 무료 질문 한도 — 이 수를 초과하면 결제 게이트(전환 후크).
 * 미리보기는 한도 직전(FREE_QUESTION_LIMIT - 1)에 노출.
 * ⚠️ 반드시 두 레벨의 총 질문 수보다 작아야 함 (그래야 결제 유도가 성립).
 */
export const FREE_QUESTION_LIMIT = 5;
export const PREVIEW_AFTER_QUESTION = FREE_QUESTION_LIMIT - 1; // Q4 경계에서 미리보기

// 개발 시 즉시 위반 검출 (Sprout/Strong 비대칭·수익누수 방지)
if (FREE_QUESTION_LIMIT >= SPROUT_QUESTION_COUNT) {
  throw new Error(
    `FREE_QUESTION_LIMIT(${FREE_QUESTION_LIMIT})은 SPROUT_QUESTION_COUNT(${SPROUT_QUESTION_COUNT})보다 작아야 합니다.`,
  );
}
```
(STRONG은 SPROUT보다 크므로 SPROUT 검증만으로 충분.)

- [ ] **Step 2: StoryStudio에서 import + 치환**

`src/pages/StoryStudio.tsx` 상단 import에 추가 (기존 storyConstants import이 있으면 거기에 합침):
```ts
import { FREE_QUESTION_LIMIT, PREVIEW_AFTER_QUESTION } from '@/lib/storyConstants';
```

368행 교체:
```ts
// before
  const freeQuestionLimit = 5;
// after
  const freeQuestionLimit = FREE_QUESTION_LIMIT;
```

843행 부근의 미리보기 트리거 `nextQ === 4` 교체:
```ts
// before
          !hasPaid && nextQ === 4 && !hasShownPreviewSample;
// after
          !hasPaid && nextQ === PREVIEW_AFTER_QUESTION && !hasShownPreviewSample;
```

> 주의: `nextQ === 4`가 파일 내 다른 의미로 더 있는지 `grep -n "=== 4" src/pages/StoryStudio.tsx`로 확인 후, **미리보기 트리거 1곳만** 치환.

- [ ] **Step 3: 검증**

Run: `npm run typecheck` → exit 0
Run: `grep -n "freeQuestionLimit = 5\|nextQ === 4" src/pages/StoryStudio.tsx` → 출력 0 (하드코딩 제거됨)
Run: `npm test` → 44 pass

- [ ] **Step 4: Commit**

```bash
git add src/lib/storyConstants.ts src/pages/StoryStudio.tsx
git commit -m "refactor: extract FREE_QUESTION_LIMIT constant + Sprout/Strong validation (revenue-leak guard)"
```

> Phase 3(서버측 게이트)에서 이 상수를 Edge에서도 재사용. 지금은 프런트 단일화 + 검증.

---

## Task 3: 배포 리마인더 (edited-not-deployed)

**Files:**
- Create: `.github/workflows/deploy-reminder.yml`

main push 시 변경된 edge function을 감지해 **"이 함수들 배포하라"**를 Actions 요약에 출력. (자동 배포는 안 함 — CLAUDE.md 룰: 배포는 사람이 검수 후.)

- [ ] **Step 1: 워크플로 작성**

Create `.github/workflows/deploy-reminder.yml`:

```yaml
name: Deploy reminder

on:
  push:
    branches: [main]

jobs:
  remind:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 2
      - name: List changed edge functions
        run: |
          CHANGED=$(git diff --name-only HEAD~1 HEAD -- 'supabase/functions/' \
            | sed -E 's#supabase/functions/##; s#/.*##' \
            | grep -v '^_shared$' | sort -u)
          SHARED=$(git diff --name-only HEAD~1 HEAD -- 'supabase/functions/_shared/' | head -1)
          {
            echo "## 🚀 Edge Function 배포 리마인더"
            if [ -n "$CHANGED" ]; then
              echo "변경된 함수 — **배포 필요**:"
              for f in $CHANGED; do echo "- \`supabase functions deploy $f\`"; done
            fi
            if [ -n "$SHARED" ]; then
              echo ""
              echo "⚠️ \`_shared/\` 변경됨 — 이를 import하는 **모든 함수 재배포** 필요."
            fi
            if [ -z "$CHANGED" ] && [ -z "$SHARED" ]; then
              echo "edge function 변경 없음 — 배포 불필요."
            fi
          } >> "$GITHUB_STEP_SUMMARY"
```

- [ ] **Step 2: 검증 (로컬 모의)**

Run (로컬에서 로직 확인):
```bash
git diff --name-only HEAD~1 HEAD -- 'supabase/functions/' | sed -E 's#supabase/functions/##; s#/.*##' | grep -v '^_shared$' | sort -u
```
Expected: 직전 커밋이 edge function을 건드렸으면 함수명 목록, 아니면 빈 출력 (로직 정상).

- [ ] **Step 3: Commit + push 후 확인**

```bash
git add .github/workflows/deploy-reminder.yml
git commit -m "ci: deploy reminder — list changed edge functions in job summary"
```
push 후 Actions의 "Deploy reminder" 잡 → Summary에 리마인더 출력되는지 확인.

---

## Task 4: 키 health-check edge function

**Files:**
- Create: `supabase/functions/health-check/index.ts`

OpenAI(텍스트 1토큰) + Gemini(작은 이미지) 핑 → 지연·성공 측정 → `{openai, gemini, status}` 반환. 느리거나 실패면 **503**(외부 모니터가 잡게). 오늘 throttle 키를 자동 탐지하는 게 목적.

- [ ] **Step 1: 함수 작성**

Create `supabase/functions/health-check/index.ts`:

```ts
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { handleCors } from "../_shared/cors.ts";
import { corsHeaders } from "../_shared/constants.ts";
import { fetchWithTimeout } from "../_shared/fetchWithTimeout.ts";
import { getImageModelUrl, FALLBACK_MODEL } from "../_shared/imageModels.ts";

// 임계값: 이보다 느리면 throttle 의심 → unhealthy
const SLOW_MS = 30_000;

async function checkOpenAI(key: string): Promise<{ ok: boolean; ms: number; error?: string }> {
  const t = Date.now();
  try {
    const r = await fetchWithTimeout("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      timeoutMs: SLOW_MS,
      body: JSON.stringify({ model: "gpt-4o", messages: [{ role: "user", content: "ping" }], max_completion_tokens: 1 }),
    });
    const ms = Date.now() - t;
    if (!r.ok) return { ok: false, ms, error: `HTTP ${r.status}: ${(await r.text()).slice(0, 120)}` };
    return { ok: ms < SLOW_MS, ms };
  } catch (e) {
    return { ok: false, ms: Date.now() - t, error: e instanceof Error ? e.message : String(e) };
  }
}

async function checkGemini(key: string): Promise<{ ok: boolean; ms: number; error?: string }> {
  const t = Date.now();
  try {
    const r = await fetchWithTimeout(getImageModelUrl(FALLBACK_MODEL), {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      timeoutMs: SLOW_MS,
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: "a small red dot, white background" }] }],
        generationConfig: { responseModalities: ["IMAGE"] },
      }),
    });
    const ms = Date.now() - t;
    if (!r.ok) return { ok: false, ms, error: `HTTP ${r.status}: ${(await r.text()).slice(0, 120)}` };
    return { ok: ms < SLOW_MS, ms };
  } catch (e) {
    return { ok: false, ms: Date.now() - t, error: e instanceof Error ? e.message : String(e) };
  }
}

serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  const OPENAI = Deno.env.get("OPENAI_API_KEY");
  const GEMINI = Deno.env.get("GEMINI_API_KEY");

  const openai = OPENAI ? await checkOpenAI(OPENAI) : { ok: false, ms: 0, error: "OPENAI_API_KEY not set" };
  const gemini = GEMINI ? await checkGemini(GEMINI) : { ok: false, ms: 0, error: "GEMINI_API_KEY not set" };

  const healthy = openai.ok && gemini.ok;
  console.log(`[health-check] openai=${openai.ms}ms(${openai.ok}) gemini=${gemini.ms}ms(${gemini.ok})`);

  return new Response(
    JSON.stringify({ status: healthy ? "ok" : "degraded", openai, gemini, slowThresholdMs: SLOW_MS }),
    { status: healthy ? 200 : 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
});
```

- [ ] **Step 2: 배포 (Edge Function — 사람이)**

> 이 함수는 새 edge function이라 **배포가 필요** (CLAUDE.md 절대룰 #3). 사용자 안내:
```bash
supabase functions deploy health-check
```

- [ ] **Step 3: 동작 검증 (배포 후)**

Run (사용자):
```bash
curl -s -w "\nHTTP %{http_code} | %{time_total}s\n" \
  -H "Authorization: Bearer $SUPABASE_PUBLISHABLE_KEY" \
  "https://your-project-ref.supabase.co/functions/v1/health-check"
```
Expected: `status:"ok"` + 각 ms가 SLOW_MS 미만 + `HTTP 200`. 키가 throttle면 `degraded` + `HTTP 503`.

- [ ] **Step 4: 알림 연결 (인프라 — 문서화)**

외부 uptime 모니터로 알림 (코드 아님, 설정):
- UptimeRobot/BetterStack 무료 → 이 URL을 **15~30분 간격**으로 모니터 (매번 작은 이미지 1장 생성하므로 빈도 낮게 = 비용↓)
- HTTP 503 또는 응답 지연 시 이메일/슬랙 알림 → **유저보다 먼저** 키 문제 인지

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/health-check/index.ts
git commit -m "feat: health-check function — detect throttled/depleted OpenAI+Gemini keys"
```

---

## 검증 (Phase 1 완료 기준)
- [ ] dead code 3개 삭제 후 `npm test`·`typecheck` green
- [ ] `FREE_QUESTION_LIMIT` 상수화 — StoryStudio에 하드코딩 5/4 없음 + 검증 동작
- [ ] deploy-reminder가 push 시 변경 함수 목록 출력
- [ ] health-check 배포 후 curl → `ok`/200 (정상), 모니터 연결
- [ ] **각 비자명 변경에 reviewer 에이전트 PASS**

## Non-Goals (Phase 1 밖)
- 서버측 결제 게이트 (Phase 3 — 여기선 FREE 상수만 단일화)
- health-check의 deep/cheap 모드 분리·자체 cron 알림 (지금은 외부 모니터)
- lint 19개 정리 (Phase 4)

## 순서/규모
Task 1(삭제, 분) → 2(상수, 10분) → 3(CI, 15분) → 4(health-check, 1-2h). 총 ~반나절. 4만 Edge 배포 필요(사용자).
