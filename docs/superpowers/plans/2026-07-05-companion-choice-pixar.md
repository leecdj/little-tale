# Companion 선택-기반 Pixar 게임 (커밋 C) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** companion 대화(Sprout, flag `COMPANION_CHAT`)를 자유입력 없는 **선택-only Pixar 게임**으로 구현한다.

**Architecture:** 4층 — ① 비트 스케줄(결정론) ② 팔레트 2(backgrounds·challengeSets)+힌트 2(goals·helpers) ③ deriveGameState(파생·멱등, 비트 q번호 기준) ④ 단일 gpt-4o JSON 콜 `{say:string[], choices:[{display,value}], hintType}`. story-questions 응답 = `{question(join), sayBubbles[], hints[{display,value}], hintType}`. mustInclude는 선택된 팔레트 명사에서 주입(chat-summary-titles).

**Tech Stack:** Deno/TS(Supabase Edge Functions), gpt-4o JSON mode(`response_format`), React 18/TS(Vite), Typecast TTS(generate-tts), node:test(순수 로직).

## Global Constraints (모든 태스크에 암묵 포함 — 스펙 D1-D10 확정 계약)

- **Scope:** Sprout only. `companionNative = COMPANION_CHAT && storyLevel==='sprout'`. **OFF·비-companion·Strong 경로 byte-동일**(companionNative 조건 밖으로 새면 실패). Strong+flag ON은 `companionChat.ts` 경유이며 **이번 변경 대상 아님**(D4).
- **모델:** gpt-4o 유지(절대룰 #2). JSON 스키마·하드룰은 **static base**, 캐싱 임계 **≥1024 토큰** 유지(D5). 팔레트는 이번 턴 관련만 dynamic 주입(전체 dump 금지).
- **응답 계약(D1):** `sayBubbles`·`hints`는 **companionNative에서만 채워지는 additive 필드**. `question = say.join(" ")`. flag OFF면 부재 → 프론트 SR-1 가드 자동 폴백.
- **선택지(D2):** `choices:[{display(이모지 포함, UI), value(순수 텍스트, book-gen·상태)}]`. Sprout **정확히 2개**. frontend `branchHintOptions: string[]→{display,value}[]` 배선 필수.
- **검증(D3):** content 검증(3인칭·문장수)은 `question`(join)에 현행 그대로 + 배열 shape 검증(마지막 원소=물음표, 2-3원소) 추가. 3인칭 검증 삭제 금지.
- **deriveGameState(D6):** 배열 위치 아님, **비트 q번호 기준** lookup(resume/preview-offer 재구성 후에도 멱등).
- **mustInclude 주입(D10):** 선택된 팔레트 명사 5개(배경·goal·helper·item1·item2, **각 ≥2자 stem**)를 chat-summary-titles가 override로 주입. 자유입력식 추출 대체.
- **자유입력 제거:** 입력창·userInput·source:"free" 경로 삭제. `source` 필드 vestigial 정리.
- **품질 게이트:** `npm run typecheck`(tsconfig.app.json) 클린 + `npm test` 통과. 순수 로직은 node:test.
- **배포(머지 후):** `supabase functions deploy story-questions chat-summary-titles` + env `TTS_Q_STORY_MAX`↑ + `COMPANION_CHAT=on`.
- **콘텐츠 단일소스:** 팔레트 전문·D-계약은 `docs/superpowers/specs/2026-07-05-companion-choice-pixar-design.md`. 해당 태스크는 그 절을 verbatim 기준으로 삼는다.

---

## File Structure

**신규(순수 데이터/로직 — node:test):**
- `supabase/functions/_shared/prompts/companionBeats.ts` — 비트 스케줄
- `supabase/functions/_shared/prompts/companionPalette.ts` — PALETTES·GOAL_HINT·HELPER_HINT·paletteFor·challengeSetForBeat
- `supabase/functions/_shared/prompts/companionGameState.ts` — deriveGameState·deriveInjectedMustInclude
- 각 `*.test.ts`

**수정:**
- `supabase/functions/_shared/prompts/companionQuestion.ts` — base/turnGuide 재작성, 제거 목록 반영
- `supabase/functions/_shared/prompts/companionQuestion.test.ts` — 제거 심볼 테스트 정리 + 신규 계약 테스트
- `supabase/functions/_shared/storyQuestionValidation.ts` — companion 블록(D3)
- `supabase/functions/story-questions/index.ts` — companionNative 조립·단일콜·응답(D1)
- `supabase/functions/chat-summary-titles/index.ts` + `supabase/functions/_shared/pipeline/storyAnalyzer.ts` — mustInclude override(D10)
- `src/pages/StoryStudio.tsx` — 입력창 제거·display/value·sayBubbles(D2)
- `src/hooks/useQuestionAudio.ts` 또는 신규 `src/hooks/useBubbleSequencer.ts` — 버블별 TTS(D7)

---

## Task 1: 비트 스케줄 (companionBeats.ts)

**Files:** Create `supabase/functions/_shared/prompts/companionBeats.ts` · Test `…/companionBeats.test.ts`

**Interfaces:**
- Produces: `type BeatSrc = "action"|"goal"|"helper"|"challenge"|"climax"|"close"`; `beatFor(questionNumber:number): {q:number; beat:string; src:BeatSrc}` (스펙 ① 스케줄 verbatim).

- [ ] **Step 1: 실패 테스트** — `beatFor(3).src==="goal"`, `beatFor(4).src==="helper"`, `beatFor(5).src==="challenge"`, `beatFor(8).src==="climax"`, `beatFor(10).src==="close"`, `beatFor(1).src==="action"`, 범위밖 `beatFor(99)` 폴백=BEATS_SPROUT[0].
- [ ] **Step 2: FAIL 확인** — `node --test supabase/functions/_shared/prompts/companionBeats.test.ts`
- [ ] **Step 3: 구현** — 스펙 ①의 `BEATS_SPROUT`(10항목) + `beatFor` 그대로.
- [ ] **Step 4: PASS 확인**
- [ ] **Step 5: Commit** — `feat: companion 비트 스케줄(companionBeats)`

## Task 2: 팔레트 (companionPalette.ts)

**Files:** Create `…/companionPalette.ts` · Test `…/companionPalette.test.ts`
**콘텐츠 소스:** 스펙 "### 6테마 팔레트 전문"을 verbatim(배경·challengeSets 위기/해결/소품, GOAL_HINT, HELPER_HINT). **주입 명사는 ≥2자 stem 확보**(item·goal·helper·배경 명칭이 coreStems에서 2자+ 남게 — 예 "깊은 숲"→미커버이므로 배경은 "숲속 오솔길" 등 2자+ stem으로 조정하되 아이 친화 유지).

**Interfaces:**
- Produces: `type ChallengeSet={crisis:string;solution:string;item:string}`; `type ThemePalette={backgrounds:string[];challengeSets:ChallengeSet[]}`; `const PALETTES:Record<StoryTheme,ThemePalette>`; `const GOAL_HINT:Record<StoryTheme,string>`; `const HELPER_HINT:Record<StoryTheme,string>`; `paletteFor(theme:string):ThemePalette`(폴백 adventure); `challengeSetForBeat(theme:string, goalIndex:number, which:0|1):ChallengeSet`(위기1=sets[g%4], 위기2=sets[(g+1)%4]).

- [ ] **Step 1: 실패 테스트** — 6테마 전부 존재(mystery 없음); 각 테마 challengeSets 정확히 4·각 세트 crisis/solution/item 비어있지 않음; `paletteFor("nope")===PALETTES.adventure`; `challengeSetForBeat("adventure",0,0)`≠`(…,0,1)`; **모든 item·goal·helper·background가 coreStems 2자+ 하나 이상**(스펙 coreStems 복제로 assert — 미커버 명사 조기 검출).
- [ ] **Step 2: FAIL 확인**
- [ ] **Step 3: 구현** — 스펙 팔레트 전문. 2자+ stem 규칙으로 배경 명칭만 미세 조정(예: "초록 언덕"→stem "초록/언덕" OK; "깊은 숲"→"숲속 길"류).
- [ ] **Step 4: PASS 확인**
- [ ] **Step 5: Commit** — `feat: companion 6테마 팔레트(companionPalette)`

## Task 3: 파생 상태 + 주입 mustInclude (companionGameState.ts)

**Files:** Create `…/companionGameState.ts` · Test `…/companionGameState.test.ts`

**Interfaces:**
- Consumes: companionBeats.beatFor, companionPalette(paletteFor·GOAL/HELPER).
- Produces: `type GameState={background:string;goal?:string;helper?:string;facedChallenges:number[];lastChoice?:string}`; `deriveGameState(previousAnswers:Array<{question:string;answer:string}>, theme:string):GameState` — **비트 q번호 기준**(goal=goal-src 비트의 답, helper=helper-src 비트의 답; 배열 위치 아님, D6); `deriveInjectedMustInclude(previousAnswers, theme):string[]` — [배경, goal, helper, item1, item2] 최대 5개, 각 ≥2자 stem(D10).

- [ ] **Step 1: 실패 테스트** — 10 선택-답 → goal=Q3답, helper=Q4답; **preview-offer가 중간 삽입돼도**(스킵 전제) 멱등; **부분 answers(진행 중)**엔 goal/helper undefined 안전; `deriveInjectedMustInclude`가 5개·전부 2자+ stem·중복 없음; resume로 순서 뒤섞인 입력에도 비트 q 기준이라 동일 결과.
- [ ] **Step 2: FAIL 확인**
- [ ] **Step 3: 구현** — questionNumber = previousAnswers 인덱스+1로 비트 매핑, src==="goal"/"helper" 비트의 답 추출. 주입 명사는 palette에서 선택된 goal/helper/challengeSet.item 취합.
- [ ] **Step 4: PASS 확인**
- [ ] **Step 5: Commit** — `feat: companion deriveGameState + mustInclude 주입 파생(D6·D10)`

## Task 4: 프롬프트 재작성 (companionQuestion.ts)

**Files:** Modify `…/companionQuestion.ts` · Modify `…/companionQuestion.test.ts`
**소스:** 스펙 ④ 단일 콜 계약 + D5.

**Interfaces:**
- Consumes: companionBeats, companionPalette, companionGameState.
- Produces: `buildCompanionSystemBase(level:"sprout"|"strong"):string`(static — 정체성·1인칭·**say:string[]/choices:{display,value} JSON 계약**·톤(공포0)·안전; **≥1024 토큰**); `buildCompanionTurnGuide(input:{questionNumber, heroName, childName, theme, state:GameState, isLastQuestion}):string`(dynamic — 비트 src별 지시: goal/helper=힌트에서 2개, challenge=solution+대안, action=장면행동, climax/close).
- **제거:** honor-override, anti-repetition, companionQuestionShape/dilemma, dream/will, THEME_BACKGROUNDS(→ companionPalette), grounded-open/빈위임/선택지나열 룰.

- [ ] **Step 1: 실패 테스트(신규 계약)** — base가 `say`(배열)·`choices`(display/value) JSON 계약 명시·1인칭 강제·3인칭 금지·공포0; **base 토큰수 ≥1024**(근사 measure — 한글 문자수 기반 하한 assert); turnGuide가 goal 비트에 GOAL_HINT 2택 지시·challenge 비트에 challengeSet.solution+대안 지시·마지막 비트 마무리; per-request 이름 없음(캐시). **제거 확인:** dilemma/honor-override/dream 문자열 부재.
- [ ] **Step 2: 기존 테스트 정리** — 제거 심볼(themeBackgrounds·companionQuestionShape·honor-override·anti-repetition·dream) 테스트 삭제/이관(D4 — 안 하면 CI 블록). `npm test`로 삭제 후 잔존 참조 0 확인.
- [ ] **Step 3: FAIL 확인**
- [ ] **Step 4: 구현** — base/turnGuide 재작성. base에 하드룰 유지해 ≥1024 확보.
- [ ] **Step 5: PASS 확인** — `node --test …/companionQuestion.test.ts` + `npm test`(전체, 회귀 0)
- [ ] **Step 6: Commit** — `feat: companion 프롬프트 선택-기반 재작성 + 제거(D4·D5)`

## Task 5: 검증 계약 (storyQuestionValidation.ts)

**Files:** Modify `…/storyQuestionValidation.ts` · Test 해당 test 파일
**소스:** 스펙 D3.

**Interfaces:**
- Produces: companion early-return 블록이 (a) content 검증(3인칭·문장수)을 **join된 say(=question)** 에 현행 함수로 적용, (b) **배열 shape 검증**: sayBubbles 2-3개·마지막 원소가 물음표 질문, (c) choices "정확히 2개 존재" 계약.

- [ ] **Step 1: 실패 테스트** — join say에 3인칭 주어면 실패(현행 isThirdPersonSubject 유지); sayBubbles 마지막이 물음표 아니면 실패; sayBubbles 4개면 실패; choices 1개면 실패; 정상(2버블+질문+choices2)이면 통과; **비-companion 경로 byte-동일**(기존 테스트 유지).
- [ ] **Step 2: FAIL 확인**
- [ ] **Step 3: 구현** — companion 블록만 수정, 비-companion 무변경.
- [ ] **Step 4: PASS 확인**
- [ ] **Step 5: Commit** — `feat: companion say[] 검증 계약(D3)`

## Task 6: story-questions 조립·단일콜·응답 (index.ts)

**Files:** Modify `supabase/functions/story-questions/index.ts`
**소스:** 스펙 ④·D1·D4.

**Interfaces:**
- Consumes: Task1-5.
- companionNative 분기: `deriveGameState(previousAnswers, theme)` → `buildCompanionTurnGuide` → gpt-4o `response_format:{type:"json_object"}` 단일콜 → 파싱 `{say:string[], choices:[{display,value}], hintType}` → **응답 `{question: say.join(" "), sayBubbles: say, hints: choices, hintType}`**. best-of atomic(say·choices same-attempt). 파싱 실패 시 continue(500 아님). **companionNative 조건 밖 무변경**(OFF/Strong byte-동일).

- [ ] **Step 1: 실패 테스트(순수 헬퍼 추출)** — 조립 로직 중 순수 부분(응답 매핑 `mapCompanionResponse(say,choices,hintType)→{question,sayBubbles,hints,hintType}`)을 순수 함수로 빼서 node:test: join 정확, sayBubbles=배열, hints=choices; say 빈배열/choices 누락 시 폴백(hints 없음→`{question}`만).
- [ ] **Step 2: FAIL 확인**
- [ ] **Step 3: 구현** — companionNative 분기 조립 + mapCompanionResponse. 비-companion 라인 미변경(3레이어 라인추적).
- [ ] **Step 4: PASS 확인** + `npm run typecheck`
- [ ] **Step 5: 수동 검증(선택)** — 배포 전이라 curl 불가; 프로브(scratchpad, verify_jwt=false)로 companionNative 응답 shape 확인은 배포 후.
- [ ] **Step 6: Commit** — `feat: story-questions companionNative 단일콜·sayBubbles 응답(D1)`

## Task 7: mustInclude 주입 (chat-summary-titles + storyAnalyzer) — D10

**Files:** Modify `supabase/functions/chat-summary-titles/index.ts`, `supabase/functions/_shared/pipeline/storyAnalyzer.ts`
**소스:** 스펙 D10. **R1 실측 근거: 미주입 시 family 0.4 실패, 주입 시 1.0.**

**Interfaces:**
- `analyzeStoryAnswers`가 optional `mustIncludeOverride?:string[]` 수용 — 있으면 추출 대신/병합해 factPack.mustInclude=override(정확히 5, 2자+ stem).
- chat-summary-titles가 companionNative 요청일 때 `deriveInjectedMustInclude(allAnswers, theme)`(Task3)로 override 구성. **비-companion은 override 없음 → 기존 추출 byte-동일.**

- [ ] **Step 1: 실패 테스트** — `analyzeStoryAnswers` 계약: override 주면 factPack.mustInclude===override(5개); override 없으면 기존 추출(byte-동일 방향). deriveInjectedMustInclude 통합 테스트(Task3 재사용).
- [ ] **Step 2: FAIL 확인**
- [ ] **Step 3: 구현** — override 파라미터 배선. companionNative 판정은 요청 필드(childName 유무 or 명시 flag)로.
- [ ] **Step 4: PASS 확인**
- [ ] **Step 5: R1 본검증** — 프로브(scratchpad/r1-choice-to-book.mjs 확장)로 **6테마** 선택-답 → 배포 후 chat-summary-titles → 전부 `mustIncludeCoverage≥0.6` 로깅 확인.
- [ ] **Step 6: Commit** — `feat: chat-summary-titles mustInclude 팔레트 주입(D10)`

## Task 8: StoryStudio 자유입력 제거 + display/value (D2)

**Files:** Modify `src/pages/StoryStudio.tsx`
**소스:** 스펙 UI·D2.

**Interfaces:**
- `branchHintOptions: string[]` → `{display:string;value:string}[]`. 렌더(1837·1847)=`display`, 클릭(1831·1841)=`handleSendMessage(value,{source:"hint"})`. 입력창(`<Input>` 1892·userInput 313·source:"free" 1895·1903) 제거. `data.sayBubbles` 수신(있으면 버블, 없으면 기존 question).

- [ ] **Step 1: 순수 로직 테스트(추출)** — choices 정규화 `toChoiceOptions(hints)`(문자열/객체 혼재 방어→{display,value}), 클릭 시 value 전송 규칙을 순수 함수로: value에 이모지 없음 assert.
- [ ] **Step 2: FAIL 확인**
- [ ] **Step 3: 구현** — 타입·렌더·클릭·입력창 제거. `npm run typecheck` 클린(4 호출부·prefetchBranchHints 갱신).
- [ ] **Step 4: PASS 확인** — typecheck + `npm test`
- [ ] **Step 5: Commit** — `feat: StoryStudio 선택-only(입력창 제거·display/value)(D2)`

## Task 9: 버블 reveal + 버블별 TTS (D7)

**Files:** Create `src/hooks/useBubbleSequencer.ts`(또는 useQuestionAudio 확장) · Modify `src/pages/StoryStudio.tsx`
**소스:** 스펙 UI·D7.

**Interfaces:**
- `useBubbleSequencer({storyId,enabled})` → `{ playBubbles(bubbles:string[]):void, onAllDone:callback, stop() }`. 응답 도착 시 N개 generate-tts **병렬 prefetch** → `onended` 체이닝 순차 재생 → 각 버블 reveal은 audio-end 동기, **버블마다 타이머 폴백**(음성 꺼짐/429/모바일 isAudioUnlocked=false). 마지막 버블 후 `onAllDone`→choices 카드 pop.

- [ ] **Step 1: 순수 로직 테스트** — reveal 스케줄러 순수 부분(다음 버블 트리거 = audio-end OR 타이머 min): `nextBubbleTrigger` 로직이 타이머 폴백 보장(가짜 타이머), 체인 중 하나 실패해도 다음 진행.
- [ ] **Step 2: FAIL 확인**
- [ ] **Step 3: 구현** — 훅 + StoryStudio 배선(choices pop은 onAllDone 후).
- [ ] **Step 4: PASS 확인** — typecheck + test
- [ ] **Step 5: Commit** — `feat: 버블별 TTS 시퀀서 + choices pop(D7)`

## Task 10: env + 배포 문서

**Files:** Modify README/deploy 노트(또는 CLAUDE.md 배포 runbook 참조), env 문서.

- [ ] **Step 1:** `TTS_Q_STORY_MAX` 40→60 상향 안내(최악 완주 ~30콜+여유, D7). `COMPANION_CHAT=on`(edge) 안내. `supabase functions deploy story-questions chat-summary-titles`(둘 다) 배포 runbook.
- [ ] **Step 2: Commit** — `docs: companion 커밋C 배포 runbook + env`

---

## Self-Review 체크
- **스펙 커버리지:** D1(Task6)·D2(Task8)·D3(Task5)·D4(Task4)·D5(Task4)·D6(Task3)·D7(Task9)·D8/R1(Task7 Step5)·D9(Task8 폴백)·D10(Task7). 팔레트(Task2)·비트(Task1)·상태(Task3)·프롬프트(Task4)·edge(Task6)·frontend(Task8-9).
- **OFF/Strong byte-동일:** Task4·5·6·7 모두 companionNative/조건 밖 무변경 명시.
- **타입 일관:** GameState·ChallengeSet·ThemePalette·{display,value}·sayBubbles 시그니처 태스크 간 일치.
- **런타임 품질은 plan으로 판정 불가** → 구현 후 실 end-to-end + `dialogue-immersion-judge` N≥3 ~5+ (별도).
