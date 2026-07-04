# 선택형 스토리 게임 대화 — "동행 캐릭터가 말을 걸고 아이가 이끈다" 설계 스펙

**작성일:** 2026-07-04
**브랜치:** `feat/choice-based-companion-chat` (main 위)
**우선순위:** 제품 critical path(대화 몰입 = 전환). 결제 전 무료 구간 직결 → flag + A/B 안전 최우선.

**빌드-온 (선행 스펙, 무효화 아님·계승):**
- [`2026-07-02-dialogue-engine-redesign-design.md`](2026-07-02-dialogue-engine-redesign-design.md) — 누적 답변 원문 주입(`renderRecentAnswersForPrompt`/`dialogueContext.ts`), `DIALOGUE_ENRICHMENT` flag, 나이별 회상(§7)·서사 인과(§8)·대화/산문 품질(§9)·CROWD 메타회고 제거(§10). **이 스펙은 그 위에 "화자 재배치 + 5각도 게임 레이어"를 얹는다.**

---

## 1. 목표 (한 줄)

대화를 **취조("다음에 뭐 했어?")에서 선택형 스토리 게임으로** 바꾼다. 이야기 속 캐릭터(루비)가 아이에게 직접 말을 걸고 상황을 던지며, 아이의 선택이 다음 문장에서 세계의 반응으로 되돌아오게 한다. **책의 주인공·파이프라인·이미지 일관성은 무손상.**

## 2. 확정된 모델 (사용자 결정, 2026-07-04)

- **책 주인공 = 생성 캐릭터(루비), 변경 없음.** FactPack·Outline20·storyBible·이미지 참조 일관성·표지 "지은이(아이 실명)" 전부 현행 유지.
- **채팅에서만 화자 재배치:**
  - **질문자 = 루비**(생성 캐릭터 본인). in-world 목소리(반말·따뜻·상황을 던짐). 아바타 = 루비 초상.
  - **답변자 = 아이 실명(예: 별이)**. 아이는 루비 옆에 있는 **"보이지 않는 단짝"**.
- **핵심 프레이밍:** 루비가 별이에게 의지해 결정을 구하고 → 아이가 답하면 → **그 결정이 루비의 모험**이 되어 책에 기록된다. **별이(아이)는 책에 그려지지 않는다.** 채팅에서만 함께 있는 존재.
- 이 구조 자체가 각도 ②(역할역전)를 기본 뼈대에 내장한다("루비가 나(아이)를 필요로 한다").

**현행과의 차이 (근거: [ChatBubble.tsx:19](../../../src/components/ChatBubble.tsx#L19)):**
| | 현행(라이브) | 이 스펙 |
|---|---|---|
| 질문 버블 라벨/아바타 | "이야기 친구"(고정) / 마스코트 | **루비**(캐릭터명) / 루비 초상 |
| 답변 버블 라벨/아바타 | 캐릭터명(루비) / 루비 초상 | **아이 실명(별이)** / 아이용 기본 아바타 |
| 아이 실명 사용처 | 표지 "지은이"만(`authorName`, optional) | **매 턴 호칭** + 표지 |

## 3. ⚠️ Critical 가드 — "아이 이름 누수 방지"

**위험:** 채팅에서 루비가 "별이야, 손전등 켜줘!"라고 부르고, 그 **텍스트가 책 생성 입력으로 흘러 들어가면** → StoryAnalysis에 "별이"가 유령 인물(sideCharacters/mustInclude)로 추출 → factPack/storyBible/outline20 오염 → 책 본문에 **참조 이미지 없는 유령 2번째 캐릭터** → 이미지 일관성(핵심 차별점) 붕괴.

**⚠️ design-reviewer(2026-07-04) 정정 — 누수구멍 위치가 비대칭. 두 book-gen 경로는 다르다:**
- **진짜 누수구멍 = `chat-summary-titles`.** [`storyAnalyzer.ts:118-119`](../../../supabase/functions/_shared/pipeline/storyAnalyzer.ts#L118)가 `Q${i}: ${qa.question}\nA${i}: ${qa.answer}`로 **질문 텍스트를 통째 LLM에 넣는다.** 여기서 유령 인물이 추출됨.
- **`generate-story-pages`는 누수 안 함(직접적으론).** [`index.ts:304-305`](../../../supabase/functions/generate-story-pages/index.ts#L304)는 `effectiveAnswers.map(a => a.answer)` — **answer만 쓰고 question은 버린다.** 여기 strip 걸어도 무의미. 다만 이미 오염된 factPack/storyBible이 여기로 넘어오므로, **1차 오염을 chat-summary-titles에서 막아야** 하류가 안전.

**방어선 (defense-in-depth, 결정론 + 프롬프트):**
1. **결정론 strip (1차) — 지점: `chat-summary-titles`의 Q&A 입력 직전(`index.ts:89-90` `allAnswers`), factPack 생성 *이전*.** 신규 순수 helper `stripCompanionAddress(text, childName): string` — (a) 아이 실명 + 조사, (b) 2인칭 호칭("너/네가")을 제거/중립화. **질문 텍스트 + 답변 텍스트 양쪽**에 적용(아래 불변식 정정). `hintSanitizer.ts`의 `stripCharacterName`(이름+조사 strip, 단어내부 오검출 방지 테스트 보유) 재사용/확장. node:test 커버.
2. **프롬프트 규칙 (2차):** `storyAnalyzer`/book-gen 프롬프트에 "대화 상대(아이)의 이름·2인칭 호칭은 **등장인물이 아니다**. 모든 행동은 루비(또는 무주어)로 귀속하라" 명시.
3. **불변식 정정 (reviewer [심각]):** "답변엔 이름 없음"은 **거짓 가정**. 답변 경로는 힌트 클릭뿐 아니라 **자유 텍스트 입력**(`StoryStudio.tsx:1106` `handleSendMessage`)이고 Strong(6-8)은 자유입력 위주 → 아이/부모가 "별이가 갔어"를 칠 수 있음 → **strip은 질문+답변 양쪽에 건다.**
4. **검증 지점 정정:** A/B는 "20p 본문에 별이 0건"만이 아니라 **`StoryAnalysis.sideCharacters`/`mustInclude`에 childName 0건**을 로그로 확인해야 진짜 검증(오염은 여기서 시작).
5. **childName 전달 = top-level 필드로, character 객체엔 절대 안 넣음 (⚠️ 2026-07-04 최종리뷰 정정):** childName은 **Q&A를 소비하는 모든 edge**(story-questions·story-hints·chat-summary-titles·generate-story-pages·**generate-preview-pages**)에 **body top-level 필드**로 전달한다. 초기 초안은 "채팅 edge에만"이라 했으나 — strip은 book-gen/preview edge에서 일어나므로 그쪽이 childName을 **받아야** strip이 작동한다(안 주면 no-op = 누수). 단 childName은 **strip 대상으로만** 쓰고 LLM 프롬프트에 등장인물로 **주입 금지**, `characterBodySchema`/character 객체엔 **넣지 않는다**(book-gen이 인물로 오인 방지). 프론트는 4개 story-questions 호출 전부 + 나머지 4 edge 호출에 전달(총 8 지점).

## 4. 아키텍처 — 5각도는 기존 시스템을 **곱한다(안 엎는다)**

두 축은 **직교(orthogonal)**:

| 축 | 뜻 | 상태 |
|---|---|---|
| **Intent** (기존 `PHASE_INTENT_BY_THEME`, [questions.ts:37](../../../supabase/functions/_shared/prompts/questions.ts#L37)) | 질문이 *무엇에 관한가*(장소·인물·선택·갈등씨앗) | **유지** |
| **Angle** (신규 = 5각도) | 루비가 그걸 *어떤 게임 수로 던지나* | **위에 얹는 결정론 스케줄** |

- 매 턴 = (기존 intent) × (신규 angle). 기존 intent 매트릭스·회상(§7)·인과(§8)·품질(§9) 규칙은 그대로 실행되고, angle은 그 위에 "루비의 게임 프레이밍"을 부여.
- **angle 선택은 결정론(TS)** — LLM에게 각도를 고르게 두지 않는다(Goodhart: LLM은 한 각도를 남발해 금방 식음). intent 로테이션과 동일 철학. LLM은 **실행만**.
- **⚠️ design-reviewer [심각] — phase 경계 함정 회피. `getAngleForTurn`은 절대 문항번호에 하드코딩하지 않는다.** 라이브 로테이션이 이미 전역번호 modulo(`questions.ts:303` `(qNum-1)%len`, `:1116` `qNum%2`)를 쓰는데, `getChatPhase`(`types.ts:451-475`)는 `totalQuestions===planned`(sprout10/strong15)일 때만 정확하고 아니면 **비율 6등분 근사**로 빠진다. 그리고 `story-questions/index.ts:77-81`은 totalQuestions 누락 시 **15로 폴백** → Sprout인데 클라가 안 보내면 phase가 어긋남.
  - **결정: `getAngleForTurn(level, phase, indexWithinPhase)`** — 절대번호가 아니라 **phase 시작 오프셋을 재계산한 "phase 내 위치"**로 각도 결정(§6 표를 phase-상대로 재해석: 예 "D의 1번째=②, 2번째=⑤, 3번째=④"). §6 표의 절대 Q번호는 **설명용 예시**, 스케줄 진실은 (phase, indexWithinPhase).
  - **선행 조건 (plan에서 검증):** `story-questions`가 항상 올바른 `totalQuestions`(Sprout=10)를 받도록 클라 호출부(`StoryStudio.tsx`) 확인 + 폴백을 level 기반으로(`getQuestionCountForLevel(level)`) 교정 → getChatPhase가 정확 경로를 타게.
  - **경량 폴백(문서화):** 만약 phase-오프셋이 여전히 불안정하면, angle을 "phase당 우선 각도 목록"으로만 주고 **cap만 결정론 검사**(LLM이 phase 내 배치, TS가 초과 차단). one-way door 아님 — A/B로 판정.
- **주입 위치 = 전량 동적(user) 파트.** angle 정의·지침 **모두 동적부**에 둔다 → `buildStaticQuestionSystemBase` **diff = 0**(정적 base 무수정) → gpt-4o 캐시 무효화/재워밍 없음(절대룰 #2). (reviewer 경고: 정적 base를 건드리면 배포 직후 전체 cache-miss 재워밍 → A/B "느려졌다" 오판. 선행 스펙 §11이 택한 길을 따름.)

## 5. 5각도 정의 + 기존 규칙과의 정합

| 각도 | 뜻 | 기존 규칙과의 관계 |
|---|---|---|
| **① 즉각반영** | 아이 답의 핵심어가 다음 턴 첫 문장에 **물성·감각**으로 되돌아옴 | **신규 아님** = 선행 스펙 §8-1 인과 링크("직전 답 없어도 똑같을 장면이면 실패")의 게임-프레이밍. **바닥 기제, 매 턴 항상 ON.** 이 스펙은 "핵심어에 감각 묘사 부여"로 강도만 올림 |
| **② 역할역전** | 루비가 아이에게 의지("네가 앞장서줘") | 모델(§2)에 내장. 유능감(competence). |
| **③ 공모** | 속삭임·"우리만의 비밀 작전" | §9-2 문장 변주와 정합. 메타 아님(이야기 안 미션). |
| **④ 예측깨기** | 결과가 기대를 유쾌하게 배신 | **§8-1/§8-4와 텐션 → 화해 규칙(아래) 필수** |
| **⑤ 리추얼** | 함께 외치는 주문·카운트다운 | in-story 행동(메타회고 금지 규칙과 정합). |

**④ 예측깨기 ↔ §8 인과 화해 (반드시 명시):**
④는 아이 선택을 **무시하지 않는다**. 선택은 §8-1대로 **존중·반영**하되, *결과(세계의 반응)*에만 예상 밖 전개 1개를 얹는다.
- 예: 아이 "폴짝 뛰어!" → 선택 존중(뛴다) + 결과 서프라이즈(물고기 등에 착지). "뛴다"는 아이 것, 트위스트는 하류.
- 금지: 아이 선택 자체를 뒤집기(= "내 선택이 의미 없네"). cap(§6)으로도 보호.

## 6. 각도 스케줄 — 두 모드 **다른 곡선** (발달 근거)

두 연령은 다른 재미에 반응한다([memory: judge-from-user-perspective] — 발달 단계 + 시중 그림책 벤치마크).

- **Sprout (4-6, 전조작기) = 따뜻함·유능감 곡선.** 강: ②·⑤. 약: ④. 근거: 기대전복(④)은 "기대를 먼저 품고 뒤집힘"을 요구 → 구체적 조작기(6-8) 능력. 4-6의 기쁨 = 내 말이 현실이 됨(①) + 친구를 도움(②) + 같이 해냄(⑤).
- **Strong (6-8, 구체적 조작기) = 영리함·반전 곡선.** 강: ④·③. 약: ⑤. 근거: 반전·아이러니·전략을 즐김.
- **⑤ 리추얼 = Sprout는 "같은 후렴 반복"** (《달님 안녕》·《구름빵》 반복 후렴 = 숙달감·참여감). Sprout ⑤ ×2는 **서로 다른 2개가 아니라 하나의 시그니처 후렴을 2회**. Strong ⑤ ×1은 정점 유니크(반복하면 "어리다").
- **쉼표 턴:** 매 턴 스파이스는 특별함을 인플레 → 순수 ①만 있는 턴 확보(Sprout 3턴 / Strong 4턴).
- **"회수(payoff)"는 cap에 안 셈:** 표의 "② 회수"·"⑤ 회수"는 **앞서 발동한 각도의 결과를 되갚는 참조**지 새 인스턴스가 아니다(예: Strong ⑤는 D에서 1회 발동 후 E에서 그 리추얼의 여운을 회수 — cap ×1 유지). ⑤ 발동 카운트: Sprout ×2(같은 후렴 2회 실발동) / Strong ×1(정점 1회 발동 + E 회수).

### 6.1 Sprout (10문항) — 기존 phase A:1 B:1 C:2 D:3 E:2 F:1 위에

| Q | Phase | 각도 |
|---|---|---|
| 1 | A 도입 | 루비 등장·초대(①씨앗) |
| 2 | B 발견 | ① + **⑤ 후렴 첫 등장**(가볍게) |
| 3 | C 상승 | ① *(쉼표)* |
| 4 | C 상승 | ① + **③ 공모**(속삭임 작전) |
| 5 | D 절정 | ① + **② 역할역전**(루비가 의지) |
| 6 | D 절정 | ① + **⑤ 후렴 재등장**(합체) |
| 7 | D 절정 | ① + **④ 예측깨기**(승리 보상, 긍정) |
| 8 | E 해결 | ① + **② 회수**(루비가 고마워함) |
| 9 | E 해결 | ① *(쉼표, 따뜻)* |
| 10 | F 마무리 | ① 마지막 행동·무향 |

**cap:** ① 항상 · ② ×2 · ③ ×1 · ④ ×1(정점 긍정) · ⑤ ×2(같은 후렴).

### 6.2 Strong (15문항) — 기존 phase A:2 B:2 C:3 D:3 E:3 F:2 위에

| Q | Phase | 각도 |
|---|---|---|
| 1–2 | A 도입 | ① (쉼표·도입 — ④는 B부터, cap ≤4) |
| 3–4 | B 발견 | ① + **④** + **③ 밑밥** |
| 5–7 | C 상승 | ① + **③ 공모** · **④** |
| 8–10 | D 절정 | ① + **② → ⑤ → ④ 아크**(아래 §7) |
| 11–13 | E 해결 | ① + **②/⑤ 회수** · **④ 해결의 반전 1개** |
| 14–15 | F 마무리 | ① *(무향, 마지막 행동)* |

**cap:** ① 항상 · ② ×2 · ③ ×2 · ④ ×3–4 · ⑤ ×1(정점 유니크).

## 7. 절정 D = "쌓기" 아니라 "아크"

D에 ②·⑤·④를 독립 카드로 쌓지 말고 **하나의 감정 아크**로 잇는다:
> ② 루비 취약("나 무서워, 네가 앞장서줘") → 아이가 이끎 → ⑤ 합체("같이 외치자!") → ④/보상 승리.

취약 → 아이 주도 → 합체 → 승리. 이게 절정 한 장면의 감정 곡선. `getAngleForTurn`은 D 구간에서 이 순서를 반환.

## 8. 힌트 정합 (`story-hints`)

- 새 모델에서 힌트 = **루비에게 건네는 in-world 선택지**("🌸 꽃 냄새! / 🥖 빵 냄새!" + 항상 🎤 직접 입력).
- **선행 스펙 §9-1 계승:** 힌트 2개는 **발산적(divergent) 예시**지 정답 아님. "빛나는 나비야"류 완성 정답형 지양. 현재 질문(루비의 대사)의 의도·문법에 정합.
- 각도가 ③(공모)·⑤(리추얼)일 때 힌트 톤도 동기화(속삭임 선택지 / 외칠 주문 선택지).
- **양쪽 edge 동시 배포**(절대룰 #3) — 질문(루비 페르소나)과 힌트 드리프트 방지.

## 9. 변경 표면 (blast radius)

**Frontend (flag 게이트):**
- `ChatBubble.tsx` + `StoryStudio.tsx:1747` — 질문 버블 = 루비(명+초상), 답변 버블 = 아이 실명(+기본 아바타). **⚠️ reviewer: ChatBubble은 현재 authorName을 전혀 안 씀**(`character?.name`만) → 답변 버블에 authorName **신규 배선** 필요. AI 버블(현재 `undefined`→"이야기친구")을 루비명+초상으로. flag OFF → 현행 라벨.
- 아이 실명 수집: **캐릭터 생성 스텝에서 작가이름(`authorName`)을 필수 입력으로**(현재 optional·표지용 → required). 매 턴 루비 호칭 + 표지. 신규 스토리 **폴백 없음**(결정 2026-07-04). 계정 가입 아닌 호칭용 이름 1개라 "완전 익명 1회성"과 무충돌.
  - **⚠️ reviewer [경고] — 레거시 resume:** authorName 없이 저장된 **옛 스토리**를 이어하면 호칭이 깨짐("야, 손전등 켜줘"). 마이그레이션 없음 → **resume 시 authorName 없으면: (a) 이름 1회 입력 프롬프트 or (b) 채팅 한정 폴백("친구")**. 신규 생성엔 폴백 없음, **레거시 resume에만** 폴백. (실제 옛 저장분에 authorName 유무 = 런타임 데이터, plan에서 저장분 열어 확인.)
- childName 전달 = **top-level 필드**(character 객체 아님, §3-5). flag OFF → 미전달.

**Edge (flag 게이트, 전량 동적부):**
- **⚠️ reviewer [심각] `.strip()` orphan:** `validateRequestBody.ts`의 `storyQuestionsBodySchema`(:40-50)·`storyHintsBodySchema`(:52-62)는 **`.strip()`** — 스키마에 없는 필드 조용히 삭제. 현재 childName/authorName 필드 **0건**(grep) → 프론트가 보내도 지워짐 → 루비가 이름 못 부름(런타임 silent fail). **수정: 두 스키마에 `childName` optional 필드 추가**(character 객체 아닌 **body top-level** — book-gen이 쓰는 `characterBodySchema`엔 안 넣어 누수 표면 축소). `toEdgeCharacterPayload`(`bookTypes.ts:28-68`)는 무관(childName은 별도 top-level).
- `story-questions` — angle 스케줄(`getAngleForTurn`) + 루비 페르소나 지침을 **동적부**에 주입(정적 base diff=0, §4).
- `story-hints` — in-world 선택지 톤 + 각도 동기화(동적부). 화자(루비) 정합.
- `chat-summary-titles` — **여기가 strip 지점**(§3). Q&A 입력(`index.ts:89-90`) → `stripCompanionAddress`(질문+답변) → factPack 생성. `generate-story-pages`는 answer만 쓰므로(§3) strip 불요, 프롬프트 누수 규칙만.

**신규 순수 모듈 (node:test):** `getAngleForTurn(level, phase, indexWithinPhase)` · `stripCompanionAddress(text, childName)`(질문+답변, 조사 처리).

## 10. 무변경 (보호)

- 책 주인공(루비)·FactPack·Outline20·storyBible·이미지 참조 일관성·표지 "지은이" — **전부 현행**.
- 출력 포맷(plain-text 질문) → `validateGeneratedStoryQuestion`·CROWD·폴백 무변경.
- StoryMemory 계약·`renderRecentAnswersForPrompt`(선행 스펙) 무변경 — 그 위에 얹기만.
- gpt-4o 캐싱(절대룰 #2): **정적 base(`buildStaticQuestionSystemBase`) diff = 0.** 5각도 정의·지침 전량 동적부 → 캐시 무효화/재워밍 없음(§4, reviewer 경고 반영).

## 11. 안전 (전환 무료구간 → 최우선)

- **신규 flag `COMPANION_CHAT`** — OFF = 현 라이브와 동일(프론트 라벨·edge 페르소나·angle 미주입, childName `.strip()`으로 자동 제거). ON = 전체 경험. 즉시 롤백.
- **⚠️ reviewer [경고] — 프론트/edge flag 정합 + 2-flag 조합 폭발:**
  - 프론트 라벨 flag와 edge 페르소나 flag가 **한쪽만 켜지면 불일치**(라벨은 루비인데 페르소나는 관찰자). → **단일 소스 flag**로 프론트·edge 동시 게이트(빌드타임 env 공유 or 응답 플래그).
  - `COMPANION_CHAT` × `DIALOGUE_ENRICHMENT` **둘 다 E/F 프롬프트를 건드림**(enrichment는 `getCrowdSlotInstruction` E/F 메타회고 제거, angle은 E/F 각도). → **직교 유지 규칙: angle은 질문 *프레이밍*(페르소나·게임수), enrichment는 CROWD *슬롯 내용* — 다른 주입 지점**. 겹치면 안 됨. **4조합(OFF/OFF·ON/OFF·OFF/ON·ON/ON) 프롬프트 스냅샷 테스트**로 검증.
- **A/B 하네스**(선행 스펙 하네스 재사용/확장) — 6테마 × 2레벨 curl. 지표에 §3 StoryAnalysis 누수 로그 포함.
- **단계 배포:** flag OFF 배포(프론트+edge 양쪽 byte-동일 확인) → 내부 A/B → 만족 시 ON.
- 절대룰 #5(Sprout·Strong 양쪽)·#3(양 edge 동시 배포)·#8(캐릭터 일관성 흐름 보호 = §3 가드가 지킴).

## 12. 신규 에이전트 — "대화 몰입 judge" (이 스펙 밖, 후속)

기존 judge(`book-gen-judge`)는 **책**을, `reviewer`는 **코드**를 채점한다. **채팅 경험을 채점하는 눈은 없다.** 이 변경의 성패 = "취조가 아니라 게임처럼 느껴지나". → 시뮬레이션 대화를 **비취조·in-world 목소리·choice→consequence·5각도 cap 준수·아이이름 누수 0** 기준으로 채점하는 에이전트.

**✅ 승인·신설(2026-07-04):** `.claude/agents/dialogue-immersion-judge.md` — 이 브랜치에서 **먼저** 만든다(구현 착수 전). A/B 판정에 사용. `book-gen-judge` 컨벤션(적대적 채점·근거 인용·근본원인 진단) 계승.

## 13. 수용 기준 (A/B 지표)

- **in-world 목소리:** 질문이 관찰자("무엇을 했을까?")가 아니라 루비 대사(상황 던지기)로. 관찰자형 0/24 목표.
- **choice→consequence(①/§8-1):** 아이 답 핵심어가 다음 턴에 물성으로 재등장. "직전 답 없어도 똑같을 장면" = 실패.
- **각도 cap 준수:** 스케줄대로(예측깨기 남발 0, Sprout 후렴 반복 2회).
- **곡선 차별:** Sprout 따뜻함(②·⑤ 우세) vs Strong 영리함(④ 우세) 실측 구분.
- **아이 이름 누수 0 (2단):** ① `StoryAnalysis.sideCharacters`/`mustInclude`에 childName 0건(오염 진원, §3) + ② 생성된 20p 책 본문에 아이 실명·2인칭 0건. 자유입력에 이름 넣은 케이스도 통과해야.
- **호칭 배선 실동작:** 루비 질문에 childName이 실제로 등장(`.strip()` orphan 회귀 아님) — edge 로그로 childName 수신 확인.
- flag OFF = 프론트+edge 양쪽 현행 byte-동일. `npm run typecheck`(=tsconfig.app.json) + `npm test` 그린. reviewer + design-reviewer 통과.

## 14. design-reviewer(2026-07-04) 대응표

| 발견 | 심각도 | 대응 |
|---|---|---|
| 누수구멍 위치 비대칭 — 진짜 구멍은 `chat-summary-titles`(`storyAnalyzer.ts:119` 질문 통째 주입), `generate-story-pages`는 answer만 씀 | [심각] | §3 정정: strip 지점 = chat-summary-titles Q&A 입력 직전(factPack 이전). generate-story-pages는 프롬프트 규칙만. |
| "답변엔 이름 없음" 불변식 거짓 — 자유입력(Strong) 반례 | [심각] | §3-3: strip을 **질문+답변 양쪽**에. |
| `getAngleForTurn` phase 경계 함정(전역번호 modulo + totalQuestions 15 폴백) | [심각] | §4: 스케줄을 **phase-상대(indexWithinPhase)**로. totalQuestions=level 기반 교정. 경량 폴백 문서화. |
| `.strip()`이 childName 조용히 삭제(스키마 필드 부재) = orphan | [심각] | §9: `storyQuestions/HintsBodySchema`에 childName **top-level 필드 추가**(character 객체 아님). |
| 정적 base 변경 = 캐시 재워밍 | [경고] | §4·§10: 5각도 전량 **동적부** → 정적 diff=0. |
| 프론트 화자 재배치 blast radius(ChatBubble authorName 미배선) + 레거시 resume | [경고] | §9: ChatBubble authorName 신규 배선. 레거시 resume 폴백. |
| flag OFF byte-동일 + 2-flag(×enrichment) E/F 조합 폭발 | [경고] | §11: 단일소스 flag(프론트/edge 정합) + 직교 규칙 + 4조합 스냅샷 테스트. |

**여전히 열린 (plan/구현에서 결정·검증):**
1. **아이 답변 버블 아바타** — 기본 아바타 vs 이니셜 vs 이모지 (UI 전용, 책 무관).
2. **레거시 resume 폴백 형태** — 이름 재입력 프롬프트 vs 채팅 폴백("친구"). **런타임 데이터 확인 필요**: 옛 저장분에 `customCharacter.authorName`이 실제 담겨있나(코드만으론 판단 불가, 저장분 열어야).
3. **경량 폴백 발동 여부** — phase-상대 스케줄이 불안정하면 "phase 우선각도 + cap만 결정론"으로. A/B로 판정(one-way door 아님).
4. **비용** — angle 동적부 주입 토큰 증가분(uncached) 측정.

## 15. Out of scope (이 스펙 아님)

- 책 주인공 변경(아이가 주인공 / 버디물) — 사용자가 "루비 유지" 확정(§2).
- 선행 스펙(§7·§8·§9·§10) 재작업 — 계승만.
- 실물책·TTS·STT(v2).
- ~~"대화 몰입 judge" 에이전트 구현~~ — ✅ 완료(`.claude/agents/dialogue-immersion-judge.md`, 이 브랜치). A/B **하네스(probe 스크립트)** 구현은 feature 구현 스코프.
