# Spec — 주인공 캐릭터 일관성 복원 (참조 이미지 신뢰성 + 텍스트 LOCK)

**날짜:** 2026-07-09
**브랜치:** `feat/image-char-lock-revival`
**보호 흐름:** 절대룰 #8 (Vision → visualAnchor.appearance → 이미지 prompt 주입; 참조 초상 첨부)
**범위:** 주인공(main character) 일관성만. 사이드 인물(B 상세텍스트 / C 인터리브)·C3.5 world는 **별도 PoC/spec**.

---

## 1. 문제 (진단 — 코드 확정)

CLAUDE.md "Critical 차별점 #2 캐릭터 일관성"이 **두 개의 구멍**으로 런타임에 약화됨.

### 구멍 ① — 참조 이미지가 상시 실패할 수 있음 (주된 문제)

주인공 일관성의 **주된 장치는 매 페이지에 참조 초상을 첨부**하는 것(`resolveReferenceImageInlinePart`). 그런데:
- 초상은 **1024×1792 세로 이미지**로 생성(`generate-character-images:166`), 클라이언트에 **압축·리사이즈 없음**(`uploadPortrait.ts` — grep 0건).
- 참조 해석기는 **4.5MB 상한**(`MAX_DECODED_BYTES`)을 **인라인 data URL에도**(`referenceImageForGemini.ts:20`) **원격 fetch 결과에도**(`:47`) 적용 → 초상이 4.5MB 초과 시 **양쪽 경로 다 스킵 → `null`**.
- 1024×1792 일러스트 PNG의 base64는 4.5MB를 넘길 소지가 큼 → 그러면 **모든 페이지에서 참조가 안 붙음**. 이때 코드가 *"character consistency will rely on text lock only"* 로 경고(`generate-images:89-95`)하는데 — 그 텍스트 lock마저 죽어있음(구멍 ②) → **일관성 장치 0**.

즉 "가끔 달라짐"이 아니라, 초상 크기에 따라 **상시적으로** 주인공이 페이지마다 달라질 수 있는 구조.

### 구멍 ② — 텍스트 LOCK이 죽어있음 (프론트 글루 2-hop 유실)

1. `generate-character-images`는 appearance를 반환함 — 단일 `{ image, index, appearance }`(`:326`), 배치 `{ images, appearances }`(`:367`). Vision 추출 비용 발생.
2. `generatePortrait`(`portraitGeneration.ts:35-37`)가 URL만 읽고 **appearance 폐기**(반환 `Promise<string>`).
3. `createVisualAnchor`(`bookTypes.ts:175-184`)가 `visualAnchor.appearance` **미설정**(타입엔 존재 `:128-137`).
4. → `buildPageLockSection`(`pageLockSection.ts:25`)이 항상 `""` → `image.ts:244` 페이지 프롬프트에 CHARACTER LOCK 블록 부재. **Vision 비용은 나가는데 결과 미사용.**

---

## 2. 목표 / 비목표

**목표 (belt + suspenders):**
- **주 수정 — 참조 신뢰성:** 참조 이미지를 다운스케일·압축해 4.5MB 상한 아래로 유지 → 참조가 **항상 붙게**. 구멍 ① 근본 제거.
- **방어 심화 — 텍스트 LOCK 부활:** portrait 응답 appearance를 관통시켜(`generatePortrait 반환 → visualAnchor.appearance → payload → buildPageLockSection`) 구멍 ② 제거. 재개(resume) 후에도 유지.

**비목표 (별도 작업):** 사이드 인물 일관성(B/C PoC) · `sideCharacterRegistry.ts` 삭제 · C3.5 world 앵커 · 커버 프롬프트 LOCK.

---

## 3. 설계

### 3.1 주 수정 — 참조 이미지 신뢰성 (다운스케일)

- 신규 클라이언트 헬퍼 `downscaleDataUrl(dataUrl, maxDim≈768, quality≈0.85) → JPEG data URL` — canvas 기반(선례 `generateStoryPdf.ts`). 참조는 모델이 인물을 "보는" 용도라 풀해상도(1024×1792) 불필요.
- 적용 지점(참조 data URL 초크포인트 2곳): `pickPortraitDataUrlFromPayload`(`PreviewStory.tsx:339`, 사용 `:700`) · `pickCharacterPortraitDataUrl`(`StoryStudio.tsx:95`, 사용 `:667`). 여기서 반환/전송 직전 다운스케일 → `referenceImageDataUrl`이 항상 상한 아래 → 엣지가 인라인(우선순위 1) 사용, 원격 fetch 불필요.
- **덤 이득:** 페이로드 축소 → StoryStudio:570 "1MB+ 본문 → 500/타임아웃" 문제 완화.
- **표시용 초상은 그대로**(풀해상도) — 다운스케일은 *참조 사본*에만.
- 비동기(canvas load) — 전송부가 이미 async라 await 가능.

### 3.2 방어 심화 — 텍스트 LOCK 관통

```
generate-character-images ─{image, appearance}─► generatePortrait (appearance 안 버림, {url,appearance} 반환)
   └► StoryStudio: 초상 resolve 시 visualAnchor.appearance 병합 (기존 selectedImageUrl 병합부 :337-342와 동일 지점)
      └► (autosave → story_bible JSON 통째 영속 → resume 복원)
         └► slimStoryBibleForPreviewApi: slimVa에 appearance 포함
            └► generate-images ─► buildPageLockSection(appearance) ─► LOCK 블록 방출 ✅
```

**변경 지점:**
- **`src/lib/portraitGeneration.ts`** — `generatePortrait` 반환 `{ url: string; appearance?: PortraitAppearance }`. 단일 `data.appearance`/배치 `data.appearances[styleIdx]` 읽음. **영향도(호출부 전수):** `StoryStudio.tsx:379`(백그라운드)·`:650`(커스텀) 둘 다 갱신.
- **`src/lib/bookTypes.ts`** — `PortraitAppearance` 타입 named export 추출(현재 `visualAnchor.appearance` 인라인). `createVisualAnchor` 선택적 appearance 수용 or 아래 병합.
- **`src/pages/StoryStudio.tsx`** — 초상 resolve 후 appearance를 bible에 병합. selectedImageUrl 병합부(`:337-342`)와 동일 지점: ref 변이 + `setStoryBible` updater. 백그라운드·커스텀 양쪽. autosave 이전 병합 순서 확인.
- **`src/pages/StoryStudio.tsx:571-597` `slimStoryBibleForPreviewApi`** — `slimVa`에 `appearance` 포함(현재 누락). 페이지 payload(`visualAnchorBible`)도 동일 slim.
- **소비부 변경 없음** — `buildPageLockSection`은 이미 appearance를 읽음. **배포 확인:** 배포된 `generate-images`에 `pageLockSection` 포함 시(코드·SPRINT-LOG ③-core 기록상 그럼) 텍스트 lock 파트는 **클라이언트-only**, edge 재배포 불필요. (배포 상태 코드로 확인 불가 → 구현 시 확인.)

### 3.3 영속/재개 (correctness)

`storyPersistence.ts:72`가 `story_bible`를 JSON 통째 저장 → appearance를 bible에 넣으면 **스키마 변경 없이 자동 영속**, 재개(`StoryStudio.tsx:1224-1227`) 복원 유지. 레거시(appearance 없는 기존 진행분)는 LOCK 빈 상태 graceful degrade — 회귀 없음.

---

## 4. 테스트 / 검증

- **`downscaleDataUrl`** (신규 test): 큰 이미지 → maxDim 이하 + 결과 byte < 4.5MB 상한. (jsdom canvas 제약 시 순수 로직 분리 or 통합 스모크.)
- **`portraitGeneration`** (신규): 응답 appearance 있으면 `{url, appearance}`, 없으면 undefined.
- **appearance 병합**: bible.visualAnchor.appearance 채워짐(순수 헬퍼 추출 시 unit).
- **`slimStoryBibleForPreviewApi`**: appearance 보존.
- **`pageLockSection.test.ts`** (기존 확장): appearance 존재 → 블록 방출.
- **실동작(DoD "됐다" 증거):** ① 실제 초상 base64 크기 측정 → 4.5MB 초과 여부 확인(구멍 ① 진단 검증). ② appearance 채운 bible로 `buildPageImagePrompt` 결과에 LOCK 블록 포함 assert. ③ 가능하면 `generate-images` 로컬/curl로 참조 첨부 + LOCK 로그 확인.
- `npm run typecheck` 클린 + `npm test` 통과.

---

## 5. 리스크 / 미검증

- **참조 실패 실빈도:** 초상이 실제로 4.5MB를 얼마나 넘는지 미측정 → Supabase 함수 로그 `:89-95` 경고 빈도 or 실초상 크기로 검증. 넘지 않더라도 다운스케일은 페이로드 축소·무해.
- **배포 상태:** `generate-images`의 `pageLockSection` 포함 여부 → edge 재배포 필요성(구현 시 확인, 본인 배포 금지).
- **다운스케일 화질:** 768px JPEG q0.85가 참조로 충분한지 육안 확인(부족 시 상향). 참조 용도라 대개 충분.
- 사이드 인물 일관성은 이 변경 무관(별도 PoC).

---

## 6. 종결

- 브랜치 `feat/image-char-lock-revival` → 커밋 → **push + PR**(사람 머지, 절대룰 #9). `gh` 인증됨 → PR 자동생성.
- Edge 변경 시 `supabase functions deploy generate-images` 안내(본인 배포 X).
- 갱신된 main 위에서 BACKLOG "🟣 이미지 일관성 재배선" 주인공 항목 종결, 사이드 B/C PoC 항목 신설.
