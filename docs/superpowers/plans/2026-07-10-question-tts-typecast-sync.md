# 질문 TTS Typecast 전환 + 버블 순차 동기화 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 질문 플로우(버블1→버블2→질문→힌트) 읽어주기를 Typecast 아이 목소리로 교체하고, "텍스트 등장 = 오디오 시작, 오디오 종료 = 다음 등장" 순차 동기화를 구현한다.

**Architecture:** 서버는 `generate-tts`의 `kind:"question"` 분기 1곳을 Google TTS → 기존 Typecast 어댑터 + `child` 보이스 재사용으로 교체하고 캐시를 글로벌 텍스트 해시(`q2/{hash}.mp3`)로 전환한다. 프론트는 `useBubbleSequencer`의 reveal 시점을 "오디오 재생 시작 성공"으로 옮기고 1.5초 타이머를 진짜 폴백으로 강등한다. 스펙: `docs/superpowers/specs/2026-07-10-question-tts-typecast-sync-design.md`.

**Tech Stack:** Vite+React 18+TS (프론트), Supabase Edge Functions/Deno (서버), node:test (순수 로직 테스트 — vitest는 이 환경에서 hang).

## Global Constraints

- 브랜치: `feat/question-tts-typecast` (이미 생성됨, origin/main 기반). main 직접 커밋 금지. 커밋 전 `git branch --show-current` 확인.
- 타입 게이트는 **반드시 `npm run typecheck`** (tsconfig.app.json = CI 동일). `npm run build` 금지(이 환경 25분+).
- 테스트는 `npm test`(= node --test) 또는 `node --test <file>`. Edge Function(Deno) 파일은 npm typecheck 대상 아님 — 순수 로직만 테스트로 커버.
- Edge Function 배포는 **사용자가 main 머지 후** `supabase functions deploy generate-tts` (내가 실행 금지).
- 실패 안전 불변: 어떤 신호 조합에서도 버블 체인은 완주해야 함 (기존 `bubbleScheduler` 철학 유지).
- 책 읽어주기(kind=page)·companion OFF UI·힌트 읽어주기는 건드리지 않음 (스펙 §4.3 비범위).
- 커밋: Conventional Commits 한 줄. pre-commit이 npm test를 자동 실행함.

---

### Task 1: 서버 — 캐시 키 글로벌화 + question 분기 Typecast 교체

**Files:**
- Modify: `supabase/functions/_shared/tts/ttsHelpers.ts:32-35` (questionCacheKey)
- Modify: `supabase/functions/_shared/tts/ttsHelpers.test.ts:34-36`
- Modify: `supabase/functions/generate-tts/index.ts:11-12` (imports), `:47-96` (question 분기)
- Delete: `supabase/functions/_shared/tts/questionVoice.ts`, `supabase/functions/_shared/tts/questionVoice.test.ts`

**Interfaces:**
- Consumes: `getTtsAdapter()` (`_shared/tts/ttsAdapter.ts`), `resolveVoice("child")` (`_shared/tts/personas.ts`) — 기존 그대로.
- Produces: `questionCacheKey(textHash: string): string` → `"q2/{hash}.mp3"` (storyId 파라미터 제거). 응답 shape `{audioUrl, cached}` 불변.

- [ ] **Step 1: 실패하는 테스트로 교체**

`ttsHelpers.test.ts`의 기존 questionCacheKey 테스트(34-36행)를 다음으로 교체:

```ts
test("questionCacheKey: 글로벌 q2/{hash}.mp3 (스토리 무관 — 저작 텍스트 유저 간 공유)", () => {
  assert.equal(questionCacheKey("deadbeef"), "q2/deadbeef.mp3");
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test supabase/functions/_shared/tts/ttsHelpers.test.ts`
Expected: FAIL (인자 2개 시그니처라 "q2/deadbeef.mp3" 불일치)

- [ ] **Step 3: 헬퍼 구현**

`ttsHelpers.ts`의 `questionCacheKey`를 교체:

```ts
/** 질문 음성 캐시 경로 — story-tts/q2/{textHash}.mp3.
 * 글로벌(스토리 무관): Sprout 저작 결정론 텍스트는 유저 간 동일 → 교차 유저 캐시 공유.
 * q2 = Typecast child 음성 버전 (구 q-{hash} = Google 음성과 분리 — 혼입 방지). */
export function questionCacheKey(textHash: string): string {
  return `q2/${textHash}.mp3`;
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test supabase/functions/_shared/tts/ttsHelpers.test.ts`
Expected: PASS (전체)

- [ ] **Step 5: generate-tts question 분기 교체**

`generate-tts/index.ts` 12행 import 삭제:

```ts
import { synthesizeQuestion, QuestionTtsNotConfiguredError } from "../_shared/tts/questionVoice.ts";
```

question 분기(47-96행)를 다음으로 교체 — **rate limit 블록(57-81행)은 그대로 유지**하고 캐시 키·합성 부분만 변경:

```ts
    // ── 질문 읽어주기(Typecast child 고정, 글로벌 텍스트 해시 캐시) ──
    // 저작 결정론 텍스트(Sprout)는 유저 간 동일 → q2/{hash} 공유로 합성 비용이 코퍼스당 1회로 수렴.
    if (kind === "question") {
      const normQ = normalizeTextForTts(text);
      const qKey = questionCacheKey(hashTextForCache(normQ)); // "q2/{hash}.mp3"
      const [qDir, qFile] = qKey.split("/");
      const { data: qListed } = await supabase.storage.from(BUCKET).list(qDir, { search: qFile });
      if (qListed?.some((o) => o.name === qFile)) {
        const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(qKey);
        return successResponse({ audioUrl: pub.publicUrl, cached: true });
      }
      // ── 비용 가드(캐시 미스 시에만 = 실제 합성 직전). 캐시 히트는 위에서 이미 반환됨(비용 0). ──
      // (기존 57-81행 rate limit try/catch 블록 그대로)
      const qAdapter = getTtsAdapter();
      let qBytes: Uint8Array;
      try {
        qBytes = await qAdapter.synthesize(normQ, resolveVoice("child"));
      } catch (e) {
        if (e instanceof TtsNotConfiguredError) return errorResponse("TTS_NOT_CONFIGURED", 501);
        throw e;
      }
      const { error: qUp } = await supabase.storage.from(BUCKET).upload(qKey, qBytes, {
        contentType: "audio/mpeg", upsert: true,
      });
      if (qUp) throw qUp;
      const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(qKey);
      return successResponse({ audioUrl: pub.publicUrl, cached: false });
    }
```

- [ ] **Step 6: questionVoice 파일 삭제 + 참조 0 확인**

```bash
git rm supabase/functions/_shared/tts/questionVoice.ts supabase/functions/_shared/tts/questionVoice.test.ts
grep -rn "questionVoice\|synthesizeQuestion\|GOOGLE_TTS_API_KEY" supabase/ src/ --include="*.ts" --include="*.tsx"
```
Expected: grep 0건 (없으면 놓친 호출부 — 수정 후 재확인)

- [ ] **Step 7: 전체 테스트 + 커밋**

```bash
npm test
git add -A && git commit -m "feat(tts): 질문 읽어주기 Typecast child 전환 + q2 글로벌 해시 캐시"
```
Expected: 전체 PASS (questionVoice 테스트는 파일과 함께 사라짐)

---

### Task 2: 프론트 순수 로직 — bubbleScheduler 확장 (TDD)

**Files:**
- Modify: `src/lib/bubbleScheduler.ts`
- Test: `src/lib/bubbleScheduler.test.ts` (기존 파일에 추가)

**Interfaces:**
- Produces (Task 3이 사용):
  - `REVEAL_AUDIO_WAIT_CAP_MS = 4000`, `BUBBLE_FALLBACK_TIMER_MS = 1500`, `BUBBLE_SAFETY_CAP_MS = 30000`
  - `decideBubbleMode(opts: {enabled: boolean; unlocked: boolean; audioUrlReady: boolean}): "audio" | "textOnly"`
  - `remainingMinDisplayMs(elapsedSinceRevealMs: number, minDisplayMs?: number): number`
- 기존 `shouldAdvance`/`createBubbleGate`/`BubbleSignal`은 무변경.

- [ ] **Step 1: 실패하는 테스트 추가** (`bubbleScheduler.test.ts` 하단)

```ts
test("decideBubbleMode: enabled+unlocked+url 전부 참 → audio", () => {
  assert.equal(decideBubbleMode({ enabled: true, unlocked: true, audioUrlReady: true }), "audio");
});

test("decideBubbleMode: 하나라도 거짓 → textOnly (읽어주기 OFF/미언락/합성실패 모두 텍스트 진행)", () => {
  assert.equal(decideBubbleMode({ enabled: false, unlocked: true, audioUrlReady: true }), "textOnly");
  assert.equal(decideBubbleMode({ enabled: true, unlocked: false, audioUrlReady: true }), "textOnly");
  assert.equal(decideBubbleMode({ enabled: true, unlocked: true, audioUrlReady: false }), "textOnly");
});

test("remainingMinDisplayMs: 최소 노출 보장 — 경과 0→1500, 700→800, 2000→0", () => {
  assert.equal(remainingMinDisplayMs(0), 1500);
  assert.equal(remainingMinDisplayMs(700), 800);
  assert.equal(remainingMinDisplayMs(2000), 0);
});
```

import 줄에 `decideBubbleMode, remainingMinDisplayMs` 추가.

- [ ] **Step 2: 실패 확인**

Run: `node --test src/lib/bubbleScheduler.test.ts`
Expected: FAIL ("decideBubbleMode is not exported" 류)

- [ ] **Step 3: 구현** (`bubbleScheduler.ts` 하단 추가)

```ts
// ── 동기화 v2 (2026-07-10 스펙): reveal = 오디오 재생 시작과 동시. 타이머는 진짜 폴백으로 강등. ──

/** 오디오 준비(합성+URL) 대기 상한 — 초과 시 텍스트 우선(체인은 절대 안 멈춤) */
export const REVEAL_AUDIO_WAIT_CAP_MS = 4000;
/** 오디오 없이 진행할 때의 버블 페이스 + 오류 시 최소 노출 시간 */
export const BUBBLE_FALLBACK_TIMER_MS = 1500;
/** 재생 시작 후 onended 미도착 안전망 (브라우저 stall 등) */
export const BUBBLE_SAFETY_CAP_MS = 30000;

export type BubbleMode = "audio" | "textOnly";

/** 이 버블을 오디오와 함께 시작할지, 텍스트만으로 진행할지 (순수). */
export function decideBubbleMode(opts: {
  enabled: boolean;
  unlocked: boolean;
  audioUrlReady: boolean;
}): BubbleMode {
  return opts.enabled && opts.unlocked && opts.audioUrlReady ? "audio" : "textOnly";
}

/** 재생 중 오류 시 남은 최소 노출 시간 — 버블이 0초 만에 스치는 것 방지 (순수). */
export function remainingMinDisplayMs(
  elapsedSinceRevealMs: number,
  minDisplayMs: number = BUBBLE_FALLBACK_TIMER_MS,
): number {
  return Math.max(0, minDisplayMs - elapsedSinceRevealMs);
}
```

- [ ] **Step 4: 통과 확인 + 커밋**

```bash
node --test src/lib/bubbleScheduler.test.ts
git add src/lib/bubbleScheduler.ts src/lib/bubbleScheduler.test.ts
git commit -m "feat(tts): bubbleScheduler 동기화 v2 순수 로직 (mode 결정·최소노출·상수)"
```

---

### Task 3: 프론트 훅 — useBubbleSequencer 동기화 개편

**Files:**
- Modify: `src/hooks/useBubbleSequencer.ts` (`revealBubble` 함수와 상수 import 교체, prefetch는 유지)

**Interfaces:**
- Consumes: Task 2의 상수·`decideBubbleMode`·`remainingMinDisplayMs`.
- Produces: 훅 시그니처 불변 (`playBubbles`, `stop`, props 동일) — StoryStudio 소비부 무수정.

- [ ] **Step 1: 구현**

(1) 파일 상단 로컬 상수 `BUBBLE_FALLBACK_TIMER_MS` 삭제, import 교체:

```ts
import {
  createBubbleGate,
  decideBubbleMode,
  remainingMinDisplayMs,
  REVEAL_AUDIO_WAIT_CAP_MS,
  BUBBLE_FALLBACK_TIMER_MS,
  BUBBLE_SAFETY_CAP_MS,
} from "@/lib/bubbleScheduler";
```

(2) 헤더 주석의 동작 설명(14-15행)을 갱신:

```
 *   2. 버블 i: 오디오 준비(≤4s) 대기 → play() 성공과 동시에 reveal → onended 시 다음 버블
 *      - 오디오 꺼짐/미언락/실패/상한 초과 → 텍스트만 reveal + 1.5s 페이스로 진행 (체인 안 멈춤)
```

(3) `revealBubble` 함수(120-172행)를 다음으로 교체 (prefetch 배열·cleanup·seq 로직은 그대로):

```ts
      function startBubble(idx: number): void {
        if (seqRef.current !== seq) return; // stale

        const isLast = idx === bubbles.length - 1;
        const gate = createBubbleGate(() => {
          if (seqRef.current !== seq) return;
          if (isLast) {
            onAllDone();
          } else {
            startBubble(idx + 1);
          }
        });

        // 텍스트 모드 — 오디오 없이 기존 페이스(1.5s)로 진행
        const revealTextOnly = () => {
          if (seqRef.current !== seq) return;
          onReveal(idx + 1);
          const t = setTimeout(() => gate.receive("timerFired"), BUBBLE_FALLBACK_TIMER_MS);
          timerRefs.current.push(t);
        };

        // 오디오 준비 대기 상한 — 초과 시 텍스트 우선 (체인은 절대 안 멈춤)
        const cap = new Promise<null>((resolve) => {
          const t = setTimeout(() => resolve(null), REVEAL_AUDIO_WAIT_CAP_MS);
          timerRefs.current.push(t);
        });

        void Promise.race([audioPrefetchPromises[idx], cap]).then((result) => {
          if (seqRef.current !== seq) return;
          const audioUrl = result && typeof result.audioUrl === "string" ? result.audioUrl : null;
          const mode = decideBubbleMode({
            enabled,
            unlocked: isAudioUnlocked(),
            audioUrlReady: audioUrl !== null,
          });
          if (mode === "textOnly" || audioUrl === null) {
            revealTextOnly();
            return;
          }

          const el = new Audio();
          audioRefs.current[idx] = el;
          el.src = audioUrl;
          let revealedAt = 0;
          el.onended = () => {
            if (seqRef.current === seq) gate.receive("audioEnded");
          };
          el.onerror = () => {
            if (seqRef.current !== seq) return;
            // 재생 중 오류 — 최소 노출 보장 후 진행 (0초 스침 방지)
            const t = setTimeout(
              () => gate.receive("audioErrored"),
              remainingMinDisplayMs(revealedAt ? performance.now() - revealedAt : 0),
            );
            timerRefs.current.push(t);
          };
          el.play()
            .then(() => {
              if (seqRef.current !== seq) {
                el.pause();
                return;
              }
              revealedAt = performance.now();
              onReveal(idx + 1); // 재생 시작과 동시에 텍스트 reveal
              // onended 미도착 안전망 — 이 타이머만 남기고 1.5s 페이스는 걸지 않는다
              const t = setTimeout(() => gate.receive("timerFired"), BUBBLE_SAFETY_CAP_MS);
              timerRefs.current.push(t);
            })
            .catch(() => {
              if (seqRef.current === seq) revealTextOnly();
            });
        });
      }

      // 첫 버블 시작 (reveal은 오디오 준비 후 — 그동안 StoryStudio 인라인 점 인디케이터가 유지됨)
      startBubble(0);
```

주의: `timerRefs.current[idx] = timerId` 인덱스 대입은 전부 `push`로 바뀜 — cleanup은 배열 전체 clearTimeout이라 그대로 동작. `revealBubble(0)` 호출부도 `startBubble(0)`으로.

- [ ] **Step 2: 타입·테스트 게이트**

```bash
npm run typecheck
npm test
```
Expected: 둘 다 클린. (훅 자체는 React 의존이라 node:test 없음 — 순수 부분은 Task 2가 커버)

- [ ] **Step 3: 로컬 실동작 검증 (동기화만 — 목소리는 배포 후)**

로컬 dev는 프로덕션 `generate-tts`(아직 구 Google 음성)를 호출하므로 **동기화 동작만** 이 단계에서 검증:

```bash
npm run dev
```
Sprout 플로우 1턴 진행 후 확인: (a) 버블이 오디오 재생 시작과 동시에 나타남, (b) 앞 버블 오디오가 끝나기 전 다음 버블이 안 나타남(겹침 0), (c) 질문 오디오 종료 후 선택지 pop, (d) 읽어주기 OFF 토글 시 1.5s 페이스로 완주.

- [ ] **Step 4: 커밋**

```bash
git add src/hooks/useBubbleSequencer.ts
git commit -m "feat(tts): 버블 reveal을 오디오 재생 시작과 동기화 — 1.5s 타이머 폴백 강등"
```

---

### Task 4: 문서 — 팔레트 주석·BACKLOG·스펙 상태

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionTemplates.ts` (파일 상단 주석 1줄)
- Modify: `docs/BACKLOG.md` ("머지 후속" 섹션에 1항목)
- Modify: `docs/superpowers/specs/2026-07-10-question-tts-typecast-sync-design.md` (상태 줄)

- [ ] **Step 1: companionTemplates.ts 상단 주석 추가** (기존 헤더 주석 아래 1줄)

```ts
// 📢 문구 수정 시: 읽어주기 오디오는 텍스트 해시 캐시(generate-tts q2 글로벌)라 자동 재합성 — 별도 작업 불필요.
```

- [ ] **Step 2: BACKLOG "머지 후속" 섹션에 항목 추가**

```md
- [ ] **질문 TTS Typecast 전환 — 배포·실측 잔여** — 코어 = PR #112(질문/버블 Typecast child 통일 + `q2/{hash}` 글로벌 캐시 + 버블 reveal-오디오 동기화). 잔여 = ① main 머지 후 `supabase functions deploy generate-tts` ② 배포 후 실플레이: Typecast 음성·`q2/` 경로·겹침 0 확인 ③ 첫 버블 대기 실측(거슬리면 spec §4.4 B 다음턴 선합성 레버) ④ Typecast 비용 대시보드 실측 ⑤ `COMPANION_LLM` 운영값 확인. spec `docs/superpowers/specs/2026-07-10-question-tts-typecast-sync-design.md`.
```

- [ ] **Step 3: 스펙 상태 줄 갱신** — "상태: 사용자 승인 대기" → "상태: 승인됨 · 구현 = 본 브랜치 (plan `docs/superpowers/plans/2026-07-10-question-tts-typecast-sync.md`)"

- [ ] **Step 4: 커밋**

```bash
git add -A && git commit -m "docs: 질문 TTS 전환 후속 항목(BACKLOG)·팔레트 문구수정 안내 주석"
```

---

### Task 5: 최종 검증 + reviewer 게이트 + 보고

- [ ] **Step 1: 전체 게이트**

```bash
npm run typecheck && npm test
git log --oneline origin/main..HEAD
```
Expected: 클린 + 커밋 4~5개.

- [ ] **Step 2: reviewer 에이전트 검수** (CLAUDE.md DoD — 비자명 변경은 merge 전 필수)

reviewer에게 전달: 스펙 경로, 변경 파일 목록, "절대룰 #2(이 변경은 텍스트 LLM 아님—해당 없음 확인)·#3(배포 안내 포함 여부)·Sprout/Strong 양쪽·Free/Paid 영향·호출부 완전성(questionVoice 참조 0, questionCacheKey 호출부)" 확인 요청. FAIL 이슈는 수정 후 재검.

- [ ] **Step 3: 푸시 + 사용자 보고**

```bash
git push
```

보고 내용: 변경 파일 리스트 · diff 요약 · 검증 증거(typecheck/test/로컬 동기화 확인) · **검증 못한 것**(Typecast 음성·q2 경로는 배포 후에만 확인 가능) · 배포 명령 안내(`git checkout main && git pull` 후 `supabase functions deploy generate-tts`) · PR #112 링크.

---

## Self-Review 결과

- 스펙 커버리지: §4.1 서버(Task 1) · §4.2 프론트(Task 2·3) · 주석/후속(Task 4) · 검증(Task 5). §4.4는 비범위(BACKLOG 항목으로만). 인디케이터 요구는 코드 확인 결과 기존 UI가 이미 충족(`StoryStudio.tsx:2035-2045` — revealedCount=0 동안 인라인 점 표시) → 태스크 불필요, Task 3 Step 3에서 육안 확인.
- 타입 일관성: `questionCacheKey(textHash)` (Task 1 정의 = 호출부 일치), `decideBubbleMode`/`remainingMinDisplayMs`/상수 3종 (Task 2 정의 = Task 3 import 일치).
- 플레이스홀더: 없음. rate limit 블록은 "기존 그대로 유지"로 명시(코드 복제 대신 무변경 지시 — 실수 방지).
