# 스토리 미니게임 — 챗 배선 타이밍 계약 (T1) · v3

- 날짜: 2026-07-18
- 계획: `docs/superpowers/plans/2026-07-18-story-game-integration-plan.md` T1
- 상태: 설계 v3 (design-reviewer 2차 검토 반영) · 사용자 승인 대기

> **v1 폐기** — 핵심 전제(기존 패턴 재사용)가 거짓. **v2도 결함 2건** — 게임 종료 신호를
> 미실행 코드에 걸었다. §7에 두 번의 오판을 기록한다.

---

## 0. 목표 · 성공기준

**목표**: 게임을 챗 흐름에 넣을 때의 타이밍 계약을 코드 전에 확정한다.

**성공기준**
- [ ] 위험 각각에 선택지·결정·근거가 있다
- [ ] design-reviewer가 새로운 blast radius를 못 찾는다
- [ ] 사용자 승인

---

## 1. 핵심 결정 — 게임은 "답변 확정 전" 원자적 이벤트다

v1은 다음 질문 fetch를 게임과 **병행**시키고, 그 부작용을 하나씩 억제하려 했다.
그 길은 억제 지점이 4곳 이상으로 늘어나고 서로 충돌한다(§7).

v2/v3는 **fetch 자체를 게임 종료 후로 미룬다.**

```
[아이가 선택지 탭]
   │
   ├─ 게임 슬롯 없음 ─────────────► 현행 그대로
   │
   └─ 게임 슬롯 있음
        │  ⚠️ handleSendMessage를 부르지 않는다
        │  ⚠️ setReaction도 부르지 않는다
        ├─ 무대 BGM 끔 · 게임 오버레이 마운트
        │
        ├─ [게임 30초]  ← 이 동안 앱 상태는 완전히 정지.
        │                 currentQuestion·messages·answers 전부 불변.
        │                 도착할 버블이 없으므로 TTS도 없다.
        │
        └─ [클리어 or 건너뛰기]
             ├─ 무대 BGM 복구 · 오버레이 언마운트
             ├─ setReaction(...)          ← 조각 fly-to 1회
             └─ handleSendMessage(...)    ← 답변 확정 + 다음 질문 fetch
```

**왜 이게 되는가**: 챗 턴은 **LLM 0콜**이다
(`story-questions/index.ts:133` "companion 턴 — 저작 팔레트 결정론 조립. 챗 턴 LLM 0콜").
fetch는 Edge Function 왕복 수백 ms지 LLM 대기가 아니다. v1이 A안을 기각한 근거였던
"체감 지연"은 **측정되지 않은 가정이었고 사실상 존재하지 않는다.**

**이 결정 하나로 사라지는 문제들**
| v1의 위험 | v2에서 |
|---|---|
| 게임 중 버블 도착 → TTS 중첩 | **소멸** — 도착할 버블이 없다 |
| `currentQuestion` 선행 증가 → 조각 슬롯이 먼저 done | **소멸** — 증가 자체가 안 일어난다 |
| autosave가 게임 중 다음 질문 번호로 저장 | **소멸** — deps가 안 바뀐다 |
| 억제 지점 4곳 산발 확장 | **소멸** — 억제할 게 없다 |

---

## 2. 남은 결정 11가지

### D1. 게임 중 이탈 시 그 턴 답변
게임은 답변 확정 **전**에 실행되므로, 게임 중 이탈하면 그 턴은 **답변도 게임도 안 한 상태**다.
재개하면 같은 질문을 다시 만난다.

**결정: 수용.** 부분 상태가 없어 데이터가 깨지지 않는다(원자성). 새 영속 필드 0.
아이 입장에서 "게임하다 나갔더니 그 질문부터"는 자연스럽다.

**검증**: 게임 중 새로고침 → 게임 **이전** 질문에서 재개 · 저장 데이터 정합

---

### D2. 무대 BGM
`useBgm({ enabled: isStageMode, … })`(`StoryStudio.tsx:605`)는 게임 중에도 계속 켜져 있다.
게임은 **자체 BGM**(`gameMusic.ts`)과 SFX를 갖는다 → 2중 재생.

**결정**: `enabled: isStageMode && !gameOpen`으로 게임 중 무대 BGM을 끈다.
게임 종료 시 자동 복구된다(같은 훅이 다시 enabled).

⚠️ v1이 **전혀 언급하지 않은 항목**이다. design-reviewer가 잡았다.

**검증**: 게임 중 `/bgm/*.mp3` 재생 정지 · 종료 후 재개

---

### D3. 게임 마운트 방식
`GameStage.tsx:74` 루트는 `flex h-full w-full` — **fixed 오버레이가 아니다.**
v1은 "풀스크린 게임 마운트"라고만 적고 방식을 정하지 않았다.

**결정**: **형제 오버레이** (`fixed inset-0 z-50`). 챗 트리를 교체하지 않는다.
- `[data-story-fragment]` 슬롯 홀더가 DOM에 남아 있어야 `MascotReaction`의 좌표 조회가 정상이다
  (`MascotReaction.tsx` — `[data-story-fragment]` 미발견 시 화면 위 임의 좌표로 폴백).
  ⚠️ **아키텍처 갱신(성장 책, feat/growing-story-book)**: 슬롯 홀더가 헤더 조각 트래커(StoryFragments)에서
  **무대 위 성장 책(StoryBook, 좌하단·gutter)** 으로 이동했다. StoryBook은 `isStageMode`면 게임·인터스티셜
  중에도 언마운트하지 않는다(슬롯 상시 DOM 존재). 이 때문에 게임 슬롯을 **짝수(장면 완성) 질문에 두면 안 된다** —
  현재 전 슬롯 `afterQuestion: 5`(홀수)라 게임 직후 `sceneIndex=null`, fly-to 없음.
- `MascotReaction` 루트가 `z-40`이므로 게임은 **z-50**, 조각 연출은 게임 종료 후이니 충돌 없음

**검증**: 게임 중 `[data-story-fragment]` DOM 존재(StoryBook) · 장면 완성 후 fly-to가 무대 위 책 슬롯에 도착

---

### D4. Q10 동시 개방
인터스티셜은 Q10에서만 열린다(`sceneProgress.ts:14` — `completedSceneIndex === 5`).
호출부도 `StoryStudio.tsx:2390` 한 곳뿐이라 구조적으로 안 겹친다.

**결정**: 문서 규칙에 그치지 않고 **코드 가드로 승격**한다.
슬롯 조회 시 `postAnswerPresentation(q) === "interstitial"`이면 게임을 건너뛴다.
근거: T5a에서 24조합을 사람이 저작할 때 Q10 슬롯이 들어가면 조용히 깨진다.

**검증**: Q10 슬롯을 넣은 상태로 진입 → 게임 미실행, 인터스티셜 정상

---

### D5. 게임 결과의 데이터 계약
**결정: 게임 결과는 `answers`에 들어가지 않는다.** 클리어·건너뛰기가 책을 바꾸지 않는다.

근거: `optionId`만 책에 도달하는 구조(`companionBook.ts`)이고, 게임 결과를 넣으려면
팔레트·mustInclude·아웃라인 커버리지를 전부 건드려야 한다. **게임은 몰입 장치이지
서사 입력이 아니다** — 이 성격을 계약에 명시해 나중에 혼선이 없게 한다.

⚠️ **T4 판정에 영향**: "게임이 이야기의 일부로 느껴지는가"는 **결과 반영이 아니라
진입/복귀 카피(2층·3층 서사 접합)로 만든다.** 게임 전후 마스코트 대사가 그 역할을 한다.

---

### D6. Sprout 전용 명시
진입점(`StoryStudio.tsx:2388`)이 `isSproutLevel && isCompanionChatEnabled()` 안이다.
`completedSceneIndex`·`fragmentStates`도 10문항·5장면 하드코딩(sprout 전제)이다.

**결정**: 이 계약은 **Sprout(4-6 경로) 전용**이다. Strong은 비목표.
⚠️ 실제로는 `HomePage.tsx:32 defaultStoryLevel = 'sprout'` 하드코딩이라 전원이 이 경로다.

---

### D7. "게임 종료"의 정의 — outro **완료**다
`GameStage.tsx:64` `if (phase === "outro") onFinish?.()`는 **outro 진입 즉시** 발화한다.
그런데 `outro`는 종료 신호가 아니라 **실제 화면**이다(`:126-142`) — `ChatBubble`로 3층 복귀
서사를 말하는 화면이고, D5가 "T4 판정의 핵심 장치"로 지목한 바로 그것이다.

⚠️ 게다가 **`onFinish`는 호출부 0건**이다(`grep -rn "onFinish" src/` → 4건 전부 GameStage 내부,
`GameDemo.tsx:31`이 안 넘긴다). **한 번도 실행된 적 없는 코드**다. 정성 판정을 통과한 그 데모도
이 콜백을 돌린 적이 없다.

**결정**: 게임 종료 = **outro를 아이가 읽고 "계속"을 탭한 시점**.
→ `GameStage` outro에 **"계속" 버튼 + `onContinue` 콜백 추가가 T3 범위**에 들어간다.
현재 outro에는 `replay`("다시 하기")뿐이라 **아이가 챗으로 돌아갈 경로가 코드에 없다.**

**검증**: outro 화면에서 "계속"을 탭해야만 챗으로 복귀 · 3층 서사를 반드시 거침

---

### D8. `onFinish` 재발화 방지
`:65` deps가 `[phase, onFinish]`다. 부모가 인라인 화살표로 넘기면 매 렌더 새 identity →
outro 동안 부모 리렌더마다 재발화. 그런데 `handleSendMessage`는 `setAnswers`(`:1431`)·
`setMessages`(`:1457`)로 부모를 리렌더시킨다 → **자기 자신을 다시 트리거하는 되먹임** →
답변·메시지 **중복 확정**.

**결정** (3중 방어):
1. 콜백을 `useCallback`으로 고정
2. `pendingAnswerRef` **1회성 가드** — flush 후 null, null이면 무시
3. 오버레이에 **exit 애니메이션을 쓰지 않는다** (동기 언마운트). 쓰면 GameStage가 outro로
   남은 채 리렌더가 계속돼 1·2가 뚫릴 수 있다

**검증**: 게임 1회 완료 시 `answers` 증가량 == 1 · `messages` 유저 메시지 1건

---

### D9. 이중 탭 인터록
현행은 탭 → `handleSendMessage` → `setIsLoading(true)` → `ChoiceCards disabled={isLoading}`
(`:2385`) + `showBranchHintBulb`(`:1757`)로 **카드가 사라져 이중 탭이 구조적으로 차단**된다.
v2 §3은 `return`으로 handleSendMessage를 건너뛰므로 **이 인터록이 게임 턴에서만 사라진다.**
탭 → 오버레이 마운트 사이 창에 두 번째 탭이 들어오면 `pendingAnswerRef`가 덮어써져
**아이가 고르지 않은 답이 확정**될 수 있다.

⚠️ 이 코드베이스에 같은 클래스의 사고 전력이 있다 — `flushingQ4Ref`(`:441` "더블탭 이중 fetch 방지").

**결정**: `gameOpen`을 카드 `disabled` 조건과 `showBranchHintBulb`에 포함한다.

**검증**: 게임 진입 직후 카드가 비활성/미표시

---

### D10. 슬롯 금지 구간 — Q10 **그리고 Q4**
`PREVIEW_AFTER_QUESTION = 4`(`storyConstants.ts:28`) — **Q4는 짝수(장면 완성 = 슬롯 후보)이자
미리보기 티저 경계**다. D4는 Q10만 막고 Q4를 놓쳤다.

**결정**: 슬롯 가드를
`postAnswerPresentation(q) !== "interstitial" && q !== PREVIEW_AFTER_QUESTION`
로 넓힌다. → 실질 후보는 **Q2 · Q6 · Q8**.

**검증**: Q4·Q10에 슬롯을 주입해도 게임 미실행

---

### D11. 게임 예외 시 폴백
v2는 게임을 **답변 확정의 필수 단계**로 만들었다. 게임이 JS 예외로 죽으면
`pendingAnswerRef`가 영영 flush되지 않아 **그 턴이 영구히 멈춘다.**

⚠️ 에셋 실패는 안전하다 — `spriteCutout.ts:187,191`이 `catch`·`onerror`로 항상 resolve하므로
`Promise.all`이 reject되지 않는다(확인됨). 문제는 **렌더 예외**다.

**결정**: 게임 오버레이를 **에러 바운더리**로 감싸고, 예외 시 즉시 게임을 닫고
`handleSendMessage`를 발사한다(게임만 건너뛰고 이야기는 진행).
근거: 우선순위 ①은 런칭 품질·결제 안정이다. 게임은 가산점이지 이야기의 필수 단계가 아니다.

**검증**: 게임 컴포넌트에서 강제 throw → 챗이 정상 진행

---

## 3. 진입 지점

`ChoiceCards.onSelect` (`StoryStudio.tsx:2387` 부근) — 기존 리액션 분기와 같은 자리.

```
onSelect(option):
  if (flag ON && 슬롯 있음
      && postAnswerPresentation(q) !== "interstitial"   // D4: Q10
      && q !== PREVIEW_AFTER_QUESTION                    // D10: Q4
      && pendingAnswerRef.current === null) {            // D9: 이중 탭
     pendingAnswerRef.current = option
     setGameOpen(true)                   // 오버레이 마운트 · 무대 BGM off · 카드 잠금
     return                              // ⚠️ handleSendMessage·setReaction 호출 안 함
  }
  … 현행 분기 그대로 …
```

게임 종료(= outro "계속" 탭, D7) 콜백 — `useCallback` 고정(D8):
```
const answer = pendingAnswerRef.current
if (!answer) return                      // D8: 1회성 가드
pendingAnswerRef.current = null
setGameOpen(false)                       // 동기 언마운트, exit 애니메이션 없음
setReaction({ r: pickReaction(), sceneIndex: completedSceneIndex(q) })
handleSendMessage(answer.value, { source: "hint", displayLabel: answer.display })
```

---

## 4. 게이트 — 슬롯 테이블 하나

`GAME_SLOTS` 테이블이 **유일한 게이트**다. 비우면 게임은 어디서도 뜨지 않는다.

⚠️ 초안엔 `VITE_STORY_GAME` flag도 있었으나 **제거했다**(2026-07-19).
- **런칭 전이라 flag 본래 목적("프로덕션에서 껐다 켜기")이 없다** — 끌 대상인 실사용자가 없다
- 테이블과 **중복 게이트**였다. 게임을 끄는 법이 두 가지면 "어디에 게임이 있나"를 두 곳에서 봐야 한다
- 실제 비용을 치렀다: 검증 조합이 2배(companion × game)가 되면서
  **"프로덕션 조합 미검증"이라는 갭이 flag 때문에 생겼다**(T3.5ⓐ)

게임을 끄려면 `GAME_SLOTS = {}`. 이게 "게임 코드는 있지만 아무 이야기에도 안 붙었다"를
flag보다 정확히 표현한다.

---

## 5. 검증 결과 (2026-07-19 브라우저 종단, flag ON)

전 구간 자동 워크스루로 실측했다: 캐릭터 생성 → adventure/seed0 → Q1~Q6 → 게임 → 계속.

| # | 항목 | 결과 |
|---|---|---|
| 1 | flag OFF 회귀 | ✅ 오버레이 미마운트, 홈 정상 |
| 2 | **조각 fly-to 정확히 1회** | ✅ 누적 5 → 6, **증가량 1**, Q6에서 발화 |
| 3 | 게임 중 TTS 0건 | ✅ `<audio>` 0개 |
| 4 | **무대 BGM 정지·재개** | ✅ `adventure.mp3` play → **pause(진입)** → **play(종료)** |
| 5 | **게임 중 `currentQuestion` 불변** | ✅ 화면 6 / 저장 6 |
| 6 | **이탈 후 재개** | ✅ 새로고침 → 질문 6 그대로, `answers` 5개 유지(부분 상태 없음) |
| 7 | **Q4 가드** | ✅ Q4에서 게임 미출현 |
| 8 | 기계 | ✅ typecheck · 4717/4717 |

**잡은 버그 1건**: `finishGame`을 `useCallback(..., [])`로 만들어 첫 렌더 클로저가 갇혀
**질문이 6 → 2로 되돌아갔다.** `handleSendMessageRef`로 수정(identity 고정 + 최신 상태).

**기존 동작으로 판명**: 재개 후 선택지 카드가 안 뜬다. 게임 없는 Q2에서 새로고침해도
동일하므로 **게임 배선과 무관한 기존 이슈**다(design-reviewer 정보 G의 예측과 일치).
별도 항목으로 남긴다.

---

## 5-1. 원래 검증 계획 (T3에서 실행)

| # | 항목 | 방법 |
|---|---|---|
| 1 | flag OFF 회귀 | 챗 10문항 완주 (브라우저) |
| 2 | 조각 fly-to 1회 · 정확한 슬롯 도착 | 게임 종료 후 헤더 슬롯 확인 |
| 3 | 게임 중 TTS 0건 | 네트워크 `/generate-tts` 요청 수 |
| 4 | 게임 중 무대 BGM 정지 | `/bgm/*.mp3` 재생 상태 |
| 5 | 게임 중 `currentQuestion` 불변 | 게임 중/후 값 비교 |
| 6 | 이탈 안전 | 게임 중 새로고침 → 게임 이전 질문 재개 |
| 7 | Q10 가드 | Q10 슬롯 주입 시 게임 미실행 |
| 8 | 기계 | typecheck · test · CI |

---

## 6. 남은 위험

- **게임 종료 후 대기**는 fetch만이 아니다. 응답 도착 → 첫 버블 TTS 합성·재생 준비 →
  마지막 버블 완료 후 `choicesReady`(`:532-533`)까지다. T3에서 **"계속 탭 → 카드 재출현"**
  전 구간을 측정한다. "수백 ms"는 과소평가일 수 있다.
- ⚠️ **"클리어 연출 중 fetch 시작" 대안은 채택 불가**다. `handleSendMessage`는 호출 즉시
  `setAnswers`(`:1431`)·`setMessages`(`:1457`)를 동기 실행해 **답변 확정과 fetch가 불가분**이다.
  연출 중 호출하면 `currentQuestion`이 앞서 증가해 조각 슬롯이 먼저 done이 된다(v1 치명2 재현).
  채택하려면 `handleSendMessage`를 답변확정/fetch로 분리하는 **리팩터가 선행**되어야 하고,
  그 경우 이 계약은 **재작성 대상**이다.
- **무대 BGM 재개는 resume이 아니라 restart**다. `useBgm.ts:96` deps `[enabled, theme]`이라
  false→true가 전면 재생성 → BGM이 0:00부터 시작하고 볼륨이 수 초에 걸쳐 페이드인한다
  (`:69-70`). 훅 자체는 견고하다(cleanup이 `ctx.close()`까지 함).
- **게임은 최상위 레이어가 아니다.** 토스트가 `z-[100]`(`toast.tsx:17`)으로 게임 위에 그려진다.
  게임 중 토스트 발생원은 현재 없으나(질문 fetch 미호출), 나중에 생기면 게임 위에 뜬다.
- `GameStage`를 fixed 오버레이로 바꾸는 변경이 `/game-demo`에도 영향 → 데모 회귀 확인 필요.

---

## 7. v1이 왜 틀렸나 (기록)

| v1 주장 | 실제 | 확인 |
|---|---|---|
| "`interstitialOpenRef`+`pendingFinaleRef`는 풀스크린 중 TTS를 억제하는 검증된 패턴" | **읽는 곳 1군데**(`:1555`), 그것도 `nextQuestion > totalQuestions` 블록 안 = **Q10 마무리 멘트 1개만** 보류. 일반 턴 버블은 안 막힌다. 시퀀서 트리거(`:556-574`)에 interstitial 체크 **0건** | grep + sed 실측 |
| "fetch는 그대로 두고 reveal만 보류하면 된다" | `currentQuestion`이 선행 증가해(`:1734`) 조각 슬롯이 게임 중 이미 `done`이 된다(`storyFragments.ts:12`). W1(조각을 게임 보상으로)과 **정면 충돌** | 코드 주석이 "인터스티셜 연출과 타이밍 일치"라고 명시 |
| "autosave에 ref 가드를 걸면 보류된다" | ref는 비반응형. cleanup이 pending timeout을 **clear**하므로 보류가 아니라 **폐기**. 게임 종료 후 deps가 안 바뀌어 effect가 재실행되지 않아 **저장이 영영 누락** | `:1877-1886` deps·cleanup |
| "A안(fetch 지연)은 체감 지연" | 챗 턴은 **LLM 0콜**. 수백 ms | `story-questions/index.ts:133` |

### v2가 왜 틀렸나

| v2 주장 | 실제 | 확인 |
|---|---|---|
| 게임 종료를 `onFinish`에 건다 | `onFinish`는 **호출부 0건**. 한 번도 실행된 적 없는 코드. 게다가 outro **진입** 시 발화라 아이가 3층 서사를 못 본다 | `grep -rn "onFinish" src/` 4건 전부 GameStage 내부 |
| D4로 동시 개방 회피 | Q10만 막고 **Q4(티저 경계이자 짝수)** 를 놓쳤다 | `storyConstants.ts:28` |
| (미언급) | 게임 턴에서만 `isLoading` 인터록이 사라져 **이중 탭**이 열린다 | `:2385` `disabled={isLoading}` |

**교훈 2**: "이미 있는 콜백을 쓴다"도 grep 없이 판단했다. **호출부가 0인 prop은 계약의 근거가
될 수 없다** — 존재한다는 것과 동작이 검증됐다는 것은 다르다.

**교훈**: "이미 있는 패턴을 쓴다"는 판단을 **읽는 곳 개수와 그 위치를 세지 않고** 내렸다.
패턴 재사용을 주장하려면 그 패턴이 실제로 무엇을 게이팅하는지 grep으로 확인해야 한다.
