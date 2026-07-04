# Companion 단일 structured 콜 (커밋 B / Alt 3) — Design

**Goal:** companion 대화(Sprout)를 judge 3.6 → ~5+ 로. 근본원인(이진 메뉴화·choice→consequence 없음·질문↔힌트 미스매치·상태혼선)을 **단일 structured 콜 + 목표구동 루비**로 구조 해결.

**결정 근거:** ADR-0001(accepted). judge 3.6 실측 + 자기반박 3라운드. 커밋 A(70/30 두 갈림길)=메뉴화 실패.

**Scope:** Sprout only, flag-gated(`COMPANION_CHAT`). OFF/Strong byte-동일.

---

## 핵심 아키텍처

companion(Sprout) 턴에서 `story-questions`가 gpt-4o **단일 structured(JSON) 콜**로 `{say, hints, hintType}`를 함께 저작해 반환한다.

- **선택은 힌트 버튼(제자리), 질문(say)은 몰입/열림.** 이진 선택을 질문 텍스트에서 제거 → judge "메뉴화" 해소.
- **같은 콜이 say·hints 저작 → 100% 싱크(#6 소멸).**
- **story-hints는 삭제 아니라 우회:** companionNative면 인라인 hints 반환, 프론트가 있으면 사용·없으면(OFF/Strong) 기존 story-hints 호출. → OFF byte-동일, 블라스트 반경 최소.

## 계약 (say / hints / consequence)

**say** (Sprout 2-3문장, 1인칭, 아이 이름 1회, 물음표 1개):
1. **consequence** — 직전 고른 힌트가 세계에 남긴 **감각적 결과** 1문장. (고른 답 없어도 똑같을 문장이면 실패.)
2. **will** — 루비의 반응/욕구 1문장, **자기 목표(dream)를 향해**. "나 저기 가보고 싶어!"
3. **grounded-open** — 뿌리박힌 열린 질문 1문장. **선택지 나열 금지**("A할까 B할까" 금지). 빈 위임("나 뭐 할까?")도 금지 — 상황에 뿌리.

**hints** (정확히 2개 = 아이가 클릭할 버튼):
- 그 상황에서 루비가 할 **구체 행동 2개**, 서로 다른 방향, 구어체(`~하자!`/`~해봐!`), **현재형**(과거형·결과 금지=반스포일러).

**consequence 룰**: 다음 턴 say의 첫 문장이 이번 고른 힌트의 물성 결과를 회수. (choice→consequence 강제.)

## 루비 will = character.dream (목표구동)

- 캐릭터 생성 시 이미 받는 `character.dream`(예: "친구를 많이 만들기")을 **루비의 구동 목표**로 system/turn에 주입.
- 루비는 매 턴 그 꿈을 향해 **끌고 가고**, 아이는 힌트로 **조종**. will 공백을 목표가 채워 "나 뭐 할까?" 진자 회귀 방지.
- 새 저장 상태 0(기존 데이터). dream 없으면 "즐거운 모험" 폴백.

## angle = v1 드롭

5각도 로테이션 **제거**(judge: 각도가 메뉴 위 겹쳐 busy·cap위반). v1 핵심(목표구동 열린질문 + 버튼선택 + consequence)만. **핵심이 재judge ~5 넘으면** 각도 재설계 별도(변수 격리 — judge가 핵심을 귀속 가능).

## deriveCompanionState = 제거

judge: 상태 원장이 직전 답을 이기고 stale 항목 끌어와 혼선(순net 해로움). **제거.** ③⑤ 기억은 consequence 룰(직전 답 회수) + 최근 답 렌더로 대체. (커밋 A의 companionState.ts는 companion 미사용 처리 또는 삭제.)

## 멱등 / 결정론

- 새 저장·누적 상태 0. say/hints는 요청 입력(character·dream·answers)의 **순수 함수로 구성** → 같은 입력=같은 프롬프트. 재실행·더블탭 무해.
- 비결정=gpt 샘플링(temp)뿐, 상태오염 아님. "항상 같은 결과"는 LLM 불가 — 보장=프롬프트 구성 결정성 + cross-run 무누적.
- deriveCompanionState 제거로 멱등성 더 단순.

## 캐싱 (절대룰 #2)

- system base는 level별 static 유지. **JSON 스키마는 짧고 안정적으로** system에(변경 시만 캐시 무효). dream·이름·answers는 user role.

## 파일 / 블라스트 반경 (one-way door)

- **수정** `story-questions/index.ts` — companionNative 분기: `response_format: json_object` + say/hints/hintType 저작 프롬프트 + 응답에 `{question: say, hints, hintType}` 포함. best-of는 스키마 자기순응으로 축소(2 attempt 폴백).
- **수정** `_shared/prompts/companionQuestion.ts` — buildCompanionSystemBase/TurnGuide를 목표구동+열린질문+consequence로 재작성, angle 제거, dream 파라미터.
- **수정** `_shared/companionChat.ts` — 힌트 가이드를 say-hint 통합 계약으로(또는 프롬프트에 흡수).
- **수정** `src/pages/StoryStudio.tsx` — 4개 story-questions 호출부: 응답에 hints 있으면 사용·story-hints 호출 skip; 없으면 기존. dream을 character 페이로드로 전달 확인.
- **제거/미사용** `_shared/companionState.ts`(deriveCompanionState).
- story-hints: **무변경**(OFF/Strong 계속 사용).
- 검증기(storyQuestionValidation): companion 분기를 say 형식(consequence+will+open, 선택지 나열 금지)으로 조정.

## 검증 (Non-Goal: 완벽)

- 유닛: 프롬프트 구성 순수·멱등, 검증기 조정, OFF byte-동일.
- **실측 게이트: on-fork 답변으로 N≥3 재judge** (프로브가 매 턴 hints 중 1개를 골라 답 = 실제 UI 모사). ~5 넘어야 flag ON 후보. 못 넘으면 프레이밍 재검토(ADR supersede).

## 정직한 천장 (Alt 3도 못 고침)

- **캐릭터 will**: 목표(dream)로 완화하나 프롬프트-craft라 진자 리스크 잔존.
- **"아이가 발명"**: 힌트 2택 UI 구조상 불가(자유입력 채택=v2 STT). v1 목표는 "발명"이 아니라 **몰입형 질문 + 실감나는 선택결과**.
