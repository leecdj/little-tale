---
adr: 0002
status: accepted
date: 2026-07-05
topic: dialogue
supersedes: 0001
superseded-by:
---

# ADR-0002: companion 대화를 선택-기반 Pixar 게임으로 — 자유입력 제거, 팔레트-최소 + 비트 구조

## Context

커밋 B(ADR-0001, 단일 structured 콜)를 머지·배포·라이브테스트한 결과, **자유입력이 남아 있는 한 근본 한계가 반복**됨:

1. **실측(코코/민준·별이/민준):** 아이 자유입력("가기 싫어")이 레일로드·부정무시·3회 반복·뜬금없는 끝을 유발. 커밋 B.1/B.2(프롬프트-only honor-override + anti-repetition + last-turn)로 완화했으나, 별이/민준 재테스트서 자유입력 한계 잔존(메타-레일로드).
2. **4-6세 발달:** 자유입력을 거의 못/안 씀(ADR-0001 근거). 실제 입력은 대부분 **부정·이탈** → 흐름을 깨는 소스.
3. **아크 부재:** companionQuestion에 기승전결(phase/climax) 배선이 없어 마무리가 갑작스러움(grep 확인).
4. **힌트 부실:** 힌트가 별도 콜(story-hints)이라 질문 맥락을 놓쳐 자주 미스매치/빈약.

3회 실측 실패 + product-strategist + design-reviewer로 수렴한 진단: **자유입력 자체가 4-6세 companion의 천장.** "아이가 발명"은 힌트 2택 UI 구조상 실현 불가(자유입력 채택=v2 STT). 프롬프트를 더 만지면 네 번째 공식화.

## Decision

companion(Sprout) 대화를 **선택-only 게임**으로 재설계한다. 4층 분리:

- **① 구조층(결정론):** Pixar Story Spine **비트 스케줄**이 아크를 보장(도입→일상→계기→조력자→위기→상승→위기→절정→해소→마무리). "발생"(만남·위기·절정·마무리)은 구조가 강제.
- **② 데이터층(고정 팔레트 2 + 힌트 2):** `backgrounds`(순간이동 방지) + `challengeSets`(위기·해결·소품 커플링, 안전·인과 위기) = **AI가 혼자 망치는 것만** 앵커. `goals`·`helpers`는 **한 줄 힌트**(팔레트 아님 — 경직·저작 최소, LLM이 변주).
- **③ 상태층(파생·멱등):** `deriveGameState(previousAnswers)` → 선택된 goal·helper·배경·지나온 위기. 저장 0(순수 함수). deriveCompanionState(제거됨)와 달리 stale 키워드가 아니라 **구조적 선택**을 추적 → 이롭다.
- **④ 생성층(LLM):** 단일 structured 콜이 `{ say: string[], choices }`를 함께 저작. 힌트=choices, 같은 콜=100% 싱크(#6 소멸), 팔레트 grounded=항상 관련.

**입력·선택:** 자유입력 완전 제거(입력창 삭제). 아이는 **버튼만** — Sprout 2 / Strong 3(후속).

**UI:** choices를 채팅에 **인라인 카드**로 노출(클릭-노출 X). `say[]`를 **문장별 버블로 순차 reveal**(버블별 TTS 병렬 prefetch + onended 체이닝, 실패시 타이머 폴백), **마지막 버블 후 choices pop**.

**불변식:** flag-gated(`COMPANION_CHAT`)·Sprout-first·OFF/Strong byte-동일·gpt-4o 유지(캐싱, 절대룰 #2)·JSON 스키마는 static base.

## Consequences

**쉬워지는 것 (구조가 원천 차단):**
- 레일로드·부정무시·반복·평평한 아크·힌트 부실 = 자유입력·별도힌트콜 제거로 소멸.
- **book-gen 무변경:** 이미 버튼 라벨을 답으로 소비 중(`StoryStudio.tsx:1139·80` → `buildStoryQuestionPairsForApi`). 커밋 C는 그 경로를 100%로 만들 뿐, 새 입력 형태 아님.
- 힌트 사전구조화 = 팔레트가 담당(대부분 비트 grounded).

**어려워지는 것 / 리스크:**
- **자유입력 공동저자 포기**(의식적; 미리보기에 아이 선택 노출로 증거 보존 — 전환 로드맵 A②).
- `say: string` → `say: string[]` 스키마 변경 → book-gen `question` 필드는 join 어댑터 1줄.
- 버튼 라벨 이모지가 book-gen 노이즈 → payload는 이모지 없는 순수 텍스트(display만 이모지).
- **TTS 콜 2-3×/책**(버블별) → `TTS_Q_STORY_MAX=40` 상향 필요(env, 사소) + 질문 캐시가 반복 흡수.
- Strong 3선택 = `hintsList:[string,string]` 튜플 확장(후속 spec, Sprout-first 무영향).

**못 고치는 것 (정직한 천장):**
- "아이가 발명"은 선택 UI 구조상 불가(v2 STT 영역). v1 목표 = **몰입형 게임 진행 + 실감나는 선택결과**, 발명 아님.
- challengeSet 4개/테마 → 재플레이 반복감(런칭 OK, 나중 확장).

## 검증 게이트

1. **R1(선결):** 선택-only 답 1세트로 **책 1권 end-to-end** → `outlineValidation`(mustInclude coverage ≥ 0.6) + `book-gen-judge` 통과. 여기서 "선택→책" seam이 증명되면 나머지는 저위험 기계 작업.
2. **런타임:** `dialogue-immersion-judge` N≥3 → ~5+ 못 넘으면 프레이밍 재검토(이 ADR supersede).

## Alternatives

- **커밋 B.1/B.2(프롬프트-only honor/anti-repeat/variety)** — 기각. 별이/민준 실측서 자유입력 한계 잔존. `feat/companion-honor-variety` **supersede**(미머지 폐기 후보).
- **자유입력 유지 + 프롬프트 개선** — 기각(3회 실측 실패, 천장 확인).
- **팔레트 4종 전부 고정(목표·조력자·위기·배경)** — 기각. 경직·결정트리化·저작·반복. 팔레트는 AI 약점 2개(배경·위기)만, 나머지는 힌트+LLM.

supersedes ADR-0001.
