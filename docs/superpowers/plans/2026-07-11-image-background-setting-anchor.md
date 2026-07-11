# 배경 세팅 하드 앵커 (Layer B) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 책의 단일 세팅을 결정론 소스에서 받아 최종 이미지 프롬프트에 SINGLE-authority 블록으로 주입해, gpt-4o sceneDescription이 페이지마다 배경을 임의로 텔레포트하지 못하게 한다.

**Architecture:** 캐릭터 하드 앵커(characterLock)와 대칭. `image.ts`가 optional `setting`을 받아 권위 블록 주입(화풍 authority 패턴 `image.ts:241` 재사용). setting 소스: full-book은 `factPack.keyLocations[0]`(이미 payload에 존재), p1 preview는 `generate-preview-pages`가 `deriveGameState`로 파생해 echo. setting 미전달 시 블록 생략 = 현행 동작(안전 폴백).

**Tech Stack:** Deno edge functions, React+TS 프론트, node --test.

## Global Constraints

- **선행조건:** PR #116(#114·#115) main 머지 후 최신 main을 `feat/image-background-setting-anchor`에 머지하고 시작(스택 금지 — image.ts·generate-images 파일 겹침). [[branching-granularity]]
- **한 브랜치·태스크당 1커밋.** PR base = main.
- **절대룰 #2:** gpt-4o 모델 변경 금지 — generate-preview-pages는 파생 필드만 추가, 모델 불변.
- **절대룰 #3:** 머지 후 `supabase functions deploy generate-images generate-preview-pages`. (generate-story-pages는 무변경 — 이미 factPack 반환.)
- **절대룰 #8:** 캐릭터 일관성 흐름 미접촉. 보호구역(`pipeline/`·`storybook/`) 미접촉.
- **검증:** `npm test`·`npm run typecheck` 그린, edge fn은 `deno check`.

---

### Task 1: image.ts — 세팅 하드 앵커 블록 + consistency 문구 정정

**Files:**
- Modify: `supabase/functions/_shared/prompts/image.ts` (buildConsistencyRulesBlock ~114-130, buildCoverImagePrompt ~147-196, buildPageImagePrompt ~201-265)
- Test: `supabase/functions/_shared/prompts/image.test.ts`

**Interfaces:**
- Produces: `buildSettingAnchorBlock(setting?: string): string`; `buildPageImagePrompt(..., options?: { attachedReferencePortrait?; theme?; setting?: string })`; `buildCoverImagePrompt(..., options?: { attachedReferencePortrait?; setting?: string })`.

- [ ] **Step 1: 실패 테스트 추가** — `image.test.ts` 끝에:

```ts
test("buildPageImagePrompt: setting 전달 시 SETTING 단일권위 앵커 주입", () => {
  const prompt = buildPageImagePrompt(
    character, 4, "Ruby at a busy playground.", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure", setting: "숲속 시냇물" },
  );
  assert.match(prompt, /SETTING — SINGLE AUTHORITY/);
  assert.match(prompt, /숲속 시냇물/);
  assert.match(prompt, /IGNORE it and keep THIS setting/i);
});

test("buildPageImagePrompt: setting 없으면 SETTING 블록 없음(회귀)", () => {
  const prompt = buildPageImagePrompt(
    character, 4, "Ruby scene.", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure" },
  );
  assert.doesNotMatch(prompt, /SETTING — SINGLE AUTHORITY/);
});

test("buildPageImagePrompt: consistency 블록이 세팅 relocate 금지로 정정됨", () => {
  const prompt = buildPageImagePrompt(
    character, 1, "scene", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure" },
  );
  assert.match(prompt, /within the fixed setting/i);
  assert.doesNotMatch(prompt, /Only change: pose, expression, and scene\/background/);
});

test("buildCoverImagePrompt: setting 전달 시 앵커 주입", () => {
  const prompt = buildCoverImagePrompt(
    character, "adventure", "루비", "Ruby on a hill.", minimalBible,
    { attachedReferencePortrait: true, setting: "숲속 시냇물" },
  );
  assert.match(prompt, /SETTING — SINGLE AUTHORITY/);
  assert.match(prompt, /숲속 시냇물/);
});
```

- [ ] **Step 2: 실패 확인** — Run: `node --test supabase/functions/_shared/prompts/image.test.ts` → FAIL (setting param/블록 없음).

- [ ] **Step 3: 헬퍼 추가** — `image.ts` `buildConsistencyRulesBlock` 함수 바로 위(또는 아래)에:

```ts
/**
 * 배경 세팅 하드 앵커 (2026-07-11 Track1). 책의 단일 세팅을 최종 이미지 프롬프트의
 * SINGLE authority로 주입 — gpt-4o sceneDescription이 장소를 텔레포트해도 무시.
 * 세계는 고정, 프레이밍·서브장소·행동은 자유(화풍 authority 패턴 image.ts와 동일).
 * setting 없으면 "" 반환(현행 동작 유지 — 안전 폴백).
 */
export function buildSettingAnchorBlock(setting?: string): string {
  const s = (setting ?? "").trim();
  if (!s) return "";
  return `
================================
SETTING — SINGLE AUTHORITY (same across all 20 pages)
================================
This whole book takes place in: ${s}
This is the SINGLE authority for WHERE this page happens. If the SCENE text names a
different place, IGNORE it and keep THIS setting. Only the framing, sub-location within
this setting, camera angle, and action change page to page — never relocate to an
unrelated place.
================================`.trim();
}
```

- [ ] **Step 4: buildConsistencyRulesBlock 문구 정정** — `image.ts:126`:

```ts
// 변경 전: - Only change: pose, expression, and scene/background
// 변경 후:
- Only change: pose, expression, framing, and action within the fixed setting (never relocate the setting itself)
```

- [ ] **Step 5: buildPageImagePrompt — setting param + 블록 주입** — 시그니처 options 확장:

```ts
  options?: { attachedReferencePortrait?: boolean; theme?: StoryTheme; setting?: string },
```

함수 본문 `const lockSection = ...` 근처에 추가:

```ts
  const settingBlock = buildSettingAnchorBlock(options?.setting);
```

return 템플릿의 `SCENE FOR THIS PAGE:` 직전에 주입:

```ts
${referenceNote}

${settingBlock ? settingBlock + "\n\n" : ""}SCENE FOR THIS PAGE:
${pageSceneDescription}
```

같은 함수 내 referenceNote 문구(배경 자유변경 라이선스) 정합:
- `Only change pose, expression, and scene/background for this story moment.` → `Only change pose, expression, framing, and action within the story's setting for this moment.`
- `Only change the pose, expression, and background to match this scene.` → `Only change the pose, expression, and framing to match this scene (keep the same setting).`
- 마지막 줄 `Only the pose, expression, and scene should change.` → `Only the pose, expression, framing, and action should change (same setting).`

- [ ] **Step 6: buildCoverImagePrompt — setting param + 블록 주입** — 시그니처 options 확장:

```ts
  options?: { attachedReferencePortrait?: boolean; setting?: string },
```

본문에 `const settingBlock = buildSettingAnchorBlock(options?.setting);` 추가, return 템플릿 `SCENE: ${coverSceneDescription}` 직전에:

```ts
${settingBlock ? settingBlock + "\n\n" : ""}SCENE: ${coverSceneDescription}
```

- [ ] **Step 7: 통과 확인** — Run: `node --test supabase/functions/_shared/prompts/image.test.ts` → PASS. 이어서 `npm test`(전체 회귀)·`npm run typecheck` 그린.

- [ ] **Step 8: 커밋**

```bash
git add supabase/functions/_shared/prompts/image.ts supabase/functions/_shared/prompts/image.test.ts
git commit -m "feat(image): 배경 세팅 SINGLE-authority 하드 앵커 + consistency 문구 정정"
```

---

### Task 2: generate-images — body.setting 파싱·전달 (edge fn)

**Files:**
- Modify: `supabase/functions/generate-images/index.ts` (body 구조분해 ~60-64, cover 호출 ~102-109, page 호출 ~118-125)

**Interfaces:**
- Consumes: Task 1의 `buildPageImagePrompt`/`buildCoverImagePrompt` `options.setting`.
- Produces: generate-images가 `setting?: string` body 필드 수용.

- [ ] **Step 1: body에서 setting 파싱** — body 구조분해에 `setting` 추가, 정규화:

```ts
    const bookSetting = typeof setting === "string" && setting.trim() ? setting.trim() : undefined;
```

(구조분해 목록에 `setting,` 추가.)

- [ ] **Step 2: cover 호출에 전달** — `buildCoverImagePrompt(...)` options:

```ts
        { attachedReferencePortrait: attachedPortrait, setting: bookSetting },
```

- [ ] **Step 3: page 호출에 전달** — `buildPageImagePrompt(...)` options:

```ts
        { attachedReferencePortrait: attachedPortrait, theme: storyTheme, setting: bookSetting },
```

- [ ] **Step 4: 타입체크(deno)** — Run: `deno check supabase/functions/generate-images/index.ts` → 0 errors.

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/generate-images/index.ts
git commit -m "feat(image): generate-images가 book setting을 이미지 프롬프트로 전달"
```

---

### Task 3: generate-preview-pages — setting 파생·echo (edge fn, p1 소스)

**Files:**
- Modify: `supabase/functions/generate-preview-pages/index.ts` (import 상단, 성공 return ~206-209)

**Interfaces:**
- Consumes: `deriveGameState`(`companionGameState.ts`), 요청의 `allAnswers`(question+answer)·`theme`.
- Produces: 응답 JSON에 `setting: string` 추가 → StoryStudio(Task 5)가 소비.

- [ ] **Step 1: import 추가** — 상단 import 블록:

```ts
import { deriveGameState } from "../_shared/prompts/companionGameState.ts";
```

- [ ] **Step 2: setting 파생 + 응답에 포함** — 성공 return(`JSON.stringify(single)`)을 교체:

```ts
    // 결정론 세팅: Q1 역파생된 background (companion 완전저작과 동일 소스). 이미지 앵커용.
    const setting = deriveGameState(
      qas as Array<{ question: string; answer: string }>,
      String(theme),
    ).background;

    return new Response(
      JSON.stringify({ ...single, setting }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
```

- [ ] **Step 3: 타입체크(deno)** — Run: `deno check supabase/functions/generate-preview-pages/index.ts` → 0 errors.

- [ ] **Step 4: 커밋**

```bash
git add supabase/functions/generate-preview-pages/index.ts
git commit -m "feat(image): generate-preview-pages가 결정론 setting을 echo (p1 앵커 소스)"
```

---

### Task 4: PreviewStory.tsx — full-book setting 전달

**Files:**
- Modify: `src/pages/PreviewStory.tsx` (`fetchPageImageOnce` ~692-737)

**Interfaces:**
- Consumes: `payload.factPack?.keyLocations?.[0]`(StoryCreationData.factPack, bookTypes:345), generate-images `setting` body(Task 2).

- [ ] **Step 1: setting 추출 + body에 추가** — `fetchPageImageOnce` 내 `payload` 확보 직후:

```ts
    const bookSetting = payload?.factPack?.keyLocations?.[0];
```

generate-images `body: JSON.stringify({ ... })`에 필드 추가(예: `theme` 다음):

```ts
            ...(typeof bookSetting === "string" && bookSetting ? { setting: bookSetting } : {}),
```

- [ ] **Step 2: 타입체크** — Run: `npm run typecheck` → 클린. (factPack이 옵셔널이라 없으면 setting 생략 = 안전 폴백; DB-resume로 factPack 없는 책은 현행 동작 유지.)

- [ ] **Step 3: 커밋**

```bash
git add src/pages/PreviewStory.tsx
git commit -m "feat(image): PreviewStory가 factPack.keyLocations를 setting으로 전달"
```

---

### Task 5: StoryStudio.tsx — p1 preview setting 전달

**Files:**
- Modify: `src/pages/StoryStudio.tsx` (preview 응답 파싱 ~710-724, generate-images body ~735-751)

**Interfaces:**
- Consumes: `previewData.setting`(Task 3), generate-images `setting` body(Task 2).

- [ ] **Step 1: previewData에서 setting 추출** — `rawScene` 추출부 근처에 추가:

```ts
    const previewSetting =
      typeof previewData?.setting === "string" && previewData.setting.trim()
        ? previewData.setting.trim()
        : undefined;
```

- [ ] **Step 2: generate-images body에 추가** — `theme:` 다음 줄:

```ts
          ...(previewSetting ? { setting: previewSetting } : {}),
```

- [ ] **Step 3: 타입체크** — Run: `npm run typecheck` → 클린.

- [ ] **Step 4: 커밋**

```bash
git add src/pages/StoryStudio.tsx
git commit -m "feat(image): StoryStudio p1이 preview setting을 generate-images로 전달"
```

---

### Task 6: 렌더 검증 (성공기준 1·2) — 배포 후

**Files:** 없음(검증 전용).

- [ ] **Step 1: 배포** — main 머지 후: `supabase functions deploy generate-images generate-preview-pages`
- [ ] **Step 2: 1권 렌더** — 실제 앱(또는 measure_render 하네스)으로 3D 1권 20p 생성.
- [ ] **Step 3: 육안 확정** — (1) 전 페이지가 동일 세팅 안, 관련없는 장소 점프 0. (2) 서브장면 다양성 유지(p20 침실 등 정상, 과잉 고정 아님). 실패 시 Deferred의 Layer A(sceneDescription 소스 교정) 착수 판단.

---

## Self-Review

- **Spec 커버리지:** 성공기준 1·2 → Task 6, 기준 3(회귀) → Task 1 Step 7 전체 `npm test`, 기준 4(결정론 소스) → Task 3(파생)·Task 4(factPack). ✅
- **Placeholder 스캔:** 모든 코드 스텝에 실제 코드 존재. ✅
- **타입 일관성:** `setting?: string` 이름을 image.ts·generate-images(bookSetting)·preview(setting echo)·PreviewStory(bookSetting)·StoryStudio(previewSetting) 전 구간 동일 body 키 `setting`으로 통일. ✅
- **열린 항목:** `generatePagePromptsBatch`(image.ts:309)는 setting 미전달로 남김 — 현재 프로덕션 소비처 불명(배치 경로), optional이라 무해. 필요 시 후속.
