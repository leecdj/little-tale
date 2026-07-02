# 라이브 대화 엔진 근본원인 감사 (2026-07-02)

> 4-8세 아이 공동창작 대화(질문·힌트·이어쓰기)의 실측 문제 7가지를 **최신 배포본** 코드에 근본원인 매핑. 재설계 토대. (사용자가 라이브 대화 전사 제공 = 배포본 재현 확인.)

## 실측 7문제 (배포본에서 재현)
1. 질문 패턴 반복 ("OO에서 무엇이 있었/들렸/숨어있었을까?")
2. 질문↔힌트 의미 불일치 ("어떤 비밀?" ↔ "빛나는 나비야")
3. 질문↔힌트 문법 불일치 (명사 질문 ↔ 동사 힌트)
4. 아이 답이 다음 질문에 안 쓰임 ("속삭이는 바람" 끊김)
5. 장면 인과 없이 점프 (골목→문→꽃밭→연못→숲→별)
6. 회상 질문 (스토리 안 밀어냄: "가장 두근거렸던 순간?")
7. 난이도 진행 없음 (10질문 동일)

## 근본원인 × (프롬프트 vs 구조)
| 문제 | 근본원인 (파일:라인) | 구조 비중 |
|---|---|---|
| 1 반복 | `questions.ts:290-299` intent 로테이션 + `openerVariety.ts:36-44` 도입어 제외(2회+ 기준이라 1.5~2회 반복 못 잡음). 누적 서사 없음 | 50% |
| 2 의미 불일치 | `story-hints/index.ts:34-56` 마지막 문장만 봄 + `storyMemory.ts:62` **coveredIntents=[]** → 질문·힌트 intent 공유 불가 | 70% |
| 3 문법 불일치 | `story-hints/index.ts:60-83` regex 폴백. intent 공유 안 되니 힌트가 질문 문법 모름 | 80% |
| 4 답 미활용 | `storyMemory.ts:62` **locations=[]** + `storyQuestionValidation.ts:87-109` 키워드 substring만 → edge에 "이전 장소/인물" 없음 | 75% |
| 5 인과 점프 | 누적 locations/arc 부재. `commitmentRegistry.ts:43-65`는 **책 생성 후 quality gate**일 뿐 라이브 미반영 | 85% |
| 6 회상질문 | `questions.ts:1132/1135` Recall 지시 ↔ `:23-30` E/F가 ACTION intent만 → intent와 CROWD prompt 불일치 | 60% |
| 7 난이도 | `questions.ts:444-480` cadence tone만, validation에 난이도 검사 없음 | 80% |

## 이미 있는데 못 막는 것
- `buildOpenerExclusion()` [openerVariety.ts:36] ✅작동하나 2회+ 기준이라 반복 못 잡음.
- `buildCreativeQuestionGuide()` [questions.ts:1240] ⚠️ 지시만, **validate에 검증 규칙 없음**.
- `buildHintCallbackGuide()` [questions.ts:1286] ⚠️ 답 요소 재활용일 뿐 질문↔힌트 의도 정렬엔 미미.
- `commitmentRegistry` ❌ 시점 틀림(책 생성 후만).

## 핵심 구조 결함
`storyMemory.ts:4-11` 주석 "의미 추출(장소·인물·약속 callback)은 enrichment 후속에서 LLM 델타로" → **미룬 게 라이브 Q&A에선 문제**(현재 질문이 이미 정보 부재). StoryMemory 의미 레이어(coveredIntents·locations·sideCharacters·objects·openCommitments)가 전부 빈 배열.

## 우선순위
- **P0** StoryMemory 의미 필드 즉시 채움(미룰 이유 없음) → 문제 2·3·4
- **P1** `validateGeneratedStoryQuestion` 구조 검증(도입어·연속성·intent) → 문제 1·5
- **P2** Phase E/F 회상 intent 명확화 → 문제 6
- **P3** 난이도 곡선 → 문제 7

## 열린 설계 질문 (다음 brainstorming)
- **의미 필드를 어떻게 채우나** (핵심): (a) 결정론 추출(NLP 어려움) (b) 별도 LLM 델타(지연·비용) (c) **질문 생성 LLM이 tool call에서 질문과 함께 {intent, 도입 엔티티}를 구조화 출력** → 추가 콜 없이 누적 + 힌트가 같은 상태 읽음. → (c) 유력.
- 4-6세 "과거 전체 참조 금지"(발달) vs 인과 연속성 균형.
