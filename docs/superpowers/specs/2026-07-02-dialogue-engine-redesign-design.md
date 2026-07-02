# 대화 엔진 재설계 (StoryMemory 입력 강화) — 설계 스펙 v2

**작성일:** 2026-07-02 (v2 — design-reviewer 발견 + 3갈래 리서치 반영 대개정)
**브랜치:** `feat/dialogue-engine` (main 위)
**근거:**
- 감사: [`../research/2026-07-02-dialogue-engine-audit.md`](../research/2026-07-02-dialogue-engine-audit.md)
- 리서치 ① 발달: [`../research/2026-07-02-developmental-question-design.md`](../research/2026-07-02-developmental-question-design.md)
- 리서치 ② 서사인과: [`../research/2026-07-02-narrative-causality-design.md`](../research/2026-07-02-narrative-causality-design.md)
- 리서치 ③ 기존접근: [`../research/2026-07-02-existing-approach-synthesis.md`](../research/2026-07-02-existing-approach-synthesis.md)
- design-reviewer 검토(1차, 이 v2가 대응)

**우선순위:** 제품 critical path(대화 몰입) · ⚠️ **결제 전 무료구간 = 전환 직결** → 안전(flag+A/B) 최우선.

---

## 0. v1 → v2 무엇이 바뀌었나 (design-reviewer 대응)
v1은 **(c) story-questions를 plain-text → `json_object`로 전환**해 LLM이 엔티티를 같은 콜에서 뱉게 하려 했다. design-reviewer가 5개 [심각] 사실오류를 잡음:
1. narrative는 별도 필드가 아니고 blob이며 **책엔 안 들어감**(책=아이 답변만) → narrative 엔티티 추출은 무의미.
2. json 전환이 `validateGeneratedStoryQuestion`(따옴표 0개 룰 등)을 파괴 → 매 질문 retry storm.
3. 폴백 "content를 question으로"가 신규 계약에선 **깨진 JSON을 아이 화면에 노출**.
4. "M1 merge 재사용"은 프로덕션 미배선 죽은코드 → 실제로는 전면 신규 배선.
5. persistence/resume/schema(`.strip()`) 미포함 → 조용한 no-op·이어하기 상태 증발.

**v2는 출력 포맷을 안 바꾼다.** 문제 2·3·4·5는 프롬프트에 **컨텍스트가 없어서**지 출력 구조 때문이 아니다. 우리가 **이미 가진 데이터**(previousAnswers = 아이 답변 원문; 결정론 intent 로테이션)로 **입력만 강화**하면 5개 위험이 전부 사라진다. 코드 확인(2026-07-02):
- 양쪽 edge가 이미 `previousAnswers`{question,answer} 전체를 받음(`validateRequestBody.ts:16`, story-questions·story-hints 사용).
- 양쪽이 이미 `buildDeterministicStoryMemory`를 호출(주입점 존재) — 필드만 채우면 됨.
- `extractKeywordsFromAnswer`(`storyQuestionValidation.ts:36`)가 edge 호출 가능.
- intent 로테이션은 순수함수(`PHASE_INTENT_BY_THEME[theme][level][phase][(qN-1)%len]`) → 양쪽이 클라 relay 없이 결정론 재계산.

## 1. 목표
질문·힌트가 **같은 결정론 이야기 상태(StoryMemory)를 읽어** 감사 7문제(특히 2·3·4·5)를 구조적으로 해소. 핵심 = **edge가 previousAnswers로 StoryMemory 의미 레이어(아이 도입 요소·coveredIntents)를 서버측에서 매 콜 결정론 빌드해 양쪽 프롬프트 동적부에 주입** + 나이별 회상·서사 인과 프롬프트 규칙.

## 2. 범위
**P0(이 스펙)**:
- StoryMemory 의미필드를 previousAnswers로 채움(요소 목록 + coveredIntents) + 양쪽 주입.
- 나이별 회상 스펙트럼(§7) + 서사 인과 규칙(§8) 프롬프트.
- 문제 #6 즉시 수정(CROWD Phase E/F 메타회고 제거, §9).
- feature flag + A/B 하네스(신설) + 양 레벨(Sprout/Strong).

**후속 spec(P0 밖, 여기서 안 함)**:
- P1 `validateGeneratedStoryQuestion` **구조 검증**(도입어 반복=문제1, 인과 신호어≥1, Phase F 새 고유명 0) — 리서치 ②·③가 "문제 1·5는 검증 트랙 필요"라 지적.
- P3 난이도 곡선 **검증**(P0는 프롬프트 가이드까지만).
- **구조화 엔티티 타입 태깅**(장소/사물/인물 분류) — P0는 flat 요소목록. A/B로 부족 판명 시 경량 결정론 태깅 추가(BACKLOG "구조화 엔티티 태깅").
- **openCommitments 구조 추적**(체호프의 총 라이브 registry) — P0는 프롬프트 규칙(§8-5)으로 씨앗-회수 유도, 구조 추적은 미룸. 책생성 후 `commitmentRegistry` 안전망 유지.

## 3. 근본원인 (감사 + 리서치)
- `_shared/storyMemory.ts:62-65`가 `locations/sideCharacters/objects/openCommitments`를 **하드코딩 `[]`**, coveredIntents는 story-questions에서 **의도적 미전달**(`:137` 주석). render(`:73-85`)는 채워지면 출력하도록 이미 준비됨 → **채우고 배선하면 됨**(리서치 ③ 코드확인).
- story-questions는 직전 답만 능동 사용(`:115`), 힌트는 현재 질문의 마지막 문장만 분리 → **둘이 상태 공유 X**(문제 2·3).
- 리서치 ② : 점프(문제 5)의 근본은 매 턴 "and then" — 현재 프롬프트가 아이 답 키워드를 *삽입만* 시킴(삽입 ≠ 인과).
- 리서치 ① : 메타회고 질문(문제 6)은 나이 아닌 **서사 정지**가 문제(이야기 밖으로 나가 요약·평가; narrative-primitive 응답 90% vs 일반 정교화 37%).

## 4. 아키텍처 — 입력 강화, edge 서버측 결정론 재구성 (출력 무변경)
```
매 질문/힌트 콜 (기존 흐름 + 채움):
  edge가 받은 previousAnswers[{question, answer}]  ← 이미 받음
    │
    ├─ extractKeywordsFromAnswer(각 answer) → 아이 도입 요소 flat 목록
    ├─ computeRotatedIntent(theme, level, phase(qN), qN) for 과거 qN → coveredIntents
    │
    ▼
  buildDeterministicStoryMemory({ previousAnswers, theme, level, currentQuestionNumber })
    → StoryMemory{ childElements[], coveredIntents[], ... }   ← []에서 실제값으로
    │
    ▼
  renderStoryMemoryForPrompt(memory)  ← 이미 존재, 렌더 포맷 보강
    │
    ▼
  질문/힌트 프롬프트 **동적(user) 파트**에 주입  ← 정적 base 무수정 = gpt-4o 캐싱 보존
```
**핵심 성질:**
- **stateless 재구성**: 매 콜 previousAnswers에서 다시 빌드 → 클라 상태·payload·schema·persistence **전부 불필요**. 이어하기(resume)는 previousAnswers가 messages에서 복원되므로 **자동 resume-safe**.
- **출력 포맷 무변경**: story-questions는 계속 plain-text 반환. `validateGeneratedStoryQuestion`·CROWD·창작가이드·폴백 전부 그대로 유효.
- **(A) 채택, (B) 클라 누적 기각**: 리서치 ③은 클라 M1 merge 배선(B)을 제안했으나, edge가 previousAnswers를 이미 다 받으므로 **서버측 재구성(A)이 blast radius를 0으로** 만든다(persistence/schema/resume/죽은코드 전부 회피). 재추출 비용은 ≤15개 짧은 답변 문자열 연산 = 무시 가능.

## 5. StoryMemory 변경 (`_shared/storyMemory.ts`)
- `buildDeterministicStoryMemory` 시그니처에 `previousAnswers`·`storyTheme`·`storyLevel`·`currentQuestionNumber` 인자 추가. `:62-65`의 하드코딩 `[]` 제거.
  - `childElements`: `previousAnswers`의 각 answer에 `extractKeywordsFromAnswer` 적용 → 중복 제거한 flat 목록(= "아이가 말한 것들"). **타입 미분류**(장소/사물/인물 구분은 후속).
  - `coveredIntents`: 과거 각 질문번호에 대해 `computeRotatedIntent`(§6) → 이미 소진한 intent 목록.
- **컴팩트 렌더(15Q 대비)**: 요소 목록이 커지면 렌더 캡 — **최근 N개 우선**(콜백은 최근 요소가 자연스러움, 리서치 ①의 cue-first). 프롬프트 비대 방지.
- `renderStoryMemoryForPrompt` 포맷 보강: "지금까지 아이가 만든 것들: [최근 요소]" + "이미 다룬 방향: [coveredIntents]"를 프롬프트가 회상·다양성에 쓰게. (기존 render 골격 유지, 표현만.)
- 순수 로직 → node:test(요소 추출·중복제거·캡·coveredIntents 계산·render).

## 6. coveredIntents 결정론 양측 계산 (`questions.ts`)
- 현재 인라인인 intent 로테이션(`PHASE_INTENT_BY_THEME[theme][level][phase][(qN-1)%len]`, `:275-292`)을 **순수함수 `computeRotatedIntent(theme, level, phase, questionNumber)`로 export 추출**.
- 기존 호출부(질문 생성)를 이 함수로 교체(동작 byte-동일 확인).
- `buildDeterministicStoryMemory`가 과거 qN들에 대해 이 함수를 호출해 coveredIntents 산출. **클라 relay 불필요**(순환 의존 제거 — design-reviewer 경고 대응).
- phase(qN)는 기존 `getChatPhase(qN, level)` 사용.

## 7. 나이별 회상 스펙트럼 (핵심 — 프롬프트, 리서치 ① 근거)
> 사용자 문제제기 2건 반영: "4-6세도 회상해야 몰입 아니냐"(맞다, 형태가 다름) / "가벼운 성찰이 정말 필요한가"(아니다, 삭제).

| | 회상/콜백 | 추가 깊이 | 금지 |
|---|---|---|---|
| **4-6 (Sprout, 10Q)** | **cue-first 1개**: 화자가 앞 요소를 서술로 먼저 재등장시킨 뒤 "그 ○○는 이제 어떻게 될까?" (무-단서 회상 X — 근거 PMC 6697614: 나이차는 free recall에서만, cued에선 사라짐) | 단순 인과 선택("어디로/무엇을") | 무-단서 회상·다중 요소 동시·**"왜?"**(4-6엔 시험당하는 느낌, 인과는 화자가 서술로 잇는다) |
| **6-8 (Strong, 15Q)** | open recall + **아크 콜백**(여러 요소 연결) | **이야기 안 의미있는 선택/결과**(도덕·감정 복잡성)를 **행동으로** — "친구가 미안하다 했을 때 ○○는 어떻게 했을까?" · "만약 ~라면?"(캐릭터 기준 "왜/어떻게") | — |
| **공통(전 연령)** | — | — | ❌ **메타회고**("가장 ~했던 순간?"·"어떤 기분이었어?"·"뭘 배웠어?") = 이야기 밖 평가, 서사 정지. 저자를 평가자로 강등(리서치 ②) |

- **"성찰" 삭제**: v1의 "6-8 가벼운 성찰"은 제품 원칙(감정은 본편에서만·Phase F 액션중심)과 모순 + 서사 정지. 6-8의 차이는 **성찰이 아니라 이야기 안의 더 깊은 인과·도덕 선택**(구체적조작기가 감당). 이건 이야기를 **앞으로 민다**.
- **cue-first 형태**: 4-6도 회상하되, 아이에게 "기억해봐"가 아니라 **화자가 요소를 다시 무대에 올리고** 그 다음을 아이가 잇게. 이게 나이에 맞는 회상.
- 기존 "sprout 과거 **전체** 참조 금지"의 "전체"만 유지, cue-first 1개 콜백은 허용으로 정정.

## 8. 서사 인과 규칙 (프롬프트, 리서치 ② 근거)
1. **인과 링크(문제 4·5)**: 이번 장면 = 아이 답의 *결과*. "그래서/~하니까/그러자" 등 **인과 신호어로 답과 장면을 잇는다**. 금지: 인과 신호어 0개, 아이 답이 소품처럼 스쳐만 감. 자기점검: "직전 답이 없어도 똑같을 장면이면 실패"(and-then이 아니라 because-of-that, Pixar Story Spine).
2. **장소 연속성(문제 5)**: 순간이동 금지. 기본은 **현재 장소에서 전개**, 전환은 *현재 장소에서 출발하는 이동*(문/다리/길)으로만. `childElements`의 장소성 요소를 "지금 있는 곳/지나온 곳"으로 프롬프트에 제시.
3. **아이 주도 전환 균형**: 아이 의도=목적지, 프롬프트=거기까지의 다리. 막지 말고 경로로 인과 유지(공동저자 원칙).
4. **공동저자 전환**: 질문은 아이에게 **인과의 다음 마디를 발명하게**(고르기 X 발명 O). 되살림 = agency 신호("yes, and" 확장).
5. **체호프의 총(프롬프트 유도, 구조추적 X)**: Phase A~C = 씨앗 심기, D = **앞서 나온 요소로 문제 해결 유도**, E-F = 열린 것 닫고 새 사건 0. 구조 registry는 안 만들고 프롬프트로 유도(책생성 후 `commitmentRegistry`는 안전망 유지).
6. **Story Spine 인과 방향성**: Phase별 "이 질문이 다음 Phase의 *원인*을 만든다" 1줄 셋업 지시(10·15문항 분배는 리서치 ② §Story Spine 표).

## 9. 문제 #6 즉시 수정 (CROWD Phase E/F 메타회고 제거)
- `getCrowdSlotInstruction`(`questions.ts:~1131`) Phase E가 "가장 두근거렸던 순간 회상"을 요청 → **메타회고 위반**(§7 공통 금지). Phase E/F CROWD 슬롯을 **행동/장면 중심**으로 교체(감정 회상 문구 제거).
- 이는 §7(회상 스펙트럼)의 "메타회고 전 연령 금지"와 정합. Sprout/Strong 양쪽 E/F 동기화(절대룰 #5 — 리서치 ①이 지적한 "E는 Recall 권장 ↔ F는 회상 금지" 내부 모순도 이때 정리).

## 10. 안전 (전환 무료구간 → 최우선)
- **feature flag**(`DIALOGUE_ENRICHMENT`): OFF = `buildDeterministicStoryMemory`가 기존처럼 빈 필드(현 동작) + 신규 프롬프트 가이드 미주입. ON = 채움 + 주입. **즉시 롤백**. flag는 edge 내부만 감쌈(클라·persistence·schema 무관 → 롤백 비용 0, design-reviewer 열린질문 #2 해소).
- **A/B 하네스(신설)**: `measure_themes.py`류 실물 없음(리서치 ③ 확인) → **신설**. 기존 vs 신규(flag)를 **6테마 × 2레벨** curl로 돌려 7문제 지표(반복·질문힌트정합·답활용·인과 신호어·메타회고 0) 측정.
- **gpt-4o 캐싱(절대룰 #2)**: 주입·가이드 **전부 동적(user role)**. `buildStaticQuestionSystemBase`·`buildStaticHintsSystemBase` **무수정** → 캐시 prefix 무변경. (v1의 "JSON 지시 정적부 고정" 모순 폐기 — 애초에 JSON 안 함.)
- **출력/검증/폴백 무변경**: plain-text 유지 → `validateGeneratedStoryQuestion` 그대로, retry storm·깨진JSON 노출 위험 없음.
- **절대룰 #5**: Sprout·Strong **양쪽** 구현·A/B.
- **절대룰 #3**: story-questions·story-hints **둘 다 배포**.
- 단계 배포: flag OFF 배포(무해 확인) → 내부 A/B → 만족 시 ON.

## 11. 테스트
- 순수 로직 node:test: `buildDeterministicStoryMemory`(요소 추출·중복제거·최근N캡·coveredIntents·render), `computeRotatedIntent`(기존 인라인과 동일 결과).
- flag OFF = 기존 동작 유닛(빈 필드·프롬프트 무주입).
- edge A/B(양 레벨) = 게이트. `npm run typecheck`(=tsconfig.app.json) + `npm test` 그린.

## 12. 완료 정의
- StoryMemory 의미필드(childElements·coveredIntents) previousAnswers로 실채움 + 질문·힌트 양쪽 주입, **출력 포맷·persistence·schema 무변경**.
- 나이별 회상 스펙트럼(cue-first 4-6 / 아크·인스토리깊이 6-8 / 메타회고 전연령 금지) + 서사 인과 규칙 프롬프트 반영, 양 레벨.
- 문제 #6(CROWD E/F 메타회고) 제거, E/F 내부 모순 정리.
- flag + A/B로 기존 대비 개선 실측(문제 2·3·4·5·6), 양 레벨.
- 캐싱 무영향·폴백 안전(plain-text 유지)·롤백 0비용.
- design-reviewer(재검토) + reviewer + A/B 통과.

## 13. design-reviewer 1차 발견 대응표
| 발견 | v2 대응 |
|---|---|
| [심각1] narrative 부산물 아님·책엔 answer만 | json 폐기. **엔티티 출처를 아이 answer로**(previousAnswers, extractKeywordsFromAnswer) — 확정 요소 + 책 입력과 동일 출처 |
| [심각2] json이 validateGeneratedStoryQuestion 파괴 | **출력 무변경** → 검증 그대로 유효, retry storm 없음 |
| [심각3] 폴백이 깨진 JSON 노출 | **json 안 함** → 폴백 위험 소멸 |
| [심각4] M1 merge 죽은코드 재사용 | **클라 누적(B) 기각, 서버측 재구성(A)** → 클라 배선 불필요 |
| [심각5] persistence/resume/schema 미포함 | **stateless 재구성** → persistence·schema 변경 0, previousAnswers 복원으로 자동 resume-safe |
| [경고] 캐싱 정적부 모순 | 주입 전부 동적부, 정적 base 무수정 |
| [경고] coveredIntents 순환의존 | 양측 **결정론 재계산**(computeRotatedIntent), relay 없음 |
| [경고] E/F 회상 내부모순 | §9에서 E/F 동기화 정리 |
