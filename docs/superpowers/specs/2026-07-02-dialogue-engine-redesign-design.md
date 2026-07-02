# 대화 엔진 재설계 (누적 답변 주입 + 대화/서사 품질 규칙) — 설계 스펙 v3

**작성일:** 2026-07-02 (v3 — design-reviewer 2차 재패스 + 사용자 8-16 분석 triage 반영)
**브랜치:** `feat/dialogue-engine` (main 위)
**근거:**
- 감사: [`../research/2026-07-02-dialogue-engine-audit.md`](../research/2026-07-02-dialogue-engine-audit.md)
- 리서치 ① 발달: [`../research/2026-07-02-developmental-question-design.md`](../research/2026-07-02-developmental-question-design.md)
- 리서치 ② 서사인과: [`../research/2026-07-02-narrative-causality-design.md`](../research/2026-07-02-narrative-causality-design.md)
- 리서치 ③ 기존접근: [`../research/2026-07-02-existing-approach-synthesis.md`](../research/2026-07-02-existing-approach-synthesis.md)
- design-reviewer 검토(1차 + 2차 재패스, 이 v3가 대응)

**우선순위:** 제품 critical path(대화 몰입) · ⚠️ **결제 전 무료구간 = 전환 직결** → 안전(flag+A/B) 최우선.

---

## 0. 판본 이력 (왜 v3인가)
- **v1 (c) json_object 전환** → design-reviewer 1차가 5개 [심각](narrative 부산물 아님·검증 파괴·폴백·죽은코드·persistence) 잡음 → 폐기.
- **v2 입력강화 + extractKeywordsFromAnswer + coveredIntents 재계산** → design-reviewer 2차가 잡음:
  - **발견#1 미흡**: `extractKeywordsFromAnswer`는 엔티티 추출기가 아니라 길이정렬 echo-check 토크나이저 → "지팡이를/날아갔어/나타났어요" 굴절 잡음 산출. 회상·인과가 잡음을 물게 됨.
  - **[심각] coveredIntents 이중 갭**: `getChatPhase`는 3인자(`qN,totalQ,level`)인데 spec은 2인자(Sprout phase 오염) + 로테이션은 "권장" intent지 "실제 소진" intent 아님(LLM 차선 선택 가능) + 전역 인덱스 phase 경계 어긋남.
  - **[심각] `childElements` 필드가 코드에 없음** → 신규 필드=interface+render+테스트 동시 갱신(절대룰#5).
- **v3 (이 문서)**: 잡음 추출·틀린 intent 라벨을 **버리고**, LLM에게 **아이 답변 원문을 그대로 주입**(LLM이 엔티티를 직접 이해). coveredIntents·구조화 태깅은 **P1로**. 세 위험 원인(추출 잡음·intent 갭·shape)을 **범위 축소로 제거**. + 사용자 8-16 분석의 신규 방향(힌트 프레이밍·산문 다양성·감정·결말)을 프롬프트 규칙으로 접목.

## 1. 목표
질문·힌트·이어쓰기가 **누적된 아이 답변(원문)을 공유 컨텍스트로 읽어** 감사 7문제(2·3·4·5·6)를 해소하고, 아이가 "빈칸 채우기"가 아니라 **자기 선택으로 동화를 만든다**고 느끼게 한다. 핵심 = **edge가 이미 받는 `previousAnswers`를 최근-캡 렌더로 양쪽 프롬프트 동적부에 주입** + 나이별 회상·서사 인과·대화 품질 프롬프트 규칙.

## 2. 범위
**P0 (이 스펙)**:
- **누적 답변 주입**: 질문 엔진이 지금 직전 답만 봄(문제4 근본) → 최근 답변(원문, 캡)을 주입. 힌트는 이미 전체를 보나(`conversationContext`) 동일 렌더로 정합.
- **나이별 회상 스펙트럼**(§7) + **서사 인과 규칙**(§8) 프롬프트.
- **대화/산문 품질 규칙**(§9, 사용자 8-16 접목): 힌트=예시 프레이밍(#9) · 산문 문장패턴 다양성(#12) · 감정을 행동으로(#13) · 결말 payoff(#16) · 답 확장=서사로(#11).
- **문제#6 CROWD 메타회고 제거**(§10) — E/F 3곳 + `getPeerCrowdResearchRules` crowdByPhase.
- feature flag + A/B 하네스(신설) + 양 레벨(Sprout/Strong).

**후속(P0 밖)**:
- P1 `validateGeneratedStoryQuestion` **구조 검증**(도입어 반복=문제1, 인과 신호어≥1, Phase F 새 고유명 0).
- P1 **coveredIntents / 질문 다양성 결정론 신호** — ⚠️ 2차 재패스가 "라이브 로테이션은 권장 intent지 실제 소진 아님 + phase 경계 오프셋"이라 판정. 결정론이 곧 정확이 아니므로 **P1에서 '실제 소진 intent'를 어떻게 알지부터 재설계**.
- P1 **#15 세계관 규칙 일관성**(왜 가능한지) — 설계 더 필요.
- 후속 **구조화 엔티티 타입 태깅**(장소/사물/인물) — P0는 원문 주입. A/B로 부족 판명 시 경량 결정론 태깅(BACKLOG "구조화 엔티티 태깅").
- P3 난이도 곡선 **검증**(P0는 프롬프트 가이드까지).
- **StoryMemory 의미필드 채움(R1 enrichment)** — P0는 원문 주입으로 대체. 구조화 의미 레이어는 R1 후속.

## 3. 근본원인 (감사 + 리서치 + 2차 재패스)
- **문제4의 뿌리**: story-questions가 `previousAnswers[length-1]`(직전 답만) 능동 사용(`index.ts:115`). 누적 답변이 질문 엔진에 안 흐름 → 아이 답이 다음 질문에 안 쓰임. **질문 엔진의 메모리 결핍이 진짜 구조 결함**(힌트는 이미 `conversationContext`로 전체를 봄, `story-hints/index.ts:374`).
- **문제5(점프)**: 리서치② — 매 턴 "and then"(키워드 삽입 ≠ 인과). because-of-that 강제 필요.
- **문제2·3(질문↔힌트 불일치)**: 힌트가 현재 질문의 마지막 문장만 분리(`story-hints:34-56`)하고 질문 의도·문법에 맞추는 규칙 없음.
- **문제6(메타회고)**: `getCrowdSlotInstruction`(`questions.ts:~1131`) Phase E "가장 두근거렸던 순간" + `getPeerCrowdResearchRules` crowdByPhase(`:~243-251`)가 메타회고 유도. 리서치① — 서사 정지(이야기 밖 평가).
- **원문 주입이 왜 잡음 추출보다 나은가**(2차 재패스): `extractKeywordsFromAnswer`(`storyQuestionValidation.ts:36`)는 길이정렬 top-2라 조사 붙은 굴절형("지팡이를/날아갔어")을 선호. LLM은 "마법 지팡이를 주웠어" 문장을 그대로 읽으면 엔티티를 정확히 이해 → **추출 불필요·잡음 없음·원어 충실**.

## 4. 아키텍처 — 누적 답변 원문 주입 (출력·계약 무변경)
```
매 질문/힌트 콜:
  edge가 받은 previousAnswers[{question, answer}]   ← 이미 받음, schema 무변경
    │
    ▼
  renderRecentAnswersForPrompt(previousAnswers, storyLevel)   ← 신규 순수 helper
    → "지금까지 아이가 만든 이야기:
        1) (질문 요지) → 아이: '토끼랑 여우를 만났어'
        2) ...        → 아이: '반짝이는 마법 지팡이를 주웠어'
        ..."   (최근 N개 캡 — Sprout/Strong 별 상한, 원문 그대로, 추출 X)
    │
    ▼
  질문/힌트 프롬프트 **동적(user) 파트**에 주입 + 회상/인과/품질 가이드
    (정적 system base 무수정 = gpt-4o 캐싱 보존)
```
**핵심 성질:**
- **원문 주입, 추출 X**: LLM이 아이 문장을 직접 읽음 → 엔티티 잡음·`childElements` 필드·형태소 rabbit hole 전부 회피.
- **stateless 재구성**: 매 콜 previousAnswers에서 렌더 → 클라 상태·payload·schema·persistence **전부 불필요**, resume-safe(previousAnswers는 messages에서 복원, `StoryStudio.tsx:1090→1235`).
- **StoryMemory 계약 무변경**: `_shared/storyMemory.ts` interface·의미필드(`[]`)·`storyMemory.test.ts` **안 건드림**. P0는 별도 순수 helper(`renderRecentAnswersForPrompt`). StoryMemory 의미레이어는 R1 후속으로 유지.
- **출력 포맷 무변경**: plain-text 유지 → `validateGeneratedStoryQuestion`·CROWD·폴백 그대로.
- **coveredIntents·computeRotatedIntent 추출 안 함**(P1) → 2차 재패스의 phase-오프셋·의미갭 [심각] 회피.

## 5. 신규 helper — `renderRecentAnswersForPrompt` (순수 모듈)
- 위치: 신규 `_shared/dialogueContext.ts` (StoryMemory와 분리 — 계약 오염 없음).
- 시그니처: `renderRecentAnswersForPrompt(previousAnswers: {question:string;answer:string}[], storyLevel: "sprout"|"strong"): string`.
- 동작:
  - 최근 N개 캡: **Sprout 상한 낮게(예 최근 6) / Strong 높게(예 최근 10)** — 프롬프트 비대·caching 무관(동적부). 정확 상한은 plan에서 A/B로 튜닝.
  - 원문 answer 그대로(트림만), 질문은 요지로 짧게. 빈/무의미 답("몰라")도 그대로 두되 회상 대상 강조는 §7 프롬프트가 판단.
  - 빈 배열 → 빈 문자열(첫 질문 안전).
- 순수 로직 → node:test(캡·순서·빈배열·레벨별 상한·원문 보존).

## 6. 양쪽 edge 주입 (`story-questions` · `story-hints`)
- **story-questions**: `renderRecentAnswersForPrompt(previousAnswers, storyLevel)` 결과 + §7·§8·§9 가이드를 `baseUserContent`(`index.ts:155`)에 주입. **기존 `renderStoryMemoryForPrompt`(빈 기억판)는 유지**(flag OFF 기준선과 동일하게). 직전-답만 쓰던 로직은 누적 렌더로 보강(직전 답 강조는 회상 프롬프트가).
- **story-hints**: 이미 `conversationContext`로 전체 답변을 보므로, **동일 helper로 교체**해 질문과 정합(같은 렌더=드리프트 방지) + §9 "힌트는 현재 질문의 의도·문법에 맞춘 서로 다른 방향 예시" 규칙 주입.
- 양쪽 **동시 배포**(절대룰#3). 한쪽만 하면 질문↔힌트 드리프트(문제2·3 재발).
- **주입 전부 user role** → `buildStaticQuestionSystemBase`·`buildStaticHintsSystemBase` 무수정 = gpt-4o 캐싱 보존(절대룰#2).

## 7. 나이별 회상 스펙트럼 (핵심 — 프롬프트, 리서치① 근거)
> 사용자 문제제기 2건 반영: "4-6세도 회상해야 몰입"(맞다, 형태 다름) / "가벼운 성찰 필요한가"(아니다, 삭제).

| | 회상/콜백 | 추가 깊이 | 금지 |
|---|---|---|---|
| **4-6 (Sprout, 10Q)** | **cue-first 1개**: 화자가 앞 요소를 서술로 먼저 재등장시킨 뒤 "그 ○○는 이제 어떻게 될까?" (무-단서 회상 X — PMC 6697614: 나이차는 free recall에서만, cued엔 사라짐) | 단순 인과 선택("어디로/무엇을") | 무-단서 회상·다중 요소 동시·**"왜?"**(4-6엔 시험당하는 느낌, 인과는 화자가 서술로 잇는다) |
| **6-8 (Strong, 15Q)** | open recall + **아크 콜백**(여러 요소 연결) | **이야기 안 의미있는 선택/결과**(도덕·감정 복잡성)를 **행동으로** — "친구가 미안하다 했을 때 ○○는 어떻게 했을까?" · "만약 ~라면?" | — |
| **공통(전 연령)** | — | — | ❌ **메타회고**("가장 ~했던 순간?"·"어떤 기분이었어?"·"뭘 배웠어?") = 이야기 밖 평가, 서사 정지, 저자를 평가자로 강등 |

- **"성찰" 삭제**: 6-8의 차이는 성찰이 아니라 **이야기 안의 더 깊은 인과·도덕 선택**(구체적조작기가 감당). 이야기를 **앞으로 민다**.
- **cue-first**: 4-6도 회상하되 "기억해봐"가 아니라 **화자가 요소를 다시 무대에 올리고** 아이가 잇게.

## 8. 서사 인과 규칙 (프롬프트, 리서치② 근거)
1. **인과 링크(문제4·5)**: 이번 장면 = 아이 답의 *결과*. "그래서/~하니까/그러자"로 답과 장면을 잇는다. 금지: 인과 신호어 0개, 답이 소품처럼 스쳐감. 자기점검: "직전 답 없어도 똑같을 장면이면 실패"(because-of-that, Pixar Spine).
2. **장소 연속성(문제5·#14)**: 순간이동 금지. 현재 장소에서 전개, 전환은 *현재 장소서 출발하는 이동*(문/다리/길)으로만. 주입된 최근 답변의 장소·요소를 "지금/지나온"으로 인지.
3. **요소 재등장(#14, 체호프)**: 앞서 아이가 만든 요소(바람·나비·인어)를 일회성으로 버리지 말고 뒤에서 되살린다. Phase A~C 씨앗 → D 회수 유도 → E-F 새 사건 0(프롬프트 유도, 구조 registry는 책생성 후 `commitmentRegistry` 안전망 유지).
4. **아이 주도 전환 균형(#10)**: 아이 의도=목적지, 프롬프트=거기까지의 다리. 답에 따라 전개가 **실제로 달라짐**. 질문은 고르기(X) 발명(O)을 넘김.
5. **Story Spine 방향성(#8)**: Phase별 "이 질문이 다음 Phase의 *원인*을 만든다" 1줄 셋업(10·15문항 분배는 리서치② Story Spine 표).

## 9. 대화/산문 품질 규칙 (프롬프트, 사용자 8-16 접목)
1. **힌트 = 예시, 정답 아님(#9)**: 힌트 2개는 **서로 다른 방향의 생각 확장 예시**로. 아이가 그대로 눌러도 "AI가 만든 이야기"가 안 되게 — 힌트끼리 발산적(divergent)이고, 현재 질문의 **의도·문법에 정합**(문제2·3). "빛나는 나비야"처럼 완성 정답형 지양, "…같은 건 어때? 아니면 전혀 다른 것도?" 류 확장형.
2. **산문 문장패턴 다양성(#12)**: 이어쓰기가 매번 "○○가 △△하자 □□가 나타났어" 틀에 갇히지 않게. 문장 시작·구조·길이 변주(리서치② and-then 탈피와 연결). 반복 틀 금지 예시 명시.
3. **감정을 행동으로(#13, ⚠️텐션 화해)**: 이야기에 놀람·용기·걱정·안도·기쁨 등 **다양한 감정을 행동/감각으로** 보여줌(신기·두근 반복 탈피). ❗**질문으로 감정 묻지 않음**(감정질문 제거 결정 유지) — 감정은 **산문에만**, show-don't-tell(R2 lessonValidator 원칙과 정합).
4. **답 확장 = 서사로(#11, ⚠️텐션 화해)**: 아이의 좋은 아이디어("시간을 멈추는 힘")를 다음 사건으로 곧장 넘기지 말고 **서사로 키운다**("그 힘이 깨어나자 …"). ❗하드코딩 "우와!" 칭찬 금지(Pillar① showPraise 제거 유지) — **인정은 서사 확장이 수행**(PEER Expand·yes-and).
5. **결말 payoff(#16, ⚠️텐션 화해)**: Phase F가 "인사만 하고 끝"이 아니라 **성취·작별·변화·선물** 같은 구체적 마무리로 만족감. ❗"뭘 배웠니" 회고 질문 금지(§7 메타회고 금지) — 배움·성장은 **마지막 행동/장면으로 보여줌**.

## 10. 문제#6 즉시 수정 (CROWD 메타회고 제거 — 2곳)
- `getCrowdSlotInstruction`(`questions.ts:~1131`): Phase E "가장 두근거렸던 순간 회상" 제거 → 행동/장면 중심. (E=level무관 1곳, F=strong분기 2곳 = 3지점)
- `getPeerCrowdResearchRules`의 `crowdByPhase`(`~243-251`) E/F "Recall 중심·엔딩 정리" 메타회고 뉘앙스 동기화 — **여기 누락 시 반쪽 적용**(2차 재패스 경고).
- Sprout/Strong 양쪽 + E/F 동기화(절대룰#5). 리서치①이 지적한 "E는 Recall 권장 ↔ F는 회상 금지" 내부 모순도 이때 정리.

## 11. 안전 (전환 무료구간 → 최우선)
- **feature flag**(`DIALOGUE_ENRICHMENT`): OFF = §5 helper 미주입 + §7·§8·§9 가이드 미주입(기존 `renderStoryMemoryForPrompt` 빈 기억판 주입은 유지 = **현 라이브 기준선과 byte-동일**). ON = 주입. 즉시 롤백. edge 내부만 감쌈(클라·persistence·schema 무관).
  - ⚠️ 2차 재패스: 라이브 기준선은 "무주입"이 아니라 "빈 기억판 주입" → flag OFF는 §7·§8·§9 신규 블록만 스킵하면 됨(기존 블록 무수정).
- **A/B 하네스(신설)**: `measure_themes.py`류 실물 없음 → 신설. 기존 vs 신규(flag) **6테마 × 2레벨** curl. 지표: 반복(문제1)·질문힌트정합(2·3)·답활용(4)·인과 신호어(5)·메타회고 0(6)·**감정 다양성(#13)·문장패턴 다양성(#12)**. (엔티티 품질/회상 실효성은 런타임 A/B로만 최종 확인 — 2차 재패스 지적.)
- **gpt-4o 캐싱(절대룰#2)**: 주입 전부 동적(user). 정적 base(`buildStaticQuestionSystemBase`·`buildStaticHintsSystemBase`) diff 0 확인.
- **출력/검증/폴백 무변경**: plain-text 유지.
- **절대룰#5**: Sprout·Strong 양쪽 구현·A/B. **절대룰#3**: 양쪽 배포.
- 단계 배포: flag OFF 배포(byte-동일 확인) → 내부 A/B → 만족 시 ON.

## 12. 테스트
- 순수 로직 node:test: `renderRecentAnswersForPrompt`(캡·순서·빈배열·레벨별 상한·원문 보존).
- flag OFF = 기존 프롬프트 byte-동일 유닛(신규 블록 미주입 확인).
- edge A/B(양 레벨) = 게이트. `npm run typecheck`(=tsconfig.app.json) + `npm test` 그린.
- ⚠️ StoryMemory interface·`storyMemory.test.ts` **무변경**(P0가 안 건드림).

## 13. 완료 정의
- 누적 답변 원문 주입(양쪽 edge, 동일 helper), 출력·persistence·schema·StoryMemory 계약 무변경.
- 나이별 회상 스펙트럼 + 서사 인과 + 대화/산문 품질(§9 5규칙) 프롬프트 반영, 양 레벨.
- 문제#6(CROWD E/F 메타회고) 2곳 제거, E/F 내부 모순 정리.
- flag + A/B로 기존 대비 개선 실측(문제2·3·4·5·6 + #12·#13), 양 레벨.
- 캐싱 무영향·폴백 안전(plain-text)·롤백 0비용.
- reviewer + A/B 통과. (design-reviewer 2차까지 반영 완료 — v3는 위험 제거 방향이라 3차 불요.)

## 14. design-reviewer 발견 최종 대응표
| 발견 | 대응 |
|---|---|
| [1차-심각] narrative 부산물·검증파괴·폴백·죽은코드·persistence (5건) | v2에서 대응(출력무변경·서버측·stateless) |
| [2차-미흡] extractKeywordsFromAnswer 잡음 | **추출 폐기 → 원문 주입**(엔티티 잡음 소멸) |
| [2차-심각] coveredIntents 이중 갭(getChatPhase 3인자·권장≠소진·phase 오프셋) | **coveredIntents P0에서 제거 → P1**(재설계 필요) |
| [2차-심각] childElements 필드 부재 | **신규 필드 안 만듦**(별도 helper, StoryMemory 무변경) |
| [2차-경고] 빈배열 테스트 assert | StoryMemory 무변경이라 무관 |
| [2차-경고] flag OFF 기준선="빈 기억판" | §11에 명시(신규 블록만 스킵) |
| [2차-경고] CROWD 수정 3곳 + crowdByPhase | §10에 2함수 3지점 명시 |
| [2차-경고] computeRotatedIntent 추출 byte-동일 | P0에서 추출 안 함(무관) |

## 부록 A — 사용자 8-16 분석 triage
| # | 판정 | 반영 |
|---|---|---|
| 8 질문 목적 불명확 | 커버(강화) | §8-5 Story Spine 셋업 |
| 9 힌트 정답처럼 작동 | 🆕 P0 | §9-1 |
| 10 답 분기 | 대체로 커버 | §8-4 |
| 11 답 칭찬/확장 부족 | 커버(텐션화해) | §9-4 (칭찬X 서사확장O) |
| 12 문장패턴 반복 | 🆕 P0 | §9-2 |
| 13 감정 변화 적음 | 🆕 P0(텐션화해) | §9-3 (산문only, 질문X) |
| 14 요소 일회성 | 커버(코어) | §8-3 재등장 |
| 15 세계관 규칙 없음 | 🆕 P1 | 후속 |
| 16 결말 만족감 약함 | 🆕 P0(텐션화해) | §9-5 (회고X 행동O) |
| top-4 | 대체로 커버 | #3 "감정"만 질문차원서 제외(산문으로) |
