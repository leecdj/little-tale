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

## 4. §1 factPack 확장 (`storyAnalyzer.ts` + `summary.ts`)
아이 답을 **Story Spine 슬롯으로 역할 태깅**(현 flat 리스트 → 구조):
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
- storyAnalyzer LLM 프롬프트가 아이 답에서 위 슬롯을 채움(어떤 답이 goal/conflict/payoff인지 배정). 실패 시 폴백(기존 mustInclude/conflictSeed 유지 = degraded, flag OFF와 동일).
- **아이 원어 보존**: 슬롯·childElements에 아이 명사·아이디어 원본 최소 1회 보존(동의어 바꿔치기 차단 = 소유감).

## 5. §2 PageOutline 스키마 확장 (`pipelineTypes.ts`)
각 페이지가 뼈대·역할·인과·테마를 담게(신규 필드, **optional로 추가** → flag OFF·기존 책 안전):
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
- **기존 5막/phase A-F 매핑**(경쟁 X, 연결): Story Spine·pageRole을 기존 `arc5`·`CHAT_PHASE_INFO`(A-F)에 대응시켜 정합(spec 구현 시 매핑표 확정 — 예: Setup=A/B, Inciting=B/C, Conflict·Attempts=C/D, Climax=D, Payoff·Coda=E/F).
- `pageRole`을 위 구조에 맞춰 결정론 배정 + LLM outline 값 보정.

## 7. §4 검증 + repair (`pageWriter.ts` + 신규 `postProcessors/`)
신규 순수 검증함수(node:test):
- `validateCausality` — causalLink 신호어(그래서/때문에/그러자) 존재 + "직전 페이지 없어도 같을 장면" 나열 감점.
- `validateForeshadowing` — 각 foreshadowing.hint가 payoffPage 이후 회수되나.
- `validatePageRole` — pageRole 분포가 아크(클라이맥스 p15±1 등)와 맞나.
- `validateThematicCoherence` — thematicElement 존재 + themePalette 소재 정합(드리프트 0).
- `measureDetailUtilization` — childElements 중 페이지에 등장한 %(임계 미달 시 repair).
- `endingDiversityChecker` — 최대 연속 동일 종결어미 run·종류 수(문체 반복 #13).
- `emotionContinuityChecker` — 인접 페이지 감정 급변 flag(감정선 #8). **`pageWriter:61 void pageContexts` 해제**로 연결.
- **repair 게이트**: 위 검증 실패 페이지 + 기존(점수<60·register·copyPaste·commitment)를 배치 repair. mergeByScore(점수 오른 경우만 교체).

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
- **신규 flag `STORY_GEN_V2`** (`featureFlags.ts`에 `isStoryGenV2Enabled`): OFF=현 파이프라인 **byte-동일**(신규 필드 optional·미채움, 신규 검증·프롬프트 미적용). ON=신규. **유료 콘텐츠라 안전 롤아웃 필수.** Phase A/B 전부 flag 뒤.
- **양 레벨**(새싹/튼튼) · `generate-story-pages`+`chat-summary-titles` **양쪽 배포**(절대룰#3).
- gpt-4o 캐싱(절대룰#2): 프롬프트 추가는 tool 호출 구조라 별개지만, 정적/동적 경계 확인.
- **nextPageHook 규약 통일**: 짝수(spread) vs 홀수(넘김) 충돌 → 디지털 플립북(단일 페이지) 기준 **넘김 직전**으로 통일(spec 구현 시 확정).
- 스키마 변경 관통(storyAnalyzer→summary→outlineComposer→commitment→generate-story-pages) = **design-reviewer 필수**(one-way door·큰 blast radius).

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

## 13. 리스크 / design-reviewer 대상
- **PageOutline/factPack 스키마 변경 = 파이프라인 관통** — storyAnalyzer·summary·outlineComposer·commitmentRegistry·generate-story-pages·pipelineTypes 동시. one-way door(단 optional 필드+flag라 롤백 저렴). blast radius 검토.
- **검증 비용/지연** — 신규 검증 다수 + repair 추가 콜(유료 경로 지연). 실패 시에만 repair.
- **정서 품질(의미 천장)** — show-don't-tell을 엄격히 지켜도 "감동적인가/상상 여지 있나"는 순수함수로 못 잡음 → full-book LLM-judge(파킹) 몫. 이 재설계는 *구조·인과·활용·문체*까지, 정서 천장은 후속.
- **storyAnalyzer 슬롯 배정 실패** — 폴백(degraded) 안전망.
- **Phase A ↔ Phase B 프롬프트 정합** — A가 문체, B가 구조라 충돌 적으나 확인.
