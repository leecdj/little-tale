# R1 Enrichment — 의미 콜백 (힌트 먼저 / A) 설계

> 2026-07-01. StoryMemory M1~M3(결정론 공유상태, done)의 enrichment. 질문·힌트가 아이가 앞서 만든 요소(장소·물건·인물·약속)를 **콜백**("아까 주운 그 열쇠로 문을 열어볼까?") → "AI가 내 이야기를 기억한다" 몰입.
>
> **⚠️ 이 spec은 design-reviewer 검토 후 범위를 축소했다.** 원래 계획(질문+힌트 piggyback 추출+client 누적+DB 영속화)은 검토에서 **3중 비용/위험**이 드러남: ① story-questions 응답 형식 변경 = 공들여 고친 질문 품질(CROWD 22/24→0) 리스크, ② client/edge 기억판 구조 이미 불일치, ③ memory 영속화 컬럼 부재 = 재방문 기억 유실(마이그레이션). → **힌트만 먼저(A)** 로 시작해 그 3대 위험을 전부 피하고, **콜백이 실제 wow인지 싸게 검증**한 뒤에만 질문까지 확장(B).

## 목표 (A)
**힌트가** 아이가 앞서 만든 요소를 관련 있을 때 참조 → 몰입 + 질문↔힌트 정합. 질문 콜백·재방문 영속화는 B(후속).

## 결정적 사실 (코드 검증됨)
- **story-hints는 이미 전체 대화를 LLM에 넘긴다**: `conversationContext = "지금까지의 이야기:\n질문 N: ...\n답변: ..."` (`story-hints/index.ts:374-375`) — 힌트 LLM이 **아이의 모든 답을 이미 봄**. 별도 추출/누적 없이 **프롬프트 가이드만으로 콜백 가능**.
- story-hints는 매 호출 `previousAnswers`(질문+답 전체) 수신(`:339`) → **재방문/이어하기에서도 복원된 답으로 자동 재구성**(영속화 컬럼 불필요).
- story-hints는 `json_object` 형식 + 정적 base 캐싱(`buildStaticHintsSystemBase`) 사용.
- story-questions는 **평문 응답**(`response_format` 없음) + client 4곳 평문 파싱 → **A에서 건드리지 않음**(질문 품질 보호).

## 범위 (A)
**IN:**
- story-hints **프롬프트에 "콜백 가이드" 추가**: "관련 있을 때만, 아이가 앞서 만든 요소(장소·물건·인물·약속)를 힌트에서 자연스럽게 참조하라. 매 턴 강제 X, 억지 반복 X." LLM이 이미 가진 `conversationContext`를 활용.
- (선택) 콜백 예시 few-shot 1~2개(창작질문 sweep 스타일과 정합).

**OUT (→ B, A 검증 후):**
- **질문(story-questions) 콜백** — 응답 형식 변경 = 질문 품질 리스크. B에서.
- **client 누적(M1 storyMemory merge)** — A는 힌트가 답에서 재구성하므로 불필요.
- **DB memory 영속화 컬럼 / 마이그레이션** — A는 previousAnswers로 자동 복원.
- **piggyback 구조화 추출 / edge·client 기억판 필드 정합** — B에서 필요 시.
- coveredIntents(M4)·본편 원칙(M5)·팔레트(M6).

## 아키텍처 (A) — 프롬프트 전용
```
힌트 요청 → story-hints (이미 conversationContext=전체 답 보유)
   + [신규] 콜백 가이드
   ↓
LLM이 답들 중 관련 요소를 골라 힌트에 참조 ("아까 그 열쇠로…")
```
데이터 배선 0. edge 1개(story-hints) 프롬프트 텍스트 추가뿐.

## 왜 A가 design-reviewer 3대 위험을 피하나
- **[심각1 회피]** story-questions·client 파싱 4곳 **무변경** → 질문 품질 안전.
- **[심각2 회피]** 구조화 추출 안 함 → edge/client 기억판 필드 정합 **불필요**.
- **[심각3 회피]** 힌트가 매 호출 `previousAnswers`로 재구성 → **영속화 컬럼·마이그레이션 불필요**, 재방문도 자동.

## 캐싱 (절대룰 #2)
콜백 가이드는 **답변 비의존 일반 지침** → 정적 `buildStaticHintsSystemBase`에 넣으면 1회 캐시 미스 후 캐시 유지(gpt-4o 무변경). 답 참조는 이미 동적 `conversationContext`. 정적/동적 배치는 plan에서 확정.

## 에러·엣지
- 관련 요소 없음/콜백 부적절 → LLM이 기존처럼 일반 힌트(가이드가 "관련 있을 때만"). graceful.
- 오참조(엉뚱한 요소) → "억지 X" 가이드 + 실측 튜닝.
- Sprout/Strong·direction/answer hintType 양쪽에서 자연스러운지 검증.

## 성공 측정 (현실 루프 = B 진행 여부의 관문)
curl A/B 하네스(`scratchpad/measure_themes.py` 방식)로:
- **콜백 발생률** — 힌트가 과거 요소를 참조하는 턴 %.
- **자연스러움** — 억지·반복 아닌지(눈).
- **힌트 품질 회귀 감시** — 기존 hintType 정합·어미·중복방지 지표 안 나빠지나.
→ 콜백이 wow면 **B(질문까지 확장)** 착수 근거. 별로면 여기서 멈춤(B의 3중 비용 안 냄).

## B (후속 — A 검증 후에만)
질문 콜백 = **무거운 기계**가 필요: story-questions 응답 구조화(4 파싱 지점+검증기+질문품질 A/B) + client 누적(M1) + memory 영속화 컬럼(마이그레이션) + edge/client 기억판 필드 정합. A에서 만든 콜백 가이드·측정 하네스를 재활용. 지금 미착수.

## 절대룰 점검
- **#2 모델캐싱**: gpt-4o 유지, story-questions **무변경**(질문 품질 보호), story-hints 프롬프트만 추가(정적 base 배치 시 1회 미스). 위반 0.
- Edge 배포(#3): **story-hints만** 재배포.
- 브랜치: `feat/r1-enrichment`. Sprout/Strong·Free/유료: 힌트 공통 경로 양쪽 검증.

## 다음 단계
writing-plans → SDD(reviewer 게이트) → story-hints 배포 → 현실 A/B → (wow면) B spec.

---

관련: design-reviewer 리뷰(2026-07-01, 위험 3건 코드 검증) · `storymemory-migration-progress` · `conversion-priority-decision`(전환 우선 → 저위험 A) · `non-dev-tech-lead-verification-bottleneck`.
