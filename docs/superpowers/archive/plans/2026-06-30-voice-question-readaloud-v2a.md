# Voice V2-A: 질문 읽어주기(TTS) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 무료 Q&A 구간의 질문을 음성으로 읽어줘(Sprout 자동/Strong 탭) 완주율을 올린다. 질문 음성은 저가 제공자(Google Cloud TTS ko-KR), 책 읽어주기(Typecast)와 분리.

**Architecture:** 기존 `generate-tts` 엣지를 `kind: "page" | "question"`로 확장. `kind:"question"`이면 독립 모듈 `questionVoice.ts`(Google TTS)로 합성하고 텍스트 해시 캐시 경로(`${storyId}/q-${hash}.mp3`, `story-tts` 버킷 재사용)에 저장. 프론트는 `useQuestionAudio` 훅 + 읽기 토글(레벨별 기본값) + 모바일 자동재생 언락으로 현재 질문을 재생. 답변 입력/`handleSendMessage` 흐름은 무수정 — 음성은 순수 부가 레이어.

**Tech Stack:** Supabase Edge Functions (Deno) · Google Cloud Text-to-Speech REST · React 18 + TS (Vite) · zod 검증 · node:test(순수 로직).

## Global Constraints

- **모델 캐싱룰(#2)**: gpt-4o 호출부 무수정. story-questions/story-hints 프롬프트 손대지 않는다.
- **Edge 배포(#3)**: 엣지 수정 후 안내만 — `supabase functions deploy generate-tts`. 본인이 배포/머지 금지.
- **브랜치 격리(#12)**: 모든 작업은 `feat/voice-question-readaloud`. main 직접 커밋 금지.
- **Sprout/Strong 양쪽(#5)**: 토글 기본값만 분기(Sprout=ON, Strong=OFF), 재생 로직은 공유. 한쪽 수정 시 양쪽 검증.
- **Free/Paid(#6)**: 질문-TTS = 무료 구간(Google). 책 읽어주기 = 유료(Typecast). 두 경로 분리 유지.
- **테스트 러너**: `npm test`(= `node --test`). vitest 금지(이 환경 hang). 순수 로직만 유닛 테스트, 오디오/DOM은 수동.
- **텍스트 즉시 표시 불변식**: 음성 합성이 질문 텍스트 렌더를 절대 막지 않는다(음성은 비동기 부가).
- **배포 게이트(blocking)**: 라이브 전 트랙1 TTS 하드닝(verify_jwt + 익명 JWT + per-story rate cap)이 선행돼야 한다. 본 플랜에 하드닝 태스크는 없음 — deploy 시 별도 작업으로 차단 확인.
- **고정 질문 음성**: 질문은 단일 ko-KR "아이 친구" 음성. 페르소나 선택 없음(책 읽어주기에만 5종).

---

### Task 1: generate-tts 스키마에 `kind` 필드 추가

**Files:**
- Modify: `supabase/functions/_shared/validateRequestBody.ts:90-97` (`generateTtsBodySchema`)
- Test: `supabase/functions/_shared/validateRequestBody.test.ts` (없으면 Create)

**Interfaces:**
- Produces: `generateTtsBodySchema`에 `kind: "page" | "question"`(기본 `"page"`), `pageNumber` optional 화. `text` max 2000 유지, `persona` enum 유지.

- [ ] **Step 1: 실패 테스트 작성**

`supabase/functions/_shared/validateRequestBody.test.ts`에 추가(파일 없으면 신규, import 경로는 `./validateRequestBody.ts`):

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { generateTtsBodySchema } from "./validateRequestBody.ts";

test("generateTtsBodySchema: kind 미지정 시 기본 page", () => {
  const r = generateTtsBodySchema.safeParse({
    storyId: "s1", pageNumber: 1, persona: "child", text: "안녕",
  });
  assert.ok(r.success);
  assert.equal(r.data.kind, "page");
});

test("generateTtsBodySchema: kind question + pageNumber 생략 허용", () => {
  const r = generateTtsBodySchema.safeParse({
    storyId: "s1", persona: "child", text: "어디로 갈까?", kind: "question",
  });
  assert.ok(r.success);
  assert.equal(r.data.kind, "question");
});

test("generateTtsBodySchema: 잘못된 kind 거부", () => {
  const r = generateTtsBodySchema.safeParse({
    storyId: "s1", pageNumber: 1, persona: "child", text: "x", kind: "audio",
  });
  assert.ok(!r.success);
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test supabase/functions/_shared/validateRequestBody.test.ts`
Expected: FAIL — `kind`가 스키마에 없어 기본값/거부 단언 실패.

- [ ] **Step 3: 스키마 수정**

`supabase/functions/_shared/validateRequestBody.ts`의 `generateTtsBodySchema`를 교체:

```ts
export const generateTtsBodySchema = z
  .object({
    storyId: zStr,
    pageNumber: z
      .union([z.number().int().min(0).max(50), z.literal("preview")])
      .optional(),
    persona: z.enum(["grandma", "grandpa", "mom", "dad", "child"]),
    text: z.string().min(1).max(2000),
    kind: z.enum(["page", "question"]).default("page"),
  })
  .strip();
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test supabase/functions/_shared/validateRequestBody.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/_shared/validateRequestBody.ts supabase/functions/_shared/validateRequestBody.test.ts
git commit -m "feat(tts): generate-tts 스키마에 kind(page|question) 추가"
```

---

### Task 2: 질문 캐시 키 + 텍스트 해시 헬퍼

**Files:**
- Modify: `supabase/functions/_shared/tts/ttsHelpers.ts`
- Test: `supabase/functions/_shared/tts/ttsHelpers.test.ts` (기존, 추가)

**Interfaces:**
- Consumes: 기존 `ttsCacheKey`, `normalizeTextForTts`.
- Produces: `hashTextForCache(text: string): string`(8자 16진 결정론 해시), `questionCacheKey(storyId: string, textHash: string): string` → `${storyId}/q-${textHash}.mp3`.

- [ ] **Step 1: 실패 테스트 작성**

`supabase/functions/_shared/tts/ttsHelpers.test.ts`에 추가:

```ts
import { hashTextForCache, questionCacheKey } from "./ttsHelpers.ts";

test("hashTextForCache: 결정론(같은 입력=같은 해시)", () => {
  assert.equal(hashTextForCache("어디로 갈까?"), hashTextForCache("어디로 갈까?"));
});

test("hashTextForCache: 다른 입력=다른 해시 + 8자 16진", () => {
  const a = hashTextForCache("어디로 갈까?");
  const b = hashTextForCache("무슨 소리가 들렸어?");
  assert.notEqual(a, b);
  assert.match(a, /^[0-9a-f]{8}$/);
});

test("questionCacheKey: story-tts/{storyId}/q-{hash}.mp3", () => {
  assert.equal(questionCacheKey("s1", "deadbeef"), "s1/q-deadbeef.mp3");
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test supabase/functions/_shared/tts/ttsHelpers.test.ts`
Expected: FAIL — `hashTextForCache`/`questionCacheKey` 미정의.

- [ ] **Step 3: 헬퍼 구현**

`ttsHelpers.ts` 끝에 추가:

```ts
/** 캐시용 결정론 해시(FNV-1a 32bit → 8자 16진). 충돌 허용 수준(캐시 키 용도). */
export function hashTextForCache(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** 질문 음성 캐시 경로 — story-tts/{storyId}/q-{textHash}.mp3 (고정 질문 음성, persona 차원 없음). */
export function questionCacheKey(storyId: string, textHash: string): string {
  return `${storyId}/q-${textHash}.mp3`;
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test supabase/functions/_shared/tts/ttsHelpers.test.ts`
Expected: PASS (기존 + 3 신규).

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/_shared/tts/ttsHelpers.ts supabase/functions/_shared/tts/ttsHelpers.test.ts
git commit -m "feat(tts): 질문 캐시 키 + 텍스트 해시 헬퍼"
```

---

### Task 3: 질문 음성 어댑터 (Google Cloud TTS ko-KR)

**Files:**
- Create: `supabase/functions/_shared/tts/questionVoice.ts`
- Test: `supabase/functions/_shared/tts/questionVoice.test.ts`

**Interfaces:**
- Produces:
  - `buildGoogleTtsRequestBody(text: string): object` — 순수, 테스트 가능.
  - `decodeAudioContent(base64: string): Uint8Array` — base64 mp3 → bytes.
  - `synthesizeQuestion(text: string, apiKey: string): Promise<Uint8Array>` — fetch(통합).
  - `QuestionTtsNotConfiguredError extends Error`.
- 고정 음성 상수: `languageCode: "ko-KR"`, `name: "ko-KR-Neural2-A"`, `speakingRate: 0.95`, `pitch: 3.0` (아이 친구 톤 시작값 — 채택 전 샘플 비교로 귀 조정, voice name/Azure 대안은 이 파일 1곳만 변경).

- [ ] **Step 1: 실패 테스트 작성**

`supabase/functions/_shared/tts/questionVoice.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildGoogleTtsRequestBody, decodeAudioContent } from "./questionVoice.ts";

test("buildGoogleTtsRequestBody: ko-KR + MP3 + 고정 음성/속도/피치", () => {
  const b = buildGoogleTtsRequestBody("어디로 갈까?") as {
    input: { text: string };
    voice: { languageCode: string; name: string };
    audioConfig: { audioEncoding: string; speakingRate: number; pitch: number };
  };
  assert.equal(b.input.text, "어디로 갈까?");
  assert.equal(b.voice.languageCode, "ko-KR");
  assert.equal(b.voice.name, "ko-KR-Neural2-A");
  assert.equal(b.audioConfig.audioEncoding, "MP3");
  assert.equal(b.audioConfig.speakingRate, 0.95);
  assert.equal(b.audioConfig.pitch, 3.0);
});

test("decodeAudioContent: base64 → bytes", () => {
  // "Hi" = SGk=
  const bytes = decodeAudioContent("SGk=");
  assert.deepEqual(Array.from(bytes), [72, 105]);
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test supabase/functions/_shared/tts/questionVoice.test.ts`
Expected: FAIL — 모듈/함수 미정의.

- [ ] **Step 3: 어댑터 구현**

`supabase/functions/_shared/tts/questionVoice.ts`:

```ts
// 질문 읽어주기 전용 저가 제공자(Google Cloud TTS ko-KR). 책 읽어주기(Typecast)와 분리.
// 고정 "아이 친구" 음성 — 채택 전 샘플 비교로 귀 조정(name/rate/pitch 이 파일만 변경).
const ENDPOINT = "https://texttospeech.googleapis.com/v1/text:synthesize";
const VOICE_NAME = "ko-KR-Neural2-A";
const SPEAKING_RATE = 0.95;
const PITCH = 3.0;

export class QuestionTtsNotConfiguredError extends Error {
  constructor() {
    super("Question TTS provider not configured");
    this.name = "QuestionTtsNotConfiguredError";
  }
}

/** Google TTS 요청 바디(순수). */
export function buildGoogleTtsRequestBody(text: string): object {
  return {
    input: { text },
    voice: { languageCode: "ko-KR", name: VOICE_NAME },
    audioConfig: { audioEncoding: "MP3", speakingRate: SPEAKING_RATE, pitch: PITCH },
  };
}

/** base64 → Uint8Array (Deno 전역 atob). */
export function decodeAudioContent(base64: string): Uint8Array {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/** 질문 텍스트 → mp3 bytes. apiKey 없으면 QuestionTtsNotConfiguredError. */
export async function synthesizeQuestion(text: string, apiKey: string): Promise<Uint8Array> {
  if (!apiKey) throw new QuestionTtsNotConfiguredError();
  const res = await fetch(`${ENDPOINT}?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(buildGoogleTtsRequestBody(text)),
  });
  if (!res.ok) {
    let detail = "";
    try { detail = (await res.text()).slice(0, 300); } catch { /* ignore */ }
    throw new Error(`Google TTS ${res.status}: ${detail}`);
  }
  const data = await res.json() as { audioContent?: string };
  if (!data.audioContent) throw new Error("Google TTS: audioContent 없음");
  return decodeAudioContent(data.audioContent);
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test supabase/functions/_shared/tts/questionVoice.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/_shared/tts/questionVoice.ts supabase/functions/_shared/tts/questionVoice.test.ts
git commit -m "feat(tts): 질문 음성 어댑터 Google Cloud TTS ko-KR"
```

---

### Task 4: generate-tts 엣지 — kind 분기 배선

**Files:**
- Modify: `supabase/functions/generate-tts/index.ts`

**Interfaces:**
- Consumes: Task1 `generateTtsBodySchema`(kind), Task2 `hashTextForCache`/`questionCacheKey`, Task3 `synthesizeQuestion`/`QuestionTtsNotConfiguredError`.
- 동작: `kind==="question"` → Google 경로(질문 캐시 키, child 고정, `GOOGLE_TTS_API_KEY`). `kind==="page"`(기존) → Typecast 경로 그대로(`pageNumber` 필수).

> 이 태스크는 외부 API/Storage 의존이라 순수 유닛테스트 대신 **배포 후 curl 검증**(Step 4). 분기 로직은 작고, 페이지 경로는 무변경.

- [ ] **Step 1: import 추가**

`supabase/functions/generate-tts/index.ts` 상단 import 블록에 추가:

```ts
import { ttsCacheKey, normalizeTextForTts, hashTextForCache, questionCacheKey } from "../_shared/tts/ttsHelpers.ts";
import { synthesizeQuestion, QuestionTtsNotConfiguredError } from "../_shared/tts/questionVoice.ts";
```

(기존 `ttsCacheKey, normalizeTextForTts` import 라인을 위 줄로 교체.)

- [ ] **Step 2: kind 분기 삽입**

`const { storyId, pageNumber, persona, text } = parsed.data;` 줄을 다음으로 교체:

```ts
const { storyId, pageNumber, persona, text, kind } = parsed.data;
if (kind === "page" && !isPersona(persona)) return errorResponse("invalid persona", 400);
```

그 다음, `const key = ttsCacheKey(...)` 부터 합성·업로드까지의 본문을 kind로 분기. `supabase` 클라이언트 생성 직후에 다음 블록을 추가(질문 경로는 여기서 return):

```ts
// ── 질문 읽어주기(저가 제공자, 고정 child 음성, 텍스트 해시 캐시) ──
if (kind === "question") {
  const normQ = normalizeTextForTts(text);
  const qKey = questionCacheKey(storyId, hashTextForCache(normQ));
  const qFile = qKey.split("/")[1];
  const { data: qListed } = await supabase.storage.from(BUCKET).list(storyId, { search: qFile });
  if (qListed?.some((o) => o.name === qFile)) {
    const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(qKey);
    return successResponse({ audioUrl: pub.publicUrl, cached: true });
  }
  let qBytes: Uint8Array;
  try {
    qBytes = await synthesizeQuestion(normQ, Deno.env.get("GOOGLE_TTS_API_KEY") ?? "");
  } catch (e) {
    if (e instanceof QuestionTtsNotConfiguredError) return errorResponse("TTS_NOT_CONFIGURED", 501);
    throw e;
  }
  const { error: qUp } = await supabase.storage.from(BUCKET).upload(qKey, qBytes, {
    contentType: "audio/mpeg", upsert: true,
  });
  if (qUp) throw qUp;
  const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(qKey);
  return successResponse({ audioUrl: pub.publicUrl, cached: false });
}

// ── 페이지 읽어주기(기존 Typecast 경로) ──
if (pageNumber === undefined) return errorResponse("pageNumber required for page kind", 400);
```

(기존 `const key = ttsCacheKey(storyId, pageNumber, persona);` 이하 페이지 로직은 그대로 둔다. 위 가드가 `pageNumber`의 `undefined` 가능성을 좁혀 타입도 안전.)

- [ ] **Step 3: 타입 게이트**

Run: `npx tsc --noEmit -p tsconfig.json` (또는 Deno 환경상 생략 시, 최소 `node --test supabase/functions/_shared/`로 의존 모듈 무결성 확인)
Expected: 신규 에러 0.

- [ ] **Step 4: 배포 후 curl 검증 (사용자 배포 후)**

배포 안내: `supabase functions deploy generate-tts` + 시크릿 `supabase secrets set GOOGLE_TTS_API_KEY=...`.
검증 curl(verify_jwt=false + anon key):

```bash
curl -s -X POST "$SUPABASE_URL/functions/v1/generate-tts" \
  -H "Authorization: Bearer $ANON_KEY" -H "Content-Type: application/json" \
  -d '{"storyId":"test-q","persona":"child","kind":"question","text":"어디로 갈까?"}' | jq
```
Expected: `{ "audioUrl": "...story-tts/test-q/q-XXXXXXXX.mp3", "cached": false }`. 재호출 시 `cached: true`.

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/generate-tts/index.ts
git commit -m "feat(tts): generate-tts kind 분기 — 질문은 Google, 페이지는 Typecast"
```

---

### Task 5: 프론트 — 모바일 자동재생 언락 프리미티브

**Files:**
- Create: `src/lib/audioUnlock.ts`
- Test: `src/lib/audioUnlock.test.ts`

**Interfaces:**
- Produces: `markAudioUnlocked(): void`, `isAudioUnlocked(): boolean` — 모듈 내 플래그. 첫 사용자 제스처 핸들러에서 무음 재생 + `markAudioUnlocked()` 호출용. 자동재생 가능 여부 판정에 사용.

> 실제 무음 버퍼 재생은 DOM/오디오라 수동 검증. 순수 플래그 로직만 유닛 테스트.

- [ ] **Step 1: 실패 테스트 작성**

`src/lib/audioUnlock.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { isAudioUnlocked, markAudioUnlocked } from "./audioUnlock.ts";

test("초기엔 잠김, mark 후 풀림", () => {
  assert.equal(isAudioUnlocked(), false);
  markAudioUnlocked();
  assert.equal(isAudioUnlocked(), true);
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test src/lib/audioUnlock.test.ts`
Expected: FAIL — 모듈 미정의.

- [ ] **Step 3: 구현**

`src/lib/audioUnlock.ts`:

```ts
// 모바일 자동재생 정책: 첫 사용자 제스처에서 무음 1회 재생해 오디오 컨텍스트 언락.
// 이후 질문 자동재생(Sprout) 허용 판정에 사용.
let unlocked = false;

export function isAudioUnlocked(): boolean {
  return unlocked;
}

export function markAudioUnlocked(): void {
  unlocked = true;
}

/** 첫 제스처 핸들러에서 호출 — 무음 재생 시도 후 플래그 set. 실패해도 graceful(탭 재생 fallback). */
export function unlockAudioOnGesture(): void {
  try {
    const a = new Audio(
      "data:audio/mp3;base64,SUQzBAAAAAABEVRYWFgAAAAtAAADY29tbWVudABCaWdTb3VuZEJhbmsuY29tAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    );
    a.volume = 0;
    void a.play().catch(() => {});
  } catch { /* ignore */ }
  markAudioUnlocked();
}
```

- [ ] **Step 4: 통과 확인**

Run: `node --test src/lib/audioUnlock.test.ts`
Expected: PASS.

- [ ] **Step 5: 커밋**

```bash
git add src/lib/audioUnlock.ts src/lib/audioUnlock.test.ts
git commit -m "feat(tts): 모바일 자동재생 언락 프리미티브"
```

---

### Task 6: 프론트 — 읽기 토글 기본값 헬퍼 + useQuestionAudio 훅

**Files:**
- Create: `src/lib/questionReadAloud.ts` (순수 기본값 헬퍼)
- Create: `src/hooks/useQuestionAudio.ts` (재생 훅)
- Test: `src/lib/questionReadAloud.test.ts`

**Interfaces:**
- Consumes: Task5 `isAudioUnlocked`, `import.meta.env.VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY`.
- Produces:
  - `defaultReadAloud(level: "sprout" | "strong"): boolean` — sprout=true, strong=false.
  - `useQuestionAudio({ storyId, enabled }): { playQuestion(text: string, auto: boolean): void; stop(): void; isPlaying: boolean }` — seq 토큰으로 stale 취소. `auto=true`인데 `isAudioUnlocked()`가 false면 재생 skip(탭 fallback).

- [ ] **Step 1: 실패 테스트 작성 (순수 헬퍼)**

`src/lib/questionReadAloud.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultReadAloud } from "./questionReadAloud.ts";

test("Sprout 기본 ON / Strong 기본 OFF", () => {
  assert.equal(defaultReadAloud("sprout"), true);
  assert.equal(defaultReadAloud("strong"), false);
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test src/lib/questionReadAloud.test.ts`
Expected: FAIL — 미정의.

- [ ] **Step 3: 헬퍼 구현**

`src/lib/questionReadAloud.ts`:

```ts
// 질문 읽기 토글 기본값 — Sprout(4-6, 글 못 읽음)=ON, Strong(6-8)=OFF.
export function defaultReadAloud(level: "sprout" | "strong"): boolean {
  return level === "sprout";
}
```

- [ ] **Step 4: 헬퍼 테스트 통과**

Run: `node --test src/lib/questionReadAloud.test.ts`
Expected: PASS.

- [ ] **Step 5: 훅 구현 (수동 검증)**

`src/hooks/useQuestionAudio.ts`:

```ts
import { useCallback, useRef, useState } from "react";
import { isAudioUnlocked } from "@/lib/audioUnlock";

/** 현재 질문 텍스트를 generate-tts(kind:question, child) 로 재생. seq 토큰으로 stale 취소. */
export function useQuestionAudio({ storyId, enabled }: { storyId: string; enabled: boolean }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const seqRef = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const stop = useCallback(() => {
    seqRef.current++;
    audioRef.current?.pause();
    setIsPlaying(false);
  }, []);

  const playQuestion = useCallback(async (text: string, auto: boolean) => {
    if (!enabled || !text.trim()) return;
    if (auto && !isAudioUnlocked()) return; // 모바일 자동재생 불가 → 탭 fallback
    const seq = ++seqRef.current;
    try {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-tts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ storyId, kind: "question", persona: "child", text }),
      });
      if (!res.ok) return; // 조용히 무시(텍스트가 본질)
      const data = await res.json();
      if (seq !== seqRef.current || typeof data?.audioUrl !== "string") return;
      let el = audioRef.current;
      if (!el) { el = new Audio(); audioRef.current = el; }
      el.src = data.audioUrl;
      el.onended = () => { if (seq === seqRef.current) setIsPlaying(false); };
      await el.play();
      if (seq === seqRef.current) setIsPlaying(true);
    } catch { /* graceful: 텍스트는 화면에 있음 */ }
  }, [storyId, enabled]);

  return { playQuestion, stop, isPlaying };
}
```

- [ ] **Step 6: 타입 게이트**

Run: `npx tsc --noEmit -p tsconfig.json`
Expected: 신규 에러 0.

- [ ] **Step 7: 커밋**

```bash
git add src/lib/questionReadAloud.ts src/lib/questionReadAloud.test.ts src/hooks/useQuestionAudio.ts
git commit -m "feat(tts): 질문 읽기 토글 기본값 + useQuestionAudio 훅"
```

---

### Task 7: StoryStudio 배선 — 토글 + 자동/탭 재생 + 언락

**Files:**
- Modify: `src/pages/StoryStudio.tsx` (state·헤더 토글·🔊 버튼·자동재생 effect·언락 제스처)

**Interfaces:**
- Consumes: Task5 `unlockAudioOnGesture`, Task6 `defaultReadAloud`/`useQuestionAudio`. 기존 `writerLevel`([:356](../../../src/pages/StoryStudio.tsx#L356)), `getLastStoryQuestionMessage(messages)`([:1015](../../../src/pages/StoryStudio.tsx#L1015)), `currentStoryId`, `messages`.

> DOM/오디오 통합이라 수동 검증. 텍스트 렌더는 무수정(불변식: 음성이 텍스트를 안 막음).

- [ ] **Step 1: import + state 추가**

상단 import에 추가:

```ts
import { defaultReadAloud } from "@/lib/questionReadAloud";
import { useQuestionAudio } from "@/hooks/useQuestionAudio";
import { unlockAudioOnGesture } from "@/lib/audioUnlock";
import { Volume2, VolumeX } from "lucide-react";
```

`writerLevel` 정의([:356](../../../src/pages/StoryStudio.tsx#L356)) 다음에 토글 state(localStorage 보존):

```ts
const [readAloud, setReadAloud] = useState<boolean>(() => {
  const saved = localStorage.getItem("lt_read_aloud");
  return saved === null ? defaultReadAloud(writerLevel) : saved === "1";
});
useEffect(() => { localStorage.setItem("lt_read_aloud", readAloud ? "1" : "0"); }, [readAloud]);

const questionAudio = useQuestionAudio({
  storyId: currentStoryId ?? "anon",
  enabled: readAloud,
});
```

- [ ] **Step 2: 자동재생 effect (새 AI 질문 등장 시)**

`messages` 변경 시 마지막 AI 질문을 자동 재생(toggle ON). `getLastStoryQuestionMessage(msgs): Message | null`([:45](../../../src/pages/StoryStudio.tsx#L45)), `Message.text: string`([:33](../../../src/pages/StoryStudio.tsx#L33)) — `last?.text`로 텍스트 추출:

```ts
const lastSpokenRef = useRef<string>("");
useEffect(() => {
  if (!readAloud) return;
  const last = getLastStoryQuestionMessage(messages);
  const text = last?.text?.trim();
  if (!text || text === lastSpokenRef.current) return;
  lastSpokenRef.current = text;
  void questionAudio.playQuestion(text, /* auto */ true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [messages, readAloud]);
```

(`getLastStoryQuestionMessage`는 `Message | null` 반환, `Message.text`로 접근 — 확정.)

- [ ] **Step 3: 언락 제스처 — 답변 전송에 부착**

`handleSendMessage` 본문 첫 줄에 추가(첫 사용자 탭에서 오디오 언락):

```ts
unlockAudioOnGesture();
```

- [ ] **Step 4: 헤더 토글 + 질문 🔊 버튼**

채팅 헤더(제목/뒤로 근처)에 토글 버튼 추가:

```tsx
<Button
  type="button" variant="ghost" size="icon"
  onClick={() => { unlockAudioOnGesture(); setReadAloud((v) => !v); }}
  aria-pressed={readAloud}
  aria-label={readAloud ? "읽어주기 끄기" : "읽어주기 켜기"}
  className="h-9 w-9 rounded-full"
>
  {readAloud ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
</Button>
```

입력창 영역([:1690](../../../src/pages/StoryStudio.tsx#L1690)) 힌트 전구 버튼 옆에, 토글 OFF일 때 노출되는 🔊 재생 버튼(마지막 질문 탭 재생):

```tsx
{!readAloud && (
  <Button
    type="button" variant="outline" size="icon"
    onClick={() => {
      unlockAudioOnGesture();
      const last = getLastStoryQuestionMessage(messages);
      const text = last?.text?.trim();
      if (text) void questionAudio.playQuestion(text, /* auto */ false);
    }}
    aria-label="질문 다시 듣기"
    className="h-11 w-11 shrink-0 rounded-xl border-border/70"
  >
    <Volume2 className="h-5 w-5" />
  </Button>
)}
```

- [ ] **Step 5: 타입 게이트 + 빌드 무결성**

Run: `npx tsc --noEmit -p tsconfig.json`
Expected: 신규 에러 0.

- [ ] **Step 6: 수동 검증 (dev)**

Run: `npm run dev`
확인 체크리스트:
- Sprout 진입 → 토글 기본 ON → 답변 전송(언락) → 다음 질문 등장 시 **텍스트 즉시 표시 + 음성 자동 재생**.
- Strong 진입 → 토글 기본 OFF → 🔊 버튼 노출 → 탭하면 질문 재생.
- 토글 끄기/켜기 → 새로고침 후 유지(localStorage).
- 음성 실패(시크릿 미설정/501) → 토스트/콘솔 조용, **텍스트는 정상**.
- 양쪽 레벨(Sprout/Strong) 모두 답변 흐름(`handleSendMessage`) 무영향.

- [ ] **Step 7: 커밋**

```bash
git add src/pages/StoryStudio.tsx
git commit -m "feat(tts): StoryStudio 질문 읽어주기 토글 + 자동/탭 재생 배선"
```

---

## Reviewer 게이트 + 배포 (작업 종료 시)

- [ ] 비자명 변경이므로 **reviewer 에이전트 호출**(DoD: 근본/호출부/검증증거/절대룰). PASS까지.
- [ ] 사용자에게 보고: 변경 파일·diff 요약·테스트 결과(`npm test`)·배포 명령.
- [ ] **배포 게이트 확인**: 트랙1 TTS 하드닝(verify_jwt + rate cap)이 선행됐는지 — 미완 시 라이브 보류(비용 가드). 사용자 판단.
- [ ] 배포(사용자): `supabase functions deploy generate-tts` + `supabase secrets set GOOGLE_TTS_API_KEY=...` + 프론트 Vercel push.
- [ ] 라이브 실측: 질문 등장→음성 재생 **체감 침묵** 측정. 거슬리면 연결음 브릿지 후속 검토.

## Self-Review (작성자 체크 결과)

- **Spec coverage**: 토글(T7)·텍스트즉시(불변식+T6/T7)·자동/탭(T7)·고정 child 음성(T3)·질문본문만(훅이 질문 텍스트만 전달)·kind 확장(T1)·텍스트해시 캐시(T2)·저가 제공자 분리(T3/T4)·언락(T5)·비용가드 blocking(배포 게이트) — 전부 태스크 매핑됨.
- **OUT 확인**: STT·힌트/선택지 읽기·연결음 브릿지 — 플랜에 없음(범위 일치).
- **Placeholder scan**: 코드 스텝 전부 실제 코드. `getLastStoryQuestionMessage`(`Message|null`, `.text`) 확정 — hedge 없음. 미해결 placeholder 0.
- **Type consistency**: `kind:"page"|"question"`, `defaultReadAloud(level)`, `playQuestion(text, auto)`, `questionCacheKey(storyId, hash)`, `synthesizeQuestion(text, apiKey)` — 태스크 간 시그니처 일치.
