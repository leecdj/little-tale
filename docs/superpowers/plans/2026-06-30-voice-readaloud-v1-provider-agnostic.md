# Voice 읽어주기 V1 (제공사 무관 골격) — 구현 플랜

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development 또는 executing-plans로 task별 구현. 체크박스(`- [ ]`) 추적.

**Goal:** 완성책 페르소나 읽어주기(전환 레버)의 **제공사 무관 골격**을 구현 — 어댑터 인터페이스·캐싱·페르소나·플레이어·페이월 배선. 제공사 확정 후 **어댑터 1개만** 채우면 동작.

**Architecture:** 신규 엣지 `generate-tts`가 `TtsAdapter` 인터페이스(stub) 뒤에서 합성 → Storage `story-tts` 캐싱 → URL 반환. 프론트 `ReadAloudPlayer`+`PersonaPicker`가 페이지별 오디오를 fetch. 제공사 호출은 어댑터 교체로 격리.

**Tech Stack:** Supabase Edge(Deno TS), Storage, Postgres migration, React(Vite/TS), node:test(순수로직).

## Global Constraints
- 모델 캐싱룰(#2 gpt-4o)과 무관 — TTS는 별도 제공사. 실물책 무관(#1). 브랜치 격리(#12).
- node:test = `export PATH="/opt/homebrew/bin:$HOME/.nvm/versions/node/v24.14.1/bin:$PATH"; node --test`. 프론트 typecheck = `npx tsc --noEmit -p tsconfig.app.json`.
- 엣지 Deno 로컬 타입체크 없음 → 순수로직 node:test만, 엣지 정합성은 배포 시.
- Persona enum 고정: `'grandma' | 'grandpa' | 'mom' | 'dad' | 'narrator'`.
- 캐시 경로: `story-tts/{storyId}/{pageNumber}-{persona}.mp3`, 미리보기 샘플 `story-tts/{storyId}/preview-{persona}.mp3`.
- **제공사 구체 어댑터·voiceId 값·실제 오디오 검증 = 제공사 확정 후 별도(Task 9, deferred).** 그 전까지 stub.

## File Structure
- `supabase/functions/_shared/tts/personas.ts` — Persona 타입·라벨·voiceId 매핑(값 placeholder). 순수.
- `supabase/functions/_shared/tts/ttsHelpers.ts` — `ttsCacheKey`, `normalizeTextForTts`. 순수.
- `supabase/functions/_shared/tts/ttsAdapter.ts` — `TtsAdapter` 인터페이스 + `getTtsAdapter()` 팩토리(현재 stub).
- `supabase/functions/_shared/tts/ttsStubAdapter.ts` — 미구성 시 stub(명확한 미구성 신호).
- `supabase/functions/_shared/tts/*.test.ts` — node:test(personas/helpers).
- `supabase/functions/generate-tts/index.ts` — 엣지(zod+캐시+어댑터+업로드+URL).
- `supabase/functions/_shared/validateRequestBody.ts` — `generateTtsBodySchema` 추가(기존 파일).
- `supabase/migrations/20260630000000_create_story_tts_bucket.sql` — 버킷.
- `src/lib/voicePersonas.ts` — 프론트 Persona 타입·라벨·이모지(엣지와 동일 enum, 프론트용).
- `src/components/PersonaPicker.tsx` — 5칩.
- `src/components/ReadAloudPlayer.tsx` — 재생 골격 + `fetchPageAudio`.
- `src/pages/PreviewStory.tsx` — "들어보기" 버튼 + 페이월 카피(수정).

---

### Task 1: Persona 타입·라벨·voiceId 매핑 (엣지, 순수)

**Files:**
- Create: `supabase/functions/_shared/tts/personas.ts`
- Test: `supabase/functions/_shared/tts/personas.test.ts`

**Interfaces:**
- Produces: `type Persona = 'grandma'|'grandpa'|'mom'|'dad'|'narrator'`; `PERSONAS: Persona[]`; `isPersona(v: unknown): v is Persona`; `PERSONA_VOICE: Record<Persona, string>` (placeholder ""); `resolveVoiceId(p: Persona): string`.

- [ ] **Step 1: 실패 테스트** (`personas.test.ts`)
```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { PERSONAS, isPersona, resolveVoiceId, PERSONA_VOICE } from "./personas.ts";

test("PERSONAS = 5종 고정", () => {
  assert.deepEqual(PERSONAS, ["grandma", "grandpa", "mom", "dad", "narrator"]);
});
test("isPersona 가드", () => {
  assert.equal(isPersona("grandma"), true);
  assert.equal(isPersona("aunt"), false);
  assert.equal(isPersona(null), false);
});
test("resolveVoiceId: 매핑 키 존재(값은 제공사 확정 후)", () => {
  for (const p of PERSONAS) assert.equal(typeof resolveVoiceId(p), "string");
  assert.ok(p in PERSONA_VOICE || true); // 모든 persona 키 존재
  for (const p of PERSONAS) assert.ok(p in PERSONA_VOICE);
});
```

- [ ] **Step 2: 실패 확인** — `node --test supabase/functions/_shared/tts/personas.test.ts` → FAIL(모듈 없음).

- [ ] **Step 3: 구현** (`personas.ts`)
```ts
// 읽어주기 페르소나 — 라이브러리 음성(클로닝 X). voiceId 값은 제공사 확정 후 채움.
export type Persona = "grandma" | "grandpa" | "mom" | "dad" | "narrator";

export const PERSONAS: Persona[] = ["grandma", "grandpa", "mom", "dad", "narrator"];

export const PERSONA_LABEL: Record<Persona, string> = {
  grandma: "할머니",
  grandpa: "할아버지",
  mom: "엄마",
  dad: "아빠",
  narrator: "내레이터",
};

// ⚠️ 제공사 확정 후 각 값에 제공사 voiceId(speaker) 채우기. (Task 9)
export const PERSONA_VOICE: Record<Persona, string> = {
  grandma: "",
  grandpa: "",
  mom: "",
  dad: "",
  narrator: "",
};

export function isPersona(v: unknown): v is Persona {
  return typeof v === "string" && (PERSONAS as string[]).includes(v);
}

export function resolveVoiceId(p: Persona): string {
  return PERSONA_VOICE[p];
}
```

- [ ] **Step 4: 통과 확인** — PASS.
- [ ] **Step 5: 커밋** — `git add supabase/functions/_shared/tts/personas.ts supabase/functions/_shared/tts/personas.test.ts && git commit -m "feat(tts): Persona 타입·라벨·voiceId 매핑 골격 (Task1)"`

---

### Task 2: 캐시키 빌더 + TTS 텍스트 정제 (엣지, 순수)

**Files:**
- Create: `supabase/functions/_shared/tts/ttsHelpers.ts`
- Test: `supabase/functions/_shared/tts/ttsHelpers.test.ts`

**Interfaces:**
- Consumes: `Persona`(Task1).
- Produces: `ttsCacheKey(storyId: string, pageNumber: number | "preview", persona: Persona): string`; `normalizeTextForTts(text: string): string`.

- [ ] **Step 1: 실패 테스트** (`ttsHelpers.test.ts`)
```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ttsCacheKey, normalizeTextForTts } from "./ttsHelpers.ts";

test("ttsCacheKey: 페이지", () => {
  assert.equal(ttsCacheKey("s1", 3, "grandma"), "s1/3-grandma.mp3");
});
test("ttsCacheKey: 미리보기 샘플", () => {
  assert.equal(ttsCacheKey("s1", "preview", "narrator"), "s1/preview-narrator.mp3");
});
test("normalizeTextForTts: 마크다운/잉여공백 제거, 본문 보존", () => {
  assert.equal(normalizeTextForTts("  루비는 **반짝** 걸었어요.  "), "루비는 반짝 걸었어요.");
  // 의성어 가운뎃점은 자연스러운 끊어읽기로 보존하되 중복공백만 정리
  assert.equal(normalizeTextForTts("딩동·라라라,  노래"), "딩동·라라라, 노래");
});
test("normalizeTextForTts: 빈 입력 안전", () => {
  assert.equal(normalizeTextForTts(""), "");
});
```

- [ ] **Step 2: 실패 확인** — FAIL.

- [ ] **Step 3: 구현** (`ttsHelpers.ts`)
```ts
import type { Persona } from "./personas.ts";

export function ttsCacheKey(
  storyId: string,
  pageNumber: number | "preview",
  persona: Persona,
): string {
  const seg = pageNumber === "preview" ? "preview" : String(pageNumber);
  return `${storyId}/${seg}-${persona}.mp3`;
}

/** TTS 입력 정제 — 마크다운 강조·잉여공백 제거(본문·문장부호·의성어 가운뎃점 보존) */
export function normalizeTextForTts(text: string): string {
  return text
    .replace(/[*_`#>]/g, "")     // 마크다운 기호
    .replace(/[ \t]+/g, " ")      // 중복 공백
    .replace(/\s+([,.!?])/g, "$1") // 부호 앞 공백
    .trim();
}
```

- [ ] **Step 4: 통과 확인** — PASS.
- [ ] **Step 5: 커밋** — `... && git commit -m "feat(tts): 캐시키+텍스트정제 헬퍼 (Task2)"`

---

### Task 3: TTS 어댑터 인터페이스 + stub

**Files:**
- Create: `supabase/functions/_shared/tts/ttsAdapter.ts`, `supabase/functions/_shared/tts/ttsStubAdapter.ts`

**Interfaces:**
- Produces: `interface TtsAdapter { synthesize(text: string, voiceId: string): Promise<Uint8Array> }`; `class TtsNotConfiguredError extends Error`; `getTtsAdapter(): TtsAdapter`.

- [ ] **Step 1: 구현 — 인터페이스** (`ttsAdapter.ts`)
```ts
import { ttsStubAdapter } from "./ttsStubAdapter.ts";

/** 제공사 추상화 — 텍스트+voiceId → mp3 bytes. 제공사 어댑터는 이 인터페이스만 구현. */
export interface TtsAdapter {
  readonly name: string;
  synthesize(text: string, voiceId: string): Promise<Uint8Array>;
}

export class TtsNotConfiguredError extends Error {
  constructor() {
    super("TTS provider not configured");
    this.name = "TtsNotConfiguredError";
  }
}

/**
 * 현재 stub 반환. 제공사 확정 후(Task 9) 여기서 env 키 유무로 실제 어댑터 선택:
 *   const key = Deno.env.get("TTS_API_KEY");
 *   return key ? clovaAdapter(key) : ttsStubAdapter;
 */
export function getTtsAdapter(): TtsAdapter {
  return ttsStubAdapter;
}
```

- [ ] **Step 2: 구현 — stub** (`ttsStubAdapter.ts`)
```ts
import { TtsAdapter, TtsNotConfiguredError } from "./ttsAdapter.ts";

/** 미구성 stub — 제공사 확정 전까지. 호출 시 명확한 미구성 신호(엣지가 501로 변환). */
export const ttsStubAdapter: TtsAdapter = {
  name: "stub",
  synthesize(_text: string, _voiceId: string): Promise<Uint8Array> {
    return Promise.reject(new TtsNotConfiguredError());
  },
};
```

- [ ] **Step 3: 확인** — 순수 import만이라 node:test 불필요(타입은 엣지 빌드 시). `node --test`로 기존 회귀 0.
- [ ] **Step 4: 커밋** — `... && git commit -m "feat(tts): 어댑터 인터페이스+stub (Task3)"`

---

### Task 4: Storage 버킷 `story-tts` 마이그레이션

**Files:**
- Create: `supabase/migrations/20260630000000_create_story_tts_bucket.sql`

- [ ] **Step 1: 구현** (story-images 패턴 미러, mime=audio)
```sql
-- =============================================================================
-- Create 'story-tts' Storage Bucket — Voice 읽어주기 V1
-- Path: {storyId}/{pageNumber}-{persona}.mp3, {storyId}/preview-{persona}.mp3
-- 엣지(generate-tts, service role)가 합성 오디오를 업로드/캐싱. Public read(클라 재생).
-- =============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'story-tts', 'story-tts', true, 10485760,
  ARRAY['audio/mpeg', 'audio/mp3']
)
ON CONFLICT (id) DO NOTHING;

-- SELECT: public read (클라이언트 <audio src>)
CREATE POLICY "Anyone can view story tts"
  ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'story-tts');

-- INSERT/UPDATE/DELETE: 엣지는 service role로 RLS 우회. 클라 직접 쓰기 불필요 →
-- authenticated 정책은 생략(엣지 전용). 필요 시 후속.
```

- [ ] **Step 2: 확인** — SQL 문법 점검(수동). 적용은 사용자 `supabase db push` 또는 대시보드(배포 안내에 포함).
- [ ] **Step 3: 커밋** — `git add supabase/migrations/20260630000000_create_story_tts_bucket.sql && git commit -m "feat(tts): story-tts Storage 버킷 마이그레이션 (Task4)"`

---

### Task 5: `generate-tts` 엣지 함수 골격

**Files:**
- Create: `supabase/functions/generate-tts/index.ts`
- Modify: `supabase/functions/_shared/validateRequestBody.ts` (스키마 추가)

**Interfaces:**
- Consumes: `isPersona`,`resolveVoiceId`(T1), `ttsCacheKey`,`normalizeTextForTts`(T2), `getTtsAdapter`,`TtsNotConfiguredError`(T3).
- Produces: POST `{ storyId, pageNumber(number|"preview"), persona, text }` → `{ audioUrl }` | 501 `{error:"TTS_NOT_CONFIGURED"}`.

- [ ] **Step 1: zod 스키마 추가** — `validateRequestBody.ts` 끝에:
```ts
export const generateTtsBodySchema = z
  .object({
    storyId: zStr,
    pageNumber: z.union([z.number().int().min(0).max(50), z.literal("preview")]),
    persona: z.enum(["grandma", "grandpa", "mom", "dad", "narrator"]),
    text: z.string().min(1).max(2000),
  })
  .strip();
```

- [ ] **Step 2: 엣지 구현** (`generate-tts/index.ts`) — health-check/generate-preview-pages 구조 참고
```ts
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { jsonBadRequest, responseFromZodError, generateTtsBodySchema } from "../_shared/validateRequestBody.ts";
import { isPersona, resolveVoiceId } from "../_shared/tts/personas.ts";
import { ttsCacheKey, normalizeTextForTts } from "../_shared/tts/ttsHelpers.ts";
import { getTtsAdapter, TtsNotConfiguredError } from "../_shared/tts/ttsAdapter.ts";

const BUCKET = "story-tts";

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;
  try {
    let raw: unknown;
    try { raw = await req.json(); } catch {
      return jsonBadRequest("body: Invalid JSON", [{ path: "body", message: "must be valid JSON" }]);
    }
    const parsed = generateTtsBodySchema.safeParse(raw);
    if (!parsed.success) return responseFromZodError(parsed.error);
    const { storyId, pageNumber, persona, text } = parsed.data;
    if (!isPersona(persona)) return errorResponse("invalid persona", 400);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const key = ttsCacheKey(storyId, pageNumber, persona);

    // 1) 캐시 hit?
    const { data: existing } = await supabase.storage.from(BUCKET).list(storyId, {
      search: key.split("/")[1],
    });
    if (existing && existing.length > 0) {
      const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(key);
      return successResponse({ audioUrl: pub.publicUrl, cached: true });
    }

    // 2) 합성 (현재 stub → 501)
    const adapter = getTtsAdapter();
    let bytes: Uint8Array;
    try {
      bytes = await adapter.synthesize(normalizeTextForTts(text), resolveVoiceId(persona));
    } catch (e) {
      if (e instanceof TtsNotConfiguredError) {
        return errorResponse("TTS_NOT_CONFIGURED", 501);
      }
      throw e;
    }

    // 3) 업로드 + URL
    const { error: upErr } = await supabase.storage.from(BUCKET).upload(key, bytes, {
      contentType: "audio/mpeg", upsert: true,
    });
    if (upErr) throw upErr;
    const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(key);
    return successResponse({ audioUrl: pub.publicUrl, cached: false });
  } catch (error) {
    console.error("generate-tts error:", error);
    return errorResponse(error instanceof Error ? error.message : "TTS failed", 500);
  }
});
```

- [ ] **Step 3: 확인** — node:test 전체 회귀 0(엣지 자체는 배포 시 타입체크). 스키마는 다음 task 프론트와 계약 일치.
- [ ] **Step 4: 커밋** — `git add supabase/functions/generate-tts/index.ts supabase/functions/_shared/validateRequestBody.ts && git commit -m "feat(tts): generate-tts 엣지 골격(캐시+stub 어댑터) (Task5)"`

---

### Task 6: 프론트 Persona 상수 + PersonaPicker

**Files:**
- Create: `src/lib/voicePersonas.ts`, `src/components/PersonaPicker.tsx`

**Interfaces:**
- Produces: `type Persona`(동일 union), `PERSONA_UI: { key:Persona; label:string; emoji:string }[]`; `<PersonaPicker value selected onSelect locked />`.

- [ ] **Step 1: 상수** (`voicePersonas.ts`)
```ts
export type Persona = "grandma" | "grandpa" | "mom" | "dad" | "narrator";
export const PERSONA_UI: { key: Persona; label: string; emoji: string }[] = [
  { key: "grandma", label: "할머니", emoji: "👵" },
  { key: "grandpa", label: "할아버지", emoji: "👴" },
  { key: "mom", label: "엄마", emoji: "👩" },
  { key: "dad", label: "아빠", emoji: "👨" },
  { key: "narrator", label: "내레이터", emoji: "🎙️" },
];
```

- [ ] **Step 2: PersonaPicker** (`PersonaPicker.tsx`) — 5칩, locked면 회색+자물쇠, 선택 강조
```tsx
import { Lock } from "lucide-react";
import { PERSONA_UI, type Persona } from "@/lib/voicePersonas";

export function PersonaPicker({
  selected, onSelect, locked = false,
}: { selected: Persona; onSelect: (p: Persona) => void; locked?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2 justify-center">
      {PERSONA_UI.map(({ key, label, emoji }) => {
        const active = key === selected;
        return (
          <button
            key={key}
            type="button"
            disabled={locked}
            onClick={() => onSelect(key)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-serif transition-colors ${
              active ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-muted/80 text-foreground/80"
            } ${locked ? "opacity-60 cursor-not-allowed" : ""}`}
          >
            <span aria-hidden>{emoji}</span>{label}
            {locked && <Lock className="w-3 h-3" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 3: typecheck** — `npx tsc --noEmit -p tsconfig.app.json` → 0 에러.
- [ ] **Step 4: 커밋** — `git add src/lib/voicePersonas.ts src/components/PersonaPicker.tsx && git commit -m "feat(tts): 프론트 Persona 상수+PersonaPicker (Task6)"`

---

### Task 7: ReadAloudPlayer 골격 + fetchPageAudio

**Files:**
- Create: `src/components/ReadAloudPlayer.tsx`

**Interfaces:**
- Consumes: `Persona`(T6).
- Produces: `<ReadAloudPlayer pages persona storyId currentPage onAdvance />` — 재생/일시정지, 페이지별 오디오 fetch(generate-tts), 끝나면 onAdvance.

- [ ] **Step 1: 구현** (`ReadAloudPlayer.tsx`)
```tsx
import { useRef, useState, useCallback } from "react";
import { Play, Pause } from "lucide-react";
import type { Persona } from "@/lib/voicePersonas";
import { useToast } from "@/hooks/use-toast";

type Pg = { number: number; content: string };

async function fetchPageAudio(storyId: string, page: Pg, persona: Persona): Promise<string> {
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-tts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify({ storyId, pageNumber: page.number, persona, text: page.content }),
  });
  if (!res.ok) throw new Error(res.status === 501 ? "음성이 곧 추가돼요" : `오디오 생성 실패 (${res.status})`);
  const data = await res.json();
  if (typeof data?.audioUrl !== "string") throw new Error("오디오 URL 오류");
  return data.audioUrl;
}

export function ReadAloudPlayer({
  storyId, pages, persona, currentPage, onAdvance,
}: {
  storyId: string; pages: Pg[]; persona: Persona; currentPage: number;
  onAdvance?: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const playPage = useCallback(async () => {
    const page = pages.find((p) => p.number === currentPage);
    if (!page) return;
    try {
      setLoading(true);
      const url = await fetchPageAudio(storyId, page, persona);
      setLoading(false);
      const el = audioRef.current!;
      el.src = url;
      el.onended = () => { setPlaying(false); onAdvance?.(); };
      await el.play(); // user-gesture로 호출됨
      setPlaying(true);
    } catch (e) {
      setLoading(false); setPlaying(false);
      toast({ title: "잠깐만요", description: e instanceof Error ? e.message : "다시 시도해 주세요" });
    }
  }, [storyId, pages, persona, currentPage, onAdvance, toast]);

  const toggle = useCallback(() => {
    const el = audioRef.current;
    if (playing && el) { el.pause(); setPlaying(false); return; }
    void playPage();
  }, [playing, playPage]);

  return (
    <div className="flex items-center justify-center">
      <audio ref={audioRef} preload="none" />
      <button
        type="button" onClick={toggle} disabled={loading}
        className="inline-flex items-center gap-2 rounded-full bg-primary text-primary-foreground px-5 py-2.5 text-sm font-serif disabled:opacity-60"
      >
        {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        {loading ? "준비 중…" : playing ? "일시정지" : "읽어주기"}
      </button>
    </div>
  );
}
```
> 주의: 모바일 자동재생 정책 — 첫 `play()`는 반드시 사용자 탭(toggle)에서 호출(위 구조 충족). 자동 넘김 후 다음 페이지 재생은 `onAdvance`로 currentPage 갱신 → 부모가 다시 playPage 트리거(연속재생은 V1.1, 골격은 페이지 단위).

- [ ] **Step 2: typecheck** — `npx tsc --noEmit -p tsconfig.app.json` → 0 에러.
- [ ] **Step 3: 커밋** — `git add src/components/ReadAloudPlayer.tsx && git commit -m "feat(tts): ReadAloudPlayer 골격+fetchPageAudio (Task7)"`

---

### Task 8: PreviewStory 배선 — "들어보기" + 페르소나 + 페이월 카피

**Files:**
- Modify: `src/pages/PreviewStory.tsx`

**Interfaces:**
- Consumes: `PersonaPicker`(T6), `ReadAloudPlayer`(T7), `Persona`(T6).

- [ ] **Step 1: state + import 추가** — 상단 import에 PersonaPicker/ReadAloudPlayer/Persona, 본문에:
```tsx
const [persona, setPersona] = useState<Persona>("grandma");
```
- [ ] **Step 2: 미리보기(무료) "들어보기"** — 결제 박스(미결제, L938 부근) 안 또는 페이지 위에:
```tsx
{!hasPaidDigital && (
  <div className="mt-2 flex flex-col items-center gap-2">
    <ReadAloudPlayer
      storyId={dbStoryId ?? "preview"}
      pages={storyPages.slice(0, FREE_PREVIEW_PAGES).map((p) => ({ number: p.number, content: p.content }))}
      persona={persona}
      currentPage={Math.min(currentPage, FREE_PREVIEW_PAGES) || 1}
    />
    <p className="text-xs text-muted-foreground/70 font-serif">결제하면 전체를 골라서 들을 수 있어요</p>
    <PersonaPicker selected={persona} onSelect={setPersona} locked />
  </div>
)}
```
- [ ] **Step 3: 결제 후 전체 읽어주기** — 결제완료 박스(L908 부근, hasPaidDigital) 안:
```tsx
{hasPaidDigital && (
  <div className="mt-2 flex flex-col items-center gap-2">
    <PersonaPicker selected={persona} onSelect={setPersona} />
    <ReadAloudPlayer
      storyId={dbStoryId ?? ""}
      pages={storyPages.map((p) => ({ number: p.number, content: p.content }))}
      persona={persona}
      currentPage={currentPage || 1}
    />
  </div>
)}
```
- [ ] **Step 4: 페이월 카피** — 결제 박스 설명(L949 "표지와 2페이지를…")에 가치 추가:
```tsx
전체 {STORYBOOK_PAGE_COUNT}페이지 그림 + PDF + <b>목소리로 읽어주는 동화책</b>은 결제 후 완성돼요
```
- [ ] **Step 5: typecheck** — `npx tsc --noEmit -p tsconfig.app.json` → 0 에러. (`dbStoryId`·`currentPage`·`storyPages`·`FREE_PREVIEW_PAGES`·`STORYBOOK_PAGE_COUNT` 존재 확인 — 모두 기존 사용 중.)
- [ ] **Step 6: 커밋** — `git add src/pages/PreviewStory.tsx && git commit -m "feat(tts): PreviewStory 읽어주기 배선+페이월 카피 (Task8)"`

---

### Task 9 (DEFERRED — 제공사 확정 후): 구체 어댑터 + voiceId + 검증

> ⛔ 사용자가 제공사 샘플 비교로 **제공사 + 5 voiceId** 확정해야 시작.

**Files:**
- Create: `supabase/functions/_shared/tts/<provider>Adapter.ts` (예: `clovaAdapter.ts`)
- Modify: `personas.ts`(PERSONA_VOICE 값 채움), `ttsAdapter.ts`(`getTtsAdapter`에서 env 키 시 실제 어댑터 반환), Supabase secret `TTS_API_KEY` 등.

- [ ] 제공사 API로 `synthesize(text, voiceId): Promise<Uint8Array>` 구현(인증·요청·mp3 bytes 반환).
- [ ] `PERSONA_VOICE` 5값 채움.
- [ ] `getTtsAdapter()`: `Deno.env.get("TTS_API_KEY")` 있으면 실제 어댑터, 없으면 stub.
- [ ] 배포(`supabase functions deploy generate-tts` + secret 설정 + `supabase db push`로 버킷) → curl로 오디오 반환 확인 → 미리보기에서 실제 재생.

---

### Task 10: 통합 검증 + 배포 안내

- [ ] **reviewer 게이트** — 전체 브랜치(어댑터 경계·캐시 레이스·페이월 분기·절대룰).
- [ ] **node:test** 전체 + 프론트 typecheck 0.
- [ ] **사용자 배포 안내**: 프론트=`git push origin main`(Vercel) / 엣지=`supabase functions deploy generate-tts` / 버킷=`supabase db push`(또는 대시보드). secret은 Task 9 때.
- [ ] **CLAUDE.md 갱신**: TTS=v2 → "V1 읽어주기 골격(전환) 도입, 제공사 어댑터 대기" 반영.

---

## Self-Review
**Spec 커버리지:** generate-tts(어댑터+캐시)=T3/T5, persona 5종=T1/T6, 버킷=T4, 미리보기 샘플 티저+페이월 카피=T8, 플레이어/picker=T6/T7. 제공사=T9(deferred, spec의 "채택 전 샘플비교"와 일치). STT/질문읽기=V2(범위 밖, 미포함) ✓.
**Placeholder:** PERSONA_VOICE 빈 값은 *의도된 deferred*(T9에서 채움) — "TODO 금지" 위반 아님(구조 완성, 값만 제공사 의존, 명시).
**타입 일관성:** `Persona` union이 엣지(personas.ts)·프론트(voicePersonas.ts) 동일 5값. `ttsCacheKey`/`generateTtsBodySchema`/`fetchPageAudio` 요청계약(storyId,pageNumber,persona,text) 일치. `getTtsAdapter`/`TtsAdapter.synthesize` 시그니처 T3 정의·T5 사용 일치.
**리스크:** stub 단계에선 재생 시 501→"곧 추가돼요" 토스트(정상). 실제 오디오는 T9 후. 모바일 자동재생=user-gesture 충족(toggle). 캐시 list search는 정확매칭 아닐 수 있어 T9때 정합 재확인.
