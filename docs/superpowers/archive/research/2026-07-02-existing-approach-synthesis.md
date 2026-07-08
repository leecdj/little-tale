# 기존 질문/힌트 접근 종합 + 입력 강화 배선 계획 (2026-07-02)

> 담당: 코드 현실 + 통합. 감사(`2026-07-02-dialogue-engine-audit.md`)와 스펙(`2026-07-02-dialogue-engine-redesign-design.md`)을 코드로 검증하고, **입력 강화 메커니즘의 정확한 배선 지점(파일:라인, 함수 시그니처 변경)**을 낸다. 추측 없이 코드 인용.

---

## 0. 핵심 결론 (먼저)

- **감사의 근본원인 진단은 코드로 정확히 재현된다.** 특히 `storyMemory.ts:62-65`의 `locations/sideCharacters/objects/openCommitments = []` 하드코딩과, coveredIntents가 story-questions에서 **의도적으로 미전달**(`story-questions/index.ts:137-149` 주석 "coveredIntents는 의도적 미전달(deferred)")이 문제 2·3·4·5의 구조적 뿌리다.
- **스펙의 (c) json_object 전환은 불필요하고 위험하다.** 입력 강화(엔티티/약속/intent 누적 → 프롬프트 동적부 주입)는 **출력 포맷을 안 바꾸고도** 전부 가능하다. design-reviewer 우려(검증 파괴·폴백·죽은코드)를 피하려면 (c)를 버리고, 이미 존재하는 `src/lib/storyMemory.ts` M1 merge를 **프로덕션에 배선**하는 쪽이 정답.
- **coveredIntents는 클라 relay 없이 양쪽에서 결정론 재계산 가능하다** (아래 §3에서 코드로 증명). 이건 (c)의 핵심 정당화 근거를 무너뜨린다.

---

## 1. 이미 있는데 왜 못 막나 (모듈별 정밀)

### 1.1 `buildOpenerExclusion` (openerVariety.ts:36-45) — 문제 1(반복)
- **겨냥**: "어떤 ~일까?" 도입어 단조.
- **작동**: `classifyOpener`가 8종 도입어(어떤/어디/누구/왜/어떻게/만약/그다음/무엇)를 substring으로 분류(`:7-24`), 2회+ 사용 시에만 배제 라인 방출(`:42` `n >= 2`).
- **왜 부족한가**: (a) **2회+ 기준** → 1.5~2회 반복은 못 잡음(감사와 일치). (b) `무엇` 마커가 `["무엇","뭘","뭐"]`(`:15`)라 "무슨 일이…"의 "무슨"을 못 잡음 — 감사 문제 1의 대표 반복문 "무엇이 있었/들렸/숨어있었을까"는 **동사(있었/들렸/숨어있었)만 바뀌고 도입어 골격이 동일**한데, classifyOpener는 도입어만 보고 이 골격 반복을 전혀 감지 못함. (c) `buildDeterministicStoryMemory`가 `deriveUsedOpeners`로 usedOpeners를 렌더에 넣지만(`storyMemory.ts:61`), 이건 "이미 쓴 도입어 리스트" 정보일 뿐 **골격 유사도 억제가 아님**.
- **결론**: opener 레벨 억제는 얕다. 반복의 진짜 축은 **문장 골격(Wh-동사 슬롯)**이라 도입어 dedup으론 못 막음.

### 1.2 `buildCreativeQuestionGuide` (questions.ts:1240-1263) — 문제 1·6
- **겨냥**: 네비게이션("어디로")·표면("무슨 색") 배제, 발명·궁금·감각·내면 유도. 동적(user)부 주입(`story-questions/index.ts:152,155`)이라 캐시 무관.
- **왜 부족한가**: **지시(prompt)일 뿐, `validateGeneratedStoryQuestion`에 대응 검증 규칙이 0.** `validateGeneratedStoryQuestion`(storyQuestionValidation.ts:223-301)이 검사하는 건 칭찬/빈칸/①②/물음표수/키워드반영/PhaseD갈등/문장수/복붙-echo뿐 — "창작형인지"는 안 봄. LLM이 가이드를 무시해도 통과. temperature 0.8(`index.ts:184`) + 매 턴 같은 THEME_QUESTION_EXAMPLES(`questions.ts:390-430`)가 같은 골격을 오히려 강화.

### 1.3 `buildHintCallbackGuide` (questions.ts:1286-1293) + `buildCreativeHintGuide`(:1269-1280) — 문제 2·4
- **겨냥**: R1-A. 힌트가 아이가 앞서 만든 요소(장소·물건·인물·약속)를 "관련 있을 때만" 이어줌.
- **왜 부족한가**: 힌트 LLM은 `conversationContext`(전체 Q&A 원문, `story-hints/index.ts:374-376`)를 **자연어로** 볼 뿐, **질문이 겨냥한 intent/엔티티를 구조화해서 받지 못함**. "관련 있을 때만"은 LLM 판단에 맡겨져 실측에서 미미(감사). 질문↔힌트 의미 정렬(문제 2)은 여기서 안 풀림 — 힌트는 질문 **텍스트**만 보고 질문이 무슨 intent였는지 모른다.

### 1.4 CROWD (`getCrowdSlotInstruction` questions.ts:1089-1140 + `getPeerCrowdResearchRules` :228-267) — 문제 6
- **겨냥**: 턴별 Prompt 유형 슬롯(Completion/Wh-감각발견/Open/Recall/Distancing). 2026-06-30에 "Wh-"를 "색·모양 요청"에서 "감각·발견"으로 재정의 → 표면질문 22/24→0 실측(C4 종결).
- **왜 부족한가 (문제 6 잔존)**: **CROWD 슬롯과 PHASE_INTENT가 서로 모른다.** E/F Phase는 `getCrowdSlotInstruction`이 `"Recall — 지금까지 가장 두근거렸던 순간이나 선택"`(`:1131-1136`)을 지시하는데, 같은 Phase의 `PHASE_INTENT_BY_THEME[*].E/F`는 `[ACTION, RELATION, WORLD/CHOICE/CHALLENGE]`(`:38-39,46-47 등`)로 **감정 회상 intent가 없음**. 즉 한 프롬프트 안에서 CROWD는 "가장 두근거렸던 순간 회상"(메타 회고), intent 가이드는 "마지막 행동"을 동시에 요구 → 모순. `getLastQuestionRules`(:537-551)와 formatPrompt(`index.ts:108-109`)는 회고를 금지하지만 **isLastQuestion(딱 1턴)에만** 적용 → E와 F의 비-마지막 턴은 여전히 "두근거렸던 순간" Recall 지시를 받음 = 감사 문제 6.

### 1.5 `PHASE_INTENT_BY_THEME` (questions.ts:31-140) — 문제 1·6
- **겨냥**: 6테마×2레벨×6phase intent 로테이션으로 같은 phase 내 의도 순환.
- **왜 부족한가**: (a) 로테이션 인덱스가 `(qNum-1) % intents.length`(`:291`)라 결정론적이지만 **직전 실제 사용 intent를 안 봄** — "직전 턴과 동일 인텐트 연속 금지"는 prompt 지시(`:298`)일 뿐 강제 아님. (b) coveredIntents가 실제로 [] (아래 §3)라 "이미 다룬 의도 다양화" 렌더 라인(`storyMemory.ts:79`)이 **항상 비어서 출력 안 됨**. (c) intent 라벨은 "권장/차선"으로 soft하게 전달 → LLM이 무시 가능.

---

## 2. 입력 강화 메커니즘의 실제 배선 지점 (핵심 산출물)

**목표**: edge가 누적 StoryMemory(엔티티·약속·intent)를 프롬프트 **동적(user)부**에 주입. 출력 포맷·검증·캐싱 무변경.

### 2.1 데이터 소스 결정 — (c) json_object 불필요, M1 merge를 프로덕션 배선
- `src/lib/storyMemory.ts`의 `mergeStoryMemory`(:113)·`buildInitialStoryMemory`(:76)·`renderStoryMemoryForPrompt`(:168)는 **완성돼 있고 테스트도 있으나**(`storyMemory.test.ts`), **프로덕션 어디서도 import 안 됨** — grep 확인: `src/` 전체에서 이 심볼을 쓰는 건 자기 테스트뿐. `StoryStudio.tsx`는 import 0건. → **appearance-lock-inactive와 동종의 "만들어놓고 미배선" 자산.**
- **핵심 통찰**: 엔티티(locations/objects/sideCharacters)는 **json_object 없이도** 채울 수 있다. 두 경로:
  - **경로 A (결정론, 추가콜 0, 지연 0)**: `extractKeywordsFromAnswer`(storyQuestionValidation.ts:36-60)가 이미 답변에서 명사 키워드를 뽑는다. 이걸 `answeredFacts`/`objects`로 누적. 완벽한 NER은 아니지만 "속삭이는 바람"류 아이 답 요소를 캐리하기엔 충분(문제 4). **NLP 어려움은 과대평가** — 우리는 완전 분류가 아니라 "아이가 말한 명사 붙잡기"만 필요.
  - **경로 B (선택, 정밀)**: 별도 LLM 델타는 지연·비용 → **파킹.** (c)의 유일한 이점(엔티티 정밀도)은 경로 A로 80% 확보되므로 (c)의 리스크를 감수할 이유 없음.

### 2.2 배선 — story-questions (`story-questions/index.ts`)
현재 이미 `buildDeterministicStoryMemory`를 호출(`:140-150`)하지만 `previousQuestions`만 넘기고 의미필드는 비운다. 변경:
- **클라 payload 확장**: `StoryStudio.tsx`가 누적 상태를 payload로 전달. `storyQuestionsBodySchema`(validateRequestBody.ts:40-50)에 `storyMemory` optional 필드 **추가 필요**(⚠️ `.strip()`이 모르는 필드를 조용히 폐기하므로 **schema 미확장 시 클라가 보내도 edge에서 사라진다** — 감사가 지적한 함정). 최소 schema:
  ```ts
  // validateRequestBody.ts — 신규
  export const storyMemoryInputSchema = z.object({
    locations: z.array(zStr).max(REQUEST_MAX_ARRAY).default([]),
    sideCharacters: z.array(zStr).max(REQUEST_MAX_ARRAY).default([]),
    objects: z.array(zStr).max(REQUEST_MAX_ARRAY).default([]),
    openCommitments: z.array(zStr).max(REQUEST_MAX_ARRAY).default([]),
    coveredIntents: z.array(zStr).max(REQUEST_MAX_ARRAY).default([]),
  }).strip().optional();
  // storyQuestionsBodySchema / storyHintsBodySchema 양쪽에 storyMemory: storyMemoryInputSchema 추가
  ```
- **`buildDeterministicStoryMemory` 시그니처 확장**(storyMemory.ts:43-52): 현재 인자에 `locations?/sideCharacters?/objects?/openCommitments?`를 **추가**하고 `:62-65`의 하드코딩 `[]`를 `uniq(args.locations ?? [])` 등으로 교체. (coveredIntents는 이미 인자로 받음 `:60`, 렌더도 준비됨 `:79` — **채우기만 하면 됨**.)
- **주입 지점 무변경**: `renderStoryMemoryForPrompt(...)` 결과가 `baseUserContent`(`index.ts:155`)에 이미 들어감. 필드가 채워지면 `renderStoryMemoryForPrompt`(storyMemory.ts:73-85)가 `- 장소:`/`- 사물:`/`- 아직 안 풀린 약속:` 라인을 자동 출력.

### 2.3 배선 — story-hints (`story-hints/index.ts:485-496`)
- 동일 `buildDeterministicStoryMemory` 호출이 이미 존재. 같은 확장 인자(payload의 storyMemory)를 넘기면 **질문과 힌트가 동일 렌더 문자열을 봄** → 문제 2·3·4 구조 해소. schema 확장(§2.2)이 hints에도 필요.

### 2.4 배선 — 누적(클라) `StoryStudio.tsx`
- 현재 `src/lib/storyMemory.ts`를 안 씀. 배선:
  1. story 시작 시 `buildInitialStoryMemory({protagonistName, protagonistType, theme, level})` 상태 보유(useRef/useState).
  2. 매 답변 후 `mergeStoryMemory(memory, delta, turn)` 호출. **delta는 (c) 없이도** `extractKeywordsFromAnswer(answer)` 결과를 `newObjects`/`answerKeywords`로 넣어 채움(경로 A). turn.intent는 §3의 결정론 계산.
  3. story-questions·story-hints fetch body에 `storyMemory: {locations, sideCharacters, objects, openCommitments: 미회수 commitments, coveredIntents}` 추가.
- ⚠️ **edge/client 타입 이중정의 주의**: `_shared/storyMemory.ts`(edge, 렌더 부분집합)와 `src/lib/storyMemory.ts`(client, full merge)는 **Deno가 src import 불가라 수동 정렬**(edge:8-10 주석). 배선 시 필드명(locations/sideCharacters/objects/openCommitments) 정합 유지.

### 2.5 캐싱 보존 확인 (절대룰 #2)
- ✅ 무영향. 주입은 전부 **user role**(`index.ts:181-183`, hints `:513-515`)의 `baseUserContent`/`combinedUserContent`에 들어가고, system은 `buildStaticQuestionSystemBase`/`buildStaticHintsSystemBase`(무수정). OpenAI 자동 prompt cache는 system prefix 기준이라 동적부 변경은 캐시 무효화 안 함. response_format도 안 바꿈(질문=text, 힌트=이미 json_object).

---

## 3. coveredIntents 양쪽 결정론 계산 (클라 relay 불필요 — 코드 증명)

- intent 계산 = `PHASE_INTENT_BY_THEME[theme][level][phase][(qNum-1) % len]` (questions.ts:275-292). **순수 함수, 입력은 (theme, level, phase, qNum)뿐.**
- 이 4개는 **양쪽 edge가 payload로 이미 다 받음**: theme(`storyTheme`), level(`storyLevel`), qNum(`currentQuestionNumber`), phase=`getChatPhase(qNum, totalQ, level)`(types.ts:425-441, 결정론). story-hints도 동일 입력 보유(`index.ts:353-355`).
- **따라서 클라 relay 없이, story-questions·story-hints가 각자 같은 (phase,qNum,theme,level)로 동일 intent를 계산 가능.**
- **필요 작업**: 현재 rotation 로직이 `getPhaseIntentGuide`(private, 미export) 안에 매몰돼 있음. **순수 함수로 추출·export** 권장:
  ```ts
  // questions.ts — 신규 export (getPhaseIntentGuide에서 재사용)
  export function computeRotatedIntent(theme, level, phase, qNum): QuestionIntent {
    const m = PHASE_INTENT_BY_THEME[theme] ?? PHASE_INTENT_BY_THEME.adventure;
    const intents = m[level][phase];
    return intents[(qNum - 1) % intents.length];
  }
  ```
  그러면 edge 양쪽이 매 턴 현재 intent를 계산 → 누적(coveredIntents는 클라가 merge하거나, edge가 qNum 1..now를 재계산해서 자체 누적 가능). **coveredIntents도 클라 relay 없이 edge에서 1..(qNum-1) 재계산으로 완전 결정론 복원 가능** → 스펙 §4의 "coveredIntents는 story-questions가 계산→상태 누적→힌트도 받음"보다 더 안전(클라 상태 신뢰 불필요).

---

## 4. 폴백/검증 안전 (json 전환 리스크 소멸 확인)

- **출력 포맷 무변경 시** `validateGeneratedStoryQuestion`(storyQuestionValidation.ts:223)은 **그대로 유효.** 검사 입력은 `text`(candidate) 뿐이고, 재시도 루프(`index.ts:163-224`)·retry instruction·2-attempt 게이트 전부 유지.
- **(c) json_object로 전환 시 무너지는 것들**(design-reviewer 근거, 코드로 확인):
  - `validateGeneratedStoryQuestion`은 plain narrative를 전제 — json 래핑 시 `getExpandPortion`/문장수/echo 검사가 JSON 문자열을 파싱 못해 전부 오작동.
  - story-questions는 현재 `response_format` 없음(`index.ts:178-186`) = plain text. json 전환은 파싱 폴백 신설 필요(스펙 §6이 인정) → **죽은 폴백 경로 위험**.
  - hints는 이미 json_object라 그쪽은 무관하나, questions를 굳이 json으로 바꿀 이유는 §2·§3으로 사라짐.
- **결론**: 출력 무변경 + 입력 강화 = 검증 파괴 0, 신규 폴백 0. **(c) 폐기가 가장 안전.**

---

## 5. A/B 실측 하네스 (현황: 없음 — 신설 필요)

- `find`/grep 확인: **`measure_themes.py`·측정 스크립트·curl 하네스 모두 부재.** 여러 스펙(dialogue-redesign §10, r2-prose, storystate)이 "기존 `measure_themes.py` 패턴"을 언급하나 **실제 파일 없음**(과거 세션의 ad-hoc 스크립트가 유실됐거나 문서상 가정). BACKLOG·immersive-conversation-architecture에도 재사용 가능한 실물 없음.
- **기존 검증 인프라**: node:test 순수 유닛만 존재(openerVariety/storyMemory/hintFormatting/hintCallbackGuide/lessonValidator 등). LLM 출력 지표(반복·정합·답활용)를 자동 채점하는 하네스는 없음.
- **신설 제안 (curl 기반, deploy된 edge에 대해)**:
  1. 6테마×2레벨 시나리오별로 Q1..Qn을 **순차 curl**(각 턴 답변을 스크립트가 고정 시드로 제공, 이전 응답을 previousAnswers로 누적) → story-questions·story-hints 응답 수집.
  2. 7문제 지표 자동 채점(순수 TS/py):
     - 문제1 반복: 질문들의 Wh-동사 골격 유사도(§1.1이 지적한 "있었/들렸/숨어있었" 골격) n-gram 중복률.
     - 문제2·3 질문↔힌트 정합: `guessHintTypeFromTarget`(story-hints:60) vs 실제 hintType, 그리고 힌트가 질문 intent 카테고리와 일치하는지.
     - 문제4 답 활용: 직전 답 키워드(`extractKeywordsFromAnswer`)가 다음 질문 Expand에 등장하는지(이미 `expandContainsKeywords` 로직 재사용).
     - 문제5 인과: 누적 locations 대비 새 장소 점프율.
  3. flag OFF(기존) vs ON(입력강화) 두 번 돌려 지표 델타 비교. **A/B는 코드 flag + curl 반복이지, 실물 하네스가 없으므로 이 스크립트 자체가 산출물.**

---

## 6. 통합 권고 (설계안)

1. **(c) json_object 폐기.** 출력 포맷·검증·캐싱 전부 무변경 유지.
2. **입력 강화 = 이미 존재하는 자산 배선**: `src/lib/storyMemory.ts` M1 merge를 `StoryStudio.tsx`에 실배선(엔티티는 경로 A `extractKeywordsFromAnswer`로 채움, 추가 LLM콜 0) + `_shared/storyMemory.ts` `buildDeterministicStoryMemory` 하드코딩 `[]` 제거 + payload/schema 확장.
3. **coveredIntents는 edge에서 결정론 재계산**(§3, `computeRotatedIntent` export) — 클라 신뢰 불필요.
4. **문제 1(골격 반복)·6(E/F 회상 모순)은 입력강화로 안 풀림** → 별도: (1) opener dedup을 "Wh-동사 골격" 억제로 강화하거나 validate에 반복 검사 추가, (6) `getCrowdSlotInstruction` E/F의 "두근거렸던 순간 Recall"을 `getLastQuestionRules`처럼 **액션 회상**으로 정정(스펙 §9 회상 스펙트럼과 정합). 이 둘은 프롬프트/검증 변경이라 입력강화와 독립 트랙.
5. **schema `.strip()` 함정**(validateRequestBody.ts:37,50,62): 신규 payload 필드는 반드시 schema에 추가. 안 하면 조용히 폐기 — 배선 실패의 1순위 원인.

---

## 참고 파일 경로
- `supabase/functions/_shared/storyMemory.ts` (edge, 하드코딩 `[]` 제거 대상 :62-65, 시그니처 확장 :43-52)
- `src/lib/storyMemory.ts` (M1 merge — 프로덕션 미배선, 배선 대상)
- `supabase/functions/_shared/prompts/questions.ts` (creative/callback 가이드, PHASE_INTENT :31-140, rotation :291, CROWD :1089-1140, `computeRotatedIntent` 추출 대상)
- `supabase/functions/_shared/openerVariety.ts` (2회+ 기준 :42, 골격 미감지)
- `supabase/functions/story-questions/index.ts` (주입 :140-155, coveredIntents deferred 주석 :137)
- `supabase/functions/story-hints/index.ts` (주입 :485-501, 마지막문장 추출 :34-57, guessHintType :60-83)
- `supabase/functions/_shared/storyQuestionValidation.ts` (검증 :223, 창작형 검사 부재)
- `supabase/functions/_shared/validateRequestBody.ts` (`.strip()` :37,50,62 — schema 확장 필요)
- `src/pages/StoryStudio.tsx` (payload :713-720 등, storyMemory 미전달)
