# 주인공 캐릭터 일관성 복원 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 주인공이 페이지마다 동일한 외형으로 나오도록 — 참조 초상을 다운스케일해 항상 첨부되게 하고(주 수정), 죽어있는 텍스트 CHARACTER LOCK을 되살린다(방어 심화).

**Architecture:** 2갈래, **전부 클라이언트-only**(엣지 코드 변경 없음). ① 참조용 초상을 ~768px JPEG로 다운스케일 → 4.5MB 상한 회피 → 인라인 참조가 항상 붙음. ② `generate-character-images`가 이미 반환하는 `appearance`를 프론트가 버리지 않고 `visualAnchor.appearance`까지 관통시킴 → 이미 배포된 `buildPageLockSection`이 LOCK 블록을 방출.

**Tech Stack:** Vite + React + TypeScript, `node --test`(네이티브 TS, `node:test`/`node:assert/strict`, import는 `.ts` 확장자), canvas 2D(브라우저), Supabase Edge(변경 없음).

## Global Constraints

- **절대룰 #8:** Vision → `visualAnchor.appearance` → 이미지 prompt 주입 흐름은 보호 대상. 우회·삭제 금지.
- **절대룰 #9:** 코드변경=이 브랜치(`feat/image-char-lock-revival`). main 직접커밋·본인머지·브랜치에서 `supabase functions deploy` 금지.
- **엣지 코드 변경 0:** `buildPageLockSection`은 이미 `visualAnchor.appearance`를 소비(배포됨). 클라이언트만 고친다.
- **테스트:** `node --test`. 테스트 파일 import는 형제 규약대로 **`.ts` 확장자**, `import { test } from "node:test"`, `import assert from "node:assert/strict"`.
- **typecheck:** 반드시 `npm run typecheck`(=`tsc -p tsconfig.app.json`). `tsconfig.json` 직접 사용 금지.
- **다운스케일 파라미터:** `maxDim = 768`, `quality = 0.85`, 포맷 `image/jpeg`.
- **never-throw:** 다운스케일 실패·비-data-url·비브라우저 환경이면 **원본 dataUrl 그대로 반환**(참조 소실 방지).
- DRY · YAGNI · TDD(가능한 곳) · 잦은 커밋.

---

## File Structure

- `src/lib/downscaleImage.ts` (신규) — 순수 `computeDownscaleDimensions` + 브라우저 `downscaleDataUrl`. 참조 이미지 축소 전담.
- `src/lib/downscaleImage.test.ts` (신규) — 순수 치수 로직 테스트.
- `src/lib/portraitResponse.ts` (신규) — `parsePortraitResponse` 순수 함수(엣지 응답 → `{imageDataUrl, appearance}`). 파싱 전담.
- `src/lib/portraitResponse.test.ts` (신규).
- `src/lib/slimVisualAnchor.ts` (신규) — `slimVisualAnchorForApi` 순수 함수(payload용 visualAnchor 축소, appearance 보존). 
- `src/lib/slimVisualAnchor.test.ts` (신규).
- `src/lib/bookTypes.ts` (수정) — `PortraitAppearance` named export 추출.
- `src/lib/portraitGeneration.ts` (수정) — `generatePortrait` 반환 `{url, appearance}`.
- `src/pages/StoryStudio.tsx` (수정) — 참조 다운스케일 · 초상 resolve 시 appearance 병합 · slim에 appearance.
- `src/pages/PreviewStory.tsx` (수정) — 참조 다운스케일(본책 경로).

> 본책 경로의 appearance 전달은 코드 변경 불필요: `sessionHandoff.stripVisualAnchorDataUrl`(`:55`)·`stripDataUrlFromVisualBibleClone`(`PreviewStory:370`) 모두 `...va` 스프레드라 appearance(텍스트) 보존. 프리뷰 경로만 `slimVisualAnchorForApi`로 보존시킨다.

---

## Task 1: 참조 다운스케일 헬퍼 (Prong 1)

**Files:**
- Create: `src/lib/downscaleImage.ts`
- Test: `src/lib/downscaleImage.test.ts`

**Interfaces:**
- Produces: `computeDownscaleDimensions(srcW: number, srcH: number, maxDim: number): { width: number; height: number }` · `downscaleDataUrl(dataUrl: string, opts?: { maxDim?: number; quality?: number }): Promise<string>`

- [ ] **Step 1: 실패 테스트 작성** — `src/lib/downscaleImage.test.ts`

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { computeDownscaleDimensions } from "./downscaleImage.ts";

test("세로 초상: 가장 긴 변을 maxDim으로 축소", () => {
  const r = computeDownscaleDimensions(1024, 1792, 768);
  assert.equal(r.height, 768);
  assert.equal(r.width, Math.round(1024 * (768 / 1792))); // 439
});

test("이미 작은 이미지는 그대로", () => {
  assert.deepEqual(computeDownscaleDimensions(500, 600, 768), { width: 500, height: 600 });
});

test("가로 이미지: 너비를 maxDim으로 축소", () => {
  const r = computeDownscaleDimensions(1600, 900, 768);
  assert.equal(r.width, 768);
  assert.equal(r.height, Math.round(900 * (768 / 1600))); // 432
});

test("정사각: 두 변 모두 maxDim", () => {
  assert.deepEqual(computeDownscaleDimensions(2000, 2000, 768), { width: 768, height: 768 });
});

test("잘못된 치수 → {0,0}", () => {
  assert.deepEqual(computeDownscaleDimensions(0, 100, 768), { width: 0, height: 0 });
  assert.deepEqual(computeDownscaleDimensions(NaN, 100, 768), { width: 0, height: 0 });
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test src/lib/downscaleImage.test.ts`
Expected: FAIL — `Cannot find module './downscaleImage.ts'` 류.

- [ ] **Step 3: 구현** — `src/lib/downscaleImage.ts`

```ts
/**
 * 참조 이미지용 다운스케일 — Gemini 참조 첨부의 4.5MB 상한 회피 + 페이로드 축소.
 * 참조는 모델이 인물을 "보는" 용도라 풀해상도 불필요.
 * never-throw: 실패·비-data-url·비브라우저면 원본 그대로 반환(참조 소실 방지).
 */

/** 순수: 원본 치수 → maxDim 이하로 비율 유지 축소된 치수. */
export function computeDownscaleDimensions(
  srcW: number,
  srcH: number,
  maxDim: number,
): { width: number; height: number } {
  if (!Number.isFinite(srcW) || !Number.isFinite(srcH) || srcW <= 0 || srcH <= 0) {
    return { width: 0, height: 0 };
  }
  const longest = Math.max(srcW, srcH);
  if (longest <= maxDim) return { width: Math.round(srcW), height: Math.round(srcH) };
  const scale = maxDim / longest;
  return { width: Math.round(srcW * scale), height: Math.round(srcH * scale) };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** 브라우저: data URL 이미지를 maxDim JPEG로 다운스케일. 실패 시 원본 반환. */
export async function downscaleDataUrl(
  dataUrl: string,
  opts: { maxDim?: number; quality?: number } = {},
): Promise<string> {
  const maxDim = opts.maxDim ?? 768;
  const quality = opts.quality ?? 0.85;
  try {
    if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) return dataUrl;
    if (typeof document === "undefined") return dataUrl;
    const img = await loadImage(dataUrl);
    const { width, height } = computeDownscaleDimensions(img.naturalWidth, img.naturalHeight, maxDim);
    if (width <= 0 || height <= 0) return dataUrl;
    if (width === img.naturalWidth && height === img.naturalHeight) return dataUrl;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0, width, height);
    const out = canvas.toDataURL("image/jpeg", quality);
    return typeof out === "string" && out.startsWith("data:image/") ? out : dataUrl;
  } catch {
    return dataUrl;
  }
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test src/lib/downscaleImage.test.ts`
Expected: PASS (5 test).

- [ ] **Step 5: typecheck**

Run: `npm run typecheck`
Expected: 에러 0.

- [ ] **Step 6: 커밋**

```bash
git add src/lib/downscaleImage.ts src/lib/downscaleImage.test.ts
git commit -m "feat(image): 참조 이미지 다운스케일 헬퍼 (4.5MB 상한 회피)"
```

---

## Task 2: 참조 전송부에 다운스케일 적용 (Prong 1)

**Files:**
- Modify: `src/pages/StoryStudio.tsx` (참조 전송, `:667` 부근)
- Modify: `src/pages/PreviewStory.tsx` (참조 전송, `:700` 부근)

**Interfaces:**
- Consumes: `downscaleDataUrl` (Task 1)

- [ ] **Step 1: import 추가 — 두 파일**

`src/pages/StoryStudio.tsx` · `src/pages/PreviewStory.tsx` 상단 import 블록에 추가:

```ts
import { downscaleDataUrl } from "@/lib/downscaleImage";
```

- [ ] **Step 2: StoryStudio 참조 다운스케일** — `src/pages/StoryStudio.tsx:667` 부근

기존:
```ts
    const referenceImageUrl = getPreviewReferenceImageUrl();
    const referenceImageDataUrl = pickCharacterPortraitDataUrl(anchorBible, customCharacter);
```
변경(바로 아래에 다운스케일 한 줄 추가):
```ts
    const referenceImageUrl = getPreviewReferenceImageUrl();
    const rawReferenceImageDataUrl = pickCharacterPortraitDataUrl(anchorBible, customCharacter);
    const referenceImageDataUrl = rawReferenceImageDataUrl
      ? await downscaleDataUrl(rawReferenceImageDataUrl)
      : rawReferenceImageDataUrl;
```
> `referenceImageDataUrl`을 쓰는 전송부(`:750`)는 이름 그대로라 수정 불필요. 이 함수는 이미 `async`.

- [ ] **Step 3: PreviewStory 참조 다운스케일** — `src/pages/PreviewStory.tsx:700` 부근

기존:
```ts
    const referenceImageDataUrl = pickPortraitDataUrlFromPayload(payload);
    const referenceImageUrl = pickPortraitUrlFromPayload(payload);
```
변경:
```ts
    const rawReferenceImageDataUrl = pickPortraitDataUrlFromPayload(payload);
    const referenceImageDataUrl = rawReferenceImageDataUrl
      ? await downscaleDataUrl(rawReferenceImageDataUrl)
      : rawReferenceImageDataUrl;
    const referenceImageUrl = pickPortraitUrlFromPayload(payload);
```
> 이 코드가 있는 함수가 `async`인지 확인(전송이 `await fetch`라 async). 아니면 감싸는 함수에 `async` 없으면 문제 — `:706`이 `await fetch`이므로 async 확정.

- [ ] **Step 4: typecheck**

Run: `npm run typecheck`
Expected: 에러 0.

- [ ] **Step 5: 전체 테스트**

Run: `npm test`
Expected: 기존 전부 PASS(회귀 없음).

- [ ] **Step 6: 커밋**

```bash
git add src/pages/StoryStudio.tsx src/pages/PreviewStory.tsx
git commit -m "feat(image): 참조 초상을 전송 전 다운스케일 (프리뷰·본책 경로)"
```

---

## Task 3: PortraitAppearance 타입 + 응답 파싱 (Prong 2)

**Files:**
- Modify: `src/lib/bookTypes.ts` (`visualAnchor.appearance` 인라인 → named export)
- Create: `src/lib/portraitResponse.ts`
- Test: `src/lib/portraitResponse.test.ts`

**Interfaces:**
- Produces: `interface PortraitAppearance { hair; eyes; face; build; outfit; accessories; signature; fullDescription: string }` (모두 string) · `parsePortraitResponse(data: unknown, styleIdx: number): { imageDataUrl?: string; appearance?: PortraitAppearance }`

- [ ] **Step 1: `PortraitAppearance` 타입 추출** — `src/lib/bookTypes.ts`

`StoryBible` 인터페이스 **위**에 named export 추가:
```ts
/** Vision API로 추출한 캐릭터 외모 (Sprint 1.3) */
export interface PortraitAppearance {
  hair: string;
  eyes: string;
  face: string;
  build: string;
  outfit: string;
  accessories: string;
  signature: string;
  fullDescription: string;
}
```
그리고 기존 `visualAnchor.appearance?` 인라인 정의(`:128-137`)를 참조로 교체:
```ts
    /** Vision API로 추출한 외모 JSON (Sprint 1.3) */
    appearance?: PortraitAppearance;
```

- [ ] **Step 2: 실패 테스트 작성** — `src/lib/portraitResponse.test.ts`

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePortraitResponse } from "./portraitResponse.ts";

const APP = {
  hair: "짧은 갈색", eyes: "동그란 검정", face: "둥근", build: "작은",
  outfit: "노란 우비", accessories: "빨간 장화", signature: "왼쪽 볼 점",
  fullDescription: "짧은 갈색 머리에 노란 우비",
};

test("단일 응답: image + appearance 파싱", () => {
  const r = parsePortraitResponse({ image: "data:image/png;base64,AAA", index: 0, appearance: APP }, 0);
  assert.equal(r.imageDataUrl, "data:image/png;base64,AAA");
  assert.deepEqual(r.appearance, APP);
});

test("배치 응답: images[idx] + appearances[idx]", () => {
  const r = parsePortraitResponse(
    { images: ["data:image/png;base64,A0", "data:image/png;base64,A1"], appearances: [null, APP] },
    1,
  );
  assert.equal(r.imageDataUrl, "data:image/png;base64,A1");
  assert.deepEqual(r.appearance, APP);
});

test("appearance 없으면 undefined (이미지는 유지)", () => {
  const r = parsePortraitResponse({ image: "data:image/png;base64,AAA" }, 0);
  assert.equal(r.imageDataUrl, "data:image/png;base64,AAA");
  assert.equal(r.appearance, undefined);
});

test("appearances[idx]가 null이면 appearance undefined", () => {
  const r = parsePortraitResponse({ images: ["data:image/png;base64,A0"], appearances: [null] }, 0);
  assert.equal(r.appearance, undefined);
});

test("빈/이상 응답 → 둘 다 undefined", () => {
  assert.deepEqual(parsePortraitResponse(null, 0), {});
  assert.deepEqual(parsePortraitResponse({}, 0), {});
});
```

- [ ] **Step 3: 테스트 실패 확인**

Run: `node --test src/lib/portraitResponse.test.ts`
Expected: FAIL — 모듈 없음.

- [ ] **Step 4: 구현** — `src/lib/portraitResponse.ts`

```ts
import type { PortraitAppearance } from "@/lib/bookTypes";

const APPEARANCE_KEYS: Array<keyof PortraitAppearance> = [
  "hair", "eyes", "face", "build", "outfit", "accessories", "signature", "fullDescription",
];

function coerceAppearance(raw: unknown): PortraitAppearance | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const out = {} as PortraitAppearance;
  let hasAny = false;
  for (const k of APPEARANCE_KEYS) {
    const v = r[k];
    out[k] = typeof v === "string" ? v : "";
    if (typeof v === "string" && v.trim()) hasAny = true;
  }
  return hasAny ? out : undefined;
}

/** generate-character-images 응답(단일 {image,appearance} / 배치 {images,appearances}) 파싱. */
export function parsePortraitResponse(
  data: unknown,
  styleIdx: number,
): { imageDataUrl?: string; appearance?: PortraitAppearance } {
  if (!data || typeof data !== "object") return {};
  const d = data as Record<string, unknown>;
  const single = typeof d.image === "string" ? d.image : undefined;
  const batch = Array.isArray(d.images) ? (d.images[styleIdx] as unknown) : undefined;
  const imageDataUrl = single ?? (typeof batch === "string" ? batch : undefined);

  const appRaw = d.appearance ?? (Array.isArray(d.appearances) ? d.appearances[styleIdx] : undefined);
  const appearance = coerceAppearance(appRaw);

  return { ...(imageDataUrl ? { imageDataUrl } : {}), ...(appearance ? { appearance } : {}) };
}
```

- [ ] **Step 5: 테스트 통과 확인**

Run: `node --test src/lib/portraitResponse.test.ts`
Expected: PASS (5 test).

- [ ] **Step 6: typecheck + 커밋**

Run: `npm run typecheck` → 에러 0.
```bash
git add src/lib/bookTypes.ts src/lib/portraitResponse.ts src/lib/portraitResponse.test.ts
git commit -m "feat(image): PortraitAppearance 타입 추출 + 초상 응답 파서(순수)"
```

---

## Task 4: generatePortrait가 appearance 반환 + StoryStudio가 visualAnchor에 병합 (Prong 2)

**Files:**
- Modify: `src/lib/portraitGeneration.ts` (`generatePortrait` 반환형)
- Modify: `src/pages/StoryStudio.tsx` (호출부 `:379`·`:650`, appearance→bible 병합)

**Interfaces:**
- Consumes: `parsePortraitResponse` (Task 3), `PortraitAppearance` (Task 3)
- Produces: `generatePortrait(...): Promise<{ url: string; appearance?: PortraitAppearance }>`

- [ ] **Step 1: `generatePortrait` 반환형 변경** — `src/lib/portraitGeneration.ts`

`src/lib/portraitGeneration.ts` 상단 import에 추가:
```ts
import { parsePortraitResponse } from "@/lib/portraitResponse";
import type { PortraitAppearance } from "@/lib/bookTypes";
```

함수 본문 교체(`:26-45`):
```ts
export async function generatePortrait(
  character: Character, characterUuid: string, styleIdx: number,
): Promise<{ url: string; appearance?: PortraitAppearance }> {
  const headers = await buildHeaders();
  const { data, error } = await supabase.functions.invoke("generate-character-images", {
    headers,
    body: { variantIndex: styleIdx, character: toCharacterPayload(character) },
  });
  if (error) throw error;
  const { imageDataUrl, appearance } = parsePortraitResponse(data, styleIdx);
  if (!imageDataUrl) throw new Error("Invalid response format");
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user?.id;
  if (!userId) throw new Error("세션 오류 — 페이지를 새로 고침해주세요");
  const uploadResult = await uploadPortraitToStorage(imageDataUrl, userId, characterUuid, styleIdx);
  if (!uploadResult.ok) throw new Error("Storage upload failed");
  return { url: uploadResult.publicUrl, appearance };
}
```

- [ ] **Step 2: StoryStudio 호출부 2곳 구조분해 갱신**

`src/pages/StoryStudio.tsx:379` 부근(백그라운드) — 기존 `.then((url) => ...)` 체인을 `{ url, appearance }`로. 예:
```ts
    portraitPromiseRef.current = generatePortrait(c, portraitUuidRef.current, styleIdx)
      .then(({ url, appearance }) => {
        applyPortraitToBible(url, appearance);  // Step 3의 헬퍼
        return url;
      });
```
> 기존 `.then` 콜백이 `url` 문자열을 소비/반환하던 로직을 위 형태로. 반환값을 쓰는 곳이 있으면 `url` 유지.

`src/pages/StoryStudio.tsx:650` 부근(커스텀):
```ts
    const { url, appearance } = await generatePortrait(customCharacter, portraitUuidRef.current, styleIdx);
    applyPortraitToBible(url, appearance);
```
> 기존 `const url = await generatePortrait(...)`가 이후 `url`을 쓰던 흐름은 그대로 두고, appearance 병합만 추가.

- [ ] **Step 3: appearance 병합 헬퍼 추가** — `src/pages/StoryStudio.tsx`

기존 selectedImageUrl 병합부(`:337-342`)를 확장한 헬퍼를 컴포넌트 내부에 정의(기존 병합 로직 재사용). appearance 인자를 추가로 받아 ref + state 양쪽에 병합:
```ts
  const applyPortraitToBible = (url: string, appearance?: PortraitAppearance) => {
    const vb = visualAnchorBibleRef.current as
      { visualAnchor?: { selectedImageUrl?: string; appearance?: PortraitAppearance } } | null;
    if (vb?.visualAnchor) {
      vb.visualAnchor.selectedImageUrl = url;
      if (appearance) vb.visualAnchor.appearance = appearance;
    }
    setStoryBible((prev) => {
      const base = prev ?? (visualAnchorBibleRef.current as BookStoryBible | null);
      if (!base?.visualAnchor) return prev;
      return {
        ...base,
        visualAnchor: {
          ...base.visualAnchor,
          selectedImageUrl: url,
          ...(appearance ? { appearance } : {}),
        },
      };
    });
  };
```
> 기존 `:337-342` 인라인 병합을 이 헬퍼로 대체하고 두 호출부가 공용. `import type { PortraitAppearance } from "@/lib/bookTypes";` 추가.

- [ ] **Step 4: typecheck**

Run: `npm run typecheck`
Expected: 에러 0. (`generatePortrait` 호출부가 2곳뿐임을 grep으로 재확인: `grep -n "generatePortrait" src/pages/StoryStudio.tsx`.)

- [ ] **Step 5: 전체 테스트**

Run: `npm test`
Expected: 기존 PASS + Task3 파서 테스트 PASS.

- [ ] **Step 6: 커밋**

```bash
git add src/lib/portraitGeneration.ts src/pages/StoryStudio.tsx
git commit -m "feat(image): generatePortrait가 appearance 반환 + visualAnchor.appearance 병합"
```

---

## Task 5: 프리뷰 payload가 appearance 보존 (Prong 2)

**Files:**
- Create: `src/lib/slimVisualAnchor.ts`
- Test: `src/lib/slimVisualAnchor.test.ts`
- Modify: `src/pages/StoryStudio.tsx` (`slimStoryBibleForPreviewApi`, `:571-597`)

**Interfaces:**
- Consumes: `PortraitAppearance` (Task 3)
- Produces: `slimVisualAnchorForApi(va: Record<string, unknown> | undefined): Record<string, unknown> | undefined`

- [ ] **Step 1: 실패 테스트** — `src/lib/slimVisualAnchor.test.ts`

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { slimVisualAnchorForApi } from "./slimVisualAnchor.ts";

const APP = {
  hair: "짧은 갈색", eyes: "동그란 검정", face: "둥근", build: "작은",
  outfit: "노란 우비", accessories: "빨간 장화", signature: "왼쪽 볼 점",
  fullDescription: "짧은 갈색 머리",
};

test("appearance 보존", () => {
  const slim = slimVisualAnchorForApi({
    description: "d", selectedImageUrl: "https://x/y.png",
    signatureFeatures: ["a"], artStyle: "s", appearance: APP,
  });
  assert.deepEqual(slim?.appearance, APP);
});

test("selectedImageUrl이 data URL이면 제거(빈문자)", () => {
  const slim = slimVisualAnchorForApi({
    description: "d", selectedImageUrl: "data:image/png;base64,AAA", appearance: APP,
  });
  assert.equal(slim?.selectedImageUrl, "");
  assert.deepEqual(slim?.appearance, APP);
});

test("https selectedImageUrl은 유지", () => {
  const slim = slimVisualAnchorForApi({ selectedImageUrl: "https://x/y.png" });
  assert.equal(slim?.selectedImageUrl, "https://x/y.png");
});

test("undefined 입력 → undefined", () => {
  assert.equal(slimVisualAnchorForApi(undefined), undefined);
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test src/lib/slimVisualAnchor.test.ts`
Expected: FAIL — 모듈 없음.

- [ ] **Step 3: 구현** — `src/lib/slimVisualAnchor.ts`

```ts
/** payload용 visualAnchor 축소 — data URL selectedImageUrl은 비우되 appearance(텍스트 LOCK)는 보존. */
export function slimVisualAnchorForApi(
  va: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!va || typeof va !== "object") return va;
  const sel = va.selectedImageUrl;
  const selectedImageUrl =
    typeof sel === "string" && sel.startsWith("data:") ? "" : sel;
  return {
    description: va.description,
    selectedImageUrl,
    signatureFeatures: va.signatureFeatures,
    artStyle: va.artStyle,
    ...(va.appearance ? { appearance: va.appearance } : {}),
  };
}
```
> 필드 목록은 기존 `slimStoryBibleForPreviewApi`의 `slimVa`(`StoryStudio:582`)와 동일하게 맞추고 **`appearance`만 추가**. 실제 코드의 slimVa가 다른 필드를 포함하면 그 목록에 `appearance`만 더하라.

- [ ] **Step 4: 통과 확인**

Run: `node --test src/lib/slimVisualAnchor.test.ts`
Expected: PASS (4 test).

- [ ] **Step 5: StoryStudio가 헬퍼 사용** — `src/pages/StoryStudio.tsx:571-597`

`slimStoryBibleForPreviewApi` 내부에서 `slimVa`를 직접 구성하던 부분을 헬퍼 호출로 교체:
```ts
import { slimVisualAnchorForApi } from "@/lib/slimVisualAnchor";
// ...
    const slimVa = slimVisualAnchorForApi(va);
```
> 기존 `slimVa = ...` 블록(`:582` 부근)을 위 한 줄로 대체. 나머지(`return { ..., visualAnchor: slimVa }`)는 그대로.

- [ ] **Step 6: typecheck + 전체 테스트 + 커밋**

Run: `npm run typecheck` → 0. `npm test` → PASS.
```bash
git add src/lib/slimVisualAnchor.ts src/lib/slimVisualAnchor.test.ts src/pages/StoryStudio.tsx
git commit -m "feat(image): 프리뷰 payload slim이 appearance 보존"
```

---

## Task 6: LOCK 방출 검증 (Prong 2 — 소비부 확인)

**Files:**
- Test: `supabase/functions/_shared/prompts/pageLockSection.test.ts` (기존 확장, 필요 시)

**Interfaces:**
- Consumes: `buildPageLockSection` (엣지, 변경 없음)

- [ ] **Step 1: 기존 테스트 확인**

Run: `node --test supabase/functions/_shared/prompts/pageLockSection.test.ts`
Expected: PASS. 테스트가 "appearance 있으면 블록 방출 / 없으면 빈 문자열" 케이스를 이미 커버하는지 읽어 확인.

- [ ] **Step 2: 미커버면 케이스 추가**

appearance 채워진 bible → `buildPageLockSection`이 비어있지 않은 CHARACTER LOCK 블록(캐릭터명 포함) 반환, 빈 appearance → `""` 반환을 assert하는 테스트가 없으면 추가(형제 테스트 스타일·`.ts` import).

- [ ] **Step 3: 통과 + 커밋(추가 시)**

Run: `node --test supabase/functions/_shared/prompts/pageLockSection.test.ts` → PASS.
```bash
git add supabase/functions/_shared/prompts/pageLockSection.test.ts
git commit -m "test(image): appearance→LOCK 블록 방출 검증"
```
> 코드 변경 없이 통과하면 커밋 생략.

---

## Task 7: 종결 — 실동작 검증 + BACKLOG + PR

**Files:**
- Modify: `docs/BACKLOG.md` (🟣 이미지 일관성 섹션 — **갱신된 main 위에서**)

- [ ] **Step 1: 진단 확증(실측)** — 실제 초상 base64 크기가 4.5MB를 넘는지 확인

앱에서 초상 1장 생성 후 콘솔/네트워크에서 `referenceImageDataUrl` 원본 길이 확인, 또는 Supabase `generate-images` 함수 로그에서 `NO reference portrait attached` 경고(`:89-95`) 빈도 확인. 다운스케일 후 참조가 항상 첨부되는지(경고 사라짐) 확인.

- [ ] **Step 2: LOCK 실주입 확인**

앱으로 책 생성 → `generate-images` 요청 body의 `visualAnchorBible.visualAnchor.appearance`가 채워져 전송되는지(네트워크 탭), 그리고 (가능하면) 함수 로그 프롬프트에 `CHARACTER LOCK` 블록 존재 확인. 육안으로 주인공 일관성(특히 이전에 참조 실패하던 페이지) 개선 확인.

- [ ] **Step 3: 전체 게이트**

Run: `npm run typecheck && npm test`
Expected: 둘 다 통과(증거 첨부).

- [ ] **Step 4: 브랜치를 갱신된 main에 정렬**

A(백로그 정리)가 머지된 main 반영:
```bash
git fetch origin
git rebase origin/main
```
충돌 시 해결(주로 BACKLOG — 정리된 main 버전 채택 후 아래 Step 5 적용).

- [ ] **Step 5: BACKLOG 갱신** — `docs/BACKLOG.md` 🟣 섹션

- `appearance CHARACTER LOCK 재배선` 주인공 항목 → 종결(제거) + 참조 다운스케일 완료 기록.
- 신설: `사이드 인물 일관성 — B(상세텍스트) vs C(인터리브 단일세션) PoC 후 결정` (spec 참조).
- 신설/유지: `sideCharacterRegistry.ts 삭제 (orphan, 사이드 작업 시)` · `C3.5 world 앵커`.

Run: `npm run docs-lint` → OK.

- [ ] **Step 6: 커밋 + push + PR**

```bash
git add docs/BACKLOG.md
git commit -m "docs(backlog): 주인공 LOCK 재배선 종결 + 사이드 B/C PoC 항목 신설"
git push -u origin feat/image-char-lock-revival
gh pr create --base main --head feat/image-char-lock-revival \
  --title "feat(image): 주인공 캐릭터 일관성 복원 (참조 다운스케일 + 텍스트 LOCK 관통)" \
  --body "spec: docs/superpowers/specs/2026-07-09-main-character-lock-revival-design.md. 2갈래(참조 4.5MB 상한 회피 다운스케일 + appearance 관통). 클라이언트-only(엣지 변경 없음). 절대룰 #8/#9 준수. 🤖 Generated with [Claude Code](https://claude.com/claude-code)"
```
> **본인 머지·배포 금지.** 배포는 사람이 main 머지 후. (텍스트 LOCK은 엣지 변경 없어 재배포 불필요; 단 `generate-images` 배포본에 `pageLockSection` 미포함이 확인되면 머지 후 재배포 안내.)

---

## Self-Review

- **Spec coverage:** ① 참조 다운스케일 = Task 1·2. ② appearance 관통 = Task 3(타입·파서)·4(반환·병합)·5(slim). 소비부 = Task 6. 영속/재개 = `story_bible` JSON 자동(설계 3.3), 별도 코드 없음 — appearance가 bible에 있으면 저장됨(Task 4 병합이 autosave 이전). 배포 확인·실측 = Task 7. 사이드/ C3.5 = 비목표(BACKLOG 이관, Task 7 Step5). → 갭 없음.
- **Placeholder scan:** 모든 코드 스텝에 실제 코드. "적절히"류 없음. Task 2/4/5는 기존 파일 라인 참조가 실제와 어긋날 수 있어 grep 재확인 지시 포함.
- **Type consistency:** `PortraitAppearance`(Task 3) → `parsePortraitResponse`(Task 3) → `generatePortrait` 반환(Task 4) → `applyPortraitToBible`(Task 4) → `slimVisualAnchorForApi`(Task 5) 전부 동일 타입/이름 사용. `downscaleDataUrl`(Task 1)→Task 2 시그니처 일치.
- **주의(구현자):** `StoryStudio.tsx`·`PreviewStory.tsx`의 라인 번호는 편집으로 드리프트할 수 있음 — 각 수정 전 해당 심볼(`generatePortrait`, `slimStoryBibleForPreviewApi`, `pickCharacterPortraitDataUrl`, `pickPortraitDataUrlFromPayload`)을 grep해 실제 위치 확인. StoryStudio 병합부(`:337-342`)의 실제 필드 구성이 헬퍼와 다르면 실코드에 맞춰 `appearance`만 더한다.
