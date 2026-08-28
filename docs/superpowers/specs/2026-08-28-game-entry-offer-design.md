# 게임 진입 = 챗이 묻고, 버튼이 연다 — 카드탭 → 한마디 → [게임하기/건너뛰기] → 아이리스 오픈 (ADR-0016 부분 개정)

- 날짜: 2026-08-28
- 대상: `StoryStudio` Q5 카드탭 → 게임 트리거 · `StudioChatLog` 오퍼 블록 · `GameStage` 문턱(포털) · `gameMusic`/`useBgm` 브리지 · 퍼널 스테이지
- 상태: 설계 확정 (편집장 회신 2026-08-28 `결정: 1-A · 2-B · 3-B` + 아이리스 "맞아") — 구현 미착수
- 후속: ADR-0042(이 문서의 결정을 기록, 0016 결정 2·3 supersede) · 구현 플랜은 writing-plans

---

## 0. 목표와 성공기준

**목표** — 게임 진입을 편지(미리보기)와 같은 문법으로 바꾼다. 카드를 탭하면 답이 확정되고, companion이 한마디 하고, 아이(또는 부모)가 **[게임하기] / [건너뛰기]** 로 고른다. 게임하기는 **화면 한가운데에서 게임 화면이 원형으로 퍼지며** 즉시 열린다. 카드 확장·빛 고임·파문·종이 넘김 같은 문턱 연출은 전부 없앤다.

**성공기준 (측정 가능)**

| # | 기준 | 검증 방법 |
|---|---|---|
| S1 | Q5 카드탭 뒤 게임이 **바로 뜨지 않는다** — 아이 버블 → companion 오퍼 버블 → 버튼 순서다 | CDP 실측: DOM 순서 + `game_offered`가 `game_started`보다 먼저 찍힘 |
| S2 | [건너뛰기]를 누르면 게임 없이 Q6가 배달된다, [게임하기]를 누르면 게임이 뜬다 | CDP 실측 두 경로 + 단위테스트(오퍼 결정 → flush / setGameSlot) |
| S3 | 버튼은 **한마디가 끝난 뒤**에만 나타난다 — 낭독 끝 / 읽기시간 폴백 / 상한 중 먼저 오는 것 | 소스 테스트: 버튼 렌더 조건이 `choicesReady`에 묶여 있다 + CDP에서 낭독 중 버튼 부재 캡처 |
| S4 | [게임하기] 탭 → 게임(시연 또는 플레이) 화면까지 **≤ 500ms**, 연출은 화면 중앙 아이리스 하나뿐 | CDP `Animation.setPlaybackRate`로 중간 프레임 캡처: clip-path 원이 50% 50% 원점에서 자란다. 카드·빛·파문 요소 0 |
| S5 | Q6 fetch는 게임이 끝나거나 건너뛴 **뒤에만** 일어난다(게임 중 TTS·autosave 정지 계약 유지) | 단위테스트: 오퍼 상태에서 `story-questions` 호출 0 · finishGame/decline 후 1 |
| S6 | 오퍼 상태에서 새로고침해도 버튼이 다시 뜨고, 어느 쪽을 골라도 Q6로 이어진다 | 복원 단위테스트(`hasUnconsumedOffer("game-offer")` → replay 비활성) + CDP 새로고침 실측 |
| S7 | 포털 코드·에셋·테스트·`/lab`이 리포에 남지 않는다 | `grep -rn "portal" src` 결과 = `sfxPortalClose` 1건과 주석뿐 (허용 목록은 §3.10) |
| S8 | `game_offered`·`game_declined`가 서버 화이트리스트에 있어 400으로 버려지지 않는다 | 클라/서버 스테이지 미러 테스트 + 배포 후 curl 실측(`track-funnel`) |
| S9 | `npm run verify` 클린 · reviewer PASS | 출력 첨부 |

---

## 1. 결정 (편집장 회신 2026-08-28)

| # | 결정 | 채택 |
|---|---|---|
| 1 | 한마디 워딩 저작 단위 | **A — 공통 1줄, FE 상수** (`"좋아! 그럼 지금 진짜로 같이 해 볼까?"`) |
| 2 | 버튼의 말과 형태 | **B — UI어 버튼 2개 `[게임하기]` `[건너뛰기]`** |
| 3 | 버튼이 나타나는 때 | **B — 낭독 끝·읽기시간·상한 뒤** (구현은 카드와 같은 `choicesReady` 게이트, §3.3) |
| 4 | 진입 연출 | **아이리스 오픈** — 화면 중앙 점에서 원이 커지며 게임 화면이 드러남, 450ms. 그 외 연출 전부 삭제 |

선언하고 묻지 않은 것(자명·되돌리기 쉬움): 아이 답변 버블은 **탭 즉시** 표시 · Q6 fetch는 결정 뒤 · 게임 내 `SkipButton` 유지(사전 거절과 별개 축) · 진입 시연(`GameIntroDemo`) 유지 · 카드 반짝임(`anticipateGame`) 제거 · 열림 효과음 없음(게임 BGM 첫 마디가 도착음) · 복귀 `sfxPortalClose` 유지.

### 1.1 ADR-0016과의 관계 — 기각됐던 안을 되살리는 근거

ADR-0016 Alternatives 2번 *"챗에 게임 권유 턴 추가(답 확정 → AI 한마디 → 시작 버튼)"* 이 정확히 이 설계다. 당시 기각 근거 3개를 지금 기준으로 다시 잰 결과:

| 기각 근거(2026-07-24) | 현재 | 판정 |
|---|---|---|
| 타이밍 계약 v3를 깬다 — 답 확정 뒤 Q6 응답이 게임 중 도착해 TTS 중첩·autosave 오염 | 편지가 같은 문제를 **다음 질문 보류**로 풀었다(`pendingQuestionAfterPreviewRef` → `flushPendingQuestionAfterPreview`, StoryStudio.tsx:2821-2851 · 1550-1671). 게임도 Q6 fetch만 뒤로 미루면 계약이 그대로다 | 해소 |
| 로컬 가짜 버블 — "챗 진실 둘" | 편지 문구가 이미 FE 상수 버블이고(`buildPreviewOfferText`, previewOfferCopy.ts:41) 낭독까지 된다(ttsFallbackGate.ts:6) | 선례 있음 |
| "챗 위기 질문이 이미 그 한마디라 이득 없다" | 제품 판정 — 편집장이 뒤집음(사전 거절권 + 편지와 같은 문법) | 이번 결정 |

0016의 **원칙 1(한 사건은 한 화자가 한 번만)·4(오디오 브리지)·5(자동 복귀)** 는 유지한다. 한마디가 위기를 다시 말하지 않는 것(§3.4)이 원칙 1을 지키는 조건이다. **결정 2(카드탭=시작)·3(포털 의식)** 이 이 문서로 대체된다.

---

## 2. 흐름

### 2.1 전 / 후

```
[전]  Q5 카드탭 ──(답 보류)──▶ 포털 4s(카드 소멸·빛 고임·파문·종이) ──▶ 시연 ──▶ 플레이 ──▶ 클리어 ──▶ 자동 복귀
                                                                                                    └─▶ 답 확정 + Q6 fetch

[후]  Q5 카드탭 ──▶ 아이 버블(즉시) ──▶ 🧚 "좋아! 그럼 지금 진짜로 같이 해 볼까?" ──(낭독 끝)──▶ [게임하기] [건너뛰기]
                                          Q6 fetch 보류                                        │            │
                                                                                   아이리스 450ms         Q6 fetch
                                                                                   시연 ──▶ 플레이 ──▶ 클리어 ──▶ 자동 복귀 ──▶ Q6 fetch
```

### 2.2 상태 기계 (StoryStudio 관점)

```
idle ──카드탭(슬롯 있음)──▶ offered ──[게임하기]──▶ playing ──finishGame──▶ flushing ──▶ idle(Q6 배달)
                              │                                                ▲
                              └──[건너뛰기]────────────────────────────────────┘
                              └──(새로고침)──▶ restored-offered (버튼 즉시, 낭독 없음) ──▶ 위와 동일
```

- `offered`의 진실은 **메시지 배열**이다: 마지막 AI 메시지가 `block: "game-offer"`이고 그 뒤에 block 없는 AI 질문이 없다(= `hasUnconsumedOffer(messages, "game-offer")`, 편지의 `hasUnconsumedPreviewOffer`와 같은 판정). 플래그를 따로 저장하지 않는다 — 자동저장 타이밍에 어긋난다(ADR-0037 §5와 같은 이유).
- 슬롯이 없는 조합(폴백 카드 등)은 `offered`를 거치지 않고 현행대로 Q6 fetch로 간다.

---

## 3. 컴포넌트별 설계

### 3.1 `StoryStudio.tsx` — 트리거·보류·복귀

**트리거 위치를 옮긴다.** 지금은 `ChoiceCards.onSelect`(:3753-3809)가 `handleSendMessage`를 **부르지 않고** 게임을 띄운다. 새 설계에서는 onSelect가 항상 `handleSendMessage(option.value, { source: "hint", displayLabel })`를 부르고(아이 버블 즉시), **보류 훅은 `handleSendMessage` 안, 편지 보류(:2821)와 같은 자리**에 둔다:

```ts
// handleSendMessage — previousAnswers 계산 직후, 편지 보류 블록 다음, story-questions fetch 앞
const answeredQ = nextQuestion - 1;
const slot = isSproutLevel && isCompanionChatEnabled() ? gameSlotFor(storyTheme, variationSeed, answeredQ) : null;
if (slot && opts?.source === "hint" && !hasUnconsumedOffer(messages, "game-offer")) {
  pendingQuestionAfterGameRef.current = previousAnswers;
  const cardIdx = cardIdxOf(option /* branchHintOptions에서 위치 */);
  setMessages(prev => [...prev, {
    id: `game-offer-${Date.now()}`, isAI: true, block: "game-offer",
    text: GAME_OFFER_TEXT, sayBubbles: [GAME_OFFER_TEXT],
    gameOffer: { question: answeredQ, cardIdx },
  }]);
  setSayBubbles([GAME_OFFER_TEXT]);          // 시퀀서가 낭독 → 끝나면 choicesReady=true (§3.3)
  trackFunnel("game_offered");
  setIsLoading(false);
  return;                                    // Q6 fetch 안 함
}
```

- `cardIdx`는 카드 변형(§11.2)의 입력이다. onSelect 시점에 `branchHintOptions.findIndex(o => o.value === option.value)`로 구하던 것을 그대로 쓴다 — handleSendMessage는 onSelect에서 동기 호출되므로 그 시점의 `branchHintOptions`가 아직 Q5 카드다. 팔레트 출처가 아니면(id 없음) `null`(§11.4 회귀 0 유지).
- `pendingGameAnswerRef`는 **삭제**한다 — 답이 더는 보류되지 않는다. 대신 `pendingQuestionAfterGameRef: Answer[] | null`(보류된 Q6 컨텍스트)을 둔다. 이중 탭 방어(D9)는 카드가 답변 직후 닫히므로(`setBranchHintOptions([])`, :1179/:2570) 카드 쪽은 기존대로, 버튼 쪽은 §3.3의 1회성 가드가 맡는다.

**결정 핸들러 두 개** (둘 다 StoryStudio에 있고 ChatLog로 내려간다 — `launchCriticalGuards.test.ts:230`이 `trackFunnel("game_started")`를 StoryStudio에서 찾는다):

```ts
const handleGameOfferPlay = useCallback((offer: { question: number; cardIdx: 0|1|null }) => {
  if (gameDecidedRef.current) return; gameDecidedRef.current = true;
  const slot = gameSlotFor(storyTheme, variationSeed, offer.question);
  if (!slot) { void flushHeldQuestion("game"); return; }   // 슬롯이 사라진 복원 등 — 조용히 이야기로
  armGameMusicDelay(0);
  trackFunnel("game_started");
  setGameSlot(resolveGameSlot(slot, offer.cardIdx));
}, [...]);

const handleGameOfferDecline = useCallback(() => {
  if (gameDecidedRef.current) return; gameDecidedRef.current = true;
  trackFunnel("game_declined");
  void flushHeldQuestion("game");
}, [...]);
```

`gameDecidedRef`는 오퍼 메시지 id 단위로 리셋한다(새 오퍼가 뜨면 false).

**`finishGame`** (:2497-2515) — 답 확정 로직이 빠진다:

```ts
const finishGame = useCallback(() => {
  if (!gameOpenRef.current) return;        // D8 1회성 가드(재발화 방어) — 이전의 pending 가드 대체
  gameOpenRef.current = false;
  setGameSlot(null);
  // 보상 순간 B: 기존 그대로(completedSceneIndex → setMoment / setReaction)
  void flushHeldQuestionRef.current?.("game");
}, []);
```

`gameOpenRef`는 `setGameSlot(slot)` 직전에 true. identity 고정(useCallback 빈 deps) + ref 호출 규약은 그대로다.

**`flushHeldQuestion(reason: "preview" | "game")`** — `flushPendingQuestionAfterPreview`를 일반화한다. 차이는 ①어느 ref를 읽는가 ②Q 번호(`PREVIEW_OFFER_AFTER_QUESTION` vs `offer.question + 1`) ③복원 폴백의 ctx 재구성(`answers.slice(0, q-1)`) 뿐이다. 실패 복구도 같은 모양: 조용한 1회 재시도 → `retryAction: "held-question"` 버블+버튼(`"preview-advance"`를 이름만 넓혀 `deliverNextQuestionAfterPreview`를 공유). `busy`/`error` 반환 계약은 그대로 유지한다.

> 왜 일반화인가: 보류가 두 벌이면 복원·재시도·더블탭 가드가 두 벌이 되고 한쪽만 고쳐진다. 편지 쪽 테스트(`previewParcelWiring.test.ts`)가 시그니처 변화를 잡으므로 이름을 바꿀 때 그 테스트도 함께 고친다.

**복원** — 두 곳:
1. `resolveReplayPlan(...)`(:2318) — `hasUnconsumedOffer(messages, "game-offer")`면 `null`(재생 금지). 재생하면 오퍼를 건너뛰고 Q6를 바로 요청해 버린다.
2. 복원 후 마지막 AI 메시지가 미소비 game-offer면 `setChoicesReady(true)`(낭독 없음 → 버튼 즉시). 편지의 "done 미소비 되살리기"(:2070-2085)와 같은 자리에 같은 모양으로 둔다. `pendingQuestionAfterGameRef`는 비어 있으므로 flush의 2단 폴백(`answers`)이 ctx를 만든다.

### 3.2 `Message` 모델

```ts
block?: "preview-offer" | "game-offer" | "retry-notice" | "portrait-reveal";
retryAction?: "first-question" | "held-question";   // preview-advance → held-question (편지·게임 공용)
/** [게임 오퍼] 어느 질문 뒤의 오퍼인가 + 아이가 고른 카드 위치(변형 입력). 복원이 이걸로 슬롯을 다시 만든다 */
gameOffer?: { question: number; cardIdx: 0 | 1 | null };
```

`block` 있는 AI 메시지는 이미 "질문 아님"이라(`storyQuestionPairs.ts:8·33`, `storyResume.ts` 페어링) 질문-답변 페어링·이어하기 복원은 자동으로 안전하다. 옛 저장본에 `preview-advance`가 남아 있어도 알 수 없는 retryAction은 버튼 없이 렌더되므로(현행 삼항 폴백) 하위호환.

### 3.3 `StudioChatLog.tsx` + `GameOfferButtons.tsx` — 렌더와 게이트

- `msg.block === "game-offer"`는 **일반 AI 버블**로 렌더한다(편지처럼 별도 크롬 없음). 마지막 AI 메시지면 `sayBubbles` 순차 reveal 경로(:109-131)를 그대로 탄다.
- 버튼은 `msg.block === "game-offer" && idx === lastAiIdx && choicesReady && !decided`일 때만 그 버블 아래에 뜬다. **`choicesReady`가 곧 결정 3-B다** — `useBubbleSequencer`가 낭독 끝(`audioEnded`)·텍스트 폴백 타이머(`BUBBLE_FALLBACK_TIMER_MS`)·오디오 대기 상한(`REVEAL_AUDIO_WAIT_CAP_MS`)을 이미 하나의 게이트로 들고 있고 끝에 `onAllDone → setChoicesReady(true)`를 준다(useBubbleSequencer.ts:38·83, StoryStudio.tsx:1184). 편지 게이트(`startPreviewAdvance`)를 다시 쓰지 않는 이유 = 그건 **버블 밖 낭독**(티저 산문)용이고, 한마디는 버블이라 카드와 같은 게이트가 정확하다. 새 게이트 코드 0줄.
- `GameOfferButtons` — 새 컴포넌트(memo). 재시도 버튼(:186-215)의 정렬 규약을 그대로 따른다: AI 행 구조(`flex gap-2.5 sm:gap-3` + `AVATAR_SIZE` 스페이서) 미러, 가운데 정렬 금지. 
  - `[게임하기]` = `Button size="lg"`(primary, `touch-target animate-pop`) · `[건너뛰기]` = `Button variant="outline" size="lg"`(초안은 ghost였으나 무대 배경(사진) 위에서 글자만 남아 부모 눈에 안 띈다 — 구현 시 정정). 크기 비대칭은 두지 않는다(결정 2-B는 부모도 한눈에 읽는 것이 목적).
  - 탭 1회로 `disabled` — 둘 중 하나가 눌리면 둘 다 비활성(부모 컴포넌트 `decided` prop). `data-skip` 같은 계측 예외 속성은 불필요(챗 안이라 `game_first_input` 캡처 밖).
  - 라벨 낭독은 하지 않는다(카드 라벨 낭독은 선택 자체가 낭독인 경우고, 여기는 결정이 즉시 실행된다).
- Props: `onGameOfferPlay(offer)`, `onGameOfferDecline()`, `gameOfferDecided: boolean`. 핸들러는 StoryStudio가 소유한다(§3.1).

### 3.4 워딩 — `src/lib/gameOfferCopy.ts`

```ts
/** [ADR-0042] 게임 오퍼 한마디 — 편집장 카피 판정 대상. 위기 명사·해결 사건을 다시 말하지 않는다(ADR-0016 원칙 1). */
export const GAME_OFFER_TEXT = "좋아! 그럼 지금 진짜로 같이 해 볼까?";
```

규칙(companion-copy-review): P1/P9 완결형 서술어 · P6 쉬운 어휘 · P5 선택지 나열 금지(버튼이 담당) · 버블 1개. "진짜로"가 이야기(카드에서 말한 행동)→놀이(그걸 진짜로 함)의 다리다. 상수 하나인 이유 = 결정 1-A. 슬롯별 에코로 승격할 때는 이 상수를 `(offer) => string`으로 넓히면 되고 호출부는 한 곳이다.

TTS: 일반 버블 경로(`generate-tts` + 캐시)를 타므로 첫 세션만 콜드 합성이고 이후는 히트다. 씨딩(`seed_turn_tts.ts`)은 선택 — 1줄이라 첫 아이 1명만 대기를 겪는다.

### 3.5 `GameStage.tsx` — 문턱 삭제 + 아이리스

- `GameStagePhase = "demo" | "play" | "clear"`. 초기 phase = `introGesture && shouldShowIntroDemo({runId:0, reduced}) ? "demo" : "play"` — 마운트 effect의 포털 타이머 없이 **즉시**.
- 엔진 정지 계약 유지: `<Game active={phase !== "demo"} …/>` (기존 `phase !== "portal" && phase !== "demo"`에서 portal만 빠짐). 주인공 숨쉬기(`ww-idle-breathe`)도 `active`에 묶인 그대로.
- **아이리스**: 스테이지 루트(현재 `fixed inset-0` 컨테이너 안의 최상위 `m.div`)에
  ```ts
  initial={reduced ? false : { clipPath: "circle(0% at 50% 50%)" }}
  animate={{ clipPath: "circle(75% at 50% 50%)" }}
  transition={{ duration: GAME_OPEN_MS / 1000, ease: "easeOut" }}
  ```
  끝 원 78%(구현값) = 뷰포트 대각선 반(70.7%)을 넉넉히 덮는 값(circle 백분율은 `sqrt(w²+h²)/√2` 기준). 애니 종료 후 clip-path는 그대로 둔다 — 화면 전체를 덮는 정적 원이라 비용이 없고, `none`으로의 전환은 보간이 안 된다(초안의 `onAnimationComplete` 정리는 구현에서 철회, reviewer 지적 반영). 이 용도의 clip-path는 정당하다 — ADR-0016 개정의 "clip-path 불가"는 **덮개에 구멍을 뚫는** 그림에 한정된 말이고, 여기는 **게임 자체를 원 안에 보이게** 하는 것이다.
- 카드·덮개·링·고인 빛·불티·종이(`PortalVariantFx`)·`pushDoor`·`swallow`·`poolLit`·`spreadAt`·`motes`·`portalOrigin`·`cardOpacity/Scale/Glow` 전부 삭제. `portalCard`·`portalVariant` props 삭제.
- 소리: 마운트 시 `unlockGameAudio()`만. `sfxPortalPaper/Pool/Open/Rise` 호출 제거. 복귀 3경로(자동·피날레 탭·스킵)의 `sfxPortalClose()`는 유지(짧은 닫힘 신호 — 이름은 `sfxGameClose`로 바꾸고 주석에 "여는 소리는 없다, 게임 BGM 첫 마디가 그 자리"를 적는다).
- 타이밍 상수: `portalTiming.ts` 삭제 → `gameStageTiming.ts` 신설에 `GAME_OPEN_MS = 450`만. `CLEAR_HOLD_MS`·`REPLAY_REVEAL_MS`·`PLAY_MAX_MS`·`FIRST_INPUT_LATE_MS`는 GameStage 안에 그대로.
- `GameDemo.tsx`(`/game-demo`) — `portalCard`·`PORTAL_MS` 의존 제거, 나머지 검수 기능 유지.

### 3.6 오디오 브리지

- 챗 BGM: `useBgm({ audible: gameSlot === null && !bgmLeaving, fastFade: gameSlot !== null || bgmLeaving })` 그대로. 빠른 페이드는 `FADE_STEP_FAST=0.15 × FADE_TICK_MS=200` → 데스크탑 0.30은 2틱 = **400ms**(bgmCore.ts 주석의 실측). 아이리스 450ms 안에 0에 닿으므로 **계수는 바꾸지 않는다** — 스펙 초안의 "1.4s → 0.35로 상향"은 계산 착오였다(15틱은 느린 계수 0.02의 값). `bgmCore.test.ts`의 상한만 `PORTAL_POOL_MS`(2000) → `GAME_OPEN_MS`(450)로 조인다. 청감 판정은 편집장 몫(PLAYTEST-QUEUE C).
- 게임 BGM: `armGameMusicDelay(0)` → `startOffsetS(0) = 0.08` 리드(기존 비지연 경로 그대로). `gameMusic.test.ts`의 지연 산술 테스트는 유지(함수는 남는다), 호출부는 항상 0.

### 3.7 `ChoiceCards.tsx`

`anticipateGame` prop·shimmer 렌더(:293)·넛지 예외(:114-124) 삭제. 탭이 더는 게임 시작이 아니라 예고가 거짓이 된다.

### 3.8 계측

| 스테이지 | 발화 | 뜻 |
|---|---|---|
| `game_offered` (신설) | 오퍼 버블 push 직후 | 분모 — 게임을 제안받은 세션 |
| `game_started` | [게임하기] 탭 | 수락 |
| `game_declined` (신설) | [건너뛰기] 탭 | 사전 거절 — `game_skipped`(게임 안에서 나감)와 다른 축 |
| `game_skipped`·`game_cleared`·`game_error_skipped`·`game_first_input`·`game_input_late` | 변경 없음 | |

- 클라 유니온(`funnelClient.ts`) + 서버 화이트리스트(`_shared/clientFunnelStages.ts`) **한 쌍**으로 추가. 미러 테스트가 있으면 그것이, 없으면 신설 테스트가 두 목록의 일치를 강제한다.
- `adminDashboard.ts:336` 라벨 2개 추가. `docs/DASHBOARD.md` ⑥ 쿼리 개정: `제안=game_offered`, `거절=game_declined`, 건너뜀비율 분모를 `game_offered`로(수락률 = started/offered, 거절률 = declined/offered, 중도이탈 = started − cleared − skipped − error).
- `_shared` 변경 → `node scripts/edge_deps.ts supabase/functions/_shared/clientFunnelStages.ts` = **`track-funnel` 재배포**(머지 후 §8.0). 팔레트는 안 건드리므로 `story-questions` 배포 없음.

### 3.9 `storyResume.ts`

`hasUnconsumedPreviewOffer(messages)` → `hasUnconsumedOffer(messages, block: "preview-offer" | "game-offer")`로 일반화(기존 이름은 얇은 래퍼로 남겨 호출부 테스트 호환). `resolveReplayPlan`은 두 블록 모두에서 `null`.

### 3.10 삭제 목록

| 종류 | 대상 |
|---|---|
| 파일 | `games/portalTiming.ts` · `portalIntro.ts` · `portalMotes.ts` · `portalVariants.ts` · `PortalVariantFx.tsx` · `pages/PortalLab.tsx` + 테스트 `portalTiming/portalIntro/portalMotes/portalPaper/portalPaperTokens.test.ts` |
| 라우트 | `App.tsx` `/lab` (+ lazyRoute import) |
| 심볼 | `gameAudio.ts` `sfxPortalPaper/Pool/Open/Rise` · `GameStage` `portalCard/portalVariant` props · `StoryStudio` `portalCard/setPortalCard`·카드 좌표 읽기·`pendingGameAnswerRef` · `ChoiceCards.anticipateGame` (`registry.ts`는 포털 참조 0건 — 프리페치는 그대로) |
| 에셋 | 종이 색 토큰은 `portalPaperTokens.test.ts`가 지키던 종이 판과 함께 사라진다. 게임 풀배경(`GAME_FULLBG_SRC`)은 게임이 쓰므로 유지 |

허용 잔존: `sfxPortalClose`(→ `sfxGameClose`로 개명 후 0건) · ADR-0016 문서·과거 스펙(이력).

---

## 4. 오류 처리

| 상황 | 처리 |
|---|---|
| 게임 렌더 예외·청크 404 | `GameErrorBoundary.onError` → `game_error_skipped` → `finishGame()` → flush (현행 동일) |
| flush(Q6 fetch) 실패 | 조용한 1회 재시도 → `retryAction: "held-question"` 버블 + "응, 다시!" (편지 경로 공유, ADR-0037) |
| 복원 시 슬롯이 없어짐(테이블 변경) | `handleGameOfferPlay`가 슬롯 null이면 flush로 직행 — 이야기는 절대 막히지 않는다 |
| 오퍼 버블 TTS 실패/회로 열림 | 시퀀서 폴백 타이머가 `choicesReady`를 준다 — 버튼은 늦어도 뜬다 |
| 캐릭터 없음(fail-closed) | flush가 ctx를 되돌려 놓고 `ok:false` — 편지와 동일 |

---

## 5. 테스트 계획

| 층 | 테스트 | 무엇을 잠그나 |
|---|---|---|
| lib | `gameOfferCopy.test.ts` | 위기 명사 미포함(팔레트 `challengeSets[].crisis`의 명사와 교집합 0) · 완결형 종결(`?`/`!`) |
| lib | `storyResume.test.ts` 확장 | `hasUnconsumedOffer("game-offer")` 소비/미소비 · `resolveReplayPlan` null |
| lib | `funnelStagesMirror.test.ts`(신설 또는 기존 확장) | 클라 유니온 ⊆ 서버 화이트리스트, 신설 2개 포함 |
| source | `gameStageSource.test.ts` 재작성 | `"portal"` phase 0건 · `portalTiming` import 0건 · `active={phase !== "demo"}` · clip-path 원점 `50% 50%` · reduced에서 initial 없음 |
| source | `launchCriticalGuards.test.ts` | `trackFunnel("game_started")`·`("game_offered")`·`("game_declined")`가 StoryStudio에 있다 |
| source | `previewParcelWiring.test.ts` 갱신 | `flushHeldQuestion`/`hasUnconsumedOffer` 이름 변경 반영 |
| source | 신설 `gameOfferWiring.test.ts` | onSelect가 게임을 직접 띄우지 않는다(`setGameSlot` 호출이 핸들러 2개에만) · 보류 훅이 편지 보류 다음·fetch 앞에 있다 · 버튼 렌더 조건에 `choicesReady` |
| bgm | `bgmCore.test.ts:88` 상한 갱신 | 빠른 페이드가 `GAME_OPEN_MS + FADE_TICK_MS` 안에 0 |
| component | `GameOfferButtons.test.tsx` | 두 버튼 렌더 · 한 번 누르면 둘 다 disabled · 핸들러 1회 호출 |
| 실측 | CDP(헤드리스 별도 프로필) | S1·S3·S4·S6 캡처. 로컬 챗 재현법 = memory `frontend-verify-setup` |

삭제 테스트 7개는 파일과 함께 사라진다(§3.10).

---

## 6. 문서·배포

- **ADR-0042** `0042-the-chat-asks-the-button-opens.md` — 결정 1~4 + 0016 기각 근거 재판정(§1.1). `0016` 헤더 `superseded-by: 0042 (결정 2·3)` 부분 supersede 표기, `README.md` 등재.
- `docs/DASHBOARD.md` ⑥ 쿼리 개정(§3.8).
- `docs/DESIGN.md`는 포털 효과음을 등재하지 않는다(grep 0건) — 갱신 없음.
- `docs/BACKLOG.md`: "카드↔게임 배경 화풍 격차" 항목의 조건("Phase4 파문 라이브 후")을 "아이리스 진입 라이브 후"로 갱신. 게임 진입 잔여 항목(카드 디졸브 포털·행동어 에코) 중 포털 건은 폐기, 행동어 에코는 결정 1-A 승격 조건과 함께 남긴다(disproof: `game_offered→game_started` 시간 분포 중앙값 < 낭독 길이면 승격 안 함).
- `docs/PLAYTEST-QUEUE.md`: 기존 섹션 **C "챗을 Q5(첫 게임)까지 간다"** 의 절차를 새 흐름(한마디 → 버튼 → 아이리스)으로 고쳐 쓰고, 확인 항목 2개를 더한다 — 챗곡 꼬리↔게임곡 첫 마디 겹침(§3.6 `FADE_STEP_FAST` 0.35 청감) · 아이리스 체감. 새 섹션을 만들지 않는다(세션 쪼갬 금지 — backlog 감사 2026-08-13).
- 배포(머지 후 §8.0): `track-funnel` 1건 + Vercel 자동. 실측 = `track-funnel`에 `game_offered` POST → 200, 라이브 챗에서 S1·S2.

---

## 7. 영향 분석 · 남은 위험 · 범위 밖

**영향 반경**: StoryStudio(트리거·보류·finishGame·복원·핸들러 2개) · StudioChatLog + GameOfferButtons(신설) · GameStage(큰 삭제 + 아이리스) · GameDemo · ChoiceCards · gameAudio · gameMusic 호출부 · bgmCore 상수 · funnelClient · `_shared/clientFunnelStages` · adminDashboard · storyResume · App 라우트 · 테스트 ~10파일 · 문서 5건. FULL lane, AI 세션 ≈ 3~4.

**남은 위험**
- **화풍 하드컷** — 포털은 카드↔게임 배경 격차를 가리는 장치이기도 했다. 아이리스는 가리지 않는다. 다만 사이에 버블이 있어 카드는 더 이상 "문"이 아니고, 편지→그림과 같은 종류의 컷이 된다. 편집장/아이 판정 후 BACKLOG 항목으로.
- **거절률이 높으면** 24슬롯이 방해물이라는 뜻이다 — 이제 `declined/offered`로 처음 셀 수 있다. 결정 자체의 부작용이 아니라 가시화다.
- **첫 낭독 콜드 합성** — 1줄이라 첫 세션 1회만.
- ADR-0016 개정 스펙(2026-07-25)의 "포털 = 게임곡 전주" 설계가 통째로 사라진다 — 되돌리려면 git history(이 PR 이전)에서 복원. one-way에 가깝지만 코드는 남아 있다.

**범위 밖(이번 PR에서 하지 않음)**: 슬롯별 에코 저작(결정 1-A로 접음, 승격 조건은 BACKLOG) · Q7 위기2 슬롯 · 게임 풀배경 재생성 · 버튼 라벨 낭독 · `/play`·`/game-demo` 가드(BACKLOG 별건).

---

## 9. 실측 결과 (2026-08-28, 구현 후 — 헤드리스 CDP · 390×844 · worktree dev :8093)

| # | 결과 | 증거 |
|---|---|---|
| S1 | Q5 탭 → 카드 사라짐(0.37s) → 아이 버블 → 한마디 버블(1.2s, 콜드 TTS 때 4.2s) → 버튼. 순서 확정 | `ab-shots.local/game-entry/report-A.json` offerTimeline · `s3-before-buttons.png` |
| S3 | 버튼은 한마디 낭독이 끝난 뒤 — 버블 뒤 **3.85~4.0s**(낭독 길이)에 등장. 3회 실행 모두 동일 | report-A/B `s3` · `s3-buttons.png` |
| S4 | [게임하기] 클릭 → 71ms 뒤 `iris-open` 마운트, clip-path `circle(9.5%→77.8% at 50% 50%)` 450ms, 포털 잔재 0, 시연(demo) 즉시 | report-A `s4.clipSamples` · `s4-iris-mid.png` |
| S5 | Q5 탭 뒤 결정 전 `story-questions` 호출 **0** (A·B 모두). 게임 내 건너뛰기 → finishGame → Q6 배달(19s, 낭독 포함) | report-A `sqBeforeDecision=0` · `s2-after-game-q6.png` |
| S2 | [건너뛰기] → `game_declined` 발화 + `story-questions` 200(52ms) → 에코·Q6 버블 → 카드(14.6s) | report-B · `s2-declined-result.png` |
| S6 | 책장 이어하기(`resumeStory` state)로 복원 시 버튼 재노출·잠금 해제 확인 → 건너뛰기 → Q6 ✓. **브라우저 새로고침 자동복원은 안 됐다 — 기존 결함**(아래) | report-B `s6.restoredVia` · `s6-restored-buttons.png` |
| S8 | `game_offered`·`game_declined` POST 발화 확인. 로컬 dev는 프로덕션 `track-funnel`을 치므로 배포 전까지 400(기대) — 머지 후 재배포·재실측 | report-A/B `funnelStages` |

💡 **보너스 발견(이번 범위 밖, 기존 결함)**: `StoryStudio` 뒤로가기 가드가 `history.pushState({ ltGuard: true }, "")`로 React Router의 `history.state.key`를 덮어, 새로고침 뒤 `location.key`가 `'default'`가 되고 `resolveAutoResumeStoryId`가 항상 null → **챗 화면 새로고침 자동복원이 2026-07-30(가드 도입) 이후 죽어 있다.** 편지·게임 제안·일반 턴 전부 해당. 마커(`studio_auto_resume_v1`)와 로컬 저장은 정상. BACKLOG 등재.

## 8. 구현 순서 (writing-plans 입력)

1. 계측·모델·카피 — `funnelClient`/`clientFunnelStages`/`adminDashboard`/`DASHBOARD.md` · `Message` 타입 · `gameOfferCopy.ts` + 테스트
2. 보류 일반화 — `hasUnconsumedOffer` · `flushHeldQuestion` · `retryAction: "held-question"` (편지 테스트 통과 유지)
3. 트리거 이동 — onSelect → handleSendMessage 보류 훅 · 핸들러 2개 · `finishGame` 정리 · `pendingGameAnswerRef` 삭제 · 복원 2곳
4. 렌더 — `GameOfferButtons` · `StudioChatLog` 분기 · `choicesReady` 게이트
5. GameStage — phase 3개 · 아이리스 · 포털 삭제 · GameDemo · gameAudio 개명 · bgmCore 상수 · `/lab` 삭제
6. 테스트 재작성·신설(§5) → `npm run verify` → CDP 실측(S1·S3·S4·S6)
7. ADR-0042 · README · BACKLOG · PLAYTEST-QUEUE C → reviewer → PR
