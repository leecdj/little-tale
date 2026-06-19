# Phase 3C — 책장 DB 연동 + 이미지 영속화 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: subagent-driven-development / executing-plans. 각 Task 후 **reviewer 에이전트** → 통과 시 commit. Steps `- [ ]`.

**Goal:** 완성된 동화책 이미지를 Supabase Storage에 영속화해서, **책장에서 다시 열어도 재생성하지 않게** 한다 (유저 피드백 #3). 동시에 책장(MyLibrary)을 sessionStorage → **DB 조회**로 전환(계정 책장).

**Architecture (방향 A — 백그라운드 클라 업로드):**
- 생성 완료 후 PreviewStory가 **백그라운드로** 20장 base64를 `story-images` 버킷에 업로드 → public URL 획득 (사용자는 책을 base64로 바로 보며 안 기다림). 기존 `uploadPortrait.ts` 클라 업로드 패턴 복제.
- Phase 2가 만든 완성 row(status=completed, 텍스트)를 **UPDATE**(pages-with-URLs + cover) — 새 insert 안 함(중복 row 정리).
- MyLibrary는 완성책을 **DB에서 조회**, 클릭 → `/preview/{storyId}`.
- `/preview/:id`는 DB에서 그 책을 로드 → 저장된 URL로 표시(**재생성 X**).
- **generate-images(edge)는 안 건드림** — 기존 base64 반환 유지, 클라가 업로드. (B=서버 업로드는 service-role infra 추가라 후속 최적화로.)

**Tech Stack:** Vite+React+TS, Supabase Storage. 검증: `npx tsc --noEmit -p tsconfig.app.json`, 수동 e2e.

**선행(이미 됨):** Phase 3B-1 계정(이미지 영속화 path가 `{userId}/`라 로그인/익명 user.id 필요), Phase 2 dbCompleteStory(완성 row 생성).

**기준 spec:** `docs/superpowers/specs/2026-06-16-conversion-account-flow.md` §5·§7.

---

## ⚠️ 선행 — 사용자 Supabase 작업 (실행 중 안내)
1. Task 1 마이그레이션(`story-images` 버킷) **적용**: Supabase SQL Editor에 붙여넣기 (또는 `supabase db push`).
2. Edge Function 재배포 **불필요**(이번 Phase는 generate-images 안 건드림).

---

## 설계 메모
- **path**: `story-images/{userId}/{storyId}/page-{n}.webp`. userId=auth.uid()(character-portraits RLS 패턴: foldername[1]=auth.uid). storyId=완성 DB row id.
- **DB pages 형태**: `[{ pageNumber, content, imageUrl }]` → stories.pages(Json). 로드 시 imageUrl 채워 render → generateAllImages가 `!imageUrl` 필터로 skip(재생성 X).
- **백그라운드**: 생성 완료(imageGenStats.done) + 결제(hasPaidDigital) 시 1회. didPersistRef 가드.
- **dbStoryId 전달**: StoryStudio가 dbStoryIdRef를 sessionStorage('dbStoryId')에 저장 → PreviewStory가 그 row UPDATE. 없으면 fallback insert.
- **무료 미리보기(2장)는 영속화 안 함** — 결제 후 완성본만.

---

## Task 1: `story-images` Storage 버킷 마이그레이션

**Files:** Create `supabase/migrations/20260619000000_create_story_images_bucket.sql`

- [ ] **Step 1: 마이그레이션 작성** (character-portraits 패턴 복제)

```sql
-- story-images 버킷: 완성 동화책 페이지 이미지 영속화 (재방문 시 재생성 방지).
-- Path: {userId}/{storyId}/page-{n}.webp — character-portraits와 동일 RLS 패턴.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'story-images', 'story-images', true, 10485760,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users can upload own story images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'story-images' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Anyone can view story images"
  ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'story-images');

CREATE POLICY "Users can update own story images"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'story-images' AND auth.uid()::text = (storage.foldername(name))[1])
  WITH CHECK (bucket_id = 'story-images' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete own story images"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'story-images' AND auth.uid()::text = (storage.foldername(name))[1]);
```

- [ ] **Step 2: 사용자에게 적용 안내** — SQL Editor 붙여넣기 또는 `supabase db push`.
- [ ] **Step 3: Commit** — `feat(db): story-images Storage 버킷 (Phase 3C Task 1)`

---

## Task 2: `uploadStoryImage` 헬퍼

**Files:** Create `src/lib/uploadStoryImage.ts` (uploadPortrait.ts 패턴 복제)

- [ ] **Step 1: 작성**

```typescript
import { supabase } from "@/integrations/supabase/client";

export type UploadResult = { ok: true; publicUrl: string } | { ok: false; error: string };

/** 페이지 이미지 dataURL을 story-images 버킷에 업로드. Path: {userId}/{storyId}/page-{n}.webp */
export async function uploadStoryImage(
  dataUrl: string,
  userId: string,
  storyId: string,
  pageNumber: number,
): Promise<UploadResult> {
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) {
    return { ok: false, error: "Invalid dataURL" };
  }
  let blob: Blob | null = null;
  try {
    blob = await (await fetch(dataUrl)).blob();
  } catch {
    return { ok: false, error: "Failed to parse dataURL" };
  }
  const path = `${userId}/${storyId}/page-${pageNumber}.webp`;
  let lastError = "Unknown";
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 500 * Math.pow(2, attempt - 1)));
    const { error } = await supabase.storage.from("story-images").upload(path, blob, {
      contentType: blob.type || "image/webp",
      upsert: true,
    });
    if (!error) {
      const { data } = supabase.storage.from("story-images").getPublicUrl(path);
      if (data?.publicUrl) return { ok: true, publicUrl: data.publicUrl };
      return { ok: false, error: "publicUrl missing" };
    }
    lastError = error.message || String(error);
  }
  return { ok: false, error: `Upload failed after 3 retries: ${lastError}` };
}
```

- [ ] **Step 2: typecheck** → EXIT=0
- [ ] **Step 3: Commit** — `feat: uploadStoryImage 헬퍼 (Phase 3C Task 2)`

---

## Task 3: StoryStudio — dbStoryId를 sessionStorage로 전달

**Files:** Modify `src/pages/StoryStudio.tsx` (완성 블록 ~1604, dbCompleteStory 근처)

- [ ] **Step 1: 완성 시 dbStoryId 저장**

generatedStorybook/storyCreationData sessionStorage 저장 근처에 추가:
```typescript
if (dbStoryIdRef.current) {
  sessionStorage.setItem('dbStoryId', dbStoryIdRef.current);
}
```
(없으면 PreviewStory가 fallback insert.)

- [ ] **Step 2: typecheck** → EXIT=0
- [ ] **Step 3: Commit** — `feat: dbStoryId를 PreviewStory로 전달 (Phase 3C Task 3)`

---

## Task 4: PreviewStory — incremental 자동 영속화 (완성 페이지 즉시 저장) + 수동저장 제거

**Files:** Modify `src/pages/PreviewStory.tsx`

> **방식: 배치 X → incremental.** 결제 후, 각 페이지가 base64로 준비되는 족족 Storage 업로드 + DB에 URL 기록. 그래서 **완성된 페이지는 떠나도 절대 재생성 안 됨**(이미 DB에 있음). 1·2페이지(무료 생성분)도 결제 후 이 effect가 함께 업로드 → 20장 전부 저장.

- [ ] **Step 1: import + 가드 ref**
```typescript
import { uploadStoryImage } from "@/lib/uploadStoryImage";
import type { Json } from "@/integrations/supabase/types";
// 컴포넌트 내:
const persistedRef = useRef<Set<number>>(new Set()); // 이미 업로드한 페이지 번호
const persistingRef = useRef(false);                  // 동시 실행 직렬화
```

- [ ] **Step 2: DB pages 동기화 헬퍼**
```typescript
const syncPagesToDb = async (storyId: string) => {
  const pages = storyPagesRef.current.map((p) => ({
    pageNumber: p.number, content: p.content,
    imageUrl: p.imageUrl && !p.imageUrl.startsWith('data:') ? p.imageUrl : null,
  }));
  const coverUrl = pages[0]?.imageUrl ?? null;
  const { error } = await supabase.from('stories')
    .update({ pages: pages as unknown as Json, cover_image_url: coverUrl, status: 'completed' })
    .eq('id', storyId);
  if (error) console.error('syncPagesToDb failed', error);
};
```

- [ ] **Step 3: incremental 영속화 effect** — base64 페이지가 생길 때마다 업로드 → URL로 치환 → DB sync

```typescript
useEffect(() => {
  if (!hasPaidDigital || persistingRef.current) return;
  const storyId = sessionStorage.getItem('dbStoryId');
  if (!storyId) return;
  const pending = storyPagesRef.current.filter(
    (p) => p.imageUrl?.startsWith('data:') && !persistedRef.current.has(p.number),
  );
  if (pending.length === 0) return;

  persistingRef.current = true;
  (async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      for (const p of pending) {
        if (!isMountedRef.current) break;
        const r = await uploadStoryImage(p.imageUrl!, user.id, storyId, p.number);
        if (r.ok) {
          persistedRef.current.add(p.number);
          setStoryPages((prev) => prev.map((pg) =>
            pg.number === p.number ? { ...pg, imageUrl: r.publicUrl } : pg));
        }
      }
      await syncPagesToDb(storyId); // 업로드된 만큼 DB 반영 (떠나도 보존)
    }
    persistingRef.current = false;
  })();
}, [storyPages, hasPaidDigital]);
```

> storyPages 변할 때마다 재평가 → 새 base64 페이지를 즉시 업로드. persistingRef로 직렬화, persistedRef로 중복 방지. setStoryPages로 base64→URL 치환되면 effect가 다시 안 잡음(이미 URL).
> **dbStoryId 없을 때 fallback insert**는 정상 흐름(write-through+dbCompleteStory)에선 항상 row가 있어 불필요 — 없으면 영속화 skip(로그). (희귀 익명-프로필없음 케이스.)

- [ ] **Step 4: 수동 저장 버튼/모달 제거** — Save 버튼(handleSaveClick)·저장 다이얼로그(showSaveModal/handleSaveToDatabase)는 자동영속화로 대체 → 숨김/미사용. 심볼 grep으로 다른 참조 확인 후 정리(dead code는 별도 cleanup OK).

- [ ] **Step 5: typecheck** → EXIT=0
- [ ] **Step 6: Commit** — `feat: 책 이미지 incremental 자동 영속화 (Phase 3C Task 4)`

---

## Task 5: PreviewStory — `/preview/:id`로 DB 책 로드

**Files:** Modify `src/pages/PreviewStory.tsx`

- [ ] **Step 1: useParams로 id 감지 → DB 로드**

마운트 useEffect에서, `:id`가 있고 'current'가 아니면 sessionStorage 대신 **DB에서 로드**:
```typescript
const { id: routeStoryId } = useParams();
// 마운트 effect 분기:
if (routeStoryId && routeStoryId !== 'current') {
  // DB에서 완성책 로드
  supabase.from('stories').select('*').eq('id', routeStoryId).maybeSingle().then(({ data }) => {
    if (!data?.pages) return;
    const dbPages = (data.pages as Array<{ pageNumber: number; content: string; imageUrl?: string }>) || [];
    setStoryTitle(data.final_title || data.title || '나만의 동화책');
    setStoryPages(dbPages.map((p) => ({ number: p.pageNumber, content: p.content, imageUrl: p.imageUrl || undefined, isGeneratingImage: false })));
    setHasPaidDigital(true); // 저장된 책은 결제완료본
    // imageUrl 이미 있으니 generateAllImages는 !imageUrl 필터로 재생성 안 함
  });
  return; // sessionStorage 경로 skip
}
```
(import useParams from react-router-dom.)

- [ ] **Step 2: typecheck** → EXIT=0
- [ ] **Step 3: Commit** — `feat: /preview/:id DB 로드 (재생성 방지) (Phase 3C Task 5)`

---

## Task 6: MyLibrary — 완성책 DB 조회

**Files:** Modify `src/pages/MyLibrary.tsx`

- [ ] **Step 1: 완성책을 DB에서 로드**

`loadStories`에서 sessionStorage 대신(또는 더해) DB 조회:
```typescript
const profileId = localStorage.getItem('anon_child_profile_id');
if (profileId) {
  const { data } = await supabase.from('stories')
    .select('id, final_title, title, pages, cover_image_url, last_saved_at')
    .eq('child_profile_id', profileId).eq('status', 'completed')
    .order('last_saved_at', { ascending: false });
  setCompletedStorybooks((data || []).map((s) => ({
    id: s.id,
    title: s.final_title || s.title || '나만의 동화책',
    pages: Array.isArray(s.pages) ? s.pages.length : 0,
    coverUrl: s.cover_image_url,
  })));
}
```

- [ ] **Step 2: 클릭 → `/preview/{id}`**

완성책 "보기" 버튼: `onClick={() => navigate('/preview/current')}` → `onClick={() => navigate(`/preview/${book.id}`)}`.

- [ ] **Step 3: typecheck** → EXIT=0
- [ ] **Step 4: Commit** — `feat: MyLibrary 완성책 DB 조회 (Phase 3C Task 6)`

---

## Task 7: End-to-End 수동 검증 (유저)

- [ ] Task 1 마이그레이션 적용(SQL Editor) 확인.
- [ ] 결제 후 책 생성 → PreviewStory에서 책 봄(이미지 정상).
- [ ] (백그라운드 업로드 대기 ~10-20s) → **내 책장** → 완성책 보임(표지).
- [ ] 완성책 **클릭 → 책 다시 열림 → 이미지가 재생성 안 되고 바로 뜨는지** (#3 해결 확인 — 네트워크 탭에 generate-images 호출 0).
- [ ] Storage 대시보드에 `story-images/{userId}/{storyId}/page-*.webp` 생겼는지.
- [ ] (회귀) 결제 전 무료 미리보기 흐름 정상.

---

## Self-Review
- **spec 커버리지:** §5 책장 DB 연동(Task 6 ✓), §7 이미지 Storage 영속화(Task 1·2·4 ✓), #3 재생성 방지(Task 4·5 ✓). 자동저장(Task 4, 버튼 제거 ✓).
- **타입 일관성:** uploadStoryImage 시그니처(dataUrl,userId,storyId,pageNumber) → persistBook 사용 일치. DB pages 형태 {pageNumber,content,imageUrl} → Task 4 저장 ↔ Task 5 로드 일치.
- **절대룰:** Edge Function 변경 0(generate-images 안 건드림), gpt/이미지모델 무관, 실물책 무관, 브랜치 격리(`feat/phase3c-bookshelf`).
- **미해결/주의:**
  - **완성 페이지 재생성 없음** — incremental 영속화라 각 이미지는 완성 즉시 Storage+DB에 저장(Task 4). 떠나도 완성분은 보존.
  - 유일하게 재생성되는 경우 = **생성 도중 떠나서 *애초에 안 그려진* 페이지** — 그 페이지는 만들어진 적 없으니 재방문 시 생성이 맞음. (생성 자체가 클라 무관하게 완성되려면 서버측 생성 필요 = 별도 후속.)
  - **무료 1·2페이지도 결제 후 영속화됨** — 최종 20p 책에 포함 + 저장. (결제 *전* 미리보기 상태만 저장 안 함.)
  - dbStoryId 없으면(희귀: 익명 프로필 없음) 영속화 skip — 정상 흐름(write-through+dbCompleteStory)에선 항상 row 존재.
