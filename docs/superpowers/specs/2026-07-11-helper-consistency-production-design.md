# helper(조연 1호) 일관성 프로덕션 배선 — 설계 (Track 2 Phase 1b)

> Phase 2 일관성 · Track 2(조연). 선행: Tier-2 출고 게이트 **통과**(2026-07-11 — 진짜 `extractCharacterAppearance` + dual-reference 재검증, BACKLOG 🟣). 절대룰 **#8**(캐릭터 일관성 흐름)·**#7**(보호구역 `pipeline/`) 정통 타격 — 본 스펙이 그 진단+영향분석.

## 0단계 — 목표 · 성공기준

**목표:** 책의 **helper 1명**(결정론 `helperLabel`)에게 주인공과 같은 B+ 트리트먼트(초상 1회 생성 → Vision 외형 추출 → 등장 페이지에 2번째 참조이미지 + 텍스트락)를 배선해, helper가 등장하는 모든 페이지에서 **같은 생김새**로 렌더되게 한다.

**성공기준:**
1. 렌더 검증: 실제 파이프라인 경로로 생성한 책에서 helper 등장 페이지 전부 동일 개체(육안 — Vision judge 금지, PoC 교훈). 미세 형태(귀 모양 등)까지 참조 초상과 일치.
2. **주인공 일관성 무회귀**(절대룰 #8): 주인공 참조·락 경로 코드 무변경 or 순수 추가만. 렌더에서 주인공 동일성 유지 확인.
3. helper 미확보 시(초상 생성 실패·레거시 세션) **현행 동작으로 안전 폴백** — 책 생성이 절대 막히지 않음.
4. 추가 비용 ≈ 초상 1장+추출 1회(~$0.05/권). 페이지 생성 수 불변.
5. `npm test`·`npm run typecheck`·`deno check` 그린.

## 진단 (scout 2026-07-11 확정)

- **데이터모델이 전부 1권⇄1인물 단수**: `portraitUuidRef`/`visualAnchorBibleRef`(StoryStudio) → `storyBible.visualAnchor` → generate-images body(`referenceImageDataUrl`/`referenceImageUrl`/`visualAnchorBible`) → `resolveReferenceImageInlinePart` 1개 → `userParts=[초상, text]`. **"두 번째 캐릭터" 개념이 어디에도 없음.**
- helper는 `factPack.keyCharacters`에 `{name, role:"helper", trait}`만 — **appearance 없음**(sprout companion 경로 미추출; strong 경로는 스키마 있음 `summary.ts:349-378`).
- **orphan `sideCharacterRegistry.ts`**(보호구역, 호출부 0)가 feature-complete: `createSideCharacter`·`updateAppearancePages`(beat 이름매칭)·`getSideCharactersForPage`·`buildSideCharacterLockBlocks`. 배선만 필요.
- PoC+Tier-2가 각 다리(2참조 wire·진짜 추출·형태 복원) 전부 실증. 남은 건 end-to-end 조립뿐.

## 설계 — 주인공 패턴의 helper 미러 (5개 다리)

### 1. helper 식별 (결정론)
`buildAuthoredBookOutputs`의 `helperLabel`/`helperOpt`(항상 존재). 프론트는 `factPack.keyCharacters`에서 `role==="helper"` 첫 항목으로 읽음. LLM 판단 0.

### 2. helper 초상 생성 + 추출 (1회/책, 프론트)
- 신규 `src/lib/helperPortrait.ts`: `generateHelperPortrait(helperName, helperIntroFrag, styleIdx)` — 기존 `generate-character-images` 엣지 재사용(주인공과 같은 스타일 태그, 흰 배경 전신 초상). 응답의 `appearance`(이미 extractCharacterAppearance 수행) 그대로 사용 — **엣지 신규 작업 0**.
- 트리거: 완주 산출물(factPack) 확보 직후, 이미지 생성 시작 전(주인공 초상과 동일한 mount-병렬 패턴). 실패 시 helper 없이 진행(성공기준 3).
- 저장: `uploadPortraitToStorage` 재사용, 경로 `${userId}/${uuid}/helper-portrait.png`.

### 3. threading — 신규 `helperAnchor` 필드 (순수 추가)
`storyBible`(bookTypes + edge types)에 **optional** `helperAnchor?: { name: string; portraitUrl?: string; portraitDataUrl?: string; appearance?: PortraitAppearance }` 추가. `visualAnchorBibleRef` 병합 시 채움 → `fetchPageImageOnce`(PreviewStory)가 body에 `helperReferenceImageUrl`/`helperReferenceImageDataUrl`/`helperAnchor`로 전달. **기존 필드 무변경 = #8 순수 추가.**

### 4. generate-images — 2번째 참조 + 락 블록
- `resolveReferenceImageInlinePart`를 helper 필드로 한 번 더 호출 → `if (helperInlineRef) userParts.push(helperInlineRef)` (text 앞). 참조 순서 = [주인공, helper, text] 고정.
- `buildPageImagePrompt`에 optional `helperAnchor` 전달 → 프롬프트에 ① `sideCharacterRegistry.createSideCharacter`+`buildSideCharacterLockBlocks`(orphan 배선, appearance 있을 때) ② 2번째 참조 노트: "The second attached image is the official portrait of {name}. Copy its exact design — keep IDENTICAL every page. Render EXACTLY ONE {name} (업기/안기 중복 아티팩트 가드, Tier-2 캐비엇)."
- helper 참조는 **helper가 그 페이지에 등장할 때만** 첨부: 판정 = `pageSceneDescription`에 helper 이름 포함(대소문자 무시) **OR** 해당 outline beat에 이름 포함(`updateAppearancePages` 로직). 프론트에서 판정해 미등장 페이지엔 helper 필드 미전송(토큰·희석 절약).

### 5. 커버리지 판정 위치
프론트 `fetchPageImageOnce`가 페이지별 imagePrompt(=sceneDescription)를 이미 가짐 → `imagePrompt.includes(helperName)` 검사(단순 포함, 블록 파싱 불필요). beat 매칭은 outline 접근 가능한 경우 보강.

## 스코프 · 영향 (절대룰 #7·#8 진단)

| 파일 | 변경 | 보호/#8 |
|---|---|---|
| `src/lib/helperPortrait.ts` (신규) | 초상 생성+업로드 | — |
| `src/pages/StoryStudio.tsx` | helper 초상 트리거+helperAnchor 병합 | — |
| `src/pages/PreviewStory.tsx` | 등장 판정+helper 필드 전송 | — |
| `src/lib/bookTypes.ts`, `_shared/types.ts` | `helperAnchor?` 추가(optional) | — |
| `supabase/functions/generate-images/index.ts` | 2번째 참조 resolve+push (+배포) | **#8 종단** — 순수 추가, 기존 경로 무변경 |
| `_shared/prompts/image.ts` | helperAnchor→락블록+참조노트 주입 | #8 — 순수 추가 |
| `_shared/pipeline/sideCharacterRegistry.ts` | **무변경, 호출만**(orphan 배선) | 보호구역 — read-only 소비 |
| `generate-character-images` | **무변경 재사용** | — |

**영향분석 요지:** 모든 신규 필드 optional → 미전달 시 전 경로 현행 동작(폴백=성공기준 3). 주인공 흐름은 코드 경로 분리(추가만). 보호구역 파일은 수정 없이 import만.

## 스코프 밖 (deferred)
- **helpee**(우는 동생/토끼=goal 캐릭터): 팔레트 캐릭터-goal 마킹 후 다음 증분 — 이 메커니즘 그대로 올라탐.
- 가족책 다중 조연(동생·엄마·할머니) 2명+ 동시: 3-참조 희석 리스크 미검증 — helper 1명 검증 후.
- strong 경로: park(ADR-0008).

## 리스크
- **3-참조 희석**: 해당 없음(주인공+helper 2참조까지만 — Tier-2 실증 범위).
- **업기/안기 중복 아티팩트**(Tier-2 실측): "EXACTLY ONE {name}" 가드 문구 + 렌더 검증 항목.
- **이름 포함 판정의 오탐/미탐**: 오탐(이름만 언급·미등장)은 참조 1장 낭비일 뿐 무해, 미탐(이름 없이 등장)은 그 페이지만 텍스트락 — 치명 아님. 렌더로 실측.
