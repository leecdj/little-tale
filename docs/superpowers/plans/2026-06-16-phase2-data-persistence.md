# Phase 2 — 데이터 영속화 (sessionStorage/localStorage → DB) Implementation Plan

> **REQUIRED SUB-SKILL:** subagent-driven-development 또는 executing-plans. **비자명 변경은 commit 전 reviewer 에이전트 호출(DoD).**

**Goal:** 아이의 진행중 동화(Q&A·character·storyBible) + 결제상태를 **DB에 영속화**해서, 탭 닫기/새로고침/기기변경에도 소실되지 않게 한다 (데이터손실 P0). 동시에 결제상태를 DB에 둬서 Phase 3(서버측 게이트)의 토대를 만든다.

**Architecture (설계 결정 — 검토 포인트):**
1. **새 테이블 X, 기존 `stories` 확장.** 이미 messages·answers·current_question·status('in-progress'/'completed')·pages·character_data가 있고 RLS(익명auth→child_profile_id)도 작동. 누락분만 추가: `payment_status`, `story_bible`/`fact_pack`/`outline_20`, `last_saved_at`.
2. **Additive(추가형) — 기존 sessionStorage/localStorage 유지 + DB write-through 추가.** *replace 아님.* sessionStorage=세션 내 빠른 캐시, **DB=durable 진실**. mount 시 캐시 없으면 DB에서 복원. → 기존 흐름 안 깨고 내구성만 추가 (저위험).
3. **Write-through 시점:** 첫 질문 시 row 생성(storyId 확보) → 매 답변 debounce UPDATE(기존 1s autosave에 합류) → 결제 시 `payment_status='paid'` → 완성 시 pages+status.
4. **결제상태 DB로 — 단 Phase 2는 "내구성"만.** 클라가 DB에 기록·읽음. **서버측 강제(우회 차단)는 Phase 3.** (여기서 server-side 게이트까지 하면 범위 폭발)
5. **생성된 책 이미지(거대 data URL)의 Storage 영속화는 범위 밖.** Phase 2 핵심 = *진행중 Q&A+결제 내구성*(아이 작업 보호). 완성책은 Q&A에서 재생성 가능하니 P0 아님 → 별도(Phase 2b/후속).

**Tech Stack:** Supabase Postgres(migration), RLS(기존 재사용), `@supabase/supabase-js`(클라), 익명auth(`useAnonAuth.ts`, `localStorage['anon_child_profile_id']`), node:test(순수 로직).

**근거/지도:** 3축 감사 — 데이터손실 L(P0). 현재 좌표는 본 플랜 각 task에 file:line 명시.

**순서:** Task 1(migration) → 2(persistence helper) → 3(write-through) → 4(resume from DB) → 5(payment state DB).

---

## File Structure

| 파일 | 책임 | 신규/수정 |
|---|---|---|
| `supabase/migrations/<ts>_extend_stories_persistence.sql` | stories 확장 컬럼 + 인덱스 | 신규 |
| `src/integrations/supabase/types.ts` | 새 컬럼 타입 | 수정(또는 gen) |
| `src/lib/storyPersistence.ts` | DB CRUD 래퍼(create/save/pay/complete/loadInProgress) | 신규 |
| `src/lib/storyPersistence.test.ts` | 순수 로직(머지/복원 판단) 테스트 | 신규 |
| `src/pages/StoryStudio.tsx` | write-through + DB resume 배선 | 수정 |
| `src/pages/Checkout.tsx` | 결제 시 DB payment_status | 수정 |
| `src/pages/PreviewStory.tsx` | 결제상태 DB 읽기 | 수정 |

---

## Task 1: DB 마이그레이션 — stories 확장

**Files:** Create `supabase/migrations/20260616000000_extend_stories_persistence.sql`

- [ ] **Step 1: 마이그레이션 작성**

```sql
-- 진행중 동화 + 결제상태 영속화를 위한 stories 확장.
-- 기존 컬럼(messages, answers, current_question, status, pages, character_data) 재사용.
ALTER TABLE public.stories
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'paid')),
  ADD COLUMN IF NOT EXISTS story_bible JSONB,
  ADD COLUMN IF NOT EXISTS fact_pack JSONB,
  ADD COLUMN IF NOT EXISTS outline_20 JSONB,
  ADD COLUMN IF NOT EXISTS last_saved_at TIMESTAMPTZ DEFAULT now();

-- 진행중 동화 복원 조회용 (child_profile_id + 최신순)
CREATE INDEX IF NOT EXISTS idx_stories_profile_status
  ON public.stories (child_profile_id, status, last_saved_at DESC);
```

> RLS는 기존 정책(child_profile_id→parent_id=auth.uid())을 그대로 상속 — 새 정책 불필요.

- [ ] **Step 2: 적용 (사용자) + 타입 재생성**

> DB 변경이라 사용자가 실행:
```bash
supabase db push                      # 마이그레이션 적용
supabase gen types typescript --project-id your-project-ref > src/integrations/supabase/types.ts
```
적용 후 `git diff src/integrations/supabase/types.ts`로 새 컬럼이 stories Row/Insert/Update에 반영됐는지 확인.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/ src/integrations/supabase/types.ts
git commit -m "feat(db): extend stories with payment_status + story_bible/fact_pack/outline_20 + last_saved_at"
```

---

## Task 2: 영속화 헬퍼 `storyPersistence.ts`

**Files:**
- Create `src/lib/storyPersistence.ts`
- Create `src/lib/storyPersistence.test.ts`

DB write-through를 한 곳에 모은 얇은 래퍼 + 복원 판단 순수 로직(테스트 대상).

- [ ] **Step 1: 복원 판단 순수 로직 테스트 (TDD)**

Create `src/lib/storyPersistence.test.ts`:

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickResumeSource } from './storyPersistence.ts';

test('pickResumeSource: 캐시가 더 최신이면 cache', () => {
  assert.equal(pickResumeSource({ cacheUpdatedAt: 200 }, { dbUpdatedAt: 100 }), 'cache');
});
test('pickResumeSource: DB가 더 최신이면 db', () => {
  assert.equal(pickResumeSource({ cacheUpdatedAt: 100 }, { dbUpdatedAt: 200 }), 'db');
});
test('pickResumeSource: 캐시 없으면 db', () => {
  assert.equal(pickResumeSource(null, { dbUpdatedAt: 100 }), 'db');
});
test('pickResumeSource: 둘 다 없으면 none', () => {
  assert.equal(pickResumeSource(null, null), 'none');
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test src/lib/storyPersistence.test.ts`
Expected: FAIL (모듈 없음)

- [ ] **Step 3: 헬퍼 구현**

Create `src/lib/storyPersistence.ts`:

```ts
import { supabase } from '@/integrations/supabase/client';

/** 진행중 동화 영속화 페이로드 (DB stories 컬럼에 매핑). */
export interface ProgressPayload {
  title: string;
  theme: string;
  language: string;
  characterData: unknown;
  messages: unknown[];
  answers: unknown[];
  currentQuestion: number;
  storyBible?: unknown;
  factPack?: unknown;
  outline20?: unknown;
}

/** 순수 로직: 캐시 vs DB 중 어느 쪽으로 복원할지. (테스트 대상) */
export function pickResumeSource(
  cache: { cacheUpdatedAt: number } | null,
  db: { dbUpdatedAt: number } | null,
): 'cache' | 'db' | 'none' {
  if (!cache && !db) return 'none';
  if (!cache) return 'db';
  if (!db) return 'cache';
  return cache.cacheUpdatedAt >= db.dbUpdatedAt ? 'cache' : 'db';
}

function profileId(): string | null {
  return localStorage.getItem('anon_child_profile_id');
}

/** in-progress story row를 생성하거나(없으면) 기존 것을 반환. storyId 반환. */
export async function getOrCreateInProgressStory(initial: ProgressPayload): Promise<string | null> {
  const pid = profileId();
  if (!pid) return null;
  // 이미 진행중인 게 있으면 재사용 (가장 최신)
  const { data: existing } = await supabase
    .from('stories')
    .select('id')
    .eq('child_profile_id', pid)
    .eq('status', 'in-progress')
    .order('last_saved_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existing?.id) return existing.id;

  const { data, error } = await supabase
    .from('stories')
    .insert({
      child_profile_id: pid,
      title: initial.title || '새 이야기',
      theme: initial.theme,
      language: initial.language,
      character_data: initial.characterData ?? {},
      messages: initial.messages ?? [],
      answers: initial.answers ?? [],
      current_question: initial.currentQuestion ?? 1,
      status: 'in-progress',
      payment_status: 'unpaid',
    })
    .select('id')
    .single();
  if (error) { console.error('createInProgressStory failed', error); return null; }
  return data.id;
}

/** 진행중 상태 write-through (debounce 호출). */
export async function saveProgress(storyId: string, p: ProgressPayload): Promise<void> {
  const { error } = await supabase
    .from('stories')
    .update({
      title: p.title,
      messages: p.messages,
      answers: p.answers,
      current_question: p.currentQuestion,
      character_data: p.characterData ?? {},
      story_bible: p.storyBible ?? null,
      fact_pack: p.factPack ?? null,
      outline_20: p.outline20 ?? null,
      last_saved_at: new Date().toISOString(),
    })
    .eq('id', storyId);
  if (error) console.error('saveProgress failed', error);
}

/** 결제 완료 표시 (내구성 — Phase 3에서 서버측 강제 추가). */
export async function setPaid(storyId: string): Promise<void> {
  const { error } = await supabase
    .from('stories')
    .update({ payment_status: 'paid', last_saved_at: new Date().toISOString() })
    .eq('id', storyId);
  if (error) console.error('setPaid failed', error);
}

/** 완성본 저장. */
export async function completeStory(
  storyId: string,
  finalTitle: string,
  pages: unknown[],
  coverImageUrl: string | null,
): Promise<void> {
  const { error } = await supabase
    .from('stories')
    .update({
      final_title: finalTitle,
      pages,
      cover_image_url: coverImageUrl,
      status: 'completed',
      last_saved_at: new Date().toISOString(),
    })
    .eq('id', storyId);
  if (error) console.error('completeStory failed', error);
}

/** 이 프로필의 가장 최근 진행중 동화를 DB에서 로드 (복원용). */
export async function loadInProgress(): Promise<
  { id: string; payment_status: string; dbUpdatedAt: number; row: Record<string, unknown> } | null
> {
  const pid = profileId();
  if (!pid) return null;
  const { data } = await supabase
    .from('stories')
    .select('*')
    .eq('child_profile_id', pid)
    .eq('status', 'in-progress')
    .order('last_saved_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    payment_status: data.payment_status ?? 'unpaid',
    dbUpdatedAt: new Date(data.last_saved_at ?? data.updated_at ?? 0).getTime(),
    row: data as Record<string, unknown>,
  };
}
```

- [ ] **Step 4: 테스트 통과 + 타입 확인**

Run: `node --test src/lib/storyPersistence.test.ts` → PASS (4)
Run: `npm run typecheck` → exit 0
> ⚠️ types.ts에 새 컬럼이 없으면 `payment_status` 등에서 tsc 에러 — Task 1 Step 2(gen types) 선행 필수.

- [ ] **Step 5: Commit**

```bash
git add src/lib/storyPersistence.ts src/lib/storyPersistence.test.ts
git commit -m "feat: storyPersistence DB wrapper (create/save/pay/complete/load) + resume-source logic"
```

---

## Task 3: StoryStudio write-through 배선

**Files:** Modify `src/pages/StoryStudio.tsx`

기존 좌표(지도): 1s 디바운스 autosave `1254–1293`(localStorage), checkout 시 `storyInProgress` set `1407–1410`, 완성 시 3 set `1554–1562`.

- [ ] **Step 1: storyId ref + 첫 답변 시 row 생성**

`import { getOrCreateInProgressStory, saveProgress, setPaid, completeStory } from '@/lib/storyPersistence';` 추가.
`const dbStoryIdRef = useRef<string | null>(null);` 추가.
첫 답변이 기록될 때(또는 기존 autosave 진입 시) storyId가 없으면 생성:
```ts
if (!dbStoryIdRef.current) {
  dbStoryIdRef.current = await getOrCreateInProgressStory(buildProgressPayload());
}
```
`buildProgressPayload()` = 현재 messages/answers/currentQuestion/character/theme/language/storyBible 등을 ProgressPayload로 모으는 로컬 헬퍼.

- [ ] **Step 2: 기존 1s 디바운스 autosave에 DB write-through 합류**

`1254–1293`의 saveProgress(localStorage) 옆에, dbStoryId가 있으면 DB도:
```ts
if (dbStoryIdRef.current) void saveProgress(dbStoryIdRef.current, buildProgressPayload());
```
> localStorage 저장은 **유지**(빠른 캐시). DB는 추가 write-through (additive).

- [ ] **Step 3: 결제/완성 시 DB 갱신**

- 결제 후 재개(`location.state?.hasPaid`, ~`286–309`): `if (dbStoryIdRef.current) void setPaid(dbStoryIdRef.current);`
- 완성(`1554–1562` 직후): `if (dbStoryIdRef.current) void completeStory(dbStoryIdRef.current, finalTitle, pagesForDb, coverUrl);`

- [ ] **Step 4: 검증 + Commit**

Run: `npm run typecheck` → exit 0; `npm test` → green
```bash
git add src/pages/StoryStudio.tsx
git commit -m "feat: StoryStudio write-through to DB (create/save/pay/complete) alongside cache"
```

---

## Task 4: DB에서 진행중 동화 복원

**Files:** Modify `src/pages/StoryStudio.tsx`

mount 시 sessionStorage/localStorage 캐시가 없으면 DB에서 복원 (탭닫기·기기변경 후).

- [ ] **Step 1: mount 복원 로직**

mount useEffect에서: 캐시(localStorage SavedStory / sessionStorage storyInProgress) 확인 후, 캐시가 없거나 DB가 더 최신이면 `loadInProgress()`로 DB row를 가져와 messages/answers/currentQuestion/storyBible 복원 + `dbStoryIdRef.current = row.id`. `pickResumeSource`로 캐시 vs DB 선택.
```ts
const db = await loadInProgress();
const src = pickResumeSource(cache ? { cacheUpdatedAt: cache.savedAt } : null, db ? { dbUpdatedAt: db.dbUpdatedAt } : null);
if (src === 'db' && db) { restoreFromRow(db.row); dbStoryIdRef.current = db.id; }
```

- [ ] **Step 2: 검증 + Commit** (typecheck/test green)
```bash
git commit -am "feat: resume in-progress story from DB on mount (tab-close/cross-device recovery)"
```

---

## Task 5: 결제상태를 DB 기준으로

**Files:** Modify `src/pages/Checkout.tsx`, `src/pages/PreviewStory.tsx`, `src/pages/StoryStudio.tsx`

기존 좌표: Checkout `55`(hasPaid set), StoryStudio `351`(init), PreviewStory `484–496`(읽기/sync).

- [ ] **Step 1: 결제 시 DB에도 기록 (Checkout)**

`Checkout.tsx:55`의 `sessionStorage.setItem('hasPaid','true')` **유지** + 진행중 storyId에 `setPaid`. (storyId를 route state나 loadInProgress로 확보)

- [ ] **Step 2: 결제상태 읽기 — DB를 durable 진실로**

StoryStudio/PreviewStory의 hasPaid 초기화 시, sessionStorage(빠름) + `loadInProgress().payment_status==='paid'`(durable)를 OR. 즉 **둘 중 하나라도 paid면 paid** (새로고침/기기변경에도 결제 유지).

> ⚠️ Phase 2는 "클라가 DB를 읽어 내구성 확보"까지. **서버가 결제 검증해 우회 차단하는 건 Phase 3.** 여기선 클라 신뢰 유지(현 수준) + 내구성만.

- [ ] **Step 3: 검증 + reviewer + Commit**

Run: typecheck/test green. **reviewer 호출**(특히 Sprout/Strong·Free/Paid 양쪽, 호출부 완전성).
```bash
git commit -am "feat: payment state durable via DB (read paid from DB OR cache)"
```

---

## 검증 (Phase 2 완료 기준)
- [ ] 마이그레이션 적용 + types.ts 갱신, typecheck green
- [ ] 진행중 Q&A가 DB에 write-through (Supabase 대시보드 stories에 row + 답변 시 갱신)
- [ ] **탭 닫고 재접속 → 진행중 동화 복원** (DB에서)
- [ ] **다른 기기/시크릿** → (같은 anon 프로필 한정) 결제상태·진행 복원
- [ ] 결제 후 새로고침 → 여전히 paid
- [ ] 각 비자명 task에 **reviewer PASS**

## Non-Goals (Phase 2 밖 — Phase 3/후속)
- **서버측 결제 게이트**(Edge가 payment_status 검증해 우회 차단) — Phase 3
- Toss 통합·PDF 발송 — Phase 3
- 생성된 책 이미지(data URL)의 Storage 영속화 — 별도(완성책은 재생성 가능)
- 멀티 child profile (현재 브라우저당 1개) — 후속

## 리스크/주의
- **익명auth 한계:** 복원은 같은 브라우저의 anon 세션(=같은 child_profile_id) 한정. 진짜 기기간 복원은 계정 로그인 필요(범위 밖). 그래도 *같은 기기 새로고침/탭닫기* 소실은 해결.
- **types.ts 선행:** Task 1의 gen types 없이 Task 2 작성하면 tsc 에러. 순서 엄수.
- **additive라 저위험:** 기존 sessionStorage/localStorage 흐름 안 건드림 — DB 실패해도 기존처럼 동작(내구성만 손실).

## 순서/규모
Task 1(migration, 사용자 적용) → 2(helper+TDD) → 3(write-through) → 4(resume) → 5(payment durable). 총 ~2-3일. Task 1만 DB 적용(사용자), 나머지 프런트.
