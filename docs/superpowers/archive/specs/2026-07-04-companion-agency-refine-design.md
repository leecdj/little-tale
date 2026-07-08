# Companion Agency Refine (커밋 A) — Design

**Goal:** companion-native 대화에서 캐릭터를 "나 뭐 할까?" 리모컨에서 **자기 의지를 가진 살아있는 동행**으로 바꾼다. 프롬프트+검증기+결정론 주입만으로(계약 변경 0), Sprout·flag-gated.

**Status:** main에 companion-native 머지됨(`companionQuestion.ts` 존재). 이건 그 위의 **정련(refine)**. 2-커밋 계획의 **커밋 A**(A=프롬프트 정련 / B=질문·힌트 1콜 병합은 **judge 실측 후 결정**, 이 spec 밖).

**Scope:** Sprout only(`companionNative = COMPANION_CHAT && level==='sprout'`). Strong·OFF는 byte-동일 유지.

---

## 배경 — 왜 프롬프트 정련이지 아키텍처 병합이 아닌가

트럼프↔지은 실측 로그에서 8개 결함 도출(캐릭터 의지부재·단조·영향휘발·긴장제로·기억상실 / 힌트 미스매치·평서문·스포일러·억지인과). 그중:
- **①②④⑤⑦⑧⑨는 프롬프트+결정론 주입으로 커밋 A에서 상당 해소.**
- **⑥(질문↔힌트 미스매치)는 구조적**(힌트가 별도 LLM 콜로 질문을 재파싱, `story-hints:39·359·476`) → **커밋 B(병합)만 근본 해결.** 커밋 A는 완화만.

커밋 A를 먼저 배포·judge → ⑥/상태가 잔존 병목이면 커밋 B 착수(YAGNI).

## 핵심 원칙

1. **덧대기 금지, 교체.** 하드룰을 **바꾸되 새 섹션을 추가하지 않는다**(순 토큰 ≤0 목표). 지난 실패(append→bloat→gpt가 다 못 읽음)의 재발 방지.
2. **프롬프트 → 코드.** gpt에게 문단으로 설명할 수 있는 건 **결정론으로 계산해 짧은 사실로 주입**(테마·상태). 토큰↓ + 결정론 + 테스트 가능.
3. **검증기는 프롬프트와 같은 커밋에서 동시 개정**(desync = 재시도폭주·fail-open 악화).
4. **품질(①②④)은 코드로 검증 불가 → judge가 유일 게이트.** 코드 방어는 포맷 사고만 막는다(정직).

---

## 설계 결정 (확정값)

### D1. 70/30 자기의지 (하드룰 3 교체)

`buildCompanionSystemBase` 하드룰 3 `"나 이제 뭐 할까?" 강제`를 **폐기**하고 교체:

> **[70/30 자기의지]** 먼저 네가 하고 싶은 것·감정·행동을 보여줘(대사 앞부분). 그리고 마지막에 아이에게 **구체적인 두 갈림길**을 물어. "나 이제 뭐 할까?" 같은 **빈 위임 금지** — 너는 리드하고, 아이는 고른다.

좋은 예 교체:
> ✅ "지은아, 나 빛을 따라왔더니 반짝이는 연못이 나왔어! 나 저기 보트 타고 건너보고 싶은데 물이 깊어서 조마조마해. 지은아, 나 혼자 노 저을까 아니면 네가 같이 저어줄래?"
> ❌ "…지은아, 나 이제 뭐 할까?"(빈 위임)

### D2. 설렘형 긴장 (신규 룰, 하드룰 7 안전선 내)

> **[설렘형 긴장]** '될까 말까' 조마조마·두근두근을 한 스푼 넣어. **반드시 아이 선택으로 성공 해소.** 공포·실패·위협·비난은 0(안전).

### D3. 인과 논리 (하드룰 6 강화)

> 첫 문장은 아이 직전 선택의 결과 — 그 선택에서 **논리적으로 이어지는** 것만. (예: "요정에게 물어봐" → 요정의 대답이 나와야지, 뜬금없이 "용과 친구됨" 비약 금지.)

### D4. 결정론 주입 (프롬프트→코드)

- **테마 앵커**: `themeAnchor(theme)` — 6테마 순수 맵, 한 줄. 테마 blind 수정. `buildCompanionTurnGuide`에 주입.
- **유도 상태**: `deriveCompanionState(previousAnswers)` — 답변 로그의 **순수 함수**(저장 0). `{operations, items, allies}` → "지금까지: 무지개작전 · 빛나는열쇠 · 용 친구" 압축 한 줄 주입. 영향 휘발(③)·기억상실(⑤) 해결. **멱등 by construction**(재실행=동일, DB·상태 없음).

### D5. 구어체·반-스포일러 힌트 (`buildCompanionHintGuide` 강화)

> - 무조건 아동 구어 `~자!` `~해봐!`. ❌ 평서문("무지개 작전이야")·명령조("상자 쪽으로 가봐")·존댓말.
> - **과거형·결과-상태 금지**("용이 친구가 되었어" 등) — **현재형 행동 제안만**(스포일러 방지).
> - 위 질문이 요구한 단어·타입과 싱크(질문이 '어느 쪽?'이면 힌트도 두 방향).

예: 질문 "혼자 저을까 같이 저을까?" → `같이 노 젓자!` · `내가 밀어줄게, 타봐!`

### D6. 검증기 동시 개정 (`storyQuestionValidation.ts` companion 분기)

- 문장 수 `2~4` → **`2~6`**(70/30 여유).
- 원시 `?` 카운트 폐기 → **`countChildFacingQuestions(text) === 1`**(문장 끝 물음표만; 캐릭터 감탄·수사의문 관대).
- 3인칭 검출: 부분일치 → **`isThirdPersonSubject`**(절 경계 `(^|[\s.!?…。「("'])` + heroName + 주격조사 + 서술동사 `했|였|었|한다|보였|들렸|웃었|갔`). 한국어 부분일치 오탐 제거.
- 발견형·메타 검출은 유지.

### D7. best-of 재시도 (`story-questions` 루프)

- 재시도 `2` → **`3`**.
- fail-open을 **best-of**로: 각 시도의 **위반 수 최소** 후보 보존, 전부 실패 시 마지막이 아니라 **가장 덜 나쁜 것** 출고.

### D8. 재-bloat 방지 (길이 예산 CI 테스트)

- `buildCompanionSystemBase("sprout"/"strong").length < 1600` (현 1357).
- `buildCompanionTurnGuide(...).length < 700`.
- 초과 시 테스트 실패 → CI가 프롬프트 재-bloat 차단.

---

## 파일

- **수정** `supabase/functions/_shared/prompts/companionQuestion.ts` — D1·D2·D3(system base 하드룰 교체), D4 테마·상태 주입(turn guide), tail 재강조.
- **신규** `supabase/functions/_shared/companionState.ts` — `deriveCompanionState` 순수 함수 + `renderCompanionState`.
- **수정** `supabase/functions/_shared/companionChat.ts` — D5(`buildCompanionHintGuide` 구어체·반스포일러).
- **수정** `supabase/functions/_shared/storyQuestionValidation.ts` — D6(companion 분기 검증 + `countChildFacingQuestions`·`isThirdPersonSubject` 헬퍼).
- **수정** `supabase/functions/story-questions/index.ts` — D4 상태·테마 주입 배선, D7 best-of 루프.
- **신규 테스트** `companionState.test.ts` + 기존 테스트 갱신(companionQuestion·companionChat·storyQuestionValidation) + D8 길이예산.

배포: `supabase functions deploy story-questions story-hints`(둘 다, 절대룰 #3).

## Non-Goals (이 spec 밖)

- 커밋 B: 질문+힌트 1콜 병합(⑥ 근본해결) — **judge 실측 후 결정**.
- R1 구조화 엔티티 태깅, 상태 **영속화**(유도만, 저장 X).
- Strong companion-native(Sprout-first 유지).
- R8 책장 레이스(백로그 기록됨, 별도).

## 검증

- **유닛(코드로 가능한 것만)**: `deriveCompanionState` 순수·멱등·dedupe, `themeAnchor` 6테마 결정론, 검증기 분기(70/30 통과·3인칭 오탐 제거·발견형 여전히 거부), best-of, 길이예산. `npm test` + `npm run typecheck`.
- **OFF/Strong byte-동일**: companion 분기 early-return 격리 + OFF 폴백.
- **품질(①②④, 코드 불가)**: 배포 후 `dialogue-immersion-judge`로 Sprout 대화 채점(이전 3.0/10 대비) + 6테마 일관성. **이게 유일한 품질 게이트.**

## 위험 (스캔 근거)

| 위험 | 완화 |
|---|---|
| 검증기 desync → 재시도폭주·fail-open (R2) | D6 동시개정 + D7 best-of |
| 질문 포맷 변경 → 힌트 드리프트 (R1) | 커밋 A는 완화만; 근본은 커밋 B |
| childName 사용↑ → 책 누수 표면↑ (R3) | `stripCompanionAddress`(storyAnalyzer:121) 새 호격 폼 테스트 추가 |
| 4 story-questions 호출부 불일치 (R4) | 새 필드는 타입 required → typecheck 강제 |
| 3인칭 regex 오탐 (R6) | D6 `isThirdPersonSubject` |

## 멱등/결정론 보장

- 프롬프트 구성 = 순수함수(Math.random·Date.now 없음). 같은 입력 → 같은 출력.
- `deriveCompanionState` = 답변 로그의 순수 유도, **저장 없음** → 재실행·중복제출 무해.
- 비결정은 오직 gpt-4o 샘플링(temp 0.8)이지 상태 오염 아님.
- (교정) "테마 무관 같은 출력"은 결함 → `themeAnchor`로 테마는 **달라야** 맞음. 멱등 = 같은 입력 같은 출력.
