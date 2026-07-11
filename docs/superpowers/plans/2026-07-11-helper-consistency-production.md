# helper 조연 일관성 프로덕션 배선 구현 계획 (Track2 Phase 1b)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** helper 1명(결정론 `factPack.keyCharacters` role="helper")에게 B+ 트리트먼트(초상 1회 생성+Vision 추출 → 등장 페이지에 2번째 참조+텍스트락) 배선.

**Architecture:** 주인공 패턴 미러·전 필드 optional(미전달=현행 폴백). 초상은 기존 `generate-character-images` 재사용(응답에 appearance 포함 — 엣지 신규 0). PreviewStory가 mount에 helper 초상 promise 시작 → 페이지별 등장 판정(sceneDescription 이름 포함) → 등장 페이지만 body에 helper 필드 → generate-images가 2번째 inlineRef push + `sideCharacterRegistry`(orphan, 무수정 import) 락 블록. 스펙: `docs/superpowers/specs/2026-07-11-helper-consistency-production-design.md`.

**Tech Stack:** Deno edge fn, React+TS, node --test.

## Global Constraints

- 브랜치 `feat/image-helper-consistency` 한 브랜치·태스크당 1커밋. PR base=main. [[branching-granularity]]
- **절대룰 #8:** 주인공 참조·락 경로 무변경 — 순수 추가만. **#7:** `sideCharacterRegistry.ts`(pipeline/)는 수정 없이 import만.
- **#3:** 머지 후 `supabase functions deploy generate-images`.
- 검증: `npm test`·`npm run typecheck`·`deno check supabase/functions/generate-images/index.ts` 그린.
- 참조 순서 고정: [주인공 초상, helper 초상, text]. helper는 최대 1명(2참조 상한 — Tier-2 실증 범위).

---

### Task 1: image.ts — helperAnchor 프롬프트 주입 (락 블록 + 2번째 참조 노트)

**Files:**
- Modify: `supabase/functions/_shared/prompts/image.ts` (buildPageImagePrompt options ~207, 본문)
- Test: `supabase/functions/_shared/prompts/image.test.ts`

**Interfaces:**
- Produces: `type HelperAnchor = { name: string; appearance?: PortraitAppearance }`(image.ts export); `buildPageImagePrompt(..., options?: { ...; helperAnchor?: HelperAnchor; helperReferenceAttached?: boolean })`.
- Consumes: `createSideCharacter`·`buildSideCharacterLockBlocks`(`../../pipeline/sideCharacterRegistry.ts`, 무수정).

- [ ] **Step 1: 실패 테스트** — `image.test.ts` 끝에:

```ts
test("buildPageImagePrompt: helperAnchor+참조 → 사이드 락블록+2번째 이미지 노트+단일개체 가드", () => {
  const prompt = buildPageImagePrompt(
    character, 7, "별이 meets 아기토끼 by the stream.", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure",
      helperAnchor: { name: "아기토끼", appearance: { hair: "creamy beige fur", eyes: "blue", face: "round", build: "chubby", outfit: "green scarf", accessories: "yellow flower", signature: "lop ears", fullDescription: "a lop-eared cream baby rabbit" } },
      helperReferenceAttached: true },
  );
  assert.match(prompt, /SIDE CHARACTERS \(DO NOT CHANGE\)/);
  assert.match(prompt, /아기토끼/);
  assert.match(prompt, /second attached image/i);
  assert.match(prompt, /EXACTLY ONE/);
});

test("buildPageImagePrompt: helperAnchor 없으면 사이드 블록 없음(회귀)", () => {
  const prompt = buildPageImagePrompt(
    character, 7, "별이 walks alone.", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure" },
  );
  assert.doesNotMatch(prompt, /SIDE CHARACTERS \(DO NOT CHANGE\)/);
  assert.doesNotMatch(prompt, /second attached image/i);
});

test("buildPageImagePrompt: helperAnchor appearance 없이도(참조만) 노트+이름 락 방출", () => {
  const prompt = buildPageImagePrompt(
    character, 7, "scene", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure",
      helperAnchor: { name: "아기토끼" }, helperReferenceAttached: true },
  );
  assert.match(prompt, /second attached image/i);
  assert.match(prompt, /아기토끼/);
});
```

- [ ] **Step 2: 실패 확인** — `node --test supabase/functions/_shared/prompts/image.test.ts` → FAIL 3건.
- [ ] **Step 3: 구현** — `image.ts` 상단 import에 추가:

```ts
import { createSideCharacter, buildSideCharacterLockBlocks } from "../pipeline/sideCharacterRegistry.ts";
import type { PortraitAppearance } from "../pipelineTypes.ts";
```

(⚠️ `PortraitAppearance`의 실제 export 위치는 `characterLock.ts`/`pipelineTypes.ts` 중 grep으로 확정: `grep -rn "PortraitAppearance" supabase/functions/_shared/pipelineTypes.ts supabase/functions/_shared/pipeline/characterLock.ts | grep export`)

`buildSettingAnchorBlock` 아래에 추가:

```ts
export type HelperAnchor = { name: string; appearance?: PortraitAppearance };

/** [Track2 1b] helper(조연 1호) 락 블록 + 2번째 참조 노트. 미전달 시 "" (현행 폴백). */
export function buildHelperBlock(helperAnchor?: HelperAnchor, referenceAttached?: boolean): string {
  if (!helperAnchor?.name) return "";
  const lock = helperAnchor.appearance
    ? buildSideCharacterLockBlocks([
        createSideCharacter({ name: helperAnchor.name, role: "friend", relationship: "동행 조력자", appearance: helperAnchor.appearance }),
      ])
    : `## 👥 SIDE CHARACTER (DO NOT CHANGE)\n${helperAnchor.name}: keep the exact same design (colors, face, proportions) on every page.`;
  const refNote = referenceAttached
    ? `\nREFERENCE (SECOND IMAGE): The second attached image is the official portrait of the side character ${helperAnchor.name}. Copy its exact design — colors, face, ear/body shape, proportions, accessories — IDENTICAL on every page; only pose/expression may change. Render EXACTLY ONE ${helperAnchor.name} in the scene — never duplicate it, even in carrying/hugging poses.`
    : "";
  return `${lock}${refNote}`;
}
```

`buildPageImagePrompt` options 확장: `helperAnchor?: HelperAnchor; helperReferenceAttached?: boolean`. 본문 `const settingBlock = ...` 아래 `const helperBlock = buildHelperBlock(options?.helperAnchor, options?.helperReferenceAttached);` 추가, 반환 템플릿의 EXPRESSION 블록 뒤에 주입:

```ts
${worldBlock}
```
→
```ts
${helperBlock ? helperBlock + "\n\n" : ""}${worldBlock}
```

- [ ] **Step 4: 통과 확인** — `node --test .../image.test.ts` 전체 PASS + `npm test`·`npm run typecheck` 그린.
- [ ] **Step 5: 커밋** — `git add supabase/functions/_shared/prompts/image.ts supabase/functions/_shared/prompts/image.test.ts && git commit -m "feat(image): helperAnchor 락블록+2번째 참조 노트 (sideCharacterRegistry orphan 배선)"`

---

### Task 2: generate-images — helper 2번째 참조 resolve·push

**Files:**
- Modify: `supabase/functions/generate-images/index.ts` (body 구조분해 ~51-68, userParts ~136-140, page 호출 ~118-125)

**Interfaces:**
- Consumes: Task 1 `options.helperAnchor/helperReferenceAttached`; 기존 `resolveReferenceImageInlinePart`(무수정 재호출).
- Produces: body 필드 `helperAnchor?`, `helperReferenceImageUrl?`, `helperReferenceImageDataUrl?`.

- [ ] **Step 1: body 파싱** — 구조분해에 `helperAnchor, helperReferenceImageUrl, helperReferenceImageDataUrl,` 추가. `bookSetting` 정규화 아래:

```ts
    const helperInlineRef = type === "page"
      ? await resolveReferenceImageInlinePart({
          referenceImageDataUrl: helperReferenceImageDataUrl,
          referenceImageUrl: helperReferenceImageUrl,
          storyBible: undefined,
        })
      : null;
    const safeHelperAnchor =
      helperAnchor && typeof helperAnchor.name === "string" && helperAnchor.name.trim()
        ? helperAnchor
        : undefined;
```

- [ ] **Step 2: page 프롬프트 옵션 전달** — `buildPageImagePrompt` options에 `helperAnchor: safeHelperAnchor, helperReferenceAttached: !!helperInlineRef,` 추가.
- [ ] **Step 3: userParts push** — `if (inlineRef) userParts.push(inlineRef);` 다음 줄에 `if (helperInlineRef) userParts.push(helperInlineRef);` (text 앞, 순서 [주인공, helper, text] 보장).
- [ ] **Step 4: 검증** — `deno check supabase/functions/generate-images/index.ts` → 0 errors.
- [ ] **Step 5: 커밋** — `git commit -m "feat(image): generate-images helper 2번째 참조·앵커 전달"`

---

### Task 3: src/lib/helperPortrait.ts — helper 초상 생성(엣지 재사용)

**Files:**
- Create: `src/lib/helperPortrait.ts`

**Interfaces:**
- Consumes: `generate-character-images` body `{character, variantIndex}` → 응답 `{image, index, appearance}`(`parsePortraitResponse` 재사용); `uploadPortraitToStorage`.
- Produces: `generateHelperPortrait(helperName, helperTrait, artStyle): Promise<{ url: string; appearance?: PortraitAppearance } | null>` — 실패 시 null(throw 아님 — 책 생성 절대 안 막음).

- [ ] **Step 1: 구현** — `portraitGeneration.ts` 패턴 미러:

```ts
import { supabase } from "@/integrations/supabase/client";
import { uploadPortraitToStorage } from "@/lib/uploadPortrait";
import { parsePortraitResponse } from "@/lib/portraitResponse";
import type { PortraitAppearance } from "@/lib/bookTypes";

/** visualAnchor.artStyle 문자열 → generate-character-images variantIndex (0=3D/1=애니/2=크레용) */
export function styleIdxFromArtStyle(artStyle?: string): number {
  const s = (artStyle ?? "").toLowerCase();
  if (/anime|chibi|cel/.test(s)) return 1;
  if (/crayon|pastel|hand-drawn/.test(s)) return 2;
  return 0;
}

/** [Track2 1b] helper 초상 1장 생성+추출+업로드. 실패 = null (helper 없이 진행 — 안전 폴백). */
export async function generateHelperPortrait(
  helperName: string, helperTrait: string, artStyle?: string,
): Promise<{ url: string; appearance?: PortraitAppearance } | null> {
  try {
    const styleIdx = styleIdxFromArtStyle(artStyle);
    const { data, error } = await supabase.functions.invoke("generate-character-images", {
      body: {
        variantIndex: styleIdx,
        character: {
          name: helperName,
          characterType: "custom",
          customTypeDescription: `동화 속 조력자 캐릭터: ${helperName} — ${helperTrait}. 주인공이 아닌 귀여운 동행 캐릭터로, 전신·정면·흰 배경.`,
        },
      },
    });
    if (error) return null;
    const { imageDataUrl, appearance } = parsePortraitResponse(data, styleIdx);
    if (!imageDataUrl) return null;
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) return null;
    const up = await uploadPortraitToStorage(imageDataUrl, userId, crypto.randomUUID(), styleIdx);
    return up.ok ? { url: up.publicUrl, appearance } : { url: imageDataUrl, appearance };
  } catch {
    return null;
  }
}
```

(⚠️ `parsePortraitResponse`/`uploadPortraitToStorage` 시그니처는 구현 시 원본 파일 Read로 대조 — 특히 `up.publicUrl` 필드명.)

- [ ] **Step 2: typecheck** — `npm run typecheck` 클린.
- [ ] **Step 3: 커밋** — `git commit -m "feat(image): helper 초상 생성 유틸 (generate-character-images 재사용)"`

---

### Task 4: PreviewStory — helper promise + 등장 판정 + body 전달

**Files:**
- Modify: `src/pages/PreviewStory.tsx` (mount effect ~525-620, `fetchPageImageOnce` ~692-761)

**Interfaces:**
- Consumes: Task 3 `generateHelperPortrait`; `payload.factPack.keyCharacters`(role="helper"); Task 2 body 필드.

- [ ] **Step 1: helper promise ref** — 컴포넌트에:

```ts
  const helperPortraitRef = useRef<Promise<{ url: string; appearance?: PortraitAppearance } | null> | null>(null);
  const helperNameRef = useRef<string | null>(null);
```

payload 확보 지점(storyPayloadRef.current 세팅 직후 — DB로드·parse 양 경로)에서 1회 시작:

```ts
  const startHelperPortrait = (payload: StoryCreationData | null) => {
    if (helperPortraitRef.current) return; // 1회만
    const kc = payload?.factPack?.keyCharacters?.find((c) => c.role === "helper");
    if (!kc?.name) return;
    helperNameRef.current = kc.name;
    const anchor = payload?.visualAnchorBible as { visualAnchor?: { artStyle?: string } } | undefined;
    helperPortraitRef.current = generateHelperPortrait(kc.name, kc.trait ?? "", anchor?.visualAnchor?.artStyle);
  };
```

- [ ] **Step 2: fetchPageImageOnce 배선** — body 구성 전에:

```ts
    const helperName = helperNameRef.current;
    const pageNeedsHelper = !!helperName && imagePrompt.includes(helperName);
    const helper = pageNeedsHelper && helperPortraitRef.current
      ? await helperPortraitRef.current.catch(() => null)
      : null;
```

body JSON에 추가(`setting` 다음):

```ts
            ...(helper && helperName
              ? {
                  helperAnchor: { name: helperName, appearance: helper.appearance },
                  ...(helper.url.startsWith("data:")
                    ? { helperReferenceImageDataUrl: helper.url }
                    : { helperReferenceImageUrl: helper.url }),
                }
              : {}),
```

- [ ] **Step 3: 검증** — `npm run typecheck`·`npm test` 그린.
- [ ] **Step 4: 커밋** — `git commit -m "feat(image): PreviewStory helper 초상 병렬 생성+등장 페이지 전달"`

---

### Task 5: 통합 검증 + 렌더 (배포 후)

- [ ] **Step 1: 전체 게이트** — `npm test`(전체)·`npm run typecheck`·`deno check generate-images` 그린. reviewer 에이전트 DoD 검수(비자명 변경 — 커널 계약).
- [ ] **Step 2: push + PR** — base main, 머지는 사람. 머지 후 `supabase functions deploy generate-images`.
- [ ] **Step 3: 렌더 검증(성공기준 1·2)** — 실플레이 1권(helper 있는 테마): ① helper 등장 페이지 전부 동일 개체(육안 — 색·귀/형태·액세서리) ② 업기/안기 페이지 중복 아티팩트 0 ③ 주인공 일관성 무회귀 ④ helper 미등장 페이지 오염 0. 실패 시 프롬프트 가드 보강 후 재렌더.

## Self-Review

- 스펙 5개 다리 커버: 식별(T4 keyCharacters)·초상+추출(T3)·threading(T4 body)·2번째 참조+락(T1·T2)·등장 판정(T4). ✅
- 폴백: 전 단계 null-safe(T3 null 반환·T4 조건부 body·T2 조건부 push·T1 빈 문자열). 성공기준 3 충족. ✅
- #8: 주인공 경로(inlineRef·visualAnchor·lockSection) 무수정 — diff가 추가만인지 리뷰에서 확인. #7: sideCharacterRegistry import-only. ✅
- 미확정 2건(구현 시 Read로 대조): `PortraitAppearance` export 위치(T1)·`parsePortraitResponse`/`uploadPortraitToStorage` 시그니처(T3) — 플랜에 grep/Read 지시 포함.
- StoryStudio p1 프리뷰는 스코프 밖(helper는 Q3 시점 미확정·p1엔 미등장) — 스펙 대비 의도적 축소, 스펙의 "프론트 판정" 원칙 유지.
