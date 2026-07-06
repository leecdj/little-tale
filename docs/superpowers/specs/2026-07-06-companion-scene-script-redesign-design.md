# Companion 장면 대본(Scene Script) 재설계 — Design

**Goal:** Sprout companion 대화의 4대 실측 결함 — ① 질문-선택지 문법 불일치, ② 장면-고정값 어긋남, ③ 턴마다 새 요소 난입(중구난방), ④ 비트 과잉 규정으로 인한 부자연스러운 전환 — 을 프롬프트가 아닌 **구조**로 제거한다. 핵심: 세션 시작 시 1콜 "장면 대본" + 10턴=5장면 매핑 + 질문-선택지 페어 템플릿(LLM은 슬롯만).

**결정 근거:**
- 실측(2026-07-06, 트럼프/지은 세션): "어느 쪽 먼저 가볼까?"→"✨ 반짝반짝!"(문법), "울타리를 어떻게 넘어갈까?"→"🪜 나무 막대기!"(명사 단독), 반짝벌레→그림자→발자국→강아지→파랑새→곰→울타리→가시나무(난입), "웃긴 생각이 떠올랐어"(선택과 무관한 강제 셋업 잔류).
- Deep research(2026-07-06, 22소스 108주장 추출·15주장 적대검증 3-0 통과) — 아래 "리서치 근거" 표.
- 사용자 확정 제약: (1) 연속감+선택지 완성도 **동급, 전면 재설계** (2) 턴당 1콜 유지·세션 시작 플래너 1콜 허용 (3) 10턴 고정·장면 묶기 OK (4) **문법 보장 우선, 템플릿 허용**. goal은 세션당 2개 노출 유지(테마당 풀 4개, 시드 로테이션 — 풀 확장은 후속 콘텐츠 작업).

**Scope:** Sprout companion 분기(`companionNative`) 한정. flag OFF·Strong 경로 **byte-동일**. gpt-4o 유지(절대룰 #2).

**Supersedes / 유지 (2026-07-05-companion-choice-pixar-design.md 대비):**
- 대체: § ① `BEATS_SPROUT` 10비트 스케줄 → 5장면×2턴(`SCENES_SPROUT`). § ② choices 비트별 LLM 생성 규칙 + verbatim value 계약 → 페어 템플릿 + optionId. § ④ 단일 콜 계약의 choices 생성 → say+slots 계약.
- 유지: D1 응답 shape(question/sayBubbles/hints/hintType), D2 display/value 프론트 배선, D5 캐싱 하한(재검증 필요), D6 파생·멱등 원칙, D7 버블 TTS, D9 폴백 철학(본 spec에서 강화), D10 mustInclude 주입 인터페이스(소스만 optionId 기반으로 교체).

---

## 리서치 근거 (문제 ↔ 검증된 선례)

| 문제 | 근거 | 소스 |
|---|---|---|
| ① 문법 불일치 | 선택지는 "명확한 행동"이어야 하고 버튼 텍스트만으로 뭘 하는지 알 수 있어야 함(공식 저작 가이드) | Failbetter/Fallen London writer guidelines (✓3-0) |
| ① | 서술-선택지 인칭 고정 짝 규칙을 스타일 가이드로 강제 | Choice of Games 심사 기준 (✓3-0) |
| ① 기법 | GPT-4는 수치 제약을 자주 무시 → 검증 레이어 필요. 문법 마스킹은 비일관, **수리(repair) 반복**이 결정적 | Mathemyths CHI 2024 (✓3-0) · SINE · G-KMS |
| ② verbatim 위치 | verbatim 고정 텍스트는 **장면 경계에만**, 흐름 중간 금지 | Dramamancer (✓3-0) |
| ③ root cause | "이야기 뒤에 ground truth가 없으면 즉시 ungrounded로 체감" · Chekhov's Armory(새 요소 대신 이전 요소 재사용) | Hidden Door 설계 리뷰·인터뷰 |
| ③ | AI가 맥락 밖 요소를 던지면 아이 "모르겠어" 응답 5배(9.9% vs 1.8%) | Mathemyths (✓2-1) |
| ③ | yes-and(직전 수용→확장) 밀도가 일관성을 만듦 — 체크 가능한 계약 | SPOLIN (arXiv 2004.09544) |
| ④ 비트 강제 | 비트를 턴에 강제하지 말고 다음 저작 비트를 향해 "치유(heal)" · 저작 비트는 조건 충족 시 발화 | Emily Short waypoint · Drama Llama (✓3-0) |
| ④ | 비트마다 transition-in(직전 주제와 연결하는 이음새)을 명시 저작 · loop/trapdoor(매 턴 새 재료 금지) | Façade AIIDE05 · Ingold(inkle) |
| 플래너 | 전체 스토리라인 사전 계획(static schema)이 턴별 즉흥 계획보다 일관성 우수 | plan-and-write (arXiv 1811.05701) |
| 유지 근거 | 2-선택지 응답률 90.9%(4-7세 최고, 회상형 33%) · 턴당 단순 질문 1개 · 질문 대상은 "다음 행동"(✓3-0) · 예측 가능한 문형은 이 연령대에 안정감 | StoryPal IDC25 · Mathemyths · StoryBuddy CHI22 |

---

## 아키텍처 (4층 → 5층)

```
① 구조층(결정론)   SCENES_SPROUT: 10턴 = 5장면×2턴 — 장면·턴역할 스케줄
② 대본층(세션 1콜) companionScenePlan: 팔레트 재료를 "이야기"로 엮은 장면 대본 = ground truth (신규)
③ 데이터층(저작)   팔레트 구조체 승격 — goal/helper/위기해결의 문형까지 사전 저작 (Tier 1)
④ 상태층(파생·멱등) deriveGameState: optionId 기반 resolve (verbatim 텍스트 매칭 폐기)
⑤ 생성층(LLM)      턴당 1콜 { say(자유 버블), slots(명사·동사구 조각) } — 질문·선택지는 코드가 렌더
```
**원칙:** 대본이 *무엇이 왜 이어지는지*를, 템플릿이 *문법*을, LLM이 *목소리(장면·감정·의성어)*만 담당한다.

---

## ① 대본층 — companionScenePlan (세션 1콜)

### 배선·타이밍
- 스토리 시작 시(테마·캐릭터 확정 직후) 프론트가 `story-questions`를 **`planOnly` 모드**로 1콜(신규 Edge Function 아님 — 배포 단위 1개 유지, 절대룰 #3 리스크 최소화). 결과 JSON을 sessionStorage에 저장, 이후 매 턴 요청에 동봉.
- **Q1 병렬:** 첫 배경은 현행대로 variationSeed 결정론 → 플래너에 고정 입력으로 전달. Q1 콜과 플래너 콜을 병렬 발사 — 체감 시작 지연 0. 대본은 Q2부터 소비. 플래너 실패 시 Q1 진행 중 **백그라운드 재시도 1회**, 그래도 실패면 default plan.

### 계약
```jsonc
// 입력: theme, variationSeed, heroName/type, childName, bookLanguage,
//        팔레트(배경4 · goal 후보 2(로테이션 적용됨) · helper 후보 2 · goal별 challengeSet 페어 · 시작 배경(고정))
// 출력:
{
  "scenes": [
    { "id": "S1", "turns": [1,2], "role": "도입", "stage": "숲속 산책길",   // stage ∈ palette.backgrounds
      "props": ["나뭇잎", "새"],                                            // 이 장면에서 등장 가능한 소품
      "transitionIn": null, "mood": "설렘" },
    { "id": "S2", "turns": [3,4], "role": "계기",
      "transitionIn": "발자국이 큰 나무 쪽으로 이어져 있었어", ... },
    // S3(위기)·S4(절정)는 goal 후보별 변형 2개 — goalVariants: { "adventure.goal.0": {...}, "adventure.goal.1": {...} }
    //   각 변형: 위기 등장의 goal 인과 한 줄("보물 동굴로 가는 길목에 …") + stage + props
    { "id": "S5", "turns": [9,10], "role": "마무리", ... }
  ],
  "callback": { "prop": "나뭇잎", "at": "S4" }   // Chekhov: 도입~계기 소품 1개를 절정에서 재사용
}
```

### 플래너의 권한 경계 (코드가 검증)
- **허용:** 팔레트 요소의 선택·배열·연결. 이음새(transitionIn)·goal 인과 각 **한 줄** 자유 작문(say와 동일 콘텐츠 규칙 적용).
- **금지(validator가 거부):** stage가 backgrounds 밖 · goal/helper 후보 변형 · challengeSet 임의 교체 · 새 인물 발명. 구조 슬롯은 전부 팔레트 문자열 대조.
- 실패·불량 시 `buildDefaultScenePlan(theme, seed)` — 팔레트에서 순수 코드 조립(범용 이음새 문구 포함). fail-open.

### resume 원칙
"대화가 진실의 원천"(기존 Q1 역파생 원칙 계승): resume 시 대본이 sessionStorage에 없으면 **재생성 금지**(ground truth가 중간에 바뀌면 안 됨) → default plan + 이미 나온 답(optionId) 우선으로 재구성.

---

## ② 구조층 — 10턴 = 5장면 × 2턴 (SCENES_SPROUT)

| 장면 | 턴 | 턴 역할 | 연속성 규칙 |
|---|---|---|---|
| S1 도입 | Q1–2 | 인사+놀이 선택(Tier2) / 무대 탐색(Tier2) | 같은 무대, Q2는 Q1 선택의 연장 |
| S2 계기 | Q3–4 | 목표 선택(Tier1) / 조력자 선택(Tier1) | 목표 발견이 S1 탐색에서 자라나옴(대본 이음새) |
| S3 위기 | Q5–6 | 위기1 해결 선택(Tier1) / 해결 실행+전진(Tier2) | 위기는 goal 인과로 등장, Q6=같은 무대에서 해결의 여파 |
| S4 절정 | Q7–8 | 위기2(유머) 해결(Tier1) / 목표 달성·축하(Tier2) | Q8에 Chekhov 콜백 소품 등장 |
| S5 마무리 | Q9–10 | 여운(Tier2) / 작별(Tier2) | 새 요소 0, 회상만 |

### 연속감을 만드는 4개 장치 (각각 담당 지점이 다름 — 전부 필수)
1. **턴→턴: yes-and 첫 버블** — 직전 선택의 실행·결과가 반드시 첫 버블(기존 R1 stem 검증 유지·강화). 선택 아닌 새 사건은 '~하던 그때' 연결(현행 규칙 유지).
2. **장면 안: 같은 무대 + 신규 요소 예산 0** — 장면 내 두 번째 턴은 새 인물·장소·소품 등장 금지. 새 요소는 **장면 경계에서만**, 대본이 선언한 것만.
3. **장면→장면: transitionIn** — 플래너가 쓴 이음새 한 줄이 직전 장면의 결과를 새 장면으로 연결(Façade transition-in 패턴).
4. **이야기 전체: goal 실 + Chekhov 콜백** — 모든 위기·전진이 "goal로 가는 길 위"에서 발생함을 대본이 명시. 절정에 초반 소품 콜백.

### 정직성: branch-and-bottleneck
장면 중간의 자유 선택(Q2·Q6 등)은 **둘 다 다음 장면으로 수렴**한다(상용 CYOA 표준 기법). 구조를 바꾸는 선택 = goal·helper·위기 해결. 4-6세의 체감 agency는 "내 선택이 다음 첫 버블에 즉시 반영"(yes-and)에서 나온다.

### 기존 계약 정합
- 문항 수 10 유지 → `PREVIEW_AFTER_QUESTION=4` = S2 종료 지점(목표·친구 확정 순간) — 미리보기 삽화 지점으로 서사상 더 자연스러움. summary Phase A–F 매핑(질문 번호 기반) 무영향.
- 비트별 강제 셋업 지시("웃긴 생각이 떠올랐어" 류)는 turnGuide에서 **전부 제거** — 전환은 대본 이음새가 대체.

---

## ③ 생성층 — 페어 템플릿: "LLM은 슬롯만, 문장은 코드가"

### 턴 계약의 역전
현행: LLM이 질문·선택지 전문 생성 → 코드 사후 검증(문법 사고 누수). 신규: **LLM 출력 = 자유 버블(lead-up) + 슬롯**, **질문 버블·선택지 = 코드가 템플릿 렌더**. 질문과 선택지가 같은 슬롯에서 렌더되므로 문법 일치는 검증 대상이 아니라 **구조적 보장**이 된다.

```jsonc
// LLM 턴 출력 (Tier 2 예: Q2 탐색)
{ "say": ["우리가 나뭇잎 배를 띄우니까 물결이 반짝반짝 춤춰!",
          "어? 저기 봐 — 반짝이는 벌레들이 춤추고 있고, 그 옆엔 커다란 버섯도 있어!"],
  "slots": { "optionA": { "noun": "반짝이는 벌레", "emoji": "✨" },
             "optionB": { "noun": "커다란 버섯",   "emoji": "🍄" } } }
// 코드 렌더 (템플릿 "{A}랑 {B} 중에 뭐부터 볼까?" ↔ "{N} 먼저 보자!"):
//   질문 버블: "반짝이는 벌레랑 커다란 버섯 중에 뭐부터 볼까?"
//   카드: "✨ 반짝이는 벌레 먼저 보자!" / "🍄 커다란 버섯 먼저 보자!"
```
- Tier 1 턴(goal/helper/위기)은 slots 자체가 불필요 — LLM은 lead-up 버블만, 질문·선택지는 팔레트 저작분 그대로.
- say는 여전히 LLM 전권(장면·감정·의성어) — LLM의 강점이 사는 곳.

### Tier 1 — 완전 저작 (팔레트 구조체 승격)
```ts
// GOAL_HINT/HELPER_HINT 문자열 → 구조체
type AuthoredOption = {
  id: string;        // "adventure.goal.0" — 상태 추적(optionId)
  label: string;     // "보물 찾기" — 명사형, mustInclude·요약용 (≥2자 stem 저작 보장, D10)
  display: string;   // "💎 반짝이는 보물을 찾자!" — 카드 UI
  value: string;     // "반짝이는 보물을 찾기" — answers→book-gen에 흐르는 자연 행동구
};
// ChallengeSet — 위기·질문·해결 2개를 한 단위로 저작 (LLM 대안 발명 폐지)
type ChallengeSet = {
  crisis: string;            // "아기 곰이 길 한복판에서 잉잉 울며 길을 막음"
  crisisQuestion: string;    // "어떻게 하면 아기 곰을 달래 주고 지나갈 수 있을까?"
  solutions: [AuthoredSolution, AuthoredSolution];  // 각각 { id, display, value, item } — item은 mustInclude 앵커
};
```
- `JOKE_HINT`는 선택지에서 제외, **say 유머 flavor 씨앗**으로만 유지(위기2의 웃긴 해결은 저작된 solutions가 담당).
- 저작량: 6테마 × 4세트 × (질문1+해결2) + goal/helper 각 4개 문형 — 유한한 1회 편집 작업.

### 위기-해결 저작 루브릭 (전 세트 편집 검수 게이트)
1. **위기와 해결 2개를 한 단위로 저작·검수** — 위기 서술이 해결을 "부르는" 형태(울고 있는 곰→자장가/꿀단지, 어두운 동굴→빛).
2. **인과를 아이가 한 문장으로 이해**: "X하면 → Y돼서 → 지나갈 수 있어" 성립해야 통과.
3. **직관적 반대 스키마**(시끄러움↔자장가, 어둠↔빛, 무너짐↔다시 쌓기) — 팔레트 주석의 기존 원칙을 검수 게이트로 승격.
4. **둘 다 성공 가능**(정답/오답 아님).
- 기존 억지 인과 항목(예: adventure "곰이 길을 막음→손전등 반짝이기") **재저작 대상**.

### Tier 2 — 템플릿 + LLM 슬롯
- 대상: Q1 놀이 · Q2 탐색 · Q6 전진 · Q8 축하 · Q9 여운 · Q10 작별.
- 턴 역할별 질문 골격을 저작하되 **변형 2–3개를 variationSeed 로테이션**(문형 반복 완화). 선택지 골격 = `"{이모지} {동사구}자!"` 계열.
- 트레이드오프(의도됨): 질문 골격이 세션 간 반복. 근거: 4-6세에게 예측 가능한 문형은 안정감·응답률에 유리(리서치), 사용자 "문법 보장 우선" 확정. LLM 다양성은 say에 존재.

### 한국어 조사 — koreanJosa.ts (순수 유틸)
```ts
// 받침: (code-0xAC00)%28 !== 0. '으로/로'는 ㄹ받침(%28===8)이면 '로'.
josa("버섯","이/가")→"버섯이" · josa("벌레","이/가")→"벌레가" · josa("막대기","으로/로")→"막대기로" · josa("연필","으로/로")→"연필로"
```
슬롯 검증에 "한글 종결" 포함(영어·숫자·이모지 꼬리 차단).

---

## ④ 상태층 — optionId (verbatim 계약 폐기)

- 저작 선택지 전부에 `id`. 프론트가 답 저장 시 `{question, answer, optionId?}` — **additive**, 기존 데이터·Strong 무영향.
- `deriveGameState`: optionId 우선 resolve, 없으면 기존 텍스트 매칭 폴백(구 세션 resume 안전). GameState 확장: `goalId`·`helperId`·`sceneId`.
- **D10 mustInclude 재작성(단순화):** 텍스트 substring·stem 휴리스틱 → `[대본 배경, goal.label, helper.label, 선택된 solution.item ×2]` ID 직조회. 인터페이스(chat-summary-titles 주입)는 유지, 소스만 교체. 호출부: `chat-summary-titles/index.ts:97` 1곳(allAnswers에 optionId 동봉으로 흡수).
- `validateCompanionOutput`의 verbatimValueOptions 검증(2b)은 Tier1에서 **소멸**(LLM이 choices를 안 만드니까).

---

## ⑤ 검증·수리·폴백 스택

| 층 | 시점 | 내용 |
|---|---|---|
| 대본 검증 | 세션 시작 1회 | 구조 슬롯 팔레트 대조(발명 차단) → 실패 시 default plan |
| say 검증 | 매 턴 | 기존 유지(1인칭·40자·의성어·yes-and stem·referent) + **신규: say 물음표 금지**(질문은 코드 렌더 — LLM 질문 중복 차단) |
| 슬롯 검증 | 매 턴 | 한글 종결·길이·금지어·say 등장(S3 계승) |
| **결정론 수리** | retry 전 | 어미 정규화("-기"→"-자")·이모지 스트립·공백 정리 — 재생성보다 수리 우선(G-KMS) |
| retry | 수리 불가 시만 | 기존 best-of 패턴 유지 |
| **완전 폴백 턴** | LLM 콜 실패 | 대본+템플릿만으로 코드가 턴 전체 생성(간단 say+질문+선택지) — 진행이 LLM 없이 절대 안 막힘. 현행 D9(story-hints 우회)보다 강함 |

### 폴백 품질 사다리 (사용자 QA 확정)
원칙: **폴백일수록 더 결정론적** — 잃는 것은 표현의 맛, 문법·구조·연속성은 어느 단계도 안 깨짐. 에러 노출·진행 막힘 0.
- A(플래너 실패→default plan): 체감 거의 없음 — 무대·위기 페어링·콜백은 결정론 동일, 맞춤 이음새만 범용 문구로. **현행 운영 수준보다 위.**
- B(검증 실패→수리): 품질 무손실.
- C(턴 콜 실패→코드 턴): 1턴 한정 "밋밋함"(의성어·감정 flavor 부재). 최악의 턴이 "문법 틀린 턴"→"심심한 턴"으로 바뀜.
- **폴백률 로깅**: 단계별 카운트를 함수 로그에 남김. 임계(제안: C > 1% of turns) 초과 시 개선 트리거.

### 캐싱 (절대룰 #2 / D5 재검증)
LLM 계약이 얇아져 static base 축소 위험 → 정체성·톤·안전 하드룰·say 규칙·slots 스키마를 static base에 유지해 **≥1024토큰 프리픽스** 확보, 재작성 후 토큰 실측. 대본·장면·상태는 dynamic. 플래너 콜은 세션 1회(캐싱 영향 미미).

---

## 배선 / 블라스트 반경

**신규**
- `_shared/prompts/companionScenePlan.ts` — 플래너 프롬프트 · plan validator · buildDefaultScenePlan
- `_shared/prompts/companionTemplates.ts` — 턴 역할별 페어 템플릿 · 렌더러
- `_shared/koreanJosa.ts` — 조사 유틸(node:test)

**수정 (전부 companionNative 분기 내)**
- `companionPalette.ts` — 구조체 승격 + 루브릭 재저작(편집 포함)
- `companionBeats.ts` — `BEATS_SPROUT` → `SCENES_SPROUT`(5장면×턴역할)
- `companionGameState.ts` — optionId resolve · scenePlan 소비 · mustInclude 재작성
- `companionQuestion.ts` — static base(say+slots) 재작성 · turnGuide 대폭 축소(대본 주입이 대체)
- `companionResponse.ts` — 렌더 질문 버블 합성 · choices=렌더 결과
- `storyQuestionValidation.ts` — 슬롯 검증·say 물음표 금지·수리 함수(verbatim 2b 소멸)
- `story-questions/index.ts` — planOnly 분기 · plan 수신 · 템플릿 조립
- `StoryStudio.tsx` — 플래너 병렬 콜 · plan sessionStorage · optionId 저장/전달
- `chat-summary-titles/index.ts:97` — mustInclude derive 호출부(allAnswers 형태 변화 흡수)

**불변 (byte-동일 가드 대상)**: Strong/flag OFF 전 경로(`questions.ts`·story-hints), `companionChat.ts`(Strong+flag ON), book-gen·이미지·characterLock·generate-tts, `PREVIEW_AFTER_QUESTION`, summary Phase 매핑. 기존 프롬프트 문자열 diff 가드 테스트 패턴 유지.

---

## 검증 게이트

- **유닛(node:test):** josa · 템플릿 렌더 · plan validator · buildDefaultScenePlan 멱등 · deriveGameState(optionId+텍스트 폴백) · 수리 함수 · SCENES_SPROUT 스케줄.
- **byte-동일:** flag OFF · Strong+flag ON 프롬프트 diff 테스트.
- **R1 게이트 재실측:** value가 자연 행동구로 바뀌므로 6테마 end-to-end coverage ≥ 0.6 재확인(ID 기반 mustInclude라 통과 확률 상승 예상).
- **실측 judge:** on-fork 프로브 완주 N≥3 → dialogue-immersion-judge. 특히 "이어진다" 체감(연속성 4장치) 항목.
- **캐싱:** static base 토큰 실측 ≥1024.
- **폴백률:** 단계별 로깅 확인.

## 구현 프로토콜 (사용자 확정)

각 태스크 완료 시 **리뷰 체크포인트**. 설계와 현실이 어긋나는 구간(계약 충돌·예상 밖 의존성·품질 미달) 발견 시 **멈추고 옵션 A/B/C + 트레이드오프 + 추천**으로 사용자에게 질문 — 임의 설계 변경 금지. (작업계약 "객관성" 조항과 동일 정신.)

## 정직한 천장 / Non-goals

- 질문 골격의 세션 간 반복은 의도된 트레이드(문법 보장 우선). 완화 = 골격 변형 로테이션 + say 다양성.
- 장면 중간 선택은 수렴형(branch-and-bottleneck) — 구조 분기는 goal 하나(+해결 flavor).
- goal 풀 확장(4→6+)·Strong 3선택은 이 구조 위에 선형 확장 가능 — 후속.
- "아이가 발명"(자유입력·STT)은 v2 — 기존 spec과 동일.
