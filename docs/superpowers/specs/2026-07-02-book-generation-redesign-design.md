# 동화책 20페이지 생성 재설계 — 설계 스펙

**작성일:** 2026-07-02
**브랜치:** `feat/book-gen-overhaul` (main 위)
**근거:**
- 감사: [`../research/2026-07-02-book-generation-audit.md`](../research/2026-07-02-book-generation-audit.md)
- 리서치: `2026-07-02-picturebook-narrative-craft.md`(서사·페이지역할·아크) · `2026-07-02-child-input-backbone.md`(아이입력=뼈대) · `2026-07-02-prose-emotion-craft.md`(문체·감정선)

**우선순위:** 제품 핵심 output(동화책 품질) · ⚠️ **결제 후 유료 콘텐츠** → 안전 롤아웃(flag+프로브) 필수.

---

## 0. 북극성
> 질문+답(아이가 만든 재료)으로 **시중 동화책을 이기는 20페이지 책** — 부모·아이가 "**우리 아이가 이 이야기를 만들었다**"고 느낀다. AI는 빈칸 작가가 아니라 **아이 재료를 잇는 편집자**.

검증: 별이/가족 Q&A로 재생성 → 현재본(이벤트 나열) 대비 아크·인과·테마관통·아이요소 활용·문체 개선 실측.

## 1. 근본원인 (감사 요약)
파이프라인 뼈대(analyze→outline→write→validate→repair)·데이터(goal·conflictSeed·mustInclude·abilityArc·theme)는 있으나: (a) **outline 스키마가 beat+막에서 멈춰** 아크/인과/역할/복선/테마 미인코딩·미검증, (b) 검증/repair가 mustInclude존재+conflictSeed토큰+산문품질만 강제(아크/테마/인과/역할 검증 0), (c) theme 미관통 + 아이데이터 ~30% 활용. 사용자 18문제 중 프롬프트만 5 / 구조·데이터 ~12.

## 2. 범위
**P0 (이 스펙, flag `STORY_GEN_V2` 뒤, 2페이즈 구현)**:
- **Phase A (프롬프트 quick-win)**: 문체 다양성·감각 depth·목표 Act1·테마 per-beat·결말=행동. (스키마 무관, 즉시 배포)
- **Phase B (구조)**: factPack Story-Spine 슬롯 + PageOutline 스키마 확장 + 아크 배치 + 검증함수 신설 + 활용률/감정선 + themePalette 관통.
**제외(파킹)**: full-book LLM-judge(의미 천장·만족도 평가) — 순수함수로 못 잡는 "상상 여지·감동"은 후속. 이미지 파이프라인 변경 없음.

## 3. 아키텍처 — 아이 답=뼈대, 스키마가 아크·인과·테마 인코딩
```
아이 Q&A (10/15)
  ↓ storyAnalyzer (+ Story Spine 역할 태깅, personality, childElements registry)
  ↓ chat-summary-titles LLM → factPack(storySpine 슬롯) + outline20(신규 필드) + storyBible
  ↓ outlineComposer (아크 배치: 3막·클라이맥스 p15·darkest p12·Rule of Three·circle-back)
  ↓ validateOutline20 (+ 신규 검증: pageRole 분포·causalLink·foreshadowing·thematic·utilization)
  ↓ generate-story-pages (storybook 프롬프트가 신규 필드 준수)
  ↓ validatePages (기존 5 + 신규: causality·flow·foreshadowing·pageRole·thematic·endingDiversity·emotionContinuity)
  ↓ ②-repair (신규 검증 실패도 repair 게이트 합류)
  → 20p
```

## 4. §1 factPack 확장 (`summary.ts` create_enhanced_summary + `storyAnalyzer.ts`)
⚠️ **storySpine은 `factPack`에 넣는다** (검증: `StoryAnalysis` 산출물은 본편 프롬프트에 미도달 — 로깅만, 프론트는 factPack/outline20/storyBible만 읽음). 역할분담: **storyAnalyzer(선행 분석콜)=raw 재료 추출 → create_enhanced_summary(메인콜)=Story Spine 슬롯 배정** (goal/conflict/climax가 outline 배치와 같은 LLM 판단서 나와야 정합 — p14/p15 분열 재발 방지). storySpine을 outline20보다 **먼저** 채우도록 프롬프트 순서 강제(뼈대 먼저).
아이 답을 **Story Spine 슬롯으로 역할 태깅**(현 flat → 구조):
```
factPack += {
  storySpine: {
    goal: string,              // 주인공이 원하는 것 (Act1 선언, want)
    setup: string,             // 일상·배경
    incitingIncident: string,  // p3-4 사건 촉발
    conflict: string,          // 극복할 것 (want↔need)
    attempts: string[],        // Rule of Three (튼튼3/새싹2)
    climax: string,            // p15±1, 주인공이 직접 해결
    payoff: string,            // goal 회수 (need 승)
    coda: string,              // 여운·circle-back
  },
  protagonistPersonality: string,   // 성격(현 누락) → 페이지마다 행동으로 드러냄
  childElements: string[],          // mustInclude 5개 → 전체 아이 요소(활용률 registry)
}
```
- **tool schema flag 분기 (급소)**: `create_enhanced_summary` schema는 `additionalProperties:false`(summary.ts:442)라 필드 추가 없이는 LLM이 못 뱉음. 그런데 상시 추가하면 OFF에서도 스키마가 바뀜 → **byte-동일 위해 tool schema/시스템 프롬프트를 flag 분기**(`isStoryGenV2Enabled ? v2Schema : 현재`). `getSummaryToolDefinition`·`buildSummarySystemPrompt` + `create_storybook`(toolDefinition.ts:75)·`buildStorybookSystemPrompt`에 flag 인자 관통. "optional 필드 추가"만으론 OFF byte-동일 불가.
- 실패 시 폴백(기존 mustInclude/conflictSeed = degraded, flag OFF 경로와 동일).
- **아이 원어 보존**: 슬롯·childElements에 아이 명사·아이디어 원본 최소 1회 보존(동의어 바꿔치기 차단 = 소유감).

## 5. §2 PageOutline 스키마 확장 (`_shared/types.ts` + 클라 `src/lib/bookTypes.ts`)
⚠️ **정정: `PageOutline`/`FactPack`은 `_shared/types.ts`(:221,:188)에 정의**(pipelineTypes.ts엔 PageContext·StoryAnalysis만). **클라 미러 `src/lib/bookTypes.ts`(:263,289)도 동시 수정**(factPack이 프론트→generate-story-pages 재전송, 안 바꾸면 필드 유실). 신규 필드 **optional** + tool schema flag 분기(§4)로 OFF 안전:
```
PageOutline += {
  pageRole: 'exposition'|'inciting'|'rising'|'attempt'|'setback'|'darkest'|'climax'|'falling'|'resolution'|'coda',
  causalLink: string,        // "앞 페이지의 결과로" (because-of-that)
  foreshadowing?: { hint: string, payoffPage: number },   // 복선 심기↔회수
  thematicElement: string,   // 이 페이지의 테마 발현 (themePalette 연동)
}
```

## 6. §3 아크 배치 (`outlineComposer.ts`)
**Story Spine이 1차 프레임**(8비트, §4), 3막은 비율 그룹핑일 뿐 — "3막이라 단조" 아님. 세밀도 = Story Spine 8비트 + pageRole 10종 + 고정 앵커.
- **비율**: p1-5 도입 / p6-15 상승·시련 / p16-20 해결 (25/50/25).
- **고정 앵커**: 인사이팅 **p3-4** · 가장 어두운 순간 **p12** · 클라이맥스 **p15±1** · **circle-back** 결말(p19 첫 페이지 되울림, 의미 변화).
- GOAL을 **초반 명시 선언** → 클라이맥스에서 **주인공이 직접** 회수(want↔need). abilityArc(discovery p1-6/practice p7-14/mastery p15-17) 페이지 강제 배치.
- **연령별 아크** (발달 정합):
  - **새싹(4-6)** = **기승전결**(부드러운 전개, 큰 위기 없이 작은 곤란→해결) · attempts 2회 · 갈등 강도 낮음.
  - **튼튼(6-8)** = **풀 아크**(갈등·도덕 성장·need 승) · attempts 3회(Rule of Three, stakes↑).
- ⚠️ **climax 단일상수 lock (급소)**: 현 코드가 클라이맥스를 **p14**(arc5 tension `[10,9,8,7]`@p14, 6테마 constants.ts + summary.ts:216)와 **p15-17**(abilityArc mastery, types.ts:136)로 **3중 분열** — "클라이맥스 없음"의 숨은 원인. **`CLIMAX_PAGE=15` 단일 상수** 신설 → arc5 tension·summary 곡선·emotionToTension·validatePageRole이 **전부 이 상수 참조**(안 그러면 재분열). p15=정론(연구 75% + abilityArc 정합). **Sprout는 climax 검증 p14-16 범위**(절정 음미, craft 근거).
- **매핑표 (구현 전 lock)**: Story Spine 8비트 ↔ pageRole ↔ arc5 act ↔ phase A-F ↔ 앵커페이지 ↔ tensionTarget 를 spec 부록에 표로 확정(예: Setup=A/B/exposition, Inciting=B/C@p3-4, Conflict·Attempts=C/D, Darkest@p12, Climax=D@p15, Payoff·Coda=E/F, circle-back@p19). arc5/CHAT_PHASE와 경쟁 아니라 **정합 매핑**.
- **nextPageHook 홀수 전환**(검증: 단일 플립북=넘김 직전=홀수가 물리적으로 옳음, 현 짝수는 인쇄 spread 논리). `hookGenerator.shouldHaveHook`(짝수→홀수)·pageWriter 감점·enrichOutline20 기본값·프롬프트 문구 — **flag ON 경로에서만 홀수**(OFF=짝수 유지, byte-동일).
- `pageRole`을 위 구조에 결정론 배정(앵커 보장) + LLM outline 값은 *내용*(beat/causalLink 텍스트)만 채움. 충돌 시 **결정론(구조) 승**.

## 7. §4 검증 + repair (`pageWriter.ts` + 신규 `postProcessors/`)
신규 순수 검증함수(node:test). ⚠️ **flag ON인데 필드 미채움(예 causalLink undefined) = pass 아니라 FAIL 처리**(안 그러면 "검증 극장" — 측정만 하고 안 잡음). 프로브로 실채움 확인.
- `validateCausality` — causalLink 신호어 존재 + "직전 페이지 없어도 같을 장면" 나열 감점.
- `validateForeshadowing` — foreshadowing.hint가 payoffPage 이후 회수되나.
- `validatePageRole` — pageRole 분포가 아크(`CLIMAX_PAGE` 등 앵커)와 맞나.
- `validateThematicCoherence` — thematicElement 존재 + themePalette 소재 정합(드리프트 0).
- `measureDetailUtilization` — childElements 중 페이지 등장 %(임계 미달 시 repair).
- `endingDiversityChecker` — 최대 연속 동일 종결어미 run·종류 수(#13).
- `emotionContinuityChecker` — 인접 페이지 감정 급변 flag(#8). **`pageWriter:61 void pageContexts` 해제**로 연결.

**레벨별 검증 세트 (검증: 새싹 발달 정합 + YAGNI)**:
- **새싹(4-6) = 4종**: `validateCausality` + `endingDiversityChecker`/결말행동 + `emotionContinuityChecker` + **`measureDetailUtilization`**(소유감=연령무관 핵심). ❗복선(foreshadowing)·복잡 pageRole(10종)은 **제외**(여러 페이지 지연 setup→payoff는 6-8세 인지 영역, PMC6681044). pageRole은 5-6종(opening/inciting/attempt/climax/resolution/coda)로 완화. (반복/Rule-of-three는 새싹에 오히려 중요 — 유지.)
- **튼튼(6-8) = 전체 7종.**

**commitmentRegistry ↔ storySpine 정합 (thrashing 방지)**: `commitmentRegistry.checkCommitments`의 **conflictResolved 로직(:53-63) 제거** → conflict/climax/payoff 해소는 **storySpine 검증이 단독 권위**(role 기반, crude 토큰매치보다 정확). commitmentRegistry는 **missingEntities(존재검사)만** 유지. ⚠️ 제거 시 `generate-story-pages:217-226` 호출부 동시 수정(commit.conflictResolved 참조 제거 — 안 하면 undefined 진동, 절대룰#2).
- **repair 게이트**: 위 검증 실패 페이지 + 기존(점수<60·register·copyPaste·missingEntities)를 배치 repair. mergeByScore(점수 오른 경우만). **repair 타겟 페이지 상한**(과다 시 30s 초과 fail-open → 유료 품질회귀) — 상한 두고 초과분은 우선순위(앵커>기타).

## 8. §5 프롬프트 (2페이즈)
- **Phase A** (`writingRulesBlock`·`structureBlock`·`summary.ts`, 스키마 무관):
  - 종결어미 다양성(연속 2문장 초과 동일 금지, 3종류+ 섞기) + 문장길이 리듬(짧+긴) + 감각 depth(1소재 2감각×2문장) + before/after 예시.
  - GOAL Act1 명시 · 각 beat 테마 발현 · 결말=주인공 행동(교훈 진술 금지).
- **Phase B** (structural): outline 생성 프롬프트가 storySpine 슬롯·pageRole·causalLink·foreshadowing·thematicElement를 채움 + storybook이 이 필드를 준수(각 페이지 역할·인과·복선·테마).

## 9. §6 테마 관통 + §7 문체·감정 + §8 연령
- **테마 관통**: `themePalette.ts`(hint-theme-v2 신설) 재사용 — 페이지별 thematicElement가 테마 소재에서, want↔need 축. `validateThematicCoherence`로 드리프트 차단.
- **문체·감정**(리서치③): show-don't-tell **엄격 유지 — 전 페이지 telling 금지, 예외 없음**(순수함수로 "earned" 판정 불가 + LLM 남용 위험 → over-tell보다 under-tell). 감동은 **행동·감각으로 보여주는 강한 마지막 장면**으로. "벌었나"의 정서 품질 판정은 파킹한 full-book judge 몫. 명작 벤치마크(달님안녕·구름빵·강아지똥)는 *기법*(문장·리듬·묘사) 참고용.
- **연령**: 새싹(4-6)=단순 인과·짧은 문장·의성어·경험 내 비유·2시도 / 튼튼(6-8)=도덕 성장·긴 시적 문장·은유·3시도.

## 10. 안전
- **신규 flag `STORY_GEN_V2`** (`featureFlags.ts`에 `isStoryGenV2Enabled`): OFF=현 파이프라인 **byte-동일**. ⚠️ **byte-동일 메커니즘 = tool schema/시스템 프롬프트 자체를 flag 분기**(§4) — "optional 필드 추가"만으론 `additionalProperties:false` 때문에 불가. ON=신규(스키마+검증+아크+프롬프트+홀수hook). **유료 콘텐츠라 안전 롤아웃 필수.**
- **양 레벨**(새싹/튼튼, 검증세트 분리) · `generate-story-pages`+`chat-summary-titles` **양쪽 배포**(절대룰#3).
- gpt-4o 캐싱(절대룰#2): 이 경로는 프롬프트가 완전 동적(정적 base 캐싱 없음, story-hints/questions에만) → 캐시 회귀 위험 낮음. **신규 블록은 프롬프트 뒤에 append**(OpenAI auto-prefix 캐시 보존).
- **nextPageHook 홀수 전환**은 flag ON에서만(OFF=짝수, byte-동일). §6 참조.
- **OFF byte-동일 유닛은 tool schema 분기까지 커버**(flag ON/OFF의 schema 문자열 diff).
- 스키마 변경 관통 = design-reviewer 완료(반영됨). blast radius = §13.

## 11. Flow 무결성 검증
- **book-gen 프로브**: 별이/가족 실제 Q&A(사용자 제공)로 flag ON 재생성 → 현재본 대조. 지표: 아크(클라이맥스 존재)·인과(신호어)·테마관통(off-theme 0)·아이요소 활용률·문체(종결형 다양성)·감정선(급변 0).
- **하류 무영향**: 생성된 pages → 이미지 생성(generate-images) 계약 무변경 확인.
- **OFF byte-동일** 유닛(flag OFF 시 현 파이프라인 출력 동일).
- 순수 로직 node:test(신규 검증함수 전부).

## 12. 완료 정의
- 아이 답이 Story Spine 뼈대로 태깅·인코딩 + PageOutline 신규 4필드 채움·검증.
- 아크(3막·클라이맥스·Rule of Three·circle-back)·인과·복선회수·테마관통·활용률·문체다양성·감정선 검증 + repair.
- flag OFF byte-동일·양 레벨·양쪽 배포.
- book-gen 프로브로 별이/가족 재생성이 현재본 대비 명확 개선(실측).
- design-reviewer + reviewer + 프로브 통과.

## 13. Blast radius (스키마 변경 시 동시 수정 — design-reviewer+검증 확인됨)
**스키마·타입** (파일:라인): `_shared/types.ts`(:188 FactPack, :221 PageOutline — **진짜 소스**) · 클라 미러 `src/lib/bookTypes.ts`(:263,289) · `pipelineTypes.ts`(:110 PageContext 신규필드 반영).
**tool schema/프롬프트 flag 분기**: `summary.ts`(getSummaryToolDefinition :442 additionalProperties, buildSummarySystemPrompt) · `storybook/toolDefinition.ts`(:75) · `storybook.ts`(buildStorybookSystemPrompt) · `storybook/outlineBlock.ts`(:22-58 신규필드 렌더 추가) · 호출부 `chat-summary-titles`·`generate-story-pages` index.
**아크 단일상수**: `constants.ts`(:116-406 arc5 6테마 tension) + `summary.ts`(:205,216 곡선) + `outlineComposer.ts`(emotionToTension :72) → **`CLIMAX_PAGE=15` 참조로 통일**(안 하면 재분열, 절대룰#5 6테마×양레벨).
**hook 홀수**: `hookGenerator.ts`(:31) + `pageWriter.ts`(:114) + `outlineComposer.ts`(:243) + summary 프롬프트 — flag ON만.
**commitment 정합**: `commitmentRegistry.ts`(:53-63 conflictResolved 제거) + `generate-story-pages/index.ts`(:217-226 호출부 동시).
**검증 연결**: `pageWriter.ts`(:61 void pageContexts 해제, :179/296 소비처).

## 13.1 잔여 리스크
- **검증 비용/지연** — repair 타겟 상한 + 앵커 우선(유료 30s fail-open 품질회귀 방지).
- **정서 품질(의미 천장)** — 엄격 show-don't-tell도 "감동적인가"는 순수함수로 못 잡음 → full-book LLM-judge(파킹). 이 재설계는 *구조·인과·활용·문체*까지.
- **storySpine 슬롯 배정 실패** — 폴백(degraded=기존 mustInclude/conflictSeed) 안전망.
- **런타임 정합**(LLM이 슬롯 신뢰성 있게 채우나, 실제 repair 지연) — plan으로 판정 불가 → **별이/가족 프로브(flag ON 재생성)로 실측**.
