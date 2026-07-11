# 배경 세팅 앵커 (Background Setting Anchor) — 설계

> Phase 2 이미지 일관성 · Track 1(배경). 스코프: **Layer B(하드 앵커)만.** Layer A(소스 교정)는 이 문서 §deferred.

## 0단계 — 목표 · 성공기준

**목표:** 20페이지 전체가 책의 확정된 **단일 세팅** 안에서 렌더되게 하여, 이미지 프롬프트(gpt-4o sceneDescription)가 페이지마다 장소를 임의로 텔레포트(예: "숲속 시냇물"→"놀이터")하지 못하게 한다. 세팅(=세계/장소)은 고정하되, 그 안의 **프레이밍·서브장소·행동·포즈는 자유**(예: p20 침실은 여전히 "우리 집" 안 → 유지).

**왜:** 사용자 최초 우려("텍스트가 단순히 '친구를 만났다'면 llm이 배경을 마음대로 바꿀 수도"). 캐릭터엔 페이지별 하드 앵커(characterLock)가 있는데 **세팅엔 앵커가 전혀 없다** — 구조적 갭.

**성공기준 (측정 가능):**
1. 렌더 20p 육안 — 모든 페이지가 동일 세팅(background) 안. 관련 없는 장소로 점프 0.
2. 세팅 내 서브장면 다양성 유지 — 전 페이지가 똑같은 구도로 굳지 않음(p20 침실 등 정상).
3. 회귀 없음 — 캐릭터 일관성·화풍(#113)·표정(#114)·테두리크롭(#115) 기존 동작 유지, `npm test`·`npm run typecheck` 그린.
4. 세팅 문자열이 **결정론 소스**(server 파생 `state.background` = `factPack.keyLocations[0]`)에서 오고, LLM이 고르지 않음.

## 진단 — 현재 한 페이지가 장소를 얻는 경로

```
companionBook (0-LLM): state.background = ONE string, p1 beat에만 명시
        │  (pages 2-20 beat: 장소 침묵)
        ▼
factPack.keyLocations = [background]   ← gpt-4o에 flat하게 1회만 노출
        ▼
gpt-4o (create_storybook / generate-preview-pages)
        →  pages[].sceneDescription = FREE-TEXT [SCENE]/[BACKGROUND]  ← 텔레포트 발생 지점
        ▼
frontend(PreviewStory/StoryStudio) → generate-images (setting 미전달)
        ▼
buildPageImagePrompt → "SCENE FOR THIS PAGE: {sceneDescription}" → Gemini
```

핵심 갭: **책당 저작된 세팅은 정확히 하나**인데(palette가 4중 1 선택), 2–20p를 거기 고정하는 하드 앵커가 없다. 심지어 consistency rules가 `image.ts:126`에서 *"Only change: pose, expression, and scene/background"* 라 배경 변동을 **허가**하고 있다.

## 설계 — 세팅 하드 앵커 (characterLock과 대칭)

캐릭터엔 페이지별 하드 앵커가 있다. **세팅도 동일 방식** — 단일·결정론 소스의 권위 블록으로. 화풍 드리프트를 이미 잡은 authority 패턴(`image.ts:241`, *"SCENE 텍스트가 다른 medium을 말해도 무시하고 ART STYLE을 따르라"*)을 장소에 그대로 재사용.

### B-1. 세팅 소스 (결정론)
- 값 = `state.background`(= `deriveGameStateV2(...).background` = `factPack.keyLocations[0]`).
- **PreviewStory(전권 20p):** book payload의 `factPack.keyLocations[0]`를 generate-images body `setting`으로 전달.
- **StoryStudio(p1 프리뷰):** `generate-preview-pages`가 이미 `allAnswers`로 `deriveGameState`를 돌릴 수 있으므로 응답에 `setting`을 **echo**하고, StoryStudio가 그대로 generate-images에 전달. (프론트가 자체 파생하지 않음 — 서버 결정론 소스 유지.)

### B-2. 하드 앵커 주입 (image.ts)
- `buildPageImagePrompt` · `buildCoverImagePrompt`에 `setting?: string` 파라미터 추가(options에 포함).
- `setting`이 있으면 최종 프롬프트에 **"SETTING — SINGLE AUTHORITY"** 블록 주입:
  > `SETTING (same across the whole 20-page book): {setting}. This is the SINGLE authority for WHERE this page happens. If the SCENE text names a different place, ignore it and keep this setting. Only the framing, sub-location, camera angle, and action within this setting change page to page — never relocate to an unrelated place.`
- `buildConsistencyRulesBlock`(`image.ts:126`) 정정: `"Only change: pose, expression, and scene/background"` → `"Only change: pose, expression, framing, and action within the fixed setting (never relocate the setting itself)"`. 두 군데 유사 문구(`referenceNote` L228·최종 L264)도 동일 취지로 정합.

### B-3. edge function (generate-images)
- body에서 `setting` 파싱 → `buildPageImagePrompt`/`buildCoverImagePrompt`에 전달. **재배포 필요**(절대룰 #3).

## 스코프 · 표면 (Layer B, 한 브랜치 커밋 단위)

| 파일 | 변경 | 보호구역? |
|---|---|---|
| `_shared/prompts/image.ts` | `setting` param + SETTING 블록 + consistency 문구 정정 | 아니오(sibling) |
| `generate-images/index.ts` | body `setting` 파싱·전달 (+배포) | 아니오(edge fn) |
| `generate-preview-pages/index.ts` | 응답에 `setting` echo (deriveGameState) (+배포) | 아니오(edge fn) |
| `src/pages/PreviewStory.tsx` | factPack.keyLocations[0] → body.setting | 아니오 |
| `src/pages/StoryStudio.tsx` | preview 응답 setting → body.setting | 아니오 |

**절대룰 #8(캐릭터 일관성 흐름) 미접촉** — setting은 character와 직교. **보호구역(`pipeline/`·`storybook/`) 미접촉** — Layer B는 `imageFormatBlock` 안 건드림.

## 영향도 분석 (공유 변경)
- `buildPageImagePrompt`/`buildCoverImagePrompt` 호출부: `generate-images/index.ts`(2), `image.ts:325`(generatePagePromptsBatch), `image.test.ts`. `setting`은 **optional** → 기존 호출부 무변경으로 안전(미전달 시 앵커 블록 생략 = 현행 동작). generatePagePromptsBatch는 사용처 확인 후 필요 시 storyBible 경유로 전달.
- generate-preview-pages 응답 `setting` 추가: 소비자 StoryStudio만. 추가 필드라 하위호환.

## 테스트 (TDD)
- `image.test.ts`: `setting` 전달 시 프롬프트에 `SINGLE authority` + setting 문자열 포함; 미전달 시 블록 없음(회귀). consistency 블록에 `relocate the setting` 취지 문구 존재. 기존 화풍/표정/크롭 어설션 유지.
- 렌더 검증(성공기준 1·2): #116 머지 후 최신 main 기준으로 3D 1권 렌더 → 세팅 고정 + 서브장면 다양성 육안.

## 리스크
- **과잉 고정**(전 페이지 동일 구도): "framing·sub-location·action은 변함" 문구로 방지 + 렌더로 검증. p20 침실이 유지되는지 특히 확인.
- **세팅 소스 부재 경로**: `keyLocations` 비었을 때 `setting` 미전달 → 앵커 생략(현행 동작, 안전 폴백).
- **#116과 파일 겹침**: image.ts·generate-images를 #114·#115도 수정 → **구현은 #116 머지 후 최신 main에서 브랜치**(스택 금지 교훈 적용).

## Deferred (이 스코프 아님)
- **Layer A(소스 교정):** `imageFormatBlock` [SCENE]/[BACKGROUND]를 keyLocations에 앵커 + generate-preview-pages 프롬프트 강화. B 렌더에서 sceneDescription 모순이 실제로 문제되면 추가.
- **여정형 다중 장소:** 현재 저작 세계는 단일 세팅 → YAGNI. 팔레트에 다중 장소 저작 시 `setting: string` → per-page로 확장.
- **Track 2(조연 다중 일관성):** 별도 브랜치·PoC(2026-07-09) 결정 재사용.
