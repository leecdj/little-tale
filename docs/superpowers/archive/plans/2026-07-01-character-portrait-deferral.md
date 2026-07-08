# 캐릭터 초상 생성 지연(백그라운드) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 온보딩에서 캐릭터 이미지 생성 화면(`CharacterImageSelection`)을 제거하고, 초상을 질문 진행 중 백그라운드로 생성(미준비 시 미리보기에서 폴백 생성)해 대기를 숨기되, 미리보기·20페이지 캐릭터 일관성(같은 초상 참조)을 보존한다.

**Architecture:** 초상 생성 로직을 순수/재사용 모듈(`src/lib/portraitGeneration.ts`)로 추출. StoryStudio가 진입 시 랜덤 스타일 1장 초상을 백그라운드 생성하고 `visualAnchor.selectedImageUrl`+`avatarImageUrl`에 패치. 미리보기 파이프라인은 초상 Promise를 await(없으면 그 자리서 생성). HomePage에서 이미지 선택 스텝을 제거하고 캐릭터 텍스트 2서브스텝 + 레벨 화면만 남긴다. 엣지(`generate-character-images`)는 코드 무변경.

**Tech Stack:** React 18 + TS (Vite) · Supabase functions.invoke + Storage · node:test(순수 로직).

## Global Constraints

- **P0 일관성 불변식**: 미리보기·20페이지가 **같은 초상 URL을 참조**. 초상이 백그라운드(A)든 미리보기 폴백(B)든, 그 **동일 URL이 `visualAnchor.selectedImageUrl`에 저장돼 전파**돼야 한다.
- **P0 초상 부재 출고 금지**: 미리보기가 초상 없이 이미지 생성하지 않는다(폴백이 보장).
- **P0 텍스트 무지연**: 질문 진행은 초상 생성을 기다리지 않는다(백그라운드).
- **절대룰 #8**: 초상 생성을 없애지 않고 이동만 — 앵커 보존. **appearance CHARACTER LOCK은 건드리지 않음**(별도 이슈).
- **엣지 재배포 불필요**: `generate-character-images` 무변경, 호출 위치만 프론트 이동. 배포=Vercel(프론트)만.
- **브랜치**: `feat/character-portrait-deferral`. main 직접 커밋 금지.
- **테스트**: `npm test`(= node --test). 순수 로직만 유닛 테스트. React/DOM/네트워크는 tsc + 수동 검증.
- **Sprout/Strong 양쪽**·**resume(이어하기) 경로** 회귀 없어야 함.

---

### Task 1: 초상 생성 재사용 모듈 (순수 스타일선택 + 생성 헬퍼)

**Files:**
- Create: `src/lib/portraitGeneration.ts`
- Test: `src/lib/portraitGeneration.test.ts`

**Interfaces:**
- Consumes: `uploadPortraitToStorage(dataUrl, userId, characterUuid, variantIdx)` (`src/lib/uploadPortrait.ts`), `MAX_STYLES`(`src/lib/characterCarousel.ts`), `supabase`(`@/integrations/supabase/client`), `Character`(`@/lib/bookTypes`).
- Produces:
  - `pickRandomStyleIdx(rand: number): number` — `0..MAX_STYLES-1` (순수, 테스트).
  - `generatePortrait(character: Character, characterUuid: string, styleIdx: number): Promise<string>` — 초상 1장 생성→업로드→public URL(실패 시 throw).

- [ ] **Step 1: 실패 테스트 작성 (순수 함수만)**

`src/lib/portraitGeneration.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { pickRandomStyleIdx } from "./portraitGeneration.ts";

test("pickRandomStyleIdx: 경계 0/최대", () => {
  assert.equal(pickRandomStyleIdx(0), 0);
  assert.equal(pickRandomStyleIdx(0.999), 2); // MAX_STYLES=3 → idx 0..2
});

test("pickRandomStyleIdx: 중간값", () => {
  assert.equal(pickRandomStyleIdx(0.5), 1);
});

test("pickRandomStyleIdx: 범위 밖 rand 클램프", () => {
  assert.equal(pickRandomStyleIdx(1.5), 2);
  assert.equal(pickRandomStyleIdx(-1), 0);
});
```

> ⚠️ 이 테스트는 `portraitGeneration.ts`가 `@/integrations/supabase/client` 등 Vite alias/브라우저 모듈을 import하면 node에서 로드 실패할 수 있음. **`pickRandomStyleIdx`와 `generatePortrait`를 한 파일에 두되, 파일 상단 import가 node에서 깨지면** 순수 함수를 별도 파일 `src/lib/portraitStyle.ts`로 분리하고 테스트는 그걸 import. 구현 시 `node --test`로 즉시 확인해 결정.

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test src/lib/portraitGeneration.test.ts`
Expected: FAIL — 모듈/함수 미정의.

- [ ] **Step 3: 구현**

`src/lib/portraitGeneration.ts`:

```ts
import { supabase } from "@/integrations/supabase/client";
import { uploadPortraitToStorage } from "@/lib/uploadPortrait";
import { MAX_STYLES } from "@/lib/characterCarousel";
import type { Character } from "@/lib/bookTypes";

/** 0..MAX_STYLES-1 랜덤 스타일 인덱스. rand=0..1 주입(테스트용). */
export function pickRandomStyleIdx(rand: number): number {
  const n = Math.floor(rand * MAX_STYLES);
  return Math.max(0, Math.min(MAX_STYLES - 1, n));
}

async function buildHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  const apikey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (typeof apikey === "string" && apikey.trim()) headers.apikey = apikey.trim();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function toCharacterPayload(c: Character) {
  return {
    name: c.name, type: c.type, characterType: c.characterType,
    species: c.species, speciesKo: c.speciesKo,
    customTypeDescription: c.customTypeDescription,
    signatureItem: c.signatureItem, accentColor: c.accentColor,
  };
}

/** 초상 1장 생성 → 업로드 → public URL. 실패 시 throw. */
export async function generatePortrait(
  character: Character, characterUuid: string, styleIdx: number,
): Promise<string> {
  const headers = await buildHeaders();
  const { data, error } = await supabase.functions.invoke("generate-character-images", {
    headers,
    body: { variantIndex: styleIdx, character: toCharacterPayload(character) },
  });
  if (error) throw error;
  const imageDataUrl: string | undefined =
    (data?.image && typeof data.image === "string" ? data.image : undefined) ||
    (Array.isArray(data?.images) ? data.images[styleIdx] : undefined);
  if (!imageDataUrl) throw new Error("Invalid response format");
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user?.id;
  if (!userId) throw new Error("세션 오류 — 페이지를 새로 고침해주세요");
  const uploadResult = await uploadPortraitToStorage(imageDataUrl, userId, characterUuid, styleIdx);
  if (!uploadResult.ok) throw new Error("Storage upload failed");
  return uploadResult.publicUrl;
}
```

- [ ] **Step 4: 테스트 통과 확인 + tsc**

Run: `node --test src/lib/portraitGeneration.test.ts` (Step 1 분리 결정 반영) → PASS.
Run: `npx tsc --noEmit -p tsconfig.json` → 신규 에러 0. (`UploadPortraitResult.publicUrl` 존재 확인 — `src/lib/uploadPortrait.ts`.)

- [ ] **Step 5: 전체 스위트 + 커밋**

Run: `npm test` → 기존+신규 통과.
```bash
git add src/lib/portraitGeneration.ts src/lib/portraitGeneration.test.ts src/lib/portraitStyle.ts 2>/dev/null
git commit -m "feat(character): 초상 생성 재사용 모듈(랜덤 스타일 + 생성 헬퍼)"
```

---

### Task 2: StoryStudio — 진입 시 백그라운드 초상 생성 + bible 구성 + 패치

**Files:**
- Modify: `src/pages/StoryStudio.tsx`

**Interfaces:**
- Consumes: Task1 `pickRandomStyleIdx`, `generatePortrait`. 기존 `createStoryBible`(`@/lib/bookTypes`), `visualAnchorBibleRef`(StoryStudio 내부, `:332`), `storyBible`/`setStoryBible`(`:329`), `character`/`customCharacter`.
- Produces (StoryStudio 내부 ref, Task3가 사용):
  - `portraitPromiseRef: React.MutableRefObject<Promise<string> | null>` — 백그라운드 초상 Promise.
  - `portraitStyleIdxRef: React.MutableRefObject<number>` — 선택된 스타일(폴백 재생성에 사용).
  - `portraitUuidRef: React.MutableRefObject<string>` — storage 폴더 uuid.
  - `patchPortraitUrl(url: string): void` — `visualAnchorBibleRef.current.visualAnchor.selectedImageUrl` + `character.avatarImageUrl` 갱신 + `setStoryBible` 반영.

> **먼저 읽기**: `StoryStudio.tsx` 상단 import·`location.state` 초기화(`:270`, `:329-344`)·`customCharacter`/`character` 정의·resume 복원부(`:280-300`). resume(이어하기)로 들어온 경우 `storyBible.visualAnchor.selectedImageUrl`이 이미 있으면 **재생성 금지**.

- [ ] **Step 1: import 추가**

상단 import 블록:
```ts
import { pickRandomStyleIdx, generatePortrait } from "@/lib/portraitGeneration";
import { createStoryBible } from "@/lib/bookTypes";
```
(`createStoryBible`이 이미 import돼 있으면 중복 추가 금지.)

- [ ] **Step 2: refs + patch 헬퍼 추가**

`visualAnchorBibleRef` 정의(`:332`) 근처에 추가:
```ts
const portraitUuidRef = useRef<string>(crypto.randomUUID());
const portraitStyleIdxRef = useRef<number>(0);
const portraitPromiseRef = useRef<Promise<string> | null>(null);

/** 초상 URL을 시각앵커·캐릭터에 전파(P0 일관성). */
const patchPortraitUrl = React.useCallback((url: string) => {
  const vb = visualAnchorBibleRef.current as { visualAnchor?: { selectedImageUrl?: string } } | null;
  if (vb?.visualAnchor) vb.visualAnchor.selectedImageUrl = url;
  setStoryBible((prev) => {
    if (!prev?.visualAnchor) return prev;
    return { ...prev, visualAnchor: { ...prev.visualAnchor, selectedImageUrl: url } };
  });
  if (customCharacter) customCharacter.avatarImageUrl = url; // 미리보기 참조 폴백 경로
}, [customCharacter]);
```
(`customCharacter`가 `character`와 별개인지 read로 확인 후, 실제 미리보기가 읽는 객체(`getPreviewReferenceImageUrl`이 참조하는 `customCharacter?.avatarImageUrl`, `:485`)에 반영.)

- [ ] **Step 3: 진입 시 백그라운드 생성 effect**

마운트 effect(기존 warmup/resume effect 근처)에 신규 effect 추가. **신규 스토리(초상 미보유)일 때만**:
```ts
useEffect(() => {
  const c = character;
  if (!c) return;
  // 이미 초상 있으면(이어하기/재방문) 재생성 금지
  const existing = (visualAnchorBibleRef.current as { visualAnchor?: { selectedImageUrl?: string } } | null)
    ?.visualAnchor?.selectedImageUrl;
  if (existing && existing.trim().length > 0) return;
  if (portraitPromiseRef.current) return; // 이미 시작됨

  const styleIdx = pickRandomStyleIdx(Math.random());
  portraitStyleIdxRef.current = styleIdx;

  // 시각앵커 bible 구성(초상 URL 빈값, artStyle=styleIdx). StoryStudio가 소유.
  if (!visualAnchorBibleRef.current) {
    const bible = createStoryBible(c, "", styleIdx);
    visualAnchorBibleRef.current = bible;
    setStoryBible((prev) => prev ?? bible);
  }

  portraitPromiseRef.current = generatePortrait(c, portraitUuidRef.current, styleIdx)
    .then((url) => { patchPortraitUrl(url); return url; })
    .catch((e) => { console.warn("[portrait] background gen failed:", e); throw e; });
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [character]);
```

- [ ] **Step 4: 타입 게이트 + 수동 확인 준비**

Run: `npx tsc --noEmit -p tsconfig.json` → 신규 에러 0.
(실제 동작은 Task3까지 배선 후 수동 검증.)

- [ ] **Step 5: 커밋**

```bash
git add src/pages/StoryStudio.tsx
git commit -m "feat(character): StoryStudio 진입 시 백그라운드 초상 생성 + bible 패치"
```

---

### Task 3: StoryStudio — 미리보기 초상 await + 폴백 생성

**Files:**
- Modify: `src/pages/StoryStudio.tsx` (`runPreviewSamplePipeline`, `:501`)

**Interfaces:**
- Consumes: Task2 `portraitPromiseRef`/`portraitStyleIdxRef`/`portraitUuidRef`/`patchPortraitUrl`, `generatePortrait`.
- Produces: `ensurePortraitReady(): Promise<void>` — 미리보기 전 초상 보장(await 또는 폴백 생성).

- [ ] **Step 1: ensurePortraitReady 추가**

`runPreviewSamplePipeline` 정의 바로 위에:
```ts
/** 미리보기 전 초상 보장: 백그라운드 완료 await, 실패/부재 시 그 자리서 생성(폴백 B). */
const ensurePortraitReady = React.useCallback(async () => {
  if (!character) return;
  const existing = (visualAnchorBibleRef.current as { visualAnchor?: { selectedImageUrl?: string } } | null)
    ?.visualAnchor?.selectedImageUrl;
  if (existing && existing.trim().length > 0) return; // 이미 준비됨
  // 백그라운드 Promise 있으면 그것을 기다림
  if (portraitPromiseRef.current) {
    try { await portraitPromiseRef.current; return; }
    catch { /* 백그라운드 실패 → 아래 폴백 */ }
  }
  // 폴백: 지금 생성(기존 미리보기 로딩 UI가 대기 표시)
  const styleIdx = portraitStyleIdxRef.current;
  const url = await generatePortrait(character, portraitUuidRef.current, styleIdx);
  patchPortraitUrl(url);
}, [character, patchPortraitUrl]);
```

- [ ] **Step 2: 파이프라인에서 참조 계산 전에 await 삽입**

`runPreviewSamplePipeline` 본문에서 `const anchorBible = ...`(`:508`) **직전**에:
```ts
    await ensurePortraitReady();
```
그러면 `getPreviewReferenceImageUrl()`(`:510`)과 `pickCharacterPortraitDataUrl`(`:511`)이 **패치된 초상 URL**을 읽는다.

- [ ] **Step 3: 타입 게이트**

Run: `npx tsc --noEmit -p tsconfig.json` → 신규 에러 0.

- [ ] **Step 4: 전체 스위트**

Run: `npm test` → 기존 통과(엣지/순수 무영향).

- [ ] **Step 5: 커밋**

```bash
git add src/pages/StoryStudio.tsx
git commit -m "feat(character): 미리보기 초상 await + 폴백 생성(P0 일관성 보장)"
```

---

### Task 4: HomePage — 이미지 선택 스텝 제거 + 스텝 재배선

**Files:**
- Modify: `src/pages/HomePage.tsx`
- (참고) Delete 후보: `src/components/CharacterImageSelection.tsx` (import 0건 되면). 이 태스크에서 **import만 제거**하고 파일 삭제는 Step 5에서.

**Interfaces:**
- Consumes: 기존 `BookCreationCard`, `StoryDetailsCard`, `navigate`.
- 동작: 온보딩 스텝 `1|2|3` → `1|2`. Step1=`BookCreationCard`(무변경), Step2=`StoryDetailsCard`(무변경, 번호만). **navigate state에서 `storyBible` 제거**(StoryStudio가 구성).

> **먼저 읽기**: `HomePage.tsx:20-30`(state), `:61-80`(핸들러), `:282-301`(스텝 렌더).

- [ ] **Step 1: 핸들러 재배선**

`handleStep1Complete`가 `setStep(2)`로 바로 `StoryDetailsCard`(Step2)를 열도록. `handleStep2Complete`(이미지 선택) **삭제**. `handleStep3Complete`(navigate)를 `handleStartStory`로 이름/번호 정리:
```ts
const handleStep1Complete = useCallback(() => setStep(2), []);
const handleStartStory = useCallback((finalTheme: string, finalLanguage: string, finalLevel: string) => {
  navigate('/story-studio/new', {
    state: { character, theme: finalTheme, language: finalLanguage, level: finalLevel },
    // storyBible 제거 — StoryStudio가 랜덤 스타일로 구성 + 초상 백그라운드 생성
  });
}, [navigate, character]);
const handleBackToStep1 = useCallback(() => setStep(1), []);
```
(불필요해진 `storyBible`·`characterImages`·`setStoryBible`·`setCharacterImages` state 및 `handleBackToStep2` 제거 — tsc로 미사용 확인.)

- [ ] **Step 2: 스텝 렌더 수정**

`step` 타입 `1 | 2 | 3` → `1 | 2`. 렌더 블록:
```tsx
{step === 1 && (
  <BookCreationCard character={character} setCharacter={setCharacter} onNext={handleStep1Complete} />
)}
{step === 2 && character && (
  <StoryDetailsCard
    character={character}
    theme={theme} setTheme={setTheme}
    language={language} setLanguage={setLanguage}
    level={level} setLevel={setLevel}
    onBack={handleBackToStep1}
    onStartStory={handleStartStory}
  />
)}
```
`CharacterImageSelection` 렌더 블록 + import **삭제**.

- [ ] **Step 3: 타입 게이트**

Run: `npx tsc --noEmit -p tsconfig.json`
Expected: 신규 에러 0. (미사용 state/handler 제거 확인. `StoryBible` import가 HomePage에서 더 안 쓰이면 제거.)

- [ ] **Step 4: 전체 스위트**

Run: `npm test` → 통과.

- [ ] **Step 5: CharacterImageSelection 삭제 + 잔여 확인**

`CharacterImageSelection` import가 전 코드베이스 0건인지 확인 후 삭제:
```bash
grep -rn "CharacterImageSelection" src/ || echo "no refs"
git rm src/components/CharacterImageSelection.tsx
```
(💡 보너스: `characterCarousel.ts`·`ImageGenLoader.tsx`가 import 0건 되면 **이번 브랜치에선 삭제하지 말고 플래그만** — 별도 cleanup. `uploadPortrait.ts`는 Task1이 계속 사용하므로 보존.)

- [ ] **Step 6: 커밋**

```bash
git add src/pages/HomePage.tsx src/components/CharacterImageSelection.tsx
git commit -m "feat(character): 온보딩 이미지 선택 스텝 제거(3화면 → 2화면)"
```

---

### Task 5: 전파 검증 + reviewer + 수동 시나리오

**Files:** (검증 전용, 코드 변경은 앞 태스크에서 발견 시에만)

- [ ] **Step 1: 영속화 전파 확인 (읽기)**

`src/lib/storyStorage.ts`와 StoryStudio의 DB write-through(`saveProgressToDb`/`storyPersistence`) 시점을 읽어, **초상 patch가 저장보다 늦을 때** 커버 URL이 누락되는지 확인. 누락 가능하면: patch 후 재저장 트리거 or 저장 시 `visualAnchorBibleRef.current`의 최신 `selectedImageUrl`을 읽도록 확인. (변경 필요 시 이 태스크에서 최소 수정 + 커밋.)

- [ ] **Step 2: 수동 검증 — 정상 페이스 (dev)**

Run: `npm run dev`
- Sprout 진입 → 캐릭터 텍스트 2서브스텝 → 레벨 → 질문(이미지 화면 없음 확인).
- Q1~Q3 보통 페이스로 답 → **Q4 경계 미리보기에 캐릭터 삽화가 뜨는지** + 콘솔에 `NO reference portrait` 경고 **없는지**(참조 초상 첨부됨).

- [ ] **Step 3: 수동 검증 — 빠른 클릭러(레이스)**

- Q1~Q3를 매우 빠르게 답 → 미리보기 진입 시 초상 미완 → **await/폴백으로 잠깐 대기 후 삽화 정상** 확인.

- [ ] **Step 4: 수동 검증 — 일관성 + 커버**

- 미리보기 캐릭터 외형 ↔ (결제 후 or 전체책 생성 시) 20p 캐릭터가 **같은 초상 참조**인지(외형 유지) 확인.
- 완료 후 **책장 커버가 초상으로 채워지는지**(전파) 확인.

- [ ] **Step 5: reviewer 게이트**

reviewer 에이전트 호출(DoD: 근본원인/호출부 완전성/절대룰 #8/P0 불변식 3종). PASS까지. 특히 **초상 URL 전파(미리보기·20p·저장)** 를 집중 검수 요청.

- [ ] **Step 6: 보고 + 배포 안내**

사용자에게: 변경 파일·diff·수동검증 결과. **배포 = Vercel(프론트)만**(엣지 무변경). PR 링크 안내.

---

## Self-Review (작성자 체크 결과)

- **Spec coverage**: 이미지스텝 제거(T4)·백그라운드 생성 A(T2)·미리보기 폴백 B(T3)·랜덤 1장(T1 pickRandomStyleIdx+T2)·초상 URL 패치·전파(T2 patchPortraitUrl + T5 검증)·bible를 StoryStudio가 구성(T2)·navigate storyBible 제거(T4)·resume 재생성금지(T2/T3 existing 가드)·엣지 무변경(전 태스크) — 매핑됨.
- **P0 불변식**: 일관성(T2 patch + T3 await + T5 검증)·부재금지(T3 폴백)·무지연(T2 백그라운드) — 태스크로 커버.
- **Placeholder scan**: Task1 코드 완전. Task2~4는 1700줄 파일 통합이라 **삽입 코드는 구체 제공 + 앵커(심볼/근접 라인)로 위치 지정** + "먼저 읽기" 명시. 라인번호는 편집 시 이동하므로 심볼 기준.
- **Type consistency**: `pickRandomStyleIdx(rand)`, `generatePortrait(character, uuid, styleIdx)`, `patchPortraitUrl(url)`, `ensurePortraitReady()`, `portraitPromiseRef/StyleIdxRef/UuidRef` — 태스크 간 일치.
- **주의(리뷰어에게)**: (a) `customCharacter` vs `character` — 미리보기 참조가 실제 읽는 객체에 patch가 반영되는지(`getPreviewReferenceImageUrl`·`pickCharacterPortraitDataUrl` 경로). (b) resume 경로 회귀. (c) 영속화 타이밍(T5). 이 3곳이 최대 위험.
