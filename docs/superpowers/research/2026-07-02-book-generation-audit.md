# 동화책 생성(질문+답 → 20페이지) 파이프라인 감사 (2026-07-02)

> 사용자 실측: 별이/가족 테마 책이 "이벤트 나열"(기승전결·인과·테마관통·아이입력=뼈대·클라이맥스 없음). 18문제 지적. Explore 감사 2갈래로 **flow·데이터 유실 + 18문제 근본**을 코드에 매핑. book-gen 재설계 토대.

## 0. 한 줄 진단
파이프라인은 **뼈대(analyze→outline→write→validate→repair)와 데이터(goal·conflictSeed·mustInclude·abilityArc·theme)를 이미 갖췄으나**, (a) outline 스키마가 "beat+막"에서 멈춰 아크/인과/역할/복선/테마를 **인코딩·강제 안 함**, (b) 검증/repair가 mustInclude 존재 + conflictSeed 토큰 + 산문품질만 강제(아크/테마/인과/역할 검증 0), (c) theme가 페이지에 미관통 + 아이 데이터 ~30%만 활용. → **구조·데이터 개편이 핵심**(프롬프트만으론 5/18만).

## 1. 파이프라인 4단계 + 데이터 흐름
1. **캐릭터**(`BookCreationCard`·`StoryDetailsCard`): type·name·authorName·signatureItem·accentColor·theme·storyLevel·language.
2. **Q&A 수집**(`StoryStudio.tsx`): `answers[]` + `buildStoryQuestionPairsForApi`(:65-87, preview-offer 제외) → `allAnswers`.
3. **분석·아웃라인**(`chat-summary-titles`):
   - `analyzeStoryAnswers`(storyAnalyzer.ts:130-195) → `StoryAnalysis` 12필드(locations/protagonists/sideCharacters/objects/actions/emotions/primaryArousal/energyDirection/visualMetaphors + **mustInclude[5]·dream·conflictSeed**). ⚠️ **선택적** — LLM 실패 시 null→enrich/validate 스킵(유실#1).
   - LLM(tool) → `factPack`(**protagonistGoal**·keyLocations·keyCharacters[role/trait/appearance]·magicalRule·conflictSeed·mustInclude) + `outline20`(page/phase/beat/emotion/storyAct/tensionLevel/visualMood/nextPageHook) + `storyBible`(characterAnchor·**abilityArc**{discovery/practice/mastery}·voiceAndTone·safetyRules·artStyleKit) + consistencyChecks.
   - `enrichOutline20`(outlineComposer.ts:204-248) → PageContext[20](tension/visualMood/storyAct 자동).
   - `validateOutline20`(:150-196) → mustInclude 60%+막분배만. ⚠️ 미달도 warnings-only(유실#2).
4. **본편**(`generate-story-pages`): storybook 12블록 프롬프트 → 20p storyText → `validatePages`(5검증: quotes/soundWords/sensory/hook/abstractEmotion, 점수≥60) → **②-repair**(selectRepairTargets + `checkCommitments`(mustInclude 존재+conflictSeed 마지막1/3 토큰) → LLM repair → mergeByScore).

## 2. 데이터 유실/약한 강제 지점 (6개)
| # | 지점 | 근거 |
|---|---|---|
| 1 | StoryAnalysis **선택적** | chat-summary-titles:80-100 catch→null, enrich/validate 스킵 |
| 2 | mustInclude 검증 warnings-only | outlineComposer.ts:175-186 (60% 미만만 error) |
| 3 | commitment repair도 실패 가능 | generate-story-pages:213-320 (LLM 재호출이 여전히 놓칠 수 있음) |
| 4 | conflictSeed crude 토큰매치 | commitmentRegistry.ts:54-62 (마지막1/3에 토큰 등장 여부만) |
| 5 | **abilityArc outline에 미강제** | storyBible엔 정의, outline20/types.ts:226 abilityMoment 선택 |
| 6 | **theme outline에 미인코딩** | PageOutline에 theme 필드 없음 → 프롬프트에만, 재사용 시 유실·드리프트 |

**아이 답=뼈대 판정**: 부분적 YES(analyze→outline→commitment-repair로 mustInclude·conflictSeed 강제) — 단 강제·검증 약하고 objects/locations/sideChar-trait/personality 대부분 버려짐(활용 ~30%).

## 3. 18문제 근본원인 (프롬프트/구조/데이터)
| # | 문제 | 분류 | 근본 |
|---|---|---|---|
|1|기승전결 없음|프+구|outline에 act역할 명시·검증 부재 (arc5 정의는 있음)|
|2|목표 없음|**프**|factPack.protagonistGoal 있으나 Act1 명시·강제 부재|
|3|갈등 약함|프+구|conflictSeed 추출되나 깊이·강도관리 부재|
|4|사건 우연(인과)|**구**|beat 간 causalLink 필드/검증 전무|
|5|아이입력 중심 아님|구+데|mustInclude 강제 약함, 상세 저활용|
|6|테마 미관통|**프**|theme가 프롬프트에만, per-beat 반영 지시 약함|
|7|캐릭터 성격 없음|프+구|personality 데이터 있으나 outline 일관성 지시/검증 없음|
|8|감정선 끊김|프+구|emotion 필드 있으나 validation 주석처리(pageWriter:61 void), 연속성 검사 없음|
|9|페이지 독립적|**구**|transition/connection 필드·flow 검증 전무(nextPageHook만)|
|10|복선 없음|**구**|foreshadowing setup↔payoff 필드/추적 전무|
|11|클라이맥스 없음|프+구|twistPatterns 정의 있으나 Act D 강제배치/검증 없음|
|12|결말 약함(교훈)|**프**|lessonByAction 있으나 p18-20 명시·행동화 부재|
|13|문체 반복(~했어요)|**프**|종결형 다양성 예시·검증 없음|
|14|묘사 약함|**프**|묘사 예시 약함, depth 검증 없음(count만)|
|15|페이지 역할 없음|**구**|pageRole/objective 필드·검증 전무(storyAct만)|
|16|입력 활용률 낮음|구+데|mustInclude 외 상세 미활용, 활용률 미측정|
|17|아이 만든 느낌 없음|프+데|protagonist personality voice 반영 지시 약함|
|18|중심축 없음|**구**|thematicElement 메타·coherence 검증 전무|

**집계**: 프롬프트만 5(2·6·12·13·14) / 프+구 6(1·3·7·8·11·17) / 구조필수 5(4·9·10·15·18) / 구+데 2(5·16). → **~12/18이 구조·데이터.**

## 4. 필요 구조 개편 (구조필수 5 + 데이터 2)
- **`PageOutline`(pipelineTypes.ts) 확장**: `causalLink`·`nextPageTransition`·`pageRole`(exposition/inciting/rising/climax/resolution 등)·`foreshadowing{hint,payoffPage}`·`thematicElement`.
- **outline 생성 프롬프트**(summary.ts)가 위 필드 채우게 + Act1 goal 명시.
- **검증함수 신설**(outlineComposer/pageWriter): validateCausality·validateNarrativeFlow·validateForeshadowing·validatePageRole·validateThematicCoherence → repair 게이트 합류.
- **storyAnalyzer**: protagonist personality 필드 + `measureDetailUtilization`(아이 답 요소 활용률 측정).
- **theme 관통**: `themePalette.ts`(hint-theme-v2에서 신설) 재사용 — 페이지별 theme 소재 앵커.
- (pageWriter:61 `void pageContexts` 감정검증 주석 해제.)

## 5. 필요 프롬프트 quick-win (프롬프트만 5) — Phase A 후보
#2 Act1 goal 명시 · #6 per-beat theme · #12 p18-20 lesson=행동 · #13 종결형 다양성 예시+금지 · #14 감각 2개+ 구체예시. (writingRulesBlock/structureBlock/missionBlock/summary.ts)

## 6. 권장 접근
1. **깊은 리서치(병렬 3)**: 그림책 아크·페이지역할·페이싱 / 아이입력=뼈대(편집자 모델) / 테마관통·복선·감정선.
2. **brainstorm→spec**: outline 스키마 확장 + 검증 5 + 아이입력강제 + themePalette 재사용 + 프롬프트. design-reviewer(⚠️ PageOutline 변경 = storyAnalyzer→outlineComposer→pageWriter→generate-story-pages 관통, one-way door·큰 blast radius).
3. **plan→단계 구현**(flag 뒤): Phase A 프롬프트 quick-win(즉시) → Phase B 구조. 각 실측.
4. **book-gen 프로브**: 별이/가족 Q&A로 재생성 → 현재본 대조.

## 근거
Explore 감사 2갈래(2026-07-02): flow·데이터 맵 + 18문제 근본. 파일:라인은 위 인용. 실측 예시=사용자 제공 별이/가족 20p.
