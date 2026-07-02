# 대화 엔진 재설계 (StoryMemory 의미 레이어) — 설계 스펙

**작성일:** 2026-07-02
**브랜치:** `feat/dialogue-engine` (main 위)
**근거:** [`docs/superpowers/research/2026-07-02-dialogue-engine-audit.md`](../research/2026-07-02-dialogue-engine-audit.md) + `2026-06-28-storystate-design.md`(Path B)
**우선순위:** 제품 critical path(대화 몰입) · ⚠️ **결제 전 무료구간 = 전환 직결** → 안전(flag+A/B) 최우선.

---

## 1. 목표
질문·힌트·이어쓰기가 **같은 구조화 이야기 상태(StoryMemory)를 읽고 갱신**하게 해서 감사의 7문제(특히 2·3·4·5)를 구조적으로 해소. 핵심 = **StoryMemory 의미 레이어(intent·장소·인물·사물·약속)를 채우고 양쪽에 주입.**

## 2. 범위 (P0)
**포함**: coveredIntents 배선 + 엔티티/약속 채움((c) 메커니즘) + story-questions·story-hints 양쪽 주입 + 나이별 회상 스펙트럼 프롬프트 + 약속 회수(인과). feature flag + A/B.
**제외(후속 spec)**: P1 `validateGeneratedStoryQuestion` 구조 검증 · P3 난이도 곡선. (P2 회상-intent는 아래 회상 스펙트럼으로 P0에 흡수.)

## 3. 근본원인 (감사 요약)
StoryMemory(`_shared/storyMemory.ts`)가 `coveredIntents/locations/sideCharacters/objects/openCommitments`를 **전부 빈 배열**로 둠(의미추출 enrichment로 미룸). render(`:80-83`)는 이미 채워지면 출력하도록 준비됨 → **필드를 채우고 배선**하면 됨. story-questions는 **직전 답만** 봄, 힌트는 마지막 문장만 봄 → 둘이 상태 공유 X.

## 4. 아키텍처 — (c) LLM 구조화 출력 (추가 콜 0)
story-questions는 현재 **plain text**(이어쓰기+질문). 이걸 **json_object 출력**으로 전환:
```
{ narrative: string,        // 아이 답을 이은 서사 (기존과 동일 역할)
  question: string,         // 다음 질문
  intent: string,           // 이 질문의 의도 (PHASE_INTENT 중)
  entitiesIntroduced: { locations: string[]; characters: string[]; objects: string[] },
  commitmentsOpened: string[],   // 새로 연 떡밥
  commitmentsResolved: string[]  // 이번에 회수한 약속
}
```
- **추가 LLM 콜 0**: 이어쓰기를 어차피 이 LLM이 씀 → 자기가 쓴 장면의 엔티티·약속을 같은 콜에서 뱉음.
- **누적**: StoryStudio가 턴마다 entities/commitments를 **클라이언트 상태로 누적**(`src/lib/storyMemory.ts` M1 merge 로직 재사용) → 다음 story-questions·story-hints 호출에 payload로 전달.
- **주입**: edge가 받은 누적 상태로 `buildDeterministicStoryMemory`를 채우고 `renderStoryMemoryForPrompt`를 **질문·힌트 동적(user) 프롬프트에 주입**(정적 system base 무수정 = 캐시 보존).
- **coveredIntents**: story-questions가 PHASE_INTENT 로테이션으로 계산 → 상태에 누적 → 힌트도 같은 intent 받음(문제 2·3).

## 5. StoryMemory 변경 (`_shared/storyMemory.ts`, `src/lib/storyMemory.ts`)
- `buildDeterministicStoryMemory`가 누적 `locations/sideCharacters/objects/openCommitments/coveredIntents`를 **인자로 받아** 채움(현재 하드코딩 `[]` 제거).
- **컴팩트 렌더(15Q 대비)**: 누적이 커지면 렌더 캡 — 최근 N개 + **미회수 약속 우선**. 프롬프트 비대 방지.
- 순수 로직 → node:test(누적 merge·회수·캡·render).

## 6. story-questions 변경
- response_format → `json_object`. 프롬프트에 위 스키마 출력 지시(**정적 system base에 넣어 캐시 유지**, 또는 동적부).
- StoryMemory 주입(동적 user). **파싱 폴백**: JSON 파싱 실패 시 content를 question으로 취급 + 빈 엔티티 = **기존 동작**(안전망).
- 기존 검증(`storyQuestionValidation`)·CROWD·창작가이드 보존.

## 7. story-hints 변경
- 같은 누적 StoryMemory(coveredIntents·엔티티) 주입 → 힌트가 **질문과 같은 의도·엔티티**를 봄(문제 2·3). 힌트가 질문 텍스트+상태를 참조해 문법·의미 정합.
- 기존 hintType·콜백가이드와 통합.

## 8. StoryStudio 변경 (`src/pages/StoryStudio.tsx`)
- story-questions 응답의 entities/commitments/intent를 **누적 상태(storyMemory M1)로 merge** + 다음 질문/힌트 호출 payload에 포함. (렌더 표현 무관 — 데이터 배선.)

## 9. 나이별 회상 스펙트럼 (핵심 설계 — 프롬프트)
| | 회상/콜백 | 금지 |
|---|---|---|
| **4-6 (Sprout, 10Q)** | **최근 구체 요소 1개**를 앞으로 잇는 짧은 콜백 (예: "그 바람이 어디로 데려갔을까?") | 전체 소환·여러 요소 동시·비교 |
| **6-8 (Strong, 15Q)** | 여러 요소·**아크 수준 콜백** + 가벼운 성찰 | — |
| **공통** | — | **메타 회고 질문**("가장 ~했던 순간은?") = 이야기 안 밀어냄, 나이 무관 금지 |
- 기존 "sprout 과거 **전체** 참조 금지"의 "전체"만 유지, "최근 1개 콜백"은 허용으로 정정.

## 10. 안전 (전환 무료구간 → 최우선)
- **feature flag** (`DIALOGUE_ENRICHMENT` 등): OFF=기존 plain-text 경로, ON=신규 구조화. **즉시 롤백**.
- **A/B 실측**: 기존 vs 신규를 **6테마 × 2레벨**로 curl 하네스(기존 `measure_themes.py` 패턴) — 7문제 지표(반복·질문힌트정합·답활용·인과) 측정.
- **gpt-4o 캐싱(절대룰 #2)**: 정적 system base 텍스트 무수정(JSON 지시는 정적부에 고정 or 동적부). response_format 전환은 캐시 무효화 X 확인.
- **폴백**: 파싱 실패 → 기존 동작 + 빈 엔티티(무해).
- **절대룰 #5**: Sprout·Strong **양쪽 다** 구현·A/B.
- **절대룰 #3**: story-questions·story-hints **둘 다 배포**.
- 단계 배포: flag OFF 배포 → 내부 A/B → 만족 시 ON.

## 11. 테스트
- 순수 로직 node:test: storyMemory 누적 merge·약속 회수·캡·render(엔티티 채워졌을 때).
- 파싱 폴백 유닛(깨진 JSON → 기존 동작).
- edge A/B(양 레벨) = 게이트. typecheck + `npm test` 그린.

## 12. 완료 정의
- StoryMemory 의미필드 실채움 + 질문·힌트 양쪽 주입 + 엔티티 (c)로 누적.
- 나이별 회상 스펙트럼 프롬프트 반영(메타회고 금지·짧은/아크 콜백).
- flag + A/B로 기존 대비 개선 실측(문제 2·3·4·5), 양 레벨.
- 캐싱 무영향·폴백 안전·롤백 가능.
- design-reviewer(AI 파이프라인 계약 = one-way door) + reviewer + A/B 통과.
