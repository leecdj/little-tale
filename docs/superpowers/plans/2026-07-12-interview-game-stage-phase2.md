# 인터뷰 게임화 2단계 "말하는 그림책 무대" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** sprout+companion 인터뷰의 채팅 로그를 "장면 무대"(테마 배경 low-opacity + 주인공 초상 숨쉬기 idle + diegetic 말풍선 + 장면 넘김)로 교체하고, 앰비언트 BGM(페이드·덕킹)과 조각→책 피날레를 얹는다. 로직·데이터·결제 계약 무변경.

**Architecture:** 선행 리팩터로 메시지 영역을 `StudioChatLog`로 무변경 추출(Strong/OFF 상시 사용) → 무대 모드는 `StudioStage`(배경+초상)+`StageBubbles`(현재 턴만)로 같은 자리 스왑. 순수 로직(`bgmCore`·`sceneProgress` 확장)은 node --test TDD, BGM은 별도 `useBgm` 훅(TTS 훅 무수정 — 덕킹은 파생 상태로).

**Tech Stack:** 1단계 스택 승계 — motion(`m.*`+LazyMotion strict, `AnimatePresence`), canvas-confetti, GameGlyph, useSfx. 신규 dep 없음.

**스펙:** `docs/superpowers/specs/2026-07-11-interview-game-presentation-design.md` §4 (2026-07-12 개정: 테마 배경 low-opacity·앰비언트 BGM 가드레일 4·깜빡임 스코프 아웃·rotateY 플립 확정)

## Global Constraints

- **브랜치: `feat/interview-game-stage` — PR #140이 origin/main에 머지된 후 main에서 생성** (스택 금지). #140 미머지 상태면 착수 전 BLOCKED 보고.
- 1단계 규율 전부 승계: 새 hex 금지(토큰만), `m.*`만(`motion.*` 금지 — LazyMotion strict가 throw), confetti `disableForReducedMotion`, 이모지 시각 요소 금지(글리프만), 테스트 `node --test`(vitest 금지)·import `./모듈.ts`, typecheck는 `npm run typecheck`, 커밋마다 pre-commit 풀 스위트, `npm run build` 게이트.
- **무대 모드 게이트**: `isSproutLevel && isCompanionChatEnabled()` — Strong/OFF는 기존 `StudioChatLog`(채팅 로그) 그대로 (절대룰 #5).
- **불변 계약 (스펙 §1)**: `useQuestionAudio`/`useBubbleSequencer` 수정 금지 — BGM 덕킹은 파생 상태(`readAloud && sayBubbles.length > 0 && !choicesReady`)로만. 결제 게이트 상수·Edge 응답 형식·onSelect 데이터 계약(`handleSendMessage(option.value, { source: "hint", displayLabel: option.display })`) byte-무변경.
- **preview-offer(Q4 티저) 블록은 무대 모드에서도 반드시 렌더** — 결제 경로. 수동 QA 필수 시나리오.
- BGM 가드레일(스펙 §4): "노래" 금지(앰비언트만) · 진행 페이드(q≤8=30% → q9=10% → q10=0%) · 부모 음소거(`lt-sfx-muted`)가 BGM도 제어 · 테마 단위 6루프 CC0. **BGM 없이도 경험 성립**(에셋 미존재·재생 실패 무해).
- 풀스크린 연출 금지 계승(실플레이 피드백) — 장면 넘김은 무대 패널 안에서만. 피날레(q10)만 풀스크린.
- 무한 루프 애니메이션(숨쉬기 등)은 reducedMotion 존중(`m.*`는 MotionConfig가 자동 처리).
- 커밋 컨벤션: `feat(stage): …` / `fix(stage): …` / `docs: …`, 한국어.
- 라인 앵커는 2026-07-12 `feat/interview-game-presentation` 선단 기준 — **머지 후 소폭 이동 가능, 내용으로 탐색**.

---

### Task 1: 선행 리팩터 — `StudioChatLog` 무변경 추출 (스펙 §4 "선행 리팩터 1커밋")

**Files:**
- Create: `src/components/studio/StudioChatLog.tsx`
- Modify: `src/pages/StoryStudio.tsx` (Messages 영역 L2051~2160을 컴포넌트 호출로 교체 + 메시지 타입 export)

**Interfaces:**
- Consumes: StoryStudio의 기존 state·핸들러 (아래 props로 주입)
- Produces (Task 5가 이 자리를 조건부 스왑):
  - `StudioChatLog(props)` — **동작·마크업 byte-동일**이 완료 기준. props는 이동한 JSX가 참조하는 식별자 전부: `messages`, `sayBubbles`, `revealedBubbleCount`, `character`, `customCharacter`, `isLoading`, `messagesEndRef`, `onPreviewGenerate(id)`, `onPreviewSkip(id)`, `onPreviewContinue(id)`
  - StoryStudio의 메시지 타입이 로컬이면 `export type`으로 승격 (이름 그대로)

- [ ] **Step 1: 컴포넌트 생성 — JSX verbatim 이동**

`src/components/studio/StudioChatLog.tsx` 골격 (내부 JSX는 StoryStudio L2052~2159를 **그대로 이동** — 아래 표시된 치환 3곳 외 수정 금지):

```tsx
/**
 * [게임화 2단계] 채팅 로그 렌더 — StoryStudio Messages 영역 무변경 추출 (선행 리팩터)
 * Strong/companion-OFF 상시 사용. 무대 모드(sprout+companion)는 StudioStage/StageBubbles가 이 자리를 대체.
 * ⚠️ 이 파일의 JSX는 추출 시점의 StoryStudio와 byte-동일이 계약 — 스타일 개선 금지.
 */
import type { RefObject } from "react";
import { ChatBubble } from "@/components/ChatBubble";
import { TypingIndicator } from "@/components/ui/TypingIndicator";
import { PreviewOfferBubble } from "@/components/PreviewOfferBubble";
import { isCompanionChatEnabled } from "@/lib/companionFlag";
import { unlockAudioOnGesture } from "@/lib/audioUnlock";
// 메시지·캐릭터 타입은 StoryStudio에서 export한 기존 타입을 그대로 import (이름 무변경)

interface StudioChatLogProps {
  messages: /* StoryStudio에서 export한 메시지 타입 */[];
  sayBubbles: string[];
  revealedBubbleCount: number;
  character: /* 기존 타입 */ | null;
  customCharacter: /* 기존 타입 */ | null;
  isLoading: boolean;
  messagesEndRef: RefObject<HTMLDivElement>;
  onPreviewGenerate: (id: string) => void;
  onPreviewSkip: (id: string) => void;
  onPreviewContinue: (id: string) => void;
}

export const StudioChatLog = (props: StudioChatLogProps) => {
  const { messages, sayBubbles, revealedBubbleCount, character, customCharacter,
    isLoading, messagesEndRef, onPreviewGenerate, onPreviewSkip, onPreviewContinue } = props;
  return (
    /* ⬇︎ StoryStudio L2052~2159 verbatim — 치환 3곳:
       ① onGenerate={msg.id ? () => void handlePreviewOfferGenerate(msg.id!) : undefined}
          → onGenerate={msg.id ? () => onPreviewGenerate(msg.id!) : undefined}
       ② onSkip 동일 패턴 → onPreviewSkip
       ③ onContinue의 인라인 본문(unlockAudioOnGesture+flushPendingQ4AfterPreview+patchMessageById)
          → onContinue={msg.id && !msg.previewContinued ? () => onPreviewContinue(msg.id!) : undefined}
          (본문 로직은 StoryStudio 쪽 래퍼로 남긴다 — 아래 Step 2) */
  );
};
```

- [ ] **Step 2: StoryStudio 치환**

(a) 메시지 타입·캐릭터 타입이 로컬 선언이면 `export` 승격 (선언 위치 무변경).
(b) L2051~2160 블록을 다음으로 교체:

```tsx
{/* Messages */}
<StudioChatLog
  messages={messages}
  sayBubbles={sayBubbles}
  revealedBubbleCount={revealedBubbleCount}
  character={character}
  customCharacter={customCharacter}
  isLoading={isLoading}
  messagesEndRef={messagesEndRef}
  onPreviewGenerate={(id) => void handlePreviewOfferGenerate(id)}
  onPreviewSkip={(id) => handlePreviewOfferSkip(id)}
  onPreviewContinue={(id) => {
    unlockAudioOnGesture(); // 탭 제스처 — Q4 버블 자동재생 보장
    void flushPendingQ4AfterPreview().then((ok) => {
      if (ok) patchMessageById(id, { previewContinued: true });
    });
  }}
/>
```

(c) StoryStudio에서 이동으로 미사용이 된 import(PreviewOfferBubble 등)는 정리, `StudioChatLog` import 추가.

- [ ] **Step 3: Verify — byte-동일 게이트**

Run: `npm run typecheck && npm test && npm run build`
Expected: 전부 클린 (동작 무변경 리팩터 — 새 테스트 없음)

수동 스모크 1회: dev 서버에서 질문 1개 진행 — 버블 reveal·아바타·타이핑 인디케이터 동일.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "refactor(stage): 채팅 로그 렌더를 StudioChatLog로 무변경 추출 — 무대 스왑 준비 (선행 리팩터)"
```

---

### Task 2: 무대 순수 로직 — `currentSceneIndex` + `StudioStage` 컴포넌트

**Files:**
- Modify: `src/lib/sceneProgress.ts` (+`currentSceneIndex`)
- Create: `src/components/studio/StudioStage.tsx`
- Test: `src/lib/sceneProgress.test.ts` 확장

**Interfaces:**
- Produces (Task 4·5가 사용):
  - `currentSceneIndex(q: number): number` — 진행 중 장면 1~5 (`clamp(ceil(q/2), 1, 5)`; `completedSceneIndex`는 "완성된" 장면이라 별개)
  - `StudioStage({ theme, sceneIndex, portraitUrl?, characterName? })` — 무대 패널: 그라데이션 + 장면 배경 opacity 0.18(onError 폴백) + 주인공 초상 숨쉬기 idle(초상 null이면 테마 글리프)

- [ ] **Step 1: Write the failing test**

`src/lib/sceneProgress.test.ts`에 추가:

```ts
test("currentSceneIndex: 진행 중 장면 — q1~2=1, q3~4=2, q9~10=5, 범위 밖 방어", () => {
  assert.equal(currentSceneIndex(1), 1);
  assert.equal(currentSceneIndex(2), 1);
  assert.equal(currentSceneIndex(3), 2);
  assert.equal(currentSceneIndex(10), 5);
  assert.equal(currentSceneIndex(0), 1);
  assert.equal(currentSceneIndex(15), 5);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/lib/sceneProgress.test.ts`
Expected: FAIL — `currentSceneIndex is not a function` (import 추가 후)

- [ ] **Step 3: Implement**

`src/lib/sceneProgress.ts`에 추가:

```ts
/** 진행 중 장면(1~5) — 무대 배경·플립 키. completedSceneIndex(완성 판정)와 별개. */
export function currentSceneIndex(question: number): number {
  return Math.min(5, Math.max(1, Math.ceil(question / 2)));
}
```

`src/components/studio/StudioStage.tsx`:

```tsx
/**
 * [게임화 2단계] 장면 무대 패널 — 스펙 §4
 * 배경 = --stage-top/bottom 그라데이션 + 장면 이미지 opacity 0.18(없으면 그라데이션만).
 * 주인공 초상 = 숨쉬기 idle (m 루프 — reducedMotion 자동 존중). 초상 미준비 구간 = 테마 글리프.
 */
import { useState } from "react";
import { m } from "motion/react";
import { sceneBgSrc } from "@/lib/sceneProgress";
import { themeGlyphName } from "@/lib/gameGlyphs";
import { GameGlyph } from "@/components/GameGlyph";

interface StudioStageProps {
  theme: string;
  sceneIndex: number; // 1~5
  portraitUrl?: string;
  characterName?: string;
}

export const StudioStage = ({ theme, sceneIndex, portraitUrl, characterName }: StudioStageProps) => {
  const [bgFailed, setBgFailed] = useState(false);
  return (
    <div
      className="relative h-full w-full overflow-hidden rounded-2xl"
      style={{ background: "linear-gradient(180deg, hsl(var(--stage-top)), hsl(var(--stage-bottom)))" }}
    >
      {!bgFailed && (
        <img
          src={sceneBgSrc(theme, sceneIndex)}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-[0.18]"
          onError={() => setBgFailed(true)}
        />
      )}
      <m.div
        animate={{ y: [0, -4, 0], scale: [1, 1.015, 1] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        className="absolute inset-x-0 bottom-2 flex flex-col items-center gap-1"
      >
        {portraitUrl ? (
          <img
            src={portraitUrl}
            alt=""
            className="h-28 w-auto sm:h-36 rounded-xl border-2 border-card object-cover shadow-lg"
            style={{ aspectRatio: "3 / 4" }}
          />
        ) : (
          <GameGlyph name={themeGlyphName(theme)} className="h-20 w-20 drop-shadow" />
        )}
        {characterName && (
          <span className="rounded-full bg-card/85 px-2.5 py-0.5 text-xs font-semibold text-foreground shadow-sm">
            {characterName}
          </span>
        )}
      </m.div>
    </div>
  );
};
```

- [ ] **Step 4: Verify + Commit**

Run: `node --test src/lib/sceneProgress.test.ts && npm run typecheck && npm run build`
Expected: 전부 PASS

```bash
git add -A
git commit -m "feat(stage): 무대 패널 StudioStage — 장면 배경 low-opacity·주인공 숨쉬기 idle + currentSceneIndex"
```

---

### Task 3: diegetic 말풍선 — `StageBubbles` (현재 턴만 + preview-offer 보존)

**Files:**
- Create: `src/components/studio/StageBubbles.tsx`

**Interfaces:**
- Consumes: Task 1과 동일한 props 소스 (StoryStudio state)
- Produces (Task 4가 조립): `StageBubbles(props)` — 렌더 규칙:
  1. `messages`에서 **최신 preview-offer 메시지**가 존재하고 마지막 3개 안에 있으면 `PreviewOfferBubble` 렌더 (결제 경로 — Task 1과 같은 콜백 3종)
  2. reveal 진행 중(`sayBubbles.length > 0`)이면 `sayBubbles.slice(0, revealedBubbleCount)`를 `SpeechBubble`로 + 미완이면 `TypingIndicator`
  3. reveal 없으면 마지막 AI 메시지의 `msg.sayBubbles`(있으면) 또는 `msg.text`를 SpeechBubble로
  4. `isLoading`이면 `TypingIndicator`
  — 히스토리 스크롤 없음(현재 턴만). 사용자 답변 echo 없음(마스코트 리액션이 대체).

- [ ] **Step 1: 컴포넌트 작성**

`src/components/studio/StageBubbles.tsx`:

```tsx
/**
 * [게임화 2단계] diegetic 말풍선 — 스펙 §4: 현재 턴만, 히스토리 없음.
 * ⚠️ preview-offer(Q4 티저)는 결제 경로 — 무대 모드에서도 반드시 렌더 (Global Constraints).
 */
import { m } from "motion/react";
import { TypingIndicator } from "@/components/ui/TypingIndicator";
import { PreviewOfferBubble } from "@/components/PreviewOfferBubble";
// 메시지 타입은 Task 1에서 export한 StoryStudio 타입 재사용

const SpeechBubble = ({ message }: { message: string }) => (
  <m.div
    initial={{ opacity: 0, y: 10, scale: 0.96 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    transition={{ type: "spring", stiffness: 380, damping: 24 }}
    className="relative max-w-[92%] rounded-[20px_20px_20px_6px] border border-border/60 bg-card px-4 py-3 text-[15px] sm:text-base font-medium leading-relaxed text-foreground shadow-md break-keep"
  >
    {message}
  </m.div>
);

interface StageBubblesProps {
  messages: /* Task 1과 동일 타입 */[];
  sayBubbles: string[];
  revealedBubbleCount: number;
  isLoading: boolean;
  aiName: string;
  aiImageUrl?: string;
  onPreviewGenerate: (id: string) => void;
  onPreviewSkip: (id: string) => void;
  onPreviewContinue: (id: string) => void;
}

export const StageBubbles = (p: StageBubblesProps) => {
  const lastOffer = [...p.messages].reverse().find((mm) => mm.block === "preview-offer");
  const offerIsRecent =
    lastOffer && p.messages.indexOf(lastOffer) >= p.messages.length - 3;
  const lastAi = [...p.messages].reverse().find((mm) => mm.isAI && mm.block !== "preview-offer");
  const revealing = p.sayBubbles.length > 0;

  return (
    <div className="flex h-full flex-col justify-end gap-2 overflow-y-auto px-4 py-4">
      {offerIsRecent && lastOffer && (
        <PreviewOfferBubble
          key={lastOffer.id ?? "offer"}
          text={lastOffer.text}
          phase={lastOffer.previewPhase ?? "choice"}
          messageId={lastOffer.id}
          previewProgress={lastOffer.previewProgress}
          previewProgressLabel={lastOffer.previewProgressLabel}
          previewImageUrl={lastOffer.previewImageUrl}
          previewStoryText={lastOffer.previewStoryText}
          aiName={p.aiName}
          aiImageUrl={p.aiImageUrl}
          onGenerate={lastOffer.id ? () => p.onPreviewGenerate(lastOffer.id!) : undefined}
          onSkip={lastOffer.id ? () => p.onPreviewSkip(lastOffer.id!) : undefined}
          onContinue={
            lastOffer.id && !lastOffer.previewContinued
              ? () => p.onPreviewContinue(lastOffer.id!)
              : undefined
          }
        />
      )}
      {revealing ? (
        <>
          {p.sayBubbles.slice(0, p.revealedBubbleCount).map((b, i) => (
            <SpeechBubble key={`reveal-${i}`} message={b} />
          ))}
          {p.revealedBubbleCount < p.sayBubbles.length && <TypingIndicator className="py-1" />}
        </>
      ) : lastAi?.sayBubbles?.length ? (
        lastAi.sayBubbles.map((b, i) => <SpeechBubble key={`hist-${i}`} message={b} />)
      ) : lastAi ? (
        <SpeechBubble message={lastAi.text} />
      ) : null}
      {p.isLoading && <TypingIndicator />}
    </div>
  );
};
```

- [ ] **Step 2: Verify + Commit**

Run: `npm run typecheck && npm run build`
Expected: 클린 (배선 전 — Task 4에서 조립·수동 검증)

```bash
git add -A
git commit -m "feat(stage): diegetic 말풍선 StageBubbles — 현재 턴만 + preview-offer 보존"
```

---

### Task 4: 무대 모드 조립 — StoryStudio 스왑 + 장면 넘김 플립

**Files:**
- Modify: `src/pages/StoryStudio.tsx` (Messages 자리 조건부 스왑 + 플립 SFX effect)
- Modify: `src/components/studio/StudioStage.tsx` (rotateY 전환 래퍼)

**Interfaces:**
- Consumes: Task 1~3 전부, `AnimatePresence`(motion/react), `sfx.play("page-flip")`, `currentSceneIndex`
- Produces: `isStageMode` 분기 — Strong/OFF는 Task 1의 StudioChatLog 그대로

- [ ] **Step 1: StudioStage에 장면 전환 래퍼**

StudioStage 반환부를 `AnimatePresence` + keyed `m.div`로 감싼다 (책장 넘김 — 무대 패널 안에서만, 스프링 rotateY):

```tsx
import { AnimatePresence, m } from "motion/react";
// return 최상단을 다음 구조로:
<div className="relative h-full w-full [perspective:1200px]">
  <AnimatePresence mode="wait" initial={false}>
    <m.div
      key={sceneIndex}
      initial={{ rotateY: -70, opacity: 0.3 }}
      animate={{ rotateY: 0, opacity: 1 }}
      exit={{ rotateY: 70, opacity: 0 }}
      transition={{ type: "spring", stiffness: 210, damping: 24 }}
      style={{ transformOrigin: "left center" }}
      className="h-full w-full"
    >
      {/* 기존 무대 내용(그라데이션 div 전체)이 이 안으로 */}
    </m.div>
  </AnimatePresence>
</div>
```

- [ ] **Step 2: StoryStudio 조립**

(a) import 추가: `StudioStage`, `StageBubbles`, `currentSceneIndex`.
(b) 컴포넌트 본문에 (다른 파생값 근처):

```tsx
// [게임화 2단계] 무대 모드 — sprout+companion 한정 (스펙 §4)
const isStageMode = isSproutLevel && isCompanionChatEnabled();
const stageSceneIdx = currentSceneIndex(currentQuestion);
```

(c) Task 1에서 만든 `<StudioChatLog …/>` 자리를 조건부로:

```tsx
{isStageMode ? (
  <div className="flex-1 flex flex-col sm:flex-row overflow-hidden gap-2 p-2 sm:p-3">
    <div className="h-[38%] sm:h-auto sm:w-[44%] shrink-0">
      <StudioStage
        theme={storyTheme || "adventure"}
        sceneIndex={stageSceneIdx}
        portraitUrl={character?.imageUrl || undefined}
        characterName={character?.name}
      />
    </div>
    <div className="flex-1 min-h-0">
      <StageBubbles
        messages={messages}
        sayBubbles={sayBubbles}
        revealedBubbleCount={revealedBubbleCount}
        isLoading={isLoading}
        aiName={character?.name || "이야기 친구"}
        aiImageUrl={character?.imageUrl}
        onPreviewGenerate={(id) => void handlePreviewOfferGenerate(id)}
        onPreviewSkip={(id) => handlePreviewOfferSkip(id)}
        onPreviewContinue={(id) => {
          unlockAudioOnGesture();
          void flushPendingQ4AfterPreview().then((ok) => {
            if (ok) patchMessageById(id, { previewContinued: true });
          });
        }}
      />
    </div>
  </div>
) : (
  <StudioChatLog … /* Task 1 그대로 */ />
)}
```

(d) 플립 SFX — 장면 인덱스 변화 시 1회 (초기 마운트 제외):

```tsx
const prevSceneRef = useRef(stageSceneIdx);
useEffect(() => {
  if (!isStageMode) return;
  if (prevSceneRef.current !== stageSceneIdx) {
    prevSceneRef.current = stageSceneIdx;
    sfx.play("page-flip");
  }
  // sfx.play는 useCallback([])로 안정 — ref 가드로 장면 변화에만 발화
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [stageSceneIdx, isStageMode]);
```

- 복원 경로(결제 복귀·이어하기)의 setCurrentQuestion 직후 prevSceneRef 동기화 필수 — 하이드레이션 플립 SFX 오발화 방지 (리뷰 발견 2026-07-12)

- [ ] **Step 3: Verify + Commit**

Run: `npm run typecheck && npm test && npm run build`
Expected: 전부 PASS

수동: sprout 플로우 — 무대+말풍선 렌더, q3 도착 시 무대만 넘김(풀스크린 아님)+넘김음, **Q4 티저 카드가 말풍선 영역에 뜨고 미리보기·계속 버튼 동작**, Strong/OFF는 기존 채팅.

```bash
git add -A
git commit -m "feat(stage): 무대 모드 조립 — StudioStage+StageBubbles 스왑, 장면 넘김 rotateY+SFX (sprout+companion 한정)"
```

---

### Task 5: 피날레 조각→책 시퀀스 — SceneInterstitial 확장 + `book` 글리프

**Files:**
- Modify: `src/lib/gameGlyphs.ts` (+`book` 글리프), `src/components/GameGlyph.tsx` (+SHAPE)
- Modify: `src/components/SceneInterstitial.tsx` (피날레 전용 책 탄생 시퀀스)
- Test: `src/lib/gameGlyphs.test.ts` (GLYPH_NAMES 12종 갱신)

**Interfaces:**
- Consumes: 기존 피날레 경로 (q10 답변 → `postAnswerPresentation===​"interstitial"` → SceneInterstitial; 동시에 L1442 `setShowTitleSelection(true)`가 열리고 인터스티셜이 z-50으로 덮음 — 시퀀스 끝나면 제목 다이얼로그가 드러나는 기존 타이밍 그대로)
- Produces: 피날레 연출 — 조각 5개가 중앙 수렴 → `book` 글리프 스프링 탄생 → 컨페티 더블 버스트. `durationMs` 기본 1800→2600, 탭 스킵 유지.

- [ ] **Step 1: 글리프 테스트 갱신 (failing)**

`src/lib/gameGlyphs.test.ts`의 GLYPH_NAMES 검사에 `book` 포함 12종으로 갱신 + 그라데이션 등재 확인. Run → FAIL 확인.

- [ ] **Step 2: `book` 글리프 구현**

`gameGlyphs.ts`: `GlyphName`에 `"book"` 추가, `GLYPH_NAMES` 12종, `GLYPH_GRADIENTS.book = ["--primary", "--peach"]`.
`GameGlyph.tsx` SHAPES에 추가:

```tsx
book: (g) => (
  <>
    <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11a1.5 1.5 0 0 1 1.5 1.5V20A1.5 1.5 0 0 0 11 18.5H4z" fill={g} opacity=".72" />
    <path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13a1.5 1.5 0 0 0-1.5 1.5V20a1.5 1.5 0 0 1 1.5-1.5H20z" fill={g} />
    <path d="M12 5.5V20" stroke="hsl(var(--card))" strokeWidth="1.2" />
  </>
),
```

- [ ] **Step 3: SceneInterstitial 피날레 시퀀스**

메시지 카드(`GameGlyph piece + fragmentMessage`) 위쪽에 책 탄생 시퀀스 추가 — 전체 교체가 아니라 삽입:

```tsx
{/* 조각→책 탄생 — 조각 5개가 흩어진 위치에서 중앙 수렴 후 book 스프링 탄생 */}
<div className="relative h-28 w-28" aria-hidden>
  {[0, 1, 2, 3, 4].map((i) => (
    <m.span
      key={i}
      initial={{ x: (i - 2) * 44, y: i % 2 === 0 ? -52 : 40, opacity: 0, scale: 0.6 }}
      animate={{ x: 0, y: 0, opacity: [0, 1, 1, 0], scale: [0.6, 1, 1, 0.5] }}
      transition={{ duration: 1.1, delay: i * 0.08, ease: "easeInOut" }}
      className="absolute inset-0 m-auto h-7 w-7"
    >
      <GameGlyph name="piece" className="h-full w-full" />
    </m.span>
  ))}
  <m.span
    initial={{ scale: 0, rotate: -12 }}
    animate={{ scale: 1, rotate: 0 }}
    transition={{ type: "spring", stiffness: 260, damping: 14, delay: 1.15 }}
    className="absolute inset-0 m-auto h-24 w-24"
  >
    <GameGlyph name="book" className="h-full w-full drop-shadow-lg" />
  </m.span>
</div>
```

+ `durationMs = 2600` 기본값으로 변경, 컨페티는 마운트 시 1회 + 1.2s 뒤 1회 더(`setTimeout`, cleanup 포함, 같은 옵션). 메시지 문구는 sceneIndex 5일 때 `"다섯 조각이 모여 책이 태어나요!"`로 (그 외 sceneIndex는 기존 fragmentMessage — 방어용 유지).

- [ ] **Step 4: Verify + Commit**

Run: `node --test src/lib/gameGlyphs.test.ts && npm run typecheck && npm test && npm run build`
Expected: 전부 PASS

수동: q10 답변 → 조각 수렴→책 탄생→컨페티(2.6초, 탭 스킵) → 제목 선택 다이얼로그 노출.

```bash
git add -A
git commit -m "feat(stage): 피날레 조각→책 탄생 시퀀스 — book 글리프 12종째, 인터스티셜 확장"
```

---

### Task 6: BGM 순수 코어 — `bgmCore`

**Files:**
- Create: `src/lib/bgmCore.ts`
- Test: `src/lib/bgmCore.test.ts`

**Interfaces:**
- Produces (Task 7이 사용):
  - `bgmSrc(theme?: string): string` — `/bgm/{theme}.mp3`, 미지/누락=adventure
  - `bgmVolumeForQuestion(q: number): number` — q≤8=0.30 · q9=0.10 · q≥10=0 (스펙 §4 페이드 곡선)
  - `BGM_DUCK_FACTOR = 0.35` / `targetBgmVolume(q, ducked, muted): number`
  - `stepToward(current, target, step): number` — 페이드 한 틱 (수렴 클램프)

- [ ] **Step 1: Write the failing test**

`src/lib/bgmCore.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { bgmSrc, bgmVolumeForQuestion, targetBgmVolume, stepToward, BGM_DUCK_FACTOR } from "./bgmCore.ts";

test("bgmSrc: 테마 경로 + 미지/누락 폴백", () => {
  assert.equal(bgmSrc("magic"), "/bgm/magic.mp3");
  assert.equal(bgmSrc("unknown"), "/bgm/adventure.mp3");
  assert.equal(bgmSrc(undefined), "/bgm/adventure.mp3");
});

test("bgmVolumeForQuestion: 스펙 §4 페이드 곡선 q≤8=0.3, q9=0.1, q10+=0", () => {
  assert.equal(bgmVolumeForQuestion(1), 0.3);
  assert.equal(bgmVolumeForQuestion(8), 0.3);
  assert.equal(bgmVolumeForQuestion(9), 0.1);
  assert.equal(bgmVolumeForQuestion(10), 0);
  assert.equal(bgmVolumeForQuestion(15), 0);
});

test("targetBgmVolume: 덕킹 곱·음소거 0", () => {
  assert.equal(targetBgmVolume(3, false, false), 0.3);
  assert.ok(Math.abs(targetBgmVolume(3, true, false) - 0.3 * BGM_DUCK_FACTOR) < 1e-9);
  assert.equal(targetBgmVolume(3, false, true), 0);
});

test("stepToward: 수렴 클램프 (오버슛 없음)", () => {
  assert.equal(stepToward(0.3, 0, 0.02), 0.28);
  assert.equal(stepToward(0.01, 0, 0.02), 0);
  assert.equal(stepToward(0.28, 0.3, 0.02), 0.3);
  assert.equal(stepToward(0.3, 0.3, 0.02), 0.3);
});
```

- [ ] **Step 2: Run → FAIL 확인** (`node --test src/lib/bgmCore.test.ts`)

- [ ] **Step 3: Implement**

`src/lib/bgmCore.ts`:

```ts
/**
 * [게임화 2단계] 앰비언트 BGM 코어 — 스펙 §4 가드레일
 * "노래" 아님(앰비언트만). 페이드 곡선·덕킹·음소거는 여기(순수), 재생은 useBgm.
 */

const BGM_THEMES = new Set(["adventure", "magic", "friendship", "family", "growth", "nature"]);

export function bgmSrc(theme?: string): string {
  const t = theme && BGM_THEMES.has(theme) ? theme : "adventure";
  return `/bgm/${t}.mp3`;
}

/** q≤8=30% → q9=10% → q10=0 (종반 차분화 — 스펙 §4) */
export function bgmVolumeForQuestion(q: number): number {
  if (q >= 10) return 0;
  if (q === 9) return 0.1;
  return 0.3;
}

/** TTS 내레이션(버블 reveal) 중 추가 감쇠 */
export const BGM_DUCK_FACTOR = 0.35;

export function targetBgmVolume(q: number, ducked: boolean, muted: boolean): number {
  if (muted) return 0;
  return bgmVolumeForQuestion(q) * (ducked ? BGM_DUCK_FACTOR : 1);
}

/** 페이드 한 틱 — target으로 step만큼 이동, 오버슛 없이 수렴 */
export function stepToward(current: number, target: number, step: number): number {
  if (Math.abs(target - current) <= step) return target;
  return current + Math.sign(target - current) * step;
}
```

- [ ] **Step 4: Verify + Commit**

Run: `node --test src/lib/bgmCore.test.ts && npm run typecheck`

```bash
git add src/lib/bgmCore.ts src/lib/bgmCore.test.ts
git commit -m "feat(stage): BGM 코어 — 테마 경로·페이드 곡선(q8→9→10)·덕킹·수렴 스텝"
```

---

### Task 7: `useBgm` 훅 + StoryStudio 배선

**Files:**
- Create: `src/hooks/useBgm.ts`
- Modify: `src/pages/StoryStudio.tsx` (훅 1줄 배선)

**Interfaces:**
- Consumes: Task 6 bgmCore. **`useQuestionAudio`/`useBubbleSequencer` 절대 무수정** — 덕킹은 파생 상태.
- Produces: `useBgm({ enabled, theme, question, ducked, muted }): void` — 루프 재생·200ms 틱 페이드·autoplay 거부 시 다음 포인터 제스처에서 1회 재시도·언마운트 정리. 전 실패 경로 무해.

- [ ] **Step 1: 훅 구현**

`src/hooks/useBgm.ts`:

```ts
/**
 * [게임화 2단계] 앰비언트 BGM — 스펙 §4 가드레일 4개 구현체
 * ①앰비언트 전용(에셋 큐레이션이 담보) ②TTS 훅 무수정 — ducked는 파생 상태로 주입
 * ③페이드(bgmVolumeForQuestion)+부모 음소거 연동 ④테마 6루프. BGM 없이도 경험 성립(전 실패 무해).
 */
import { useEffect, useRef } from "react";
import { bgmSrc, targetBgmVolume, stepToward } from "@/lib/bgmCore";

interface UseBgmOptions {
  enabled: boolean; // 무대 모드에서만
  theme?: string;
  question: number;
  ducked: boolean;
  muted: boolean;
}

export function useBgm({ enabled, theme, question, ducked, muted }: UseBgmOptions): void {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const targetRef = useRef(0);

  targetRef.current = enabled ? targetBgmVolume(question, ducked, muted) : 0;

  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    const audio = new Audio(bgmSrc(theme));
    audio.loop = true;
    audio.volume = 0;
    audioRef.current = audio;

    const tryPlay = () => audio.play().catch(() => {
      // autoplay 거부 — 다음 사용자 제스처에서 1회 재시도
      const retry = () => { void audio.play().catch(() => {}); };
      document.addEventListener("pointerdown", retry, { once: true });
    });
    void tryPlay();

    const fade = window.setInterval(() => {
      if (disposed) return;
      try {
        audio.volume = stepToward(audio.volume, targetRef.current, 0.02);
      } catch { /* BGM은 가산점 */ }
    }, 200);

    return () => {
      disposed = true;
      window.clearInterval(fade);
      audio.pause();
      audio.src = "";
      audioRef.current = null;
    };
    // 테마·enabled 변경 시에만 오디오 재생성 — 볼륨 요인은 targetRef로 반영
  }, [enabled, theme]);
}
```

- [ ] **Step 2: 배선**

StoryStudio, `const sfx = useSfx();` 인근:

```tsx
// [게임화 2단계] 앰비언트 BGM — 무대 모드 한정, 버블 내레이션 중 덕킹 (스펙 §4)
useBgm({
  enabled: isStageMode,
  theme: storyTheme || "adventure",
  question: currentQuestion,
  ducked: readAloud && sayBubbles.length > 0 && !choicesReady,
  muted: sfx.muted,
});
```

- [ ] **Step 3: Verify + Commit**

Run: `npm run typecheck && npm test && npm run build`
Expected: 전부 PASS (에셋은 Task 8 전이라 404 → play() reject → 무해 통과가 정상)

```bash
git add -A
git commit -m "feat(stage): useBgm 훅 — 루프·페이드·덕킹·음소거 연동, 무대 모드 배선 (TTS 훅 무수정)"
```

---

### Task 8: BGM 에셋 6종 큐레이션 (CC0)

**Files:**
- Create: `public/bgm/{adventure,magic,friendship,family,growth,nature}.mp3` + `public/bgm/LICENSE.md`

**Interfaces:**
- Consumes: Task 6 경로 계약 (`/bgm/{theme}.mp3` — 파일명 정확 일치)

- [ ] **Step 1: 소스 큐레이션** — CC0만 (라이선스 페이지 검증·기록 필수). 후보 소스: OpenGameArt(CC0 필터), Kenney(음악 아님 주의 — 앰비언트 없으면 제외), freesound CC0(다운로드 가능한 경우). 테마 성격: adventure=숲 새소리·바람, nature=시냇물·잎, magic=오르골/차임 미니멀, friendship/family=따뜻한 험/파스텔 패드, growth=밝은 아침 앰비언트. **멜로디 강한 "노래" 금지** — 스펙 §4 가드레일 ①.
- [ ] **Step 2: 가공** — 20~40초 루프 구간 추출, 루프 이음새 클릭 없게(`ffmpeg -af "afade=in:d=0.5,afade=out:st=..."` 크로스페이드 또는 무음 경계 컷), mono 96kbps mp3, 각 ≤400KB·총 ≤2MB.
- [ ] **Step 3: LICENSE.md** — 트랙별 출처 URL·원제·CC0 확인 근거·가공 방법 표.
- [ ] **Step 4: Verify + Commit** — `du -sh public/bgm/`, dev 서버에서 무대 모드 진입 시 재생·q9 감쇠·q10 무음·음소거 토글 연동 확인.

```bash
git add public/bgm/
git commit -m "feat(stage): 앰비언트 BGM 6종 — CC0 큐레이션·루프 가공 + 라이선스 표기"
```

---

### Task 9: DESIGN.md 갱신 + 전체 검증 + PR

**Files:**
- Modify: `docs/DESIGN.md` (§7.12 StudioStage·§7.13 StageBubbles 추가, §8.2 무대 모드 반영, §7.11 글리프 12종)

- [ ] **Step 1: DESIGN.md 추가/갱신**

```markdown
### 7.12 StudioStage **[추가]** (장면 무대 — 게임화 2단계)
`src/components/studio/StudioStage.tsx` — sprout·companion 한정 무대 패널. `--stage-top→bottom` 그라데이션 + `/assets/scenes/{theme}-{i}.webp` opacity 0.18(없으면 그라데이션만). 주인공 초상 숨쉬기 idle(`m` 3.2s 루프 — reducedMotion 자동). 장면 전환 = 패널 내 rotateY 스프링 턴 + `page-flip` SFX. 풀스크린 금지.

### 7.13 StageBubbles **[추가]** (diegetic 말풍선 — 게임화 2단계)
`src/components/studio/StageBubbles.tsx` — 현재 턴만(히스토리 없음): say[] reveal → SpeechBubble(`rounded-[20px_20px_20px_6px] bg-card border shadow-md`) 스프링 등장. preview-offer(Q4 티저)는 무대 모드에서도 렌더(결제 경로). Strong/OFF = StudioChatLog(기존 채팅 로그) 유지.
```

§7.11 GameGlyph 문구 11종→12종(book 추가), §8.2에 무대 모드 한 줄 반영. `npm run docs-lint` 통과.

- [ ] **Step 2: 전체 게이트** — `npm run docs-lint && npm run typecheck && npm test && npm run build` 전부 클린.

- [ ] **Step 3: 수동 QA 시나리오 (전부 통과해야 완료)**
1. **결제 게이트 경로**: 무대 모드 10문항 완주 — Q3 티저가 말풍선 영역에 렌더·미리보기 진행·"계속" 동작 → q10 조각→책 피날레 → 제목 선택 → 미리보기 → 결제 게이트 도달
2. **Strong/OFF 회귀**: 기존 채팅 로그·별/바·버튼 전부 기존 동작 (절대룰 #5)
3. **BGM**: 첫 탭 후 재생 시작 → 버블 내레이션 중 감쇠(덕킹) → q9 10% → q10 무음 → 음소거 토글이 BGM도 제어 → `public/bgm` 비운 상태에서 무해 통과
4. **에셋 미존재**: 장면 배경 없음 → 그라데이션 무대, 초상 미준비 구간 → 테마 글리프
5. **모션 감소**: OS 설정 켜고 완주 — 숨쉬기/플립/스프링 비활성에도 플로우 성립
6. **모바일 레이아웃**: 상단 무대 38% + 하단 말풍선 — 입력 dock·세이프에어리어 정상

- [ ] **Step 4: Reviewer 에이전트(DoD 채점) → push → PR**

```bash
git push -u origin feat/interview-game-stage
gh pr create --base main --title "feat: 인터뷰 게임화 2단계 — 말하는 그림책 무대" --body "(스펙 §4 요약 + 위 QA 결과 첨부)"
```

PR 링크 제시 (머지는 사람이).

---

## 병행 워크스트림 (이 플랜 범위 밖)

- **에셋**: 스타일 마스터 확정 → 카드 280 + 장면 배경 30 (배경이 오면 무대가 즉시 살아남 — 코드 무수정)
- 2단계 결과로 실플레이 재관찰 → 전환·결제 스프린트(페이월·Toss) 합류
