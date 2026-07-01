# R1 Enrichment — 의미 기억 & 콜백 (StoryMemory) 설계

> 2026-07-01. StoryMemory M1~M3(결정론 공유상태, done+머지)의 **enrichment 단계**. 아이 답에서 **장소·조연·물건·안 풀린 약속**을 뽑아 누적하고, 질문·힌트가 그걸 **콜백**하게 한다("아까 주운 그 열쇠 어디 쓸까?") → "AI가 내 이야기를 기억한다" 몰입. 대화·이야기 품질(제품 본질)의 최고 임팩트 항목.

## 목표
질문·힌트가 앞서 아이가 만든 요소를 **실제로 회수·참조** → 턴-투-턴 정합성(드리프트↓) + 몰입감. 지금은 질문·힌트가 같은 *결정론 헤더*(주인공·테마·단계)만 공유 → 의미(장소·물건·약속)는 **미공유**.

## 현재 상태 (코드 검증됨)
- `supabase/functions/_shared/storyMemory.ts`(edge, Path B): 필드 중 `locations`·`sideCharacters`·`objects`·`openCommitments`가 **의도적으로 빈 배열**(enrichment 대상). 채워진 건 결정론(주인공·테마·단계·usedOpeners).
- `src/lib/storyMemory.ts`(M1, client): `buildInitial`/`merge`/`render` 존재하나 **현재 미사용**(Path B는 client 배선 0).
- story-questions·story-hints: `renderStoryMemoryForPrompt`로 결정론 기억판을 **동적부(user)** 에 주입(캐싱 보존). coveredIntents도 현재 미전달(deferred).
- 참고: 의미 추출은 `chat-summary-titles`의 `analyzeStoryAnswers`(장소·조연·물건 등)로 **대화 끝에만** 존재 — 질문 중엔 없음.

## 범위
**IN:**
- **① Piggyback 추출**: story-questions의 질문생성 LLM 호출이 **방금 답에서 새로 나온 의미 조각(delta)** 를 작게 곁들여 출력(별도 LLM 호출 X). delta = `{locations?, sideCharacters?, objects?, openCommitments?}`(마지막 답 기준 신규만).
- **② Client 누적(M1 켜기)**: client(`storyMemory.ts` merge)가 delta를 턴마다 누적해 **안정된 기억판** 유지(한 번 뽑힌 건 고정, 안 흔들림).
- **③ 질문 + 힌트 콜백**: 누적 기억판을 story-questions·story-hints **양쪽** 동적부에 주입 + "관련 있을 때만 가끔 콜백" 가이드. 두 호출이 **같은 기억판**을 봄 → 어긋남 0.

**OUT:**
- 본편 20p 글의 콜백 — 이미 `analyzeStoryAnswers`로 대화 끝에 처리, 범위 밖.
- 매 턴 강제 콜백 — 자연스러움 위해 LLM이 판단(억지 반복 금지).
- 결정론 정규식 추출 / 매 호출 재추출(아래 기각).
- coveredIntents 전달(M4)·본편 원칙(M5)·팔레트(M6) — 별도.

## 핵심 결정 & 트레이드오프

| 결정 | 얻는 것 | 대가 / 완화 |
|---|---|---|
| **Piggyback 추출(별도 호출 X)** | 지연·비용 0 증가 | 질문 LLM이 "질문+추출" 2역 → 질문 품질 희석 위험. **완화**: delta는 작게·명확히 분리, 질문 우선 |
| **Client 누적(M1)** | 기억 안정(고정) + **질문·힌트가 동일 기억판** → 드리프트 근본해소 | Path B의 "client 배선 0" 깨짐(누적+양쪽 전달). M1 코드 기존재로 완화 |
| **동적부 주입** | prompt 캐싱 유지(정적 base 무변경) | 없음(M1~M3 검증 패턴) |
| **자연스러움=LLM 판단** | 억지 콜백 방지 | "언제 콜백"이 비결정 → 실측으로 튜닝 |

### 기각한 대안
- **매 호출 재추출(stateless, 배선 0)**: 질문·힌트가 *각각 따로* 추출 → 서로 다르게 뽑아 **드리프트 재발**(R1 목적 파괴) + 기억 깜빡임(비결정). → 구조적으로 열등, 만들지 않음(A/B 불필요).
- **LLM 별도 추출 호출**: 지연·비용↑ + 원래 미룬 리스크.
- **결정론 정규식**: 한국어 룰 파싱 조악, "중요/약속" 판단 불가.

## 아키텍처 (계약 변경)

```
아이 답 N
  ↓
story-questions LLM 호출 (질문 N+1 생성)
  └─ 응답에 memoryDelta 추가: 답 N에서 신규 {장소·조연·물건·약속}
  ↓
client: storyMemory.merge(누적, memoryDelta) → 안정 기억판
  ↓ (다음 호출 payload에 accumulatedMemory 실음)
story-questions(N+2) + story-hints  ← 둘 다 같은 기억판 렌더
  ↓ 동적부 주입 + 콜백 가이드
"아까 그 열쇠…" 질문/힌트
```

**계약 변경 요약(one-way door — design-reviewer 대상):**
- story-questions **응답**: `memoryDelta` 필드 추가(마지막 답의 신규 의미만). story-questions가 현재 평문/구조 어느 쪽이든 delta를 안전히 실을 형식 확정 필요(품질·파싱 영향).
- **client**(StoryStudio): 누적 StoryMemory를 상태/ref로 보유, delta 머지(M1 `merge`), **story-questions·story-hints 호출 payload에 accumulatedMemory 추가**.
- story-questions·story-hints **입력**: `accumulatedMemory` 수용 → `renderStoryMemoryForPrompt`가 의미 필드까지 렌더 + 콜백 가이드(동적부).
- edge `storyMemory.ts`(Deno)와 client `storyMemory.ts`(M1) **타입/렌더 정렬**(Deno는 src import 불가 → 수동 정합 유지).

## 데이터 흐름 세부
- **누적 위치**: client(StoryStudio) — 이어하기/재방문 시 저장·복원 필요(영속화 계약: accumulatedMemory를 저장 story에 포함? → design-reviewer 확인 대상, 최소한 세션 내 안정).
- **캐싱**: accumulatedMemory·콜백 가이드는 **동적부(user)** 에만 → 정적 system base(캐시) 무변경(절대룰 #2 무위반, gpt-4o 유지).

## 에러·엣지
- **추출 실패/빈 delta**: 기억판이 안 늘 뿐, 질문·힌트 정상(graceful). 콜백 없으면 기존 동작.
- **오추출(엉뚱한 물건)**: 콜백이 어색할 수 있음 — LLM "관련 있을 때만" 가이드로 완화 + 실측.
- **누적 폭주**: 10~15턴이라 소량. 상한/중복제거(M1 `uniq`) 존재.

## 성공 측정 (현실 루프)
- 아키텍처는 위 1안 고정. **측정 대상 = 체감**: curl A/B 하네스(`scratchpad/measure_themes.py` 방식)로 ①**콜백 발생률**(과거 요소 언급 턴 %) ②**질문↔힌트 정합성**(같은 요소 참조) ③과잉 반복 아닌지 눈. before/after.
- 질문 **품질 회귀 감시**(piggyback 2역 부작용): 표면질문·단조 지표가 R1 후 나빠지지 않는지.

## 절대룰 점검
- **#2 모델캐싱**: gpt-4o 유지. 변경은 **응답 형식 + 동적 입력부** — 정적 캐시 base 무변경. ⚠️ delta 출력 형식이 기존 파싱/품질 안 깨게(design-reviewer 집중).
- Edge 배포(#3): story-questions·story-hints 재배포.
- 브랜치 격리: `feat/r1-enrichment`.
- Sprout/Strong·Free/유료: 질문·힌트 공통 경로, 양쪽 검증.

## 다음 단계 (프로세스)
1. 이 spec → **design-reviewer**(one-way door: client↔edge 계약 변경, 파이프라인 관통) 위험목록+확인법.
2. 위험 대조(믿지 말고 grep).
3. writing-plans → SDD(태스크마다 reviewer) → 배포 → 현실 A/B.

---

관련: `storymemory-migration-progress`(M1~M3 토대) · 스펙 `2026-06-28-storystate-design.md`(Path A/B) · `conversion-priority-decision` · `non-dev-tech-lead-verification-bottleneck`(design-reviewer 첫 실전).
