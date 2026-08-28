# 게임 진입 오퍼(카드탭→한마디→[게임하기/건너뛰기]→아이리스) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Q5 카드를 탭하면 답이 즉시 확정되고, companion이 한마디 한 뒤 **[게임하기] [건너뛰기]** 버튼이 뜨며, 게임하기는 화면 중앙 아이리스(450ms)로 곧장 게임 화면을 연다. 포털(카드 소멸·빛 고임·파문·종이)은 전부 삭제한다.

**Architecture:** 편지(미리보기) 보류 패턴을 일반화한다 — `handleSendMessage`가 아이 버블을 push한 뒤 슬롯이 있으면 **다음 질문 fetch를 보류**(`heldQuestionRef`)하고 `block:"game-offer"` AI 버블(sayBubbles 1개)을 push한다. 버블 시퀀서가 낭독을 마치면 `choicesReady`가 true가 되고 그때 버튼이 뜬다(카드와 같은 게이트, 새 게이트 코드 0). [게임하기]는 `setGameSlot`, [건너뛰기]와 게임 종료(`finishGame`)는 `flushHeldQuestion()`으로 Q6를 배달한다. `GameStage`는 phase `portal`을 잃고 마운트 즉시 `demo|play`, 루트에 `clip-path: circle()` 아이리스만 남는다.

**Tech Stack:** Vite + React 18 + TS · motion/react(`m.div`, clip-path 애니) · node:test(로직/소스 가드) + vitest(@testing-library/react, 컴포넌트) · Supabase Edge `_shared/clientFunnelStages.ts`(track-funnel 화이트리스트)

**Spec:** `docs/superpowers/specs/2026-08-28-game-entry-offer-design.md`

## Global Constraints

- 브랜치 `feat/game-entry-offer`(worktree `.claude/worktrees/game-entry-offer`, base origin/main `e3f07f2d`). **커밋 전 `git branch --show-current`를 별도 호출로 확인**한다. main 직접 커밋 금지.
- 한마디 문구는 정확히 `"좋아! 그럼 지금 진짜로 같이 해 볼까?"` — 위기 명사·해결 사건 재서술 금지(ADR-0016 원칙 1).
- 버튼 라벨은 정확히 `게임하기` / `건너뛰기`. 크기 대칭(둘 다 `size="lg"`).
- 아이리스 = `clip-path: circle(0% at 50% 50%) → circle(78% at 50% 50%)`, `GAME_OPEN_MS = 450`, easeOut. reduced-motion = 즉시. 열림 효과음 없음.
- 계측 스테이지 신설 = `game_offered`·`game_declined` (클라 유니온 + 서버 화이트리스트 **한 쌍**). `game_started`는 [게임하기] 탭으로 이동. **`trackFunnel("game_started")` 호출은 `StoryStudio.tsx` 안에 있어야 한다**(`launchCriticalGuards.test.ts:230`).
- `_shared/clientFunnelStages.ts` 변경 → 머지 후 `track-funnel` 재배포(§8.0). 이 브랜치에서 배포 금지.
- 하드코딩 hex/폰트 금지 — 토큰만(DESIGN.md). 시스템 아이콘은 lucide.
- 타이밍 계약 유지: 게임 중에는 `story-questions` 호출·TTS·autosave 없음(Q6 fetch는 결정 뒤에만).
- 검증 명령은 `npm run typecheck`(tsc 직접 호출 금지) · `npm test`(node --test + vitest) · `npm run verify`. worktree에는 `.env`가 복사돼 있다(gitignore 확인됨) — 커밋에 절대 포함 금지.
- 테스트 러너: 로직/소스 가드 = `node --test <파일>` (`.ts` 직접 실행 가능, `npm run test:logic`이 전체), 컴포넌트 = `npx vitest run <파일>`.
- node 버전: `export PATH="$HOME/.nvm/versions/node/v22.22.3/bin:$PATH"` 후 실행(dev-env-gotchas).

---

## File Structure

| 파일 | 책임 | 변경 |
|---|---|---|
| `src/lib/funnelClient.ts` | 클라 퍼널 스테이지 유니온 | `game_offered`·`game_declined` 추가 |
| `supabase/functions/_shared/clientFunnelStages.ts` | 서버 화이트리스트 | 같은 2개 추가 |
| `src/lib/adminDashboard.ts` | 어드민 라벨 | 라벨 2개 |
| `docs/DASHBOARD.md` | ⑥ 쿼리 | 제안/거절 열 추가 |
| `src/lib/gameOfferCopy.ts` (신규) | 한마디 상수 | `GAME_OFFER_TEXT` |
| `src/lib/storyResume.ts` | 복원 판정 | `hasUnconsumedOffer`·`heldQuestionNumber`, `resolveReplayPlan` game-offer 가드 |
| `src/pages/StoryStudio.tsx` | 트리거·보류·핸들러·복귀·복원 | `Message` 확장, `heldQuestionRef`, `flushHeldQuestion`, `deliverHeldQuestion`, 핸들러 2개, `finishGame`, 포털 잔재 제거 |
| `src/components/studio/GameOfferButtons.tsx` (신규) | 버튼 2개 | 정렬 규약 = 재시도 버튼 |
| `src/components/studio/StudioChatLog.tsx` | 오퍼 버블 + 버튼 렌더 | props 4개 추가, `retryAction` 이름 변경 |
| `src/lib/ttsFallbackGate.ts` | 낭독 폴백 후보 | game-offer에서 순회 정지 |
| `src/components/games/gameStageTiming.ts` (신규) | `GAME_OPEN_MS` | portalTiming 대체 |
| `src/components/games/GameStage.tsx` | 셸 | portal phase 삭제, 아이리스 |
| `src/components/games/gameAudio.ts` | 효과음 | 포털 4종 삭제, `sfxPortalClose`→`sfxGameClose` |
| `src/pages/GameDemo.tsx` | 검수 라우트 | 포털 prop·지연 제거 |
| `src/components/ChoiceCards.tsx` + `src/index.css` | 카드 | `anticipateGame`·shimmer 삭제 |
| `src/App.tsx` | 라우트 | `/lab` 삭제 |
| 삭제 | `portalTiming.ts`·`portalIntro.ts`·`portalMotes.ts`·`portalVariants.ts`·`PortalVariantFx.tsx`·`pages/PortalLab.tsx` + 테스트 5개 |
| 테스트 갱신 | `gameStageSource.test.ts`(재작성) · `gameMusic.test.ts` · `bgmCore.test.ts` · `launchCriticalGuards.test.ts` · `previewParcelWiring.test.ts` · `storyResume.test.ts` |
| 테스트 신설 | `gameOfferCopy.test.ts` · `gameOfferWiring.test.ts` · `GameOfferButtons.test.tsx` |
| 문서 | ADR-0042 · `decisions/README.md` · `0016` 헤더 · `BACKLOG.md` · `PLAYTEST-QUEUE.md` C · 스펙 §3.3·§3.6 정정 |

---

### Task 1: 계측 스테이지 2종 + 어드민 라벨 + 대시보드 쿼리

**Files:**
- Modify: `src/lib/funnelClient.ts:34-41` (유니온)
- Modify: `supabase/functions/_shared/clientFunnelStages.ts:52-54`
- Modify: `src/lib/adminDashboard.ts:336-339`
- Modify: `docs/DASHBOARD.md` §⑥ (약 :255-270)
- Modify: `src/lib/launchCriticalGuards.test.ts:230-231`
- Test: `supabase/functions/_shared/clientFunnelStages.test.ts`, `src/lib/funnelStagePairing.test.ts`, `src/lib/launchCriticalGuards.test.ts`

**Interfaces:**
- Produces: `ClientFunnelStage`에 `'game_offered' | 'game_declined'`. Task 6이 `trackFunnel("game_offered")`·`trackFunnel("game_declined")`를 호출한다.

- [ ] **Step 1: 런칭 가드 테스트를 먼저 넓힌다(실패 확인용)**

`src/lib/launchCriticalGuards.test.ts` :230-231 바로 뒤에 추가:

```ts
  // [ADR-0042] 오퍼 퍼널 — offered가 분모, started/declined가 분자. 하나라도 빠지면 수락률을 못 읽는다.
  for (const stage of ["game_offered", "game_declined"]) {
    assert.ok(stripComments(at("pages", "StoryStudio.tsx")).includes(`trackFunnel("${stage}")`),
      `${stage}가 없다 — 게임 제안 퍼널(제안→수락/거절)이 분모 또는 분자를 잃는다`);
  }
```

- [ ] **Step 2: 실패 확인**

Run: `node --test src/lib/launchCriticalGuards.test.ts 2>&1 | tail -5`
Expected: FAIL — `game_offered가 없다`

- [ ] **Step 3: 클라 유니온 + 서버 화이트리스트 + 라벨**

`src/lib/funnelClient.ts` — `| 'game_started'` 바로 **앞**에 추가:

```ts
  /**
   * [ADR-0042 2026-08-28] 게임 **제안**(한마디 + [게임하기][건너뛰기]가 뜬 세션). 분모.
   * `game_started`(수락)·`game_declined`(사전 거절)와 셋이 한 벌이다 —
   * `declined/offered`가 높으면 24슬롯이 방해물이라는 뜻이고, 이제 처음으로 그걸 셀 수 있다.
   */
  | 'game_offered'
  /**
   * [ADR-0042] 게임 앞에서 [건너뛰기]를 눌렀다. `game_skipped`(게임 **안**에서 나감)와 다른 축 —
   * 시작도 안 한 거절과 하다가 나간 이탈을 합치면 어느 쪽을 고칠지 알 수 없다.
   */
  | 'game_declined'
```

`supabase/functions/_shared/clientFunnelStages.ts` — `"game_started",` 바로 앞에 추가:

```ts
  /** [ADR-0042] 게임 제안(분모)·사전 거절. `game_started`·`game_skipped`와 함께 읽는다. */
  "game_offered",
  "game_declined",
```

`src/lib/adminDashboard.ts` — `game_started: '게임 시작',` 앞·뒤에:

```ts
  game_offered: '게임 제안',
  game_started: '게임 시작',
  game_declined: '게임 거절(사전)',
```

- [ ] **Step 4: DASHBOARD ⑥ 쿼리 개정**

`docs/DASHBOARD.md` §⑥의 SQL 블록을 다음으로 교체하고, 그 아래 "**30% 초과** → …" 문단 앞에 한 줄을 추가한다:

```sql
SELECT
  SUM(CASE WHEN stage = 'game_offered'  THEN count ELSE 0 END) AS 제안,
  SUM(CASE WHEN stage = 'game_started'  THEN count ELSE 0 END) AS 게임시작,
  SUM(CASE WHEN stage = 'game_declined' THEN count ELSE 0 END) AS 사전거절,
  SUM(CASE WHEN stage = 'game_skipped'  THEN count ELSE 0 END) AS 중도건너뜀,
  SUM(CASE WHEN stage = 'game_cleared'  THEN count ELSE 0 END) AS 완주,
  SUM(CASE WHEN stage = 'game_error_skipped' THEN count ELSE 0 END) AS 오류스킵,
  ROUND(
    SUM(CASE WHEN stage = 'game_declined' THEN count ELSE 0 END) * 100.0
    / NULLIF(SUM(CASE WHEN stage = 'game_offered' THEN count ELSE 0 END), 0)
  , 1) AS 사전거절률_퍼센트,
  ROUND(
    SUM(CASE WHEN stage = 'game_skipped' THEN count ELSE 0 END) * 100.0
    / NULLIF(SUM(CASE WHEN stage = 'game_started' THEN count ELSE 0 END), 0)
  , 1) AS 중도건너뜀비율_퍼센트
FROM funnel_events WHERE day >= CURRENT_DATE - 14;
```

추가 문단(SQL 블록 바로 아래):

```
**제안 → 게임시작 이 수락률입니다**(2026-08-28 ADR-0042 — 게임 앞에 [게임하기][건너뛰기]가 생겨 처음으로 "안 하겠다"를 시작 전에 셀 수 있게 됐습니다). 사전거절이 30%를 넘으면 게임이 이야기의 방해물이라는 뜻이고, 중도건너뜀이 높으면 게임 자체(조작·길이)가 문제입니다 — 고칠 곳이 다릅니다.
```

- [ ] **Step 5: 테스트 통과 확인**

Run: `node --test src/lib/launchCriticalGuards.test.ts supabase/functions/_shared/clientFunnelStages.test.ts src/lib/funnelStagePairing.test.ts 2>&1 | grep -E "^# (pass|fail)"`
Expected: launchCriticalGuards는 아직 **fail 1**(StoryStudio에 호출이 없다 — Task 6에서 통과), 나머지 두 파일은 pass · fail 0. (미러 테스트는 양쪽에 같이 넣었으므로 통과.)

- [ ] **Step 6: Commit**

```bash
git branch --show-current   # feat/game-entry-offer 확인 (별도 호출)
git add src/lib/funnelClient.ts supabase/functions/_shared/clientFunnelStages.ts src/lib/adminDashboard.ts docs/DASHBOARD.md src/lib/launchCriticalGuards.test.ts
git commit -m "feat(계측): game_offered·game_declined 스테이지 — 게임 제안 퍼널 분모·사전 거절 (ADR-0042 1/N)"
```
(pre-commit이 `npm test`를 돌린다 — launchCriticalGuards 1건 실패로 커밋이 막히면 이 커밋은 **Task 6 뒤로 미루고** 스테이징만 유지한다. 실측: 가드 테스트는 `node --test` 전체에 포함되므로 막힐 것이다 → **Task 1~6을 한 커밋으로 묶는다**. 아래 Task 2~5의 Commit 단계도 같은 규칙.)

---

### Task 2: 한마디 상수 + 카피 테스트

**Files:**
- Create: `src/lib/gameOfferCopy.ts`
- Create: `src/lib/gameOfferCopy.test.ts`

**Interfaces:**
- Produces: `export const GAME_OFFER_TEXT: string`. Task 6이 메시지 text·sayBubbles로 쓴다.

- [ ] **Step 1: 실패 테스트**

`src/lib/gameOfferCopy.test.ts`:

```ts
import test from "node:test";
import assert from "node:assert/strict";
import { GAME_OFFER_TEXT } from "./gameOfferCopy.ts";
import { readFileSync } from "node:fs";

test("[ADR-0042] 한마디는 한 문장이고 서술어로 끝난다(P1/P9)", () => {
  assert.ok(/[?!]$/.test(GAME_OFFER_TEXT), "물음표/느낌표로 끝나야 한다 — 명사 종결 금지");
  assert.ok(GAME_OFFER_TEXT.length <= 30, "버블 1개 — 30자 안");
});

test("[ADR-0042] 한마디는 위기를 다시 말하지 않는다 — 챗 위기 버블이 이미 말했다(ADR-0016 원칙 1)", () => {
  const palette = readFileSync(new URL("../../supabase/functions/_shared/prompts/companionPalette.ts", import.meta.url), "utf8");
  // challengeSets의 crisis 문자열에서 2글자 이상 한글 명사 후보를 뽑는다(느슨하지만 '낙엽 더미'·'곰'·'젤리' 같은 재서술을 잡는다)
  const crisisWords = new Set(
    [...palette.matchAll(/crisis:\s*"([^"]+)"/g)]
      .flatMap((m) => m[1].split(/\s+/))
      .map((w) => w.replace(/[이가을를에서로의은는]$/u, ""))
      .filter((w) => /^[가-힣]{2,}$/.test(w)),
  );
  assert.ok(crisisWords.size > 20, "팔레트 crisis 추출 실패 — 정규식부터 고칠 것");
  const leaked = [...crisisWords].filter((w) => GAME_OFFER_TEXT.includes(w));
  assert.deepEqual(leaked, [], `한마디가 위기 단어를 되풀이한다: ${leaked.join(", ")}`);
});

test("[ADR-0042] 세계 밖 단어를 쓰지 않는다 — '게임'은 버튼의 말이지 친구의 말이 아니다", () => {
  assert.ok(!GAME_OFFER_TEXT.includes("게임"), "companion 버블에 '게임'이 들어갔다");
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test src/lib/gameOfferCopy.test.ts 2>&1 | tail -3`
Expected: FAIL — `Cannot find module './gameOfferCopy.ts'`

- [ ] **Step 3: 구현**

`src/lib/gameOfferCopy.ts`:

```ts
/**
 * gameOfferCopy.ts — 게임 앞 한마디 (ADR-0042, 편집장 결정 1-A 2026-08-28).
 *
 * Q5 카드를 탭하면 답이 확정되고 companion이 이 한 줄을 말한 뒤 [게임하기][건너뛰기]가 뜬다.
 * **위기를 다시 말하지 않는다** — 위기는 챗 위기 버블이 이미 말했고(ADR-0016 원칙 1: 한 사건은
 * 한 화자가 한 번만), 여기서 되풀이하면 이중 서술이 재발한다. "진짜로"가 카드에서 말한
 * 행동(폴짝 뛰어나오자!)과 놀이(그걸 진짜로 함)를 잇는 다리다.
 *
 * 왜 상수 하나인가: 결정 1-A. 슬롯별 에코("폴짝폴짝! 그럼 진짜로…")로 승격하는 조건은
 * BACKLOG(`game_offered→game_started` 시간 분포 중앙값 > 낭독 길이) — 그때 이 상수를
 * `(offer) => string`으로 넓히면 되고 호출부는 한 곳(StoryStudio 보류 훅)이다.
 *
 * 편집장 카피 판정 대상 — 문구를 바꿀 때는 `gameOfferCopy.test.ts`(위기 단어 금지·완결형)가 지킨다.
 */
export const GAME_OFFER_TEXT = "좋아! 그럼 지금 진짜로 같이 해 볼까?";
```

- [ ] **Step 4: 통과 확인**

Run: `node --test src/lib/gameOfferCopy.test.ts 2>&1 | grep -E "^# (pass|fail)"`
Expected: `# pass 3` · `# fail 0`

- [ ] **Step 5: 스테이징** (커밋은 Task 6과 묶는다 — Task 1 Step 6 참조)

```bash
git add src/lib/gameOfferCopy.ts src/lib/gameOfferCopy.test.ts
```

---

### Task 3: storyResume — 오퍼 판정 일반화 + 보류 번호 복원

**Files:**
- Modify: `src/lib/storyResume.ts:33-40` (타입), `:145-167` (`hasUnconsumedPreviewOffer`), `:200-212` (`resolveReplayPlan`)
- Test: `src/lib/storyResume.test.ts`

**Interfaces:**
- Produces:
  - `export type OfferBlock = "preview-offer" | "game-offer"`
  - `export function hasUnconsumedOffer(messages, block: OfferBlock): boolean`
  - `export function hasUnconsumedPreviewOffer(messages): boolean` (기존 이름 유지 — 래퍼)
  - `export function heldQuestionNumber(messages, previewOfferAtQuestion: number): number | null` — 마지막 미소비 오퍼가 보류한 **다음 질문 번호**. 오퍼가 없거나 이미 소비됐으면 null.
  - `ResumeMessageLike.gameOffer?: { question: number }`
- Task 4가 `heldQuestionNumber`를, Task 6이 `hasUnconsumedOffer(messages, "game-offer")`를 쓴다.

- [ ] **Step 1: 실패 테스트** — `src/lib/storyResume.test.ts` 맨 끝에 추가 (헬퍼 `Q`·`U`·`BLK`는 파일 상단에 이미 있다; `GOFF`만 새로 만든다):

```ts
import { hasUnconsumedOffer, heldQuestionNumber } from './storyResume';

const GOFF = (question: number) => ({ text: '좋아! 그럼 지금 진짜로 같이 해 볼까?', isAI: true, block: 'game-offer', gameOffer: { question } });

test('[ADR-0042] 게임 오퍼: 뒤에 질문이 없으면 미소비', () => {
  assert.equal(hasUnconsumedOffer([Q('Q5'), U('폴짝'), GOFF(5)], 'game-offer'), true);
  assert.equal(hasUnconsumedOffer([Q('Q5'), U('폴짝'), GOFF(5), Q('Q6')], 'game-offer'), false);
  assert.equal(hasUnconsumedOffer([Q('Q5'), U('폴짝')], 'game-offer'), false);
  // 블록별로 따로 본다 — 편지가 소비됐어도 게임 오퍼는 별개
  assert.equal(hasUnconsumedOffer([BLK('편지'), Q('Q5'), U('폴짝'), GOFF(5)], 'preview-offer'), false);
});

test('[ADR-0042] 재생 금지: 미소비 게임 오퍼가 있으면 재생하지 않는다 — 버튼을 건너뛰면 아이의 거절권이 사라진다', () => {
  const msgs = [Q('Q5'), U('폴짝'), GOFF(5)];
  assert.equal(resolveReplayPlan(msgs, [{}, {}, {}, {}, {}], 10, OFFER_Q), null);
});

test('[ADR-0042] 보류 번호 복원: 편지는 오퍼 경계, 게임은 gameOffer.question + 1', () => {
  assert.equal(heldQuestionNumber([Q('Q4'), U('토끼랑'), BLK('편지')], OFFER_Q), OFFER_Q);
  assert.equal(heldQuestionNumber([Q('Q5'), U('폴짝'), GOFF(5)], OFFER_Q), 6);
  // 재시도 안내가 오퍼 뒤에 있어도 오퍼가 진실이다
  assert.equal(heldQuestionNumber([Q('Q5'), U('폴짝'), GOFF(5), { text: '다시?', isAI: true, block: 'retry-notice' }], OFFER_Q), 6);
  // 다음 질문이 배달됐으면 보류가 없다
  assert.equal(heldQuestionNumber([Q('Q5'), U('폴짝'), GOFF(5), Q('Q6')], OFFER_Q), null);
  assert.equal(heldQuestionNumber([Q('Q2'), U('숲으로')], OFFER_Q), null);
  assert.equal(heldQuestionNumber(null, OFFER_Q), null);
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test src/lib/storyResume.test.ts 2>&1 | grep -E "^# (pass|fail)|SyntaxError|does not provide"`
Expected: 실패 — `hasUnconsumedOffer` export 없음

- [ ] **Step 3: 구현** — `src/lib/storyResume.ts`

타입(:33-40)에 필드 추가:

```ts
export interface ResumeMessageLike {
  text: string;
  isAI: boolean;
  /** 미리보기 카드·재시도 안내·게임 오퍼 등 — 질문이 아님 */
  block?: unknown;
  /** [T2] 그 질문에 실제로 표시했던 선택 카드 2장. 이어하기가 이걸 그대로 되살린다. */
  choices?: unknown;
  /** [ADR-0042] 게임 오퍼가 붙은 질문 번호 — 보류된 다음 질문 = question + 1 */
  gameOffer?: { question: number };
}
```

`hasUnconsumedPreviewOffer` 함수를 다음으로 **교체**(doc 주석은 유지하되 첫 줄에 "게임 오퍼(`game-offer`)도 같은 판정을 쓴다 — ADR-0042"를 덧붙인다):

```ts
export type OfferBlock = "preview-offer" | "game-offer";

/**
 * 아직 **소비되지 않은 오퍼**(편지 또는 게임 제안)가 저장분에 들어 있는가.
 * 오퍼 뒤에 **block 없는 AI 질문**이 있으면 이미 소비된 것이다 — 플래그가 아니라 메시지 배열이 진실.
 */
export function hasUnconsumedOffer(
  messages: ResumeMessageLike[] | undefined | null,
  block: OfferBlock,
): boolean {
  const msgs = messages ?? [];
  let offerAt = -1;
  for (let i = msgs.length - 1; i >= 0; i--) {
    if (msgs[i]?.block === block) { offerAt = i; break; }
  }
  if (offerAt === -1) return false;
  for (let j = offerAt + 1; j < msgs.length; j++) {
    const m = msgs[j];
    if (m?.isAI && !m.block) return false; // 다음 질문이 이미 배달됨 = 소비됨
  }
  return true;
}

/** 편지 전용 래퍼 — 기존 호출부·테스트 호환. */
export function hasUnconsumedPreviewOffer(messages: ResumeMessageLike[] | undefined | null): boolean {
  return hasUnconsumedOffer(messages, "preview-offer");
}

/**
 * [ADR-0042] 마지막 미소비 오퍼가 **보류한 다음 질문 번호**. 새로고침 뒤 `heldQuestionRef`가
 * 비었을 때 `flushHeldQuestion`이 이걸로 번호를 되찾는다 — 편지는 오퍼 경계 상수,
 * 게임은 `gameOffer.question + 1`. 마지막 AI가 질문(block 없음)이면 보류가 없다(null).
 * 그 외 block(재시도 안내 등)은 건너뛰고 계속 본다.
 */
export function heldQuestionNumber(
  messages: ResumeMessageLike[] | undefined | null,
  previewOfferAtQuestion: number,
): number | null {
  const msgs = messages ?? [];
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i];
    if (!m?.isAI) continue;
    if (!m.block) return null;
    if (m.block === "preview-offer") return previewOfferAtQuestion;
    if (m.block === "game-offer") {
      const q = m.gameOffer?.question;
      return typeof q === "number" ? q + 1 : null;
    }
  }
  return null;
}
```

`resolveReplayPlan` 안 `if (hasUnconsumedPreviewOffer(messages)) return null;` 바로 뒤에:

```ts
  // [ADR-0042] 게임 제안이 살아 있으면 재생하지 않는다 — 재생은 Q6를 곧장 요청해 [게임하기][건너뛰기]를 삼킨다.
  if (hasUnconsumedOffer(messages, "game-offer")) return null;
```

- [ ] **Step 4: 통과 확인**

Run: `node --test src/lib/storyResume.test.ts 2>&1 | grep -E "^# (pass|fail)"`
Expected: `# fail 0`

- [ ] **Step 5: 스테이징**

```bash
git add src/lib/storyResume.ts src/lib/storyResume.test.ts
```

---

### Task 4: StoryStudio — Message 모델 + 보류 일반화(`heldQuestionRef` / `flushHeldQuestion` / `deliverHeldQuestion`)

편지 경로가 **그대로 동작**하는 채로 이름·구조만 일반화한다. 이 태스크가 끝나면 편지 테스트(`previewParcelWiring.test.ts`)가 새 이름으로 통과해야 한다.

**Files:**
- Modify: `src/pages/StoryStudio.tsx` — `Message` 타입(:198-204), `pendingQuestionAfterPreviewRef`(:727), `flushPendingQuestionAfterPreview`(:1561-1671), `deliverNextQuestionAfterPreview`·`retryPreviewAdvance`(:1815-1850), 편지 보류 훅(:2822), ChatLog prop(:3684), import(:59-61)
- Modify: `src/components/studio/StudioChatLog.tsx` — `onRetryPreviewAdvance`→`onRetryHeldQuestion`, `"preview-advance"`→`"held-question"`
- Modify: `src/lib/previewParcelWiring.test.ts:294, 370-389`
- Test: `node --test src/lib/previewParcelWiring.test.ts src/lib/resumeReplayWiring.test.ts`

**Interfaces:**
- Produces (StoryStudio 내부, Task 6이 쓴다):
  - `Message.block: "preview-offer" | "game-offer" | "retry-notice" | "portrait-reveal"`
  - `Message.gameOffer?: { question: number; cardIdx: 0 | 1 | null }`
  - `Message.retryAction?: "first-question" | "held-question"`
  - `const heldQuestionRef = useRef<{ question: number; ctx: Array<{ question: string; answer: string }> } | null>(null)`
  - `const flushHeldQuestion: () => Promise<FlushResult>` (useCallback)
  - `const deliverHeldQuestion: (attempt?: number) => Promise<void>` + `const deliverHeldQuestionRef = useRef<((attempt?: number) => Promise<void>) | null>(null)`
  - `const retryHeldQuestion: () => void`
- ChatLog prop: `onRetryHeldQuestion?: () => void`

- [ ] **Step 1: 편지 배선 테스트의 이름을 먼저 바꾼다(실패 확인용)** — `src/lib/previewParcelWiring.test.ts`

| 줄 | 교체 |
|---|---|
| :294 | `assert.match(arm, /deliverHeldQuestion/, "게이트가 다음 질문을 배달하지 않는다");` |
| :370 | `studio.indexOf("const deliverHeldQuestion"),` |
| :371 | `studio.indexOf("const retryHeldQuestion"),` |
| :384 | `assert.match(deliver, /retryAction: "held-question"/, "끝내 실패했을 때의 재시도 버블이 없다");` |
| :386 | `assert.match(chatLog, /msg\.retryAction === "held-question"/, "챗 로그가 이 재시도를 안 그린다");` |
| :387 | `assert.match(studio, /onRetryHeldQuestion=\{retryHeldQuestion\}/, "재시도 핸들러를 안 넘긴다");` |
| :389 | `assert.match(deliver, /filter\(\(m\) => m\.retryAction !== "held-question"\)/, "안내 중복 제거가 없다");` |

- [ ] **Step 2: 실패 확인**

Run: `node --test src/lib/previewParcelWiring.test.ts 2>&1 | grep -E "^# (pass|fail)"`
Expected: fail ≥ 2

- [ ] **Step 3: Message 타입** — `src/pages/StoryStudio.tsx` :198 / :204 교체 + 필드 추가

```ts
  block?: "preview-offer" | "game-offer" | "retry-notice" | "portrait-reveal";
  /**
   * [T5·ADR-0037·ADR-0042] 이 실패 버블에 **재시도 버튼**을 붙인다. `block: "retry-notice"`만으로 분기하면 안 된다 —
   * 그 블록은 중간 턴 실패(`recoverTurnInWorld`)에도 쓰이는데 거긴 이전 카드가 복원돼 버튼이 불필요하다.
   * `held-question` = 보류된 다음 질문(편지 뒤 Q5 · 게임 뒤 Q6) 배달이 끝내 실패한 자리 — 둘이 같은 flush를 쓴다.
   */
  retryAction?: "first-question" | "held-question";
  /**
   * [ADR-0042] 게임 제안 블록의 입력 — 어느 질문 뒤의 제안인가 + 아이가 고른 카드 위치(변형 §11.2).
   * 복원이 이걸로 슬롯을 다시 만든다(`resolveGameSlot(gameSlotFor(theme, seed, question), cardIdx)`).
   */
  gameOffer?: { question: number; cardIdx: 0 | 1 | null };
```

import(:59-61)에 `heldQuestionNumber` 추가:

```ts
  heldQuestionNumber,
```
(같은 `@/lib/storyResume` import 블록 안, `hasUnconsumedPreviewOffer` 옆.)

- [ ] **Step 4: 보류 ref 일반화** — :727 교체

```ts
  /**
   * [ADR-0037·ADR-0042] 보류된 **다음 질문** — 편지(Q4 답 → Q5 보류)와 게임 제안(Q5 답 → Q6 보류)이
   * 같은 자리를 쓴다. 동시에 둘이 보류되는 일은 없다(Q4·Q5는 다른 턴). 1회성 — flush가 비운다.
   * 새로고침으로 소실되면 `flushHeldQuestion`이 메시지 배열(`heldQuestionNumber`)과 answers로 되찾는다.
   */
  const heldQuestionRef = useRef<{ question: number; ctx: Array<{ question: string; answer: string }> } | null>(null);
```

- [ ] **Step 5: `flushHeldQuestion`** — `flushPendingQuestionAfterPreview`(:1561-1671)를 다음 머리로 교체한다. **본문(fetch·응답 처리·에러 토스트)은 그대로**, 아래 표시한 줄만 바꾼다.

```ts
  const flushHeldQuestion = React.useCallback(async (): Promise<FlushResult> => {
    if (flushingPendingQuestionRef.current) return { ok: false, busy: true }; // 더블탭 이중 fetch 가드
    // 보류 번호: ref(세션 내) → 메시지 배열(새로고침 뒤). 둘 다 없으면 보류된 것이 없다.
    const nextQuestion =
      heldQuestionRef.current?.question ?? heldQuestionNumber(messages, PREVIEW_OFFER_AFTER_QUESTION);
    if (nextQuestion === null) return { ok: true };
    const nextAlreadyDelivered = messages.some((m) => m.id === `ai-q-${nextQuestion}`);
    const ctx =
      heldQuestionRef.current?.ctx ??
      (!nextAlreadyDelivered && answers.length >= nextQuestion - 1
        ? answers.slice(0, nextQuestion - 1)
        : null);
    if (!ctx) return { ok: nextAlreadyDelivered }; // 이미 배달됐으면 "성공" — 진행 상태만 정리
    const held = { question: nextQuestion, ctx };
    heldQuestionRef.current = null;
    if (!character) {
      heldQuestionRef.current = held;
      // 정체 불명으로 남긴다 = 자동 재시도 금지(fail-closed) — 캐릭터가 없는 건 2초로 안 풀린다.
      return { ok: false };
    }

    flushingPendingQuestionRef.current = true;
    setIsLoading(true);
```

본문에서 바꿀 줄:
- `const nextQuestion = PREVIEW_OFFER_AFTER_QUESTION;` → **삭제**(위에서 정했다)
- `pendingQuestionAfterPreviewRef.current = ctx;` (3곳: `!response.ok` 분기·catch) → `heldQuestionRef.current = held;`
- `console.error("flushPendingQuestionAfterPreview:", error);` → `console.error("flushHeldQuestion:", error);`
- 함수 doc 주석 첫 줄을 `/** 보류된 다음 질문(편지 뒤 Q5 · 게임 뒤 Q6) 해제 — 결과 반환. …`로 고친다.
- deps 배열은 그대로(`messages`, `answers` 포함).

- [ ] **Step 6: `deliverHeldQuestion` / `retryHeldQuestion`** — :1815-1850 이름·문자열 교체

```ts
  const deliverHeldQuestion = async (attempt = 0): Promise<void> => {
    const result = await flushHeldQuestion();
    if (result.ok || result.busy) return;
    if (shouldAutoRetryFirstQuestion(result.error, attempt)) {
      previewAdvanceRetryTimerRef.current = window.setTimeout(() => {
        void deliverHeldQuestion(attempt + 1);
      }, FIRST_QUESTION_AUTO_RETRY_DELAY_MS);
      return;
    }
    setMessages((prev) => {
      const withoutNotice = prev.filter((m) => m.retryAction !== "held-question");
      return [
        ...withoutNotice,
        {
          id: `held-question-retry-${Date.now()}`,
          text: toChildSafeMessage(null),
          isAI: true,
          block: "retry-notice" as const,
          retryAction: "held-question" as const,
        },
      ];
    });
  };
  // finishGame(빈 deps로 identity 고정, D8)이 최신 클로저를 부르게 한다 — handleSendMessageRef와 같은 규약.
  deliverHeldQuestionRef.current = deliverHeldQuestion;

  /** 재시도 버튼 — 안내를 걷고 처음부터 다시 배달한다(다시 실패하면 안내가 되돌아온다). */
  const retryHeldQuestion = () => {
    unlockAudioOnGesture();
    setMessages((prev) => prev.filter((m) => m.retryAction !== "held-question"));
    void deliverHeldQuestion();
  };
```
기존 doc 주석(ADR-0037 검수 FAIL 반영 설명)은 위 함수 위에 그대로 남긴다. `deliverHeldQuestionRef`는 :727 근처에 선언한다:

```ts
  const deliverHeldQuestionRef = useRef<((attempt?: number) => Promise<void>) | null>(null);
```

- [ ] **Step 7: 호출부 갱신**
  - `armPreviewAdvance`의 `onAdvance`: `void deliverNextQuestionAfterPreview();` → `void deliverHeldQuestion();`
  - 편지 보류 훅(:2822): `pendingQuestionAfterPreviewRef.current = previousAnswers;` → `heldQuestionRef.current = { question: PREVIEW_OFFER_AFTER_QUESTION, ctx: previousAnswers };`
  - ChatLog(:3684): `onRetryPreviewAdvance={retryPreviewAdvance}` → `onRetryHeldQuestion={retryHeldQuestion}`
  - 주석 속 `flushPendingQuestionAfterPreview`(:1016 언마운트 정리 주석 등)는 `flushHeldQuestion`으로.
  - `grep -n "pendingQuestionAfterPreviewRef\|flushPendingQuestionAfterPreview\|deliverNextQuestionAfterPreview\|retryPreviewAdvance\|preview-advance" src/pages/StoryStudio.tsx` → **0건**이어야 한다.

- [ ] **Step 8: ChatLog 이름 변경** — `src/components/studio/StudioChatLog.tsx`
  - props 타입: `onRetryPreviewAdvance?: () => void;` → `onRetryHeldQuestion?: () => void;` (doc 주석: "[ADR-0037·0042] 보류된 다음 질문 배달 실패의 '응, 다시!' — 편지 뒤·게임 뒤 공용")
  - destructuring의 `onRetryPreviewAdvance` → `onRetryHeldQuestion`
  - 삼항: `: msg.retryAction === "preview-advance" ? onRetryPreviewAdvance` → `: msg.retryAction === "held-question" ? onRetryHeldQuestion`

- [ ] **Step 9: 통과 확인**

Run: `npm run typecheck 2>&1 | grep '^src/' | grep -v '_versions/' | head; node --test src/lib/previewParcelWiring.test.ts src/lib/resumeReplayWiring.test.ts src/lib/storyResume.test.ts 2>&1 | grep -E "^# (pass|fail)"`
Expected: typecheck 실소스 에러 0 · 세 파일 fail 0

- [ ] **Step 10: 스테이징**

```bash
git add src/pages/StoryStudio.tsx src/components/studio/StudioChatLog.tsx src/lib/previewParcelWiring.test.ts
```

---

### Task 5: `GameOfferButtons` 컴포넌트 + 컴포넌트 테스트

**Files:**
- Create: `src/components/studio/GameOfferButtons.tsx`
- Create: `src/components/studio/GameOfferButtons.test.tsx`

**Interfaces:**
- Produces: `export const GameOfferButtons: React.MemoExoticComponent<(p: { decided: boolean; onPlay: () => void; onSkip: () => void }) => JSX.Element>`

- [ ] **Step 1: 실패 테스트** — `src/components/studio/GameOfferButtons.test.tsx`

```tsx
import { test, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/react";
import { GameOfferButtons } from "./GameOfferButtons";

afterEach(cleanup);

test("[ADR-0042] 버튼 두 개 — 게임하기·건너뛰기, 라벨은 정확히 이 말", () => {
  render(<GameOfferButtons decided={false} onPlay={() => {}} onSkip={() => {}} />);
  expect(screen.getByRole("button", { name: "게임하기" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "건너뛰기" })).toBeTruthy();
});

test("[ADR-0042] 탭은 핸들러를 한 번 부른다", () => {
  const onPlay = vi.fn();
  const onSkip = vi.fn();
  render(<GameOfferButtons decided={false} onPlay={onPlay} onSkip={onSkip} />);
  fireEvent.click(screen.getByRole("button", { name: "게임하기" }));
  expect(onPlay).toHaveBeenCalledTimes(1);
  expect(onSkip).toHaveBeenCalledTimes(0);
});

test("[ADR-0042] 결정 뒤에는 둘 다 잠긴다 — 더블탭이 게임과 Q6를 동시에 열지 못한다", () => {
  const onPlay = vi.fn();
  render(<GameOfferButtons decided onPlay={onPlay} onSkip={() => {}} />);
  const play = screen.getByRole("button", { name: "게임하기" }) as HTMLButtonElement;
  const skip = screen.getByRole("button", { name: "건너뛰기" }) as HTMLButtonElement;
  expect(play.disabled).toBe(true);
  expect(skip.disabled).toBe(true);
  fireEvent.click(play);
  expect(onPlay).toHaveBeenCalledTimes(0);
});

test("[ADR-0042] 아바타 폭만큼 들여쓴다 — 버튼이 말풍선 왼쪽 모서리에 정렬(재시도 버튼과 같은 규약)", () => {
  const { container } = render(<GameOfferButtons decided={false} onPlay={() => {}} onSkip={() => {}} />);
  const spacer = container.querySelector("[aria-hidden]") as HTMLElement;
  expect(spacer).toBeTruthy();
  expect(spacer.style.width).toBe("48px");
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/components/studio/GameOfferButtons.test.tsx 2>&1 | tail -5`
Expected: FAIL — 모듈 없음

- [ ] **Step 3: 구현** — `src/components/studio/GameOfferButtons.tsx`

```tsx
/**
 * [ADR-0042] 게임 제안 버튼 — companion 한마디("좋아! 그럼 지금 진짜로 같이 해 볼까?") 아래에 뜬다.
 *
 * 편집장 결정 2-B(2026-08-28): **UI어** `[게임하기]` `[건너뛰기]`, 크기 대칭. 아이가 못 읽는 말이지만
 * 부모가 한눈에 읽는 것이 목적이다(사전 거절권은 부모의 것이기도 하다). 세계 안 말("놀자!")은 기각.
 *
 * 정렬 규약은 재시도 버튼(StudioChatLog "응, 다시!")과 같다 — ChatBubble의 AI 행 구조
 * (`flex gap-2.5 sm:gap-3` + 아바타 폭 스페이서)를 미러해 말풍선 왼쪽 모서리에 맞춘다.
 * 가운데 정렬 금지: 넓은 뷰포트에서 아이 말풍선 영역(우측)으로 흘러가 "이미 말한 것"으로 읽힌다.
 *
 * `decided`가 true면 둘 다 잠긴다 — 더블탭이 게임과 Q6를 동시에 여는 사고를 막는다(D9).
 * 건너뛰기는 `outline`이다(ghost 아님) — 무대 배경(사진) 위에서 글자만 있으면 부모 눈에 안 띈다.
 */
import { memo } from "react";
import { Button } from "@/components/ui/button";
import { AVATAR_SIZE } from "@/components/ui/AvatarPortrait";

type Props = {
  /** 이미 골랐나 — true면 둘 다 disabled */
  decided: boolean;
  onPlay: () => void;
  onSkip: () => void;
};

export const GameOfferButtons = memo(({ decided, onPlay, onSkip }: Props) => (
  <div className="flex gap-2.5 sm:gap-3" data-game-offer="buttons">
    <div aria-hidden className="shrink-0" style={{ width: AVATAR_SIZE }} />
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        size="lg"
        disabled={decided}
        onClick={onPlay}
        className="touch-target animate-pop shadow-md hover:shadow-lg"
      >
        게임하기
      </Button>
      <Button
        type="button"
        size="lg"
        variant="outline"
        disabled={decided}
        onClick={onSkip}
        className="touch-target animate-pop"
      >
        건너뛰기
      </Button>
    </div>
  </div>
));
GameOfferButtons.displayName = "GameOfferButtons";
```

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/components/studio/GameOfferButtons.test.tsx 2>&1 | tail -4`
Expected: `Tests  4 passed`

- [ ] **Step 5: 스테이징**

```bash
git add src/components/studio/GameOfferButtons.tsx src/components/studio/GameOfferButtons.test.tsx
```

---

### Task 6: StoryStudio 트리거 이동 + 핸들러 2개 + `finishGame` + ChatLog 렌더 + 낭독 폴백 + 복원 + 소스 가드

여기가 기능의 본체다. 끝나면 **카드탭 → 아이 버블 → 한마디 → 버튼 → 게임/Q6** 가 동작하고, StoryStudio에서 포털 잔재(`portalCard`·`PORTAL_MS`·`pendingGameAnswerRef`·`armGameMusicDelay`)가 사라진다. (GameStage는 아직 포털을 갖고 있어도 된다 — `portalCard` prop을 안 넘기면 중앙 블룸으로 동작한다. Task 7이 걷는다.)

**Files:**
- Modify: `src/pages/StoryStudio.tsx` — import(:99-111), `BGM_LEAVE_FADE_MS`(:106-110), refs(:924-935), `finishGame`(:2490-2515), `handleSendMessage` 보류 훅(:2851 편지 블록 뒤), `resolveReplayPlan` 뒤 복원(:2318 근처), 카드 `anticipateGame`(:3729-3733)·`onSelect`(:3753-3809), ChatLog props(:3661-3684), GameStage 마운트(:3897 `portalCard`)
- Modify: `src/components/studio/StudioChatLog.tsx` — props 4개 + 렌더
- Modify: `src/lib/ttsFallbackGate.ts:34`
- Create: `src/lib/gameOfferWiring.test.ts`
- Test: `node --test src/lib/gameOfferWiring.test.ts src/lib/launchCriticalGuards.test.ts src/lib/previewParcelWiring.test.ts src/lib/resumeReplayWiring.test.ts`

**Interfaces:**
- Consumes: Task 2 `GAME_OFFER_TEXT` · Task 3 `hasUnconsumedOffer` · Task 4 `heldQuestionRef`/`deliverHeldQuestion`/`deliverHeldQuestionRef` · Task 5 `GameOfferButtons` · Task 1 스테이지
- Produces: ChatLog props `gameOfferReady: boolean` · `gameOfferDecided: boolean` · `onGameOfferPlay: (offer: { question: number; cardIdx: 0 | 1 | null }) => void` · `onGameOfferDecline: () => void`

- [ ] **Step 1: 소스 가드 테스트를 먼저 쓴다** — `src/lib/gameOfferWiring.test.ts`

```ts
/**
 * gameOfferWiring.test.ts — [ADR-0042] 게임 제안 배선 가드(소스 검사).
 * 렌더 테스트가 아니라 소스 가드인 이유 = previewParcelWiring.test.ts와 같다: StoryStudio는
 * 4천 줄 컴포넌트라 렌더로 못 재고, 배선이 빠져도 화면이 멀쩡해 눈으로는 안 보인다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (s: string) => s.split("\n").filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*")).join("\n");
const studio = codeOnly(readFileSync(join(srcDir, "pages", "StoryStudio.tsx"), "utf8"));
const chatLog = codeOnly(readFileSync(join(srcDir, "components", "studio", "StudioChatLog.tsx"), "utf8"));

test("[0042] 포털 잔재가 StoryStudio에 없다 — 카드는 더 이상 문이 아니다", () => {
  for (const gone of ["pendingGameAnswerRef", "portalCard", "setPortalCard", "PORTAL_MS", "PORTAL_POOL_MS", "armGameMusicDelay", "anticipateGame"]) {
    assert.ok(!studio.includes(gone), `${gone}이(가) 남아 있다`);
  }
});

test("[0042] 카드 탭은 게임을 직접 띄우지 않는다 — setGameSlot은 [게임하기] 핸들러 한 곳뿐", () => {
  const opens = [...studio.matchAll(/setGameSlot\(resolveGameSlot\(/g)];
  assert.equal(opens.length, 1, `setGameSlot(resolveGameSlot( 호출이 ${opens.length}곳 — 한 곳(handleGameOfferPlay)이어야 한다`);
  const start = studio.indexOf("const handleGameOfferPlay");
  const end = studio.indexOf("const handleGameOfferDecline");
  assert.ok(start > 0 && end > start, "handleGameOfferPlay / handleGameOfferDecline를 찾지 못했다");
  assert.ok(opens[0].index! > start && opens[0].index! < end, "setGameSlot이 handleGameOfferPlay 밖에 있다");
});

test("[0042] 보류 훅은 편지 보류 다음·Q6 fetch 앞에 있다 — 게임 중 story-questions 0회", () => {
  const fn = studio.slice(studio.indexOf("const handleSendMessage = async"), studio.indexOf("const handleSendMessageRef") > 0 ? studio.length : studio.length);
  const iPreview = fn.indexOf("nextQuestion === PREVIEW_OFFER_AFTER_QUESTION && !hasShownPreviewSample");
  const iGame = fn.indexOf('block: "game-offer"');
  const iFetch = fn.indexOf("functions/v1/story-questions");
  assert.ok(iPreview > 0, "편지 보류 훅을 찾지 못했다");
  assert.ok(iGame > iPreview, "게임 보류 훅이 편지 보류보다 앞이다(또는 없다)");
  assert.ok(iFetch > iGame, "게임 보류 훅이 story-questions fetch 뒤에 있다 — Q6가 게임 중에 도착한다");
  const hook = fn.slice(iGame, iFetch);
  assert.match(hook, /heldQuestionRef\.current = \{ question: nextQuestion, ctx: previousAnswers \}/, "보류 ref를 안 세운다");
  assert.match(hook, /trackFunnel\("game_offered"\)/, "제안 계측이 없다 — 수락률 분모가 비었다");
  assert.match(hook, /setSayBubbles\(\[GAME_OFFER_TEXT\]\)/, "한마디를 시퀀서에 안 넘긴다 — 낭독도, choicesReady 게이트도 없어진다");
  assert.match(hook, /return;/, "보류 뒤 return이 없다 — Q6 fetch가 이어진다");
});

test("[0042] 결정 3-B: 버튼은 choicesReady(낭독 끝·읽기시간·상한)에만 뜬다", () => {
  assert.match(studio, /gameOfferReady=\{choicesReady\}/, "ChatLog에 choicesReady를 안 넘긴다");
  assert.match(chatLog, /gameOfferReady\s*&&[\s\S]{0,200}<GameOfferButtons/, "버튼 렌더가 gameOfferReady에 묶여 있지 않다");
});

test("[0042] finishGame은 답을 확정하지 않는다 — 답은 탭 때 이미 확정됐다. 하는 일은 셸 닫기 + 보류 배달", () => {
  const fn = studio.slice(studio.indexOf("const finishGame = useCallback"), studio.indexOf("const handleSendMessage = async"));
  assert.ok(fn.length > 0 && fn.length < 1500, "finishGame 범위를 못 잡았다");
  assert.ok(!fn.includes("handleSendMessage"), "finishGame이 아직 답을 보낸다");
  assert.match(fn, /deliverHeldQuestionRef\.current\?\.\(\)/, "보류된 Q6를 배달하지 않는다 — 게임 뒤 이야기가 멈춘다");
  assert.match(fn, /gameOpenRef\.current = false/, "1회성 가드(D8)가 없다");
});

test("[0042] 세 계측이 짝으로 있다 — offered(분모) / started·declined(분자)", () => {
  for (const s of ["game_offered", "game_started", "game_declined"]) {
    assert.ok(studio.includes(`trackFunnel("${s}")`), `${s} 없음`);
  }
});

test("[0042] 복원: 미소비 게임 제안은 재생 계획에서 제외되고, 버튼이 다시 뜬다", () => {
  const resume = readFileSync(join(srcDir, "lib", "storyResume.ts"), "utf8");
  assert.match(resume, /hasUnconsumedOffer\(messages, "game-offer"\)\) return null/, "resolveReplayPlan이 게임 제안을 삼킨다");
  assert.match(studio, /hasUnconsumedOffer\(messages, "game-offer"\)/, "복원 후 제안 상태를 판정하지 않는다");
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test src/lib/gameOfferWiring.test.ts 2>&1 | grep -E "^# (pass|fail)"`
Expected: fail ≥ 5

- [ ] **Step 3: import·상수 정리** — `src/pages/StoryStudio.tsx`
  - :101 `import { armGameMusicDelay, setGameMusicMuted } from "@/components/games/gameMusic";` → `import { setGameMusicMuted } from "@/components/games/gameMusic";`
  - :103 `import { PORTAL_MS, PORTAL_POOL_MS } from "@/components/games/portalTiming";` → **삭제**
  - :106-110 교체:
    ```ts
    /**
     * [감사 P0-1] 미리보기 이동 전 BGM 페이드 시간. fastFade 계수(0.15/틱)가 400ms 안에 0에 닿으므로
     * 그 뒤 여유를 조금 둔 값이다 — 옛 포털 뜸(2000ms)과 같은 숫자를 유지해 이동 리듬을 안 바꾼다(ADR-0042로 포털은 사라졌다).
     */
    const BGM_LEAVE_FADE_MS = 2000;
    ```
  - :36 `choiceCardArt` import — onSelect에서만 썼다면(Step 6 뒤 `grep -n choiceCardArt` 로 확인) 삭제.
  - 상단 import에 추가: `import { GAME_OFFER_TEXT } from "@/lib/gameOfferCopy";` · `@/lib/storyResume` import 블록에 `hasUnconsumedOffer,` 추가.

- [ ] **Step 4: refs·state** — :924-935 구간

`portalCard` state(:924-928)와 `pendingGameAnswerRef`(:929-930), `handleSendMessageRef`(:931-935)를 **삭제**하고 다음으로 교체:

```ts
  /**
   * [ADR-0042] 게임이 열려 있나 — finishGame의 1회성 가드(D8). 자동 복귀·피날레 탭·건너뛰기·오류가
   * 겹쳐 두 번 불려도 Q6를 한 번만 배달한다. `setGameSlot(slot)` 직전에 true.
   */
  const gameOpenRef = useRef(false);
  /** [ADR-0042] 이번 제안에서 이미 골랐나(게임하기/건너뛰기) — 버튼 잠금 + 더블탭 방어. 새 제안이 뜨면 false. */
  const [gameOfferDecided, setGameOfferDecided] = useState(false);
```
(`handleSendMessageRef`는 finishGame만 썼다 — 삭제 후 `grep -n handleSendMessageRef` 0건 확인. 정의 직후 대입 줄 `handleSendMessageRef.current = handleSendMessage;`도 함께 삭제.)

- [ ] **Step 5: `finishGame` 교체** — :2490-2515

```ts
  /**
   * [ADR-0042] 게임 종료 — 피날레 홀드 자동 복귀·피날레 탭·건너뛰기(게임 안)·렌더 오류 전부 여기로.
   * 답은 **카드 탭 때 이미 확정**됐다(아이 버블·answers). 여기서 하는 일은 셸을 닫고 보류된 Q6를 배달하는 것뿐.
   * ⚠️ useCallback 빈 deps로 identity를 고정한다(D8 — GameStage effect 되먹임 방지). 최신 클로저는 ref로 부른다.
   */
  const finishGame = useCallback(() => {
    if (!gameOpenRef.current) return;
    gameOpenRef.current = false;
    setGameSlot(null);
    void deliverHeldQuestionRef.current?.();
  }, []);
```

- [ ] **Step 6: 제안 핸들러 2개** — `finishGame` 바로 아래에 추가

```ts
  /**
   * [ADR-0042] [게임하기] — 제안 버블 아래 버튼. 슬롯은 제안 메시지의 (question, cardIdx)로 다시 만든다
   * (복원 뒤에도 같은 슬롯·같은 카드 변형). 슬롯이 없어졌으면(테이블 변경) 조용히 이야기로 — 막히지 않는다.
   * 열림 효과음은 없다 — 게임 BGM 첫 마디가 도착의 소리다(ADR-0016 개정 원칙 유지). 지연(armGameMusicDelay)도 없다.
   */
  const handleGameOfferPlay = (offer: { question: number; cardIdx: 0 | 1 | null }) => {
    if (gameOfferDecided || gameSlot !== null) return;
    unlockAudioOnGesture();
    setGameOfferDecided(true);
    const slot = gameSlotFor(storyTheme, variationSeed, offer.question);
    if (!slot) {
      void deliverHeldQuestion();
      return;
    }
    gameOpenRef.current = true;
    // [계측] 수락. `game_offered`가 분모, 이것과 `game_declined`가 분자다.
    trackFunnel("game_started");
    setGameSlot(resolveGameSlot(slot, offer.cardIdx));
  };

  /** [ADR-0042] [건너뛰기] — 게임 없이 Q6. `game_skipped`(게임 안에서 나감)와 다른 축으로 센다. */
  const handleGameOfferDecline = () => {
    if (gameOfferDecided) return;
    unlockAudioOnGesture();
    setGameOfferDecided(true);
    trackFunnel("game_declined");
    void deliverHeldQuestion();
  };
```
⚠️ `deliverHeldQuestion`은 Task 4에서 이 위치보다 **앞**(:1815 근처)에 정의돼 있으므로 직접 호출 가능. `finishGame`만 ref를 쓴다(빈 deps 때문).

- [ ] **Step 7: 보류 훅** — `handleSendMessage` 안, 편지 보류 블록(`if (!hasPaid && nextQuestion === PREVIEW_OFFER_AFTER_QUESTION && !hasShownPreviewSample) { … return; }`) **바로 뒤**, `// Call AI to generate next question` **앞**에 삽입:

```ts
      // [ADR-0042 게임 제안] 슬롯이 있는 질문에 답한 직후 — 다음 질문(Q6)을 보류하고 한마디 + 버튼.
      //   편지 보류(위)와 같은 자리·같은 ref다. 답은 이미 확정됐다(아이 버블·answers) — 보류되는 건 fetch뿐이라
      //   게임 중 TTS 중첩·autosave 오염 계약(타이밍 v3)이 그대로 지켜진다. 낭독은 일반 버블 경로(시퀀서)를
      //   타고, 끝나면 choicesReady=true → 버튼이 뜬다(결정 3-B, 카드와 같은 게이트).
      const answeredQuestion = nextQuestion - 1;
      const offerSlot =
        isSproutLevel && isCompanionChatEnabled() && opts?.source === "hint"
          ? gameSlotFor(storyTheme, variationSeed, answeredQuestion)
          : null;
      if (offerSlot && !hasUnconsumedOffer(messages, "game-offer")) {
        heldQuestionRef.current = { question: nextQuestion, ctx: previousAnswers };
        // [§11.2 카드 변형] 표시 중이던 카드쌍에서의 위치(0=A, 1=B). 팔레트 출처(id 보유)일 때만 —
        //   폴백 카드는 텍스트가 슬롯과 무관하므로 기본 연출(§11.4 회귀 0).
        //   ⚠️ 암묵 계약: 백엔드 obstaclePlay pair는 위치 고정·비회전(companionTemplates branchHintPair).
        const idx = pickedOptionId ? optionsBeforeSend.findIndex((o) => o.value === textToSend) : -1;
        const cardIdx: 0 | 1 | null = idx === 0 || idx === 1 ? idx : null;
        setGameOfferDecided(false);
        setMessages((prev) => [
          ...prev,
          {
            id: `game-offer-q${answeredQuestion}-${Date.now()}`,
            text: GAME_OFFER_TEXT,
            isAI: true,
            block: "game-offer",
            sayBubbles: [GAME_OFFER_TEXT],
            gameOffer: { question: answeredQuestion, cardIdx },
          },
        ]);
        setSayBubbles([GAME_OFFER_TEXT]);
        trackFunnel("game_offered");
        setIsLoading(false);
        return;
      }
```
확인: 이 위치에서 `nextQuestion`·`previousAnswers`·`pickedOptionId`·`optionsBeforeSend`·`textToSend`가 스코프에 있다(각각 :2807 이전·:2540·:2570·:2526).

- [ ] **Step 8: 카드 onSelect 정리** — :3729-3733의 `anticipateGame={…}` prop **삭제**, onSelect(:3753-3809)에서 `// ── [게임 배선] …` 부터 게임 분기 `if (isSproutLevel && isCompanionChatEnabled()) { const slot = …; if (slot && pendingGameAnswerRef…) { … return; } }` 블록 전체를 **삭제**. 남는 것 = 보상 순간(setMoment/setReaction) + `handleSendMessage(option.value, { source: "hint", displayLabel: option.display })`. 프리페치 effect(:1090-1098) 주석의 "카드가 반짝이기 시작하면"을 "슬롯이 있는 턴이 시작되면"으로 고친다(동작 불변).

- [ ] **Step 9: GameStage 마운트·ChatLog props** — :3897 `portalCard={portalCard}` 줄 **삭제**. ChatLog(:3661-3684)에 추가:

```tsx
            gameOfferReady={choicesReady}
            gameOfferDecided={gameOfferDecided}
            onGameOfferPlay={handleGameOfferPlay}
            onGameOfferDecline={handleGameOfferDecline}
```

- [ ] **Step 10: 복원** — `resolveReplayPlan` 호출 뒤 `restoreSavedCards(resume);` 직전에 한 줄:

```ts
    // [ADR-0042] 제안 상태로 복원되면 버튼은 낭독 없이 즉시(choicesReady 초기값 true). 잠금만 풀어 둔다.
    if (hasUnconsumedOffer(resume.messages, "game-offer")) setGameOfferDecided(false);
```
(`resume.messages`의 타입이 `ResumeMessageLike[]`와 호환되는지 typecheck로 확인 — `Message`는 `gameOffer`를 갖고 `block`은 string 리터럴이라 호환된다.)

- [ ] **Step 11: ChatLog 렌더** — `src/components/studio/StudioChatLog.tsx`
  - import 추가: `import { GameOfferButtons } from "@/components/studio/GameOfferButtons";`
  - props 타입에 추가:
    ```ts
      /** [ADR-0042] 게임 제안 버튼 게이트 = choicesReady(낭독 끝·읽기시간·상한). 카드와 같은 신호 */
      gameOfferReady?: boolean;
      /** [ADR-0042] 이미 골랐나 — 둘 다 disabled */
      gameOfferDecided?: boolean;
      onGameOfferPlay?: (offer: { question: number; cardIdx: 0 | 1 | null }) => void;
      onGameOfferDecline?: () => void;
    ```
  - destructuring에 `gameOfferReady = false, gameOfferDecided = false, onGameOfferPlay, onGameOfferDecline` 추가.
  - `messages.map((msg, idx) => {` 안, `if (msg.block === "preview-offer") {` 블록 **앞**에:
    ```tsx
            // [ADR-0042] 게임 제안 — 일반 AI 버블(시퀀서 reveal)로 그리고, 낭독이 끝난 뒤 버튼을 붙인다.
            const gameOfferButtons =
              msg.block === "game-offer" && msg.gameOffer && idx === lastAiIdx && gameOfferReady &&
              onGameOfferPlay && onGameOfferDecline ? (
                <GameOfferButtons
                  decided={gameOfferDecided}
                  onPlay={() => onGameOfferPlay(msg.gameOffer!)}
                  onSkip={onGameOfferDecline}
                />
              ) : null;
    ```
  - reveal 분기(`if (msg.isAI && showBubbleRevealForIdx(idx)) {`)의 `<div … className="flex flex-col gap-2 animate-fade-in">` 안, `{revealedBubbleCount < sayBubbles.length && (…TypingIndicator…)}` 뒤에 `{gameOfferButtons}`.
  - 히스토리 분기(`if (msg.isAI && msg.sayBubbles && msg.sayBubbles.length > 0) {`)의 컨테이너 안 map 뒤에 `{gameOfferButtons}`.

- [ ] **Step 12: 낭독 폴백 후보** — `src/lib/ttsFallbackGate.ts:34`

```ts
    if (!m.block || m.block === "preview-offer" || m.block === "game-offer") return m;
```
doc 주석(:21-27)에 한 줄: `게임 제안(game-offer)도 종료점이다 — sayBubbles를 가지므로 게이트가 무음 판정하고(불변식), 그 앞 질문이 후보로 올라오지 못하게 막는다(ADR-0042).`

- [ ] **Step 13: 통과 확인**

Run:
```bash
npm run typecheck 2>&1 | grep '^src/' | grep -v '_versions/' | head
node --test src/lib/gameOfferWiring.test.ts src/lib/launchCriticalGuards.test.ts src/lib/previewParcelWiring.test.ts src/lib/resumeReplayWiring.test.ts src/lib/ttsFallbackGate.test.ts 2>&1 | grep -E "^# (pass|fail)"
grep -n "pendingGameAnswerRef\|portalCard\|PORTAL_MS\|armGameMusicDelay\|anticipateGame\|handleSendMessageRef\|choiceCardArt" src/pages/StoryStudio.tsx
```
Expected: typecheck 실소스 0 · 전부 fail 0 · grep 0건 (`choiceCardArt`가 다른 곳에서 쓰이면 그 줄만 남는다 — 그러면 import 유지)

- [ ] **Step 14: Commit (Task 1~6 묶음)**

```bash
git branch --show-current
git add -A src/pages/StoryStudio.tsx src/components/studio src/lib/gameOfferWiring.test.ts src/lib/ttsFallbackGate.ts
git status --porcelain   # .env 없음 확인
git commit -m "feat(게임 진입): 카드탭→한마디→[게임하기/건너뛰기] — 편지 보류 패턴 일반화(flushHeldQuestion)·game_offered/declined 계측 (ADR-0042 1/3)

Reviewed-by: reviewer (PENDING — 3/3에서 일괄)"
```
(pre-commit이 전체 `npm test`를 돌린다 — GameStage 소스 테스트는 아직 포털이 있으므로 통과한다.)

---

### Task 7: GameStage — 포털 삭제 + 아이리스 + 효과음·타이밍·데모·테스트

**Files:**
- Create: `src/components/games/gameStageTiming.ts`
- Modify: `src/components/games/GameStage.tsx` (큰 삭제)
- Modify: `src/components/games/gameAudio.ts` (:15-16 import, :162-195 `paperBurst`, :196-222 `sfxPortalPaper`, :335-370 `sfxPortalOpen/Pool/Rise`, :371-385 `sfxPortalClose`→`sfxGameClose`)
- Modify: `src/pages/GameDemo.tsx` (:27-28 import, :64-76 지연, :127-150 `portalCard`)
- Modify: `src/lib/bgmCore.test.ts:22, 88-101` · `src/components/games/gameMusic.test.ts:4, 74-75`
- Rewrite: `src/components/games/gameStageSource.test.ts`
- Test: `node --test src/components/games/gameStageSource.test.ts src/components/games/gamePlayTimeout.test.ts src/components/games/gameMusic.test.ts src/lib/bgmCore.test.ts`

**Interfaces:**
- Produces: `export const GAME_OPEN_MS = 450` (gameStageTiming.ts) · `export function sfxGameClose(): void` (gameAudio.ts) · `GameStagePhase = "demo" | "play" | "clear"` · `GameStageProps`에서 `portalCard`·`portalVariant` 제거

- [ ] **Step 1: 소스 테스트 재작성(실패 확인용)** — `src/components/games/gameStageSource.test.ts` 전체 교체. 기존 테스트 중 **숨쉬기 3건·GAM-P0-001 2건은 그대로 유지**하고, 포털 관련 5건을 아래로 바꾼다:

```ts
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SRC = readFileSync(new URL("./GameStage.tsx", import.meta.url), "utf8");

// ── [ADR-0042] 문턱 의식이 없다 — 마운트 즉시 시연/플레이, 연출은 중앙 아이리스 하나 ──

test("[0042] 포털 phase·연출·상수가 남아 있지 않다", () => {
  for (const gone of ['"portal"', "portalTiming", "portalMotes", "PortalVariantFx", "portalVariants", "portalCard", "ripple-cover", "ripple-ring", "ripple-swallow", "portal-pool", "portal-gate", "portal-mote", "world-settle", "pushDoor", "sfxPortalPaper", "sfxPortalPool", "sfxPortalRise", "sfxPortalOpen", "maskImage"]) {
    assert.ok(!SRC.includes(gone), `${gone}이(가) 아직 남아 있다`);
  }
});

test("[0042] 아이리스는 화면 한가운데에서 열린다 — 카드 좌표가 아니라 50% 50%", () => {
  assert.ok(SRC.includes('data-fx="iris-open"'), "아이리스 루트가 없다");
  assert.match(SRC, /clipPath:\s*"circle\(0% at 50% 50%\)"/, "시작 원이 중앙 0%가 아니다");
  assert.match(SRC, /clipPath:\s*"circle\(78% at 50% 50%\)"/, "끝 원이 화면을 다 덮지 않는다(78% = 대각선 반 70.7% + 여유)");
  assert.ok(SRC.includes('from "./gameStageTiming"'), "GAME_OPEN_MS를 gameStageTiming에서 안 가져온다");
  assert.ok(!/const\s+GAME_OPEN_MS\s*=/.test(SRC), "GAME_OPEN_MS를 재선언했다");
});

test("[0042] reduced-motion은 즉시 — initial이 false", () => {
  assert.match(SRC, /initial=\{reduced \? false : \{ clipPath/, "reduced에서 아이리스를 돌린다");
});

test("[0042] 열림 효과음이 없다 — 도착의 소리는 게임 BGM 첫 마디. 닫힘만 남는다", () => {
  assert.ok(SRC.includes("sfxGameClose()"), "닫힘 소리가 사라졌다");
  assert.ok(!SRC.includes("sfxPortalClose"), "옛 이름이 남아 있다");
});

test("시연 구간에도 엔진은 멈춘다 — 여기가 'AI가 대신 플레이'와의 경계선이다", () => {
  assert.ok(
    /active=\{phase\s*!==\s*"demo"\}/.test(SRC),
    "시연 중 엔진이 돌면 아이의 판이 이미 진행된 채 시작된다(2026-07-23 폐기 판정 재발)",
  );
});

test("[0042] 초기 phase는 마운트에서 정해진다 — 타이머를 기다리지 않는다", () => {
  assert.match(SRC, /useState<GameStagePhase>\(\(\) =>/, "phase 초기값이 lazy initializer가 아니다(포털 타이머 잔재?)");
});
```
그 아래에 기존 파일의 `"주인공을 렌더하는 게임은 포털 중 숨을 쉰다…"` 테스트(제목만 "포털 중"→"정지 중"으로) · `"숨쉬기는 주인공 래퍼가 아니라…"` · GAM-P0-001 2건을 그대로 붙인다.

- [ ] **Step 2: 실패 확인**

Run: `node --test src/components/games/gameStageSource.test.ts 2>&1 | grep -E "^# (pass|fail)"`
Expected: fail ≥ 4

- [ ] **Step 3: 타이밍 상수** — `src/components/games/gameStageTiming.ts`

```ts
/**
 * gameStageTiming.ts — 게임 셸 진입 타이밍 (ADR-0042).
 *
 * 포털(4초 파문·종이)은 사라졌다. 남은 연출은 **화면 중앙 아이리스 하나** — [게임하기] 탭 뒤
 * 게임 화면이 가운데 점에서 원으로 퍼진다. 짧아야 한다: 이 시간은 아이의 것이 아니다.
 * 450ms = 옛 reduced-motion 하드컷(PORTAL_REDUCED_MS)과 같은 값 — 그 경로는 이미 실사용으로 검증됐다.
 * 챗 BGM 빠른 페이드(FADE_STEP_FAST 0.15 × 200ms 틱 → 400ms)가 이 안에 0에 닿는다(bgmCore.test).
 */
export const GAME_OPEN_MS = 450;
```

- [ ] **Step 4: gameAudio 정리** — `src/components/games/gameAudio.ts`
  - :15-16 두 import 삭제.
  - `paperBurst` 함수(:162-195 근방, `function paperBurst(` 부터 닫는 `}`)와 그 doc 주석 삭제.
  - `sfxPortalPaper`(doc 주석 포함, :196-222) · `sfxPortalOpen` · `sfxPortalPool` · `sfxPortalRise`(각 doc 포함) 삭제.
  - `sfxPortalClose` → 이름 `sfxGameClose`, doc 주석 교체:
    ```ts
    /**
     * 게임 닫힘 — 게임→이야기 복귀의 짧은 신호. 부드럽게 내려앉는 스윕. 복귀 직후 챗의 result 음성이 이어받는다.
     * 여는 소리는 없다(ADR-0042) — 열림은 중앙 아이리스 450ms이고, 도착의 소리는 게임 BGM 첫 마디 그 자체다.
     * 🔊 1.6배(편집장 판정 2026-08-03)는 유지 — 값은 청음으로 정해졌고 짝이 사라졌다고 되돌릴 근거가 없다.
     */
    export function sfxGameClose(): void {
    ```
  - `grep -n "PORTAL\|portal\|paperBurst" src/components/games/gameAudio.ts` → 0건.

- [ ] **Step 5: GameStage 개편** — `src/components/games/GameStage.tsx`

**5-a 헤더 주석**(:1-64): "## 문턱 의식 (portal)" 절과 "## 빛의 파문" 절을 다음 한 절로 교체(나머지 절은 유지):

```
 * ## 진입 — 중앙 아이리스 (ADR-0042, 2026-08-28)
 * 챗에서 [게임하기]를 누르면 화면 한가운데 점에서 원이 커지며 게임(시연 또는 플레이)이 드러난다.
 * 450ms(GAME_OPEN_MS), 열림 효과음 없음 — 도착의 소리는 게임 BGM 첫 마디다. 복귀는 sfxGameClose가 닫는다.
 * 옛 포털(카드 소멸·빛 고임·파문·종이 4초)은 편집장 결정으로 전부 걷었다. 카드는 더 이상 문이 아니다 —
 * 제안은 챗이 말하고(한마디), 승낙은 버튼이 받는다. 게임은 마운트 즉시 아이의 것이다(active는 demo에서만 false).
 * clip-path로 **게임 자체를 원 안에** 보이게 한다 — 옛 "clip-path 불가"는 덮개에 구멍을 뚫는 그림에 한정된 말이었다.
```
첫 줄 `[게임 여정] 무대 전환 셸 — 포털 → 플레이 → 피날레 → 자동 복귀 (ADR-0016)` → `… — 아이리스 → (시연) → 플레이 → 피날레 → 자동 복귀 (ADR-0016·0042)`.

**5-b import**(:65-76):
```ts
import { GameGlyph } from "@/components/GameGlyph";
import { trackFunnel } from "@/lib/funnelClient";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { m, useReducedMotion } from "motion/react";
import { RotateCcw } from "lucide-react";
import confetti from "canvas-confetti";
import { sfxGameClose, unlockGameAudio } from "./gameAudio";
import { confettiColors } from "@/lib/confettiColors";
import { glyphConfettiShapes } from "@/lib/confettiShapes";
import type { ObstacleArt, LureArt, SparkleArt, RhythmArt, EchoArt, CatchArt, LeafArt, SlideArt, GameVariantParams, GameSpriteKey } from "./gameAssets";
import { GAME_OPEN_MS } from "./gameStageTiming";
import { GameIntroDemo } from "./GameIntroDemo";
import { shouldShowIntroDemo, type DemoGesture } from "./introDemo";
```

**5-c phase**(:82): `export type GameStagePhase = "demo" | "play" | "clear";` (doc의 "포털이 걷힌 뒤" → "마운트 직후").

**5-d props**: `GameStageProps`에서 `portalCard`·`portalVariant` 항목(doc 포함) 삭제. `GameComponentProps.active` doc의 "포털" 언급은 역사 기록이라 그대로 둔다. `portalOrigin` 함수(:284-296) 삭제.

**5-e 컴포넌트 머리**(:302-345) 교체:
```tsx
export const GameStage = ({ characterSrc, game: Game, obstacleArt, lureArt, sparkleArt, rhythmArt,
  echoArt, catchArt, leafArt, slideArt, variantParams, clearTone = "celebrate", onContinue,
  countTelemetry = true, introGesture = null }: GameStageProps) => {
  const reduced = useReducedMotion();
  // [ADR-0042] 문턱이 없다 — 마운트 순간 시연(있으면) 또는 플레이. 타이머로 기다리지 않는다.
  //   ⚠️ runId는 여기서 항상 0이다 — "한 번 더"는 handleReplay가 phase를 직접 play로 되돌리므로 시연이 두 번 뜨지 않는다.
  const [phase, setPhase] = useState<GameStagePhase>(() =>
    introGesture && shouldShowIntroDemo({ runId: 0, reduced }) ? "demo" : "play",
  );
  /** 다시 하기 세대 — 바뀌면 게임이 remount돼 처음부터 시작한다(A3) */
  const [runId, setRunId] = useState(0);
  /** "한 번 더"가 화면에 떴나 — 축하 뒤에 등장(REPLAY_REVEAL_MS) */
  const [replayShown, setReplayShown] = useState(false);
  const gentle = clearTone === "gentle";
```
그 아래 `reveal`·`hole`·`swallow`·`swallowed`·`cardOpacity`·`cardScale`·`cardGlow`·`cardShadow`·`o`·`at`·`spreadAt`·`motes`·`poolLit`·`pool`·`portalStartRef`·`releasedRef`(:317-370)와 마운트 animate effect(:371-398), `pushDoor`(:400-443), `holeEdge…ringFade`·`swallowEdge/Mask`·`poolCore/Edge/Bg`·`coverMask`·`ringBg`(:445-459) **전부 삭제**.

**5-f 핸들러**: `handleSkip`·`handleClearTapContinue`·피날레 effect의 `sfxPortalClose()` → `sfxGameClose()` (3곳).

**5-g 마운트 effect**(:512-535) 교체:
```tsx
  useEffect(() => {
    unlockGameAudio();
  }, []);
```

**5-h 렌더 루트**(:620-640) 교체:
```tsx
  return (
    // [ADR-0042] 아이리스 — 화면 한가운데 점에서 원이 커지며 게임이 드러난다. 끝 원 78%는 CSS circle()
    //   백분율 기준(대각선/√2)에서 모서리까지 70.7%를 덮는 최소값 + 여유. 애니 뒤 clip-path는 그대로 둔다 —
    //   화면 전체를 덮는 정적 원이라 비용이 없고, 값을 없애는 전환(none)은 보간이 안 된다.
    //   바닥은 무대와 같은 peach — 청크가 늦게 붙는 기기에서 원 안이 흰 크림으로 비치지 않게(2026-08-13 판정 유지).
    <m.div
      data-fx="iris-open"
      onPointerDownCapture={noteFirstInput}
      data-demo={phase === "demo" ? "on" : "off"}
      className="flex h-full w-full flex-col bg-[hsl(var(--peach))]"
      initial={reduced ? false : { clipPath: "circle(0% at 50% 50%)" }}
      animate={{ clipPath: "circle(78% at 50% 50%)" }}
      transition={reduced ? { duration: 0 } : { duration: GAME_OPEN_MS / 1000, ease: "easeOut" }}
    >
      <div className="relative flex-1">
        <div className="absolute inset-0">
        <Suspense
```
(`noteFirstInput`·`data-demo` 주석은 기존 것을 유지한다.) 기존 `<m.div data-fx="world-settle" …>` 여는 태그를 위의 `<div className="absolute inset-0">`로, 닫는 `</m.div>`(Suspense 뒤)를 `</div>`로 바꾼다. `<Game key={runId} active={phase !== "portal" && phase !== "demo"} …/>` → `active={phase !== "demo"}`.

**5-i 포털 레이어 삭제**: `{phase === "portal" && …}` 로 시작하는 JSX 블록 전부(swallow·cover/ring·gate·`<PortalVariantFx>`·motes·`portal-pool` img·`portal-reduced`) 삭제. `{phase === "demo" && introGesture && (` 부터는 그대로. 마지막 루트 닫힘 `</div>` 중 최상위 하나를 `</m.div>`로.

**5-j 확인**: `grep -n "portal\|Portal\|PORTAL\|swallow\|poolLit\|spreadAt\|motes\|useMotionValue\|useTransform\|animate(" src/components/games/GameStage.tsx` → 헤더 주석의 역사 서술 외 **코드 0건**.

- [ ] **Step 6: GameDemo** — `src/pages/GameDemo.tsx`
  - :27-28 `armGameMusicDelay`·`PORTAL_MS` import 삭제.
  - :64-76 `// [파문] 포털 전주와 …` 주석 + `prefersReduced` + `armGameMusicDelay(...)` 삭제.
  - `portalCard={ … }` prop 블록(주석 포함) 삭제.
  - 배경색 doc 주석(:78-95)의 첫 단락을 "`GameStage` 루트가 아이리스(clip-path)로 열리는 450ms 동안 원 바깥은 이 컨테이너가 보인다 — 무대와 같은 peach로 깐다(ADR-0042). 이야기 화면이 뒤에 있는 실제 흐름에서는 챗이 비친다."로 줄인다.

- [ ] **Step 7: 테스트 상수 갱신**
  - `src/lib/bgmCore.test.ts:22` → `import { GAME_OPEN_MS } from "../components/games/gameStageTiming.ts";` · :88 제목 `"빠른 페이드는 데스크탑·모바일 모두 아이리스(GAME_OPEN_MS) 안에 0에 닿는다"` · :97-99 `ticks * FADE_TICK_MS <= GAME_OPEN_MS` / 메시지 `> 아이리스 ${GAME_OPEN_MS}ms`.
  - `src/components/games/gameMusic.test.ts:4` → `const DELAY_MS = 2000; // 옛 포털 1마디 — 산술 계약만 남긴다(ADR-0042 뒤 호출부는 지연을 걸지 않는다)` 로 교체하고 :74-75의 `PORTAL_MS` → `DELAY_MS`.
  - `src/components/games/gamePlayTimeout.test.ts:61` 주석 "portal/clear" → "demo/clear".

- [ ] **Step 8: 통과 확인**

Run:
```bash
npm run typecheck 2>&1 | grep '^src/' | grep -v '_versions/' | head
node --test src/components/games/gameStageSource.test.ts src/components/games/gamePlayTimeout.test.ts src/components/games/gameMusic.test.ts src/lib/bgmCore.test.ts src/components/games/gameActiveGate.test.ts src/components/games/introDemo.test.ts 2>&1 | grep -E "^# (pass|fail)"
```
Expected: typecheck에서 **portalTiming/PortalLab/PortalVariantFx 쪽 에러만** 남을 수 있다(Task 8이 삭제) · 테스트 fail 0

- [ ] **Step 9: 스테이징** (커밋은 Task 8과 묶는다 — 삭제 전엔 typecheck가 안 깨끗할 수 있다)

```bash
git add src/components/games/gameStageTiming.ts src/components/games/GameStage.tsx src/components/games/gameAudio.ts src/pages/GameDemo.tsx src/lib/bgmCore.test.ts src/components/games/gameMusic.test.ts src/components/games/gamePlayTimeout.test.ts src/components/games/gameStageSource.test.ts
```

---

### Task 8: 삭제 — 포털 파일·테스트·`/lab`·카드 반짝임·CSS

**Files:**
- Delete: `src/components/games/portalTiming.ts` · `portalTiming.test.ts` · `portalIntro.ts` · `portalIntro.test.ts` · `portalMotes.ts` · `portalMotes.test.ts` · `portalPaper.test.ts` · `portalPaperTokens.test.ts` · `portalVariants.ts` · `PortalVariantFx.tsx` · `src/pages/PortalLab.tsx`
- Modify: `src/App.tsx:121, 330-340` · `src/components/ChoiceCards.tsx:44-52, 74, 114-124, 148-156, 183-205, 290-300` · `src/index.css:283, 292-302` · `src/components/games/registry.ts:26`(주석)
- Test: `npm run verify`

- [ ] **Step 1: 삭제**

```bash
git rm src/components/games/portalTiming.ts src/components/games/portalTiming.test.ts src/components/games/portalIntro.ts src/components/games/portalIntro.test.ts src/components/games/portalMotes.ts src/components/games/portalMotes.test.ts src/components/games/portalPaper.test.ts src/components/games/portalPaperTokens.test.ts src/components/games/portalVariants.ts src/components/games/PortalVariantFx.tsx src/pages/PortalLab.tsx
```

- [ ] **Step 2: `/lab` 라우트** — `src/App.tsx` :121 `const PortalLab = lazyRoute(…)` 삭제, :330-340 `<Route path="/lab" …/>` 블록(앞 주석 포함) 삭제.

- [ ] **Step 3: ChoiceCards 반짝임 제거** — `src/components/ChoiceCards.tsx`
  - props 타입의 `anticipateGame?: boolean;`(doc 포함) 삭제, destructuring `anticipateGame = false,` 삭제.
  - 넛지 effect: 주석의 "anticipateGame 세트 제외 …" 두 줄 삭제, `if (disabled || anticipateGame || options.length < 2) return;` → `if (disabled || options.length < 2) return;`, deps `[optionsKey, disabled, anticipateGame, options.length]` → `[optionsKey, disabled, options.length]`.
  - `<Card … anticipateGame={anticipateGame} …/>` prop 삭제 · Card 컴포넌트 props의 `anticipateGame` 항목(destructuring·타입) 삭제.
  - `{anticipateGame && !anySelected && !disabled && ( … ww-card-shimmer … )}` 블록(주석 포함) 삭제.
  - `grep -n anticipateGame src -r` → 0건 (`registry.ts:26` 주석은 "슬롯이 있는 턴이 시작되는 시점에 **미리** 청크를 받아둔다"로 고친다).

- [ ] **Step 4: CSS** — `src/index.css` :292-302 `ww-card-shimmer` keyframes + 클래스 삭제. :283 문장 "빛 띠가 필요하면 `ww-card-shimmer` + 흰 그라디언트 밴드 조합을 쓸 것(ChoiceCards 선례)." → "빛 띠가 필요하면 흰 그라디언트 밴드를 translateX로 훑는 전용 keyframes를 만들 것(옛 ChoiceCards `ww-card-shimmer` 선례 — ADR-0042로 삭제됨)."

- [ ] **Step 5: 전수 확인 + verify**

```bash
grep -rn "portal\|Portal\|PORTAL" src --include='*.ts' --include='*.tsx' | grep -v "^src/components/games/GameStage.tsx:.*\*" | grep -v "sfxGameClose"
npm run verify 2>&1 | tail -15
```
Expected: grep = 주석 속 역사 서술 외 0건(코드 0) · verify: test+typecheck+docs-lint 전부 통과

- [ ] **Step 6: Commit (Task 7~8 묶음)**

```bash
git branch --show-current
git add -A src/App.tsx src/components/ChoiceCards.tsx src/index.css src/components/games/registry.ts
git status --porcelain | grep -v "^D\|^M\|^A" ; git status --porcelain | grep "\.env" && echo "🔴 .env staged" || echo "env ok"
git commit -m "feat(게임 셸): 포털 삭제 → 중앙 아이리스 450ms — 파문·종이·카드 소멸·/lab·카드 반짝임 제거, sfxPortalClose→sfxGameClose (ADR-0042 2/3)

Reviewed-by: reviewer (PENDING — 3/3에서 일괄)"
```

---

### Task 9: 브라우저 실측(CDP) — S1·S3·S4·S6

코드 변경 0. 증거 = 스크린샷 + DOM/계측 로그. 실측법의 정본은 memory `frontend-verify-setup`(이 플랜에 핵심만 옮겼다).

**Files:**
- 산출: `ab-shots.local/game-entry/*.png` (gitignore `*.local`), 스크래치패드에 CDP 스크립트

- [ ] **Step 1: dev 서버** (worktree에 `.env` 있음, `VITE_COMPANION_CHAT=on`으로 무대 모드)

```bash
export PATH="$HOME/.nvm/versions/node/v22.22.3/bin:$PATH"
lsof -nP -iTCP:8093 -sTCP:LISTEN || (VITE_COMPANION_CHAT=on nohup npm run dev -- --port 8093 --strictPort > /tmp/dev-8093.log 2>&1 &)
sleep 35; curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8093/
curl -s http://localhost:8093/src/components/studio/GameOfferButtons.tsx | grep -c "게임하기"   # 1이면 내 서버
```

- [ ] **Step 2: 헤드리스 크롬 + 로그인 스텁 + 챗 진입** — 스크래치패드 `cdp-game-entry.mjs`(node 22 전역 WebSocket 사용):
  1. `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=9333 --user-data-dir=<scratchpad>/chrome-profile --autoplay-policy=no-user-gesture-required --window-size=390,844`
  2. `Page.addScriptToEvaluateOnNewDocument`로 `localStorage.setItem('sb-your-project-ref-auth-token', JSON.stringify({access_token:'x', expires_at: 4102444800, refresh_token:'x', token_type:'bearer', user:{id:'00000000-0000-4000-8000-000000000001', aud:'authenticated', role:'authenticated', is_anonymous:false, app_metadata:{}, user_metadata:{}}}))` + `window.fetch`를 감싸 `/auth/v1/user`·`/rest/v1/`·`/storage/v1/object/list/`만 `200 {}`/`[]`로 스텁(나머지는 원본).
  3. `http://localhost:8093/` → 실제 UI로 캐릭터 만들기 → 테마 adventure → 이야기 시작 → ChatStartGate 탭(안 닫히면 `dispatchEvent(new PointerEvent('pointerdown'))`+`.click()`).
  4. Q1~Q4 카드는 `document.querySelector('[data-choice-value]')`를 순서대로 클릭(각 턴 ~9초 대기). Q4 뒤 편지가 오면 자동 진행(≤30s)을 기다린다.
  5. **Q5 카드 클릭** — 여기서부터 200ms 간격으로 폴링해 로그를 남긴다: `document.querySelector('[data-game-offer="buttons"]') !== null`, `[data-fx="iris-open"]` 존재, 마지막 AI 버블 텍스트.

- [ ] **Step 3: S1·S3 증거** — 폴링 로그에서
  - 아이 버블(카드 문구) → "좋아! 그럼 지금 진짜로 같이 해 볼까?" 버블 → 버튼 순서. 버튼이 **버블 등장과 동시에 뜨지 않았는지**(readAloud OFF 기본이면 텍스트 폴백 ≈1.5~2s 뒤) 시각 차 기록 → `s1-s3-timeline.txt`.
  - 스크린샷: 버블만 있고 버튼 없는 프레임 `s3-before-buttons.png`, 버튼 뜬 프레임 `s3-buttons.png`.

- [ ] **Step 4: S4 증거** — `Animation.setPlaybackRate(0.08)` 후 [게임하기] 클릭, 60ms 간격으로 `[data-fx="iris-open"]`의 `getComputedStyle(...).clipPath` 3~4 샘플 캡처(`s4-iris-*.png`) — 원점 `50% 50%`, 반지름 증가. 정상 속도에서 클릭→`data-demo="on"` 또는 게임 캔버스 노출까지 ms를 `performance.now()` 차로 기록(≤500ms). `[data-fx="portal-*"]`·`img[data-fx="portal-pool"]` 0개.

- [ ] **Step 5: S2 건너뛰기 경로 + S6 복원** — 새 페이지로 같은 절차를 Q5까지 반복, 이번엔 (a) 버튼이 뜬 상태에서 **리로드** → 버튼이 다시 뜨는지(`s6-restored.png`) → (b) [건너뛰기] 클릭 → 게임 없이 Q6 버블이 오는지(`s2-declined-q6.png`), 네트워크 로그에서 `story-questions` 호출이 클릭 **뒤에만** 1회인지(`Network.enable`로 타임스탬프).

- [ ] **Step 6: 계측 확인** — `Network` 로그에서 `track-funnel` POST body의 stage 순서 `game_offered → game_started`(경로 A) / `game_offered → game_declined`(경로 B). 로컬 dev는 서버 화이트리스트가 **배포 전**이라 400이 올 수 있다 — 요청 **발화**만 증거로 삼고, 200은 머지 후 배포 실측 항목으로 남긴다.

- [ ] **Step 7: 정리** — 크롬 종료(`kill <chrome pid>` — MCP 크롬을 pkill하지 말 것), dev 서버는 유지해도 됨. 증거 파일 목록을 최종 보고 `[검증 완료(증거)]`에 경로로 적는다.

---

### Task 10: 문서 — ADR-0042 · README · 0016 헤더 · BACKLOG · PLAYTEST-QUEUE C · 스펙 정정

**Files:**
- Create: `docs/decisions/0042-the-chat-asks-the-button-opens.md`
- Modify: `docs/decisions/README.md`(0041 줄 위에 0042, 0016 줄에 부분 대체 표기) · `docs/decisions/0016-game-shell-silent-portal-ritual.md:7` · `docs/BACKLOG.md:189` + DEFER 1줄 · `docs/PLAYTEST-QUEUE.md:158-196` · `docs/superpowers/specs/2026-08-28-game-entry-offer-design.md` §3.3·§3.6
- Test: `npm run docs-lint`

- [ ] **Step 1: ADR-0042** — `docs/decisions/0042-the-chat-asks-the-button-opens.md`

```markdown
---
adr: 0042
status: accepted
date: 2026-08-28
topic: games, ux-journey
supersedes: 0016 (결정 2·3 — 카드탭=시작 · 포털 의식. 원칙 1·4·5는 유지)
superseded-by:
---

# ADR-0042: 챗이 묻고, 버튼이 연다 — 게임 진입에서 포털을 걷어낸다

## Context

ADR-0016은 **카드 탭 = 놀이 승낙 = 시작**으로 정하고, 문턱 의식(포털 4초 — 카드 소멸·빛 고임·
파문·종이 넘김)이 이야기와 게임을 잇게 했다. 같은 ADR의 Alternatives는 정확히 이 문서의 안
— "챗에 게임 권유 턴 추가(답 확정 → AI 한마디 → 시작 버튼)" — 을 세 가지 이유로 기각했다.

편집장 결정(2026-08-28): 게임 진입을 **편지(미리보기)와 같은 문법**으로 바꾼다. 카드를 탭하면
답이 확정되고, companion이 한마디 하고, **[게임하기] [건너뛰기]**로 고른다. 게임하기는 화면
한가운데에서 게임 화면이 퍼지며 즉시 열린다. 빛·카드 확대·파문 같은 진입 연출은 전부 없앤다.

기각 근거 3개를 지금 기준으로 다시 잰 결과:

| 0016의 기각 근거 | 지금 |
|---|---|
| 타이밍 계약 v3를 깬다(답 확정 뒤 Q6 응답이 게임 중 도착) | 편지가 같은 문제를 **다음 질문 보류**로 풀었다(ADR-0036·0037 이후 `flushPendingQuestionAfterPreview`). 게임도 Q6 fetch만 뒤로 미루면 계약이 그대로다 |
| 로컬 가짜 버블 — "챗 진실 둘" | 편지 문구가 이미 FE 상수 버블이고 낭독까지 된다(2026-08-07 편집장 재확정) |
| 챗 위기 질문이 이미 그 한마디라 이득 없다 | 제품 판정 — 편집장이 뒤집었다. 얻는 것 = **사전 거절권**(게임 앞에서 "안 하겠다"를 처음으로 셀 수 있다)과 편지와 같은 리듬 |

## Decision

1. **답은 탭 때 확정된다.** 아이 버블이 즉시 뜨고 answers에 기록된다. 게임은 답을 물고 있지 않다.
2. **챗이 묻는다.** companion 한마디 = FE 상수 `"좋아! 그럼 지금 진짜로 같이 해 볼까?"` (결정 1-A, 공통 1줄).
   **위기를 다시 말하지 않는다** — 0016 원칙 1(한 사건은 한 화자가 한 번만)은 그대로다. 슬롯별 에코
   승격 조건은 BACKLOG(`game_offered→game_started` 시간 분포).
3. **버튼이 연다.** `[게임하기]` `[건너뛰기]` — UI어, 크기 대칭(결정 2-B). 부모가 한눈에 읽는 것이 목적.
   버튼은 **한마디가 끝난 뒤**(낭독 끝·읽기시간·상한 — 카드와 같은 `choicesReady` 게이트, 결정 3-B)에 뜬다.
4. **다음 질문은 결정 뒤에 온다.** 편지 보류를 일반화한 `flushHeldQuestion`이 게임 뒤·건너뛰기 뒤에 Q6를
   배달한다. 게임 중 story-questions 호출·TTS·autosave는 없다(타이밍 계약 유지).
5. **포털은 없다.** `GameStage`는 `demo|play|clear` 셋뿐이고, 진입 연출은 화면 중앙 아이리스
   (`clip-path: circle()`, 450ms) 하나다. 열림 효과음 없음 — 도착의 소리는 게임 BGM 첫 마디(0016 개정 원칙 유지).
   복귀 `sfxGameClose`는 남는다. reduced-motion은 즉시.
6. **계측.** `game_offered`(분모)·`game_started`(수락)·`game_declined`(사전 거절). `game_skipped`(게임 안
   건너뛰기)와 축이 다르다 — 시작 전 거절과 하다 나간 이탈을 합치면 고칠 곳을 모른다.

## Consequences

**쉬워지는 것** — 아이(부모)가 게임을 **시작 전에** 거절할 수 있다. 편지·게임이 같은 보류 한 벌
(`heldQuestionRef`/`flushHeldQuestion`)을 써 복원·재시도·더블탭 가드가 한 곳이다. 셸 phase 4→3,
포털 파일 6개·테스트 5개·`/lab`이 사라진다. 탭에서 게임까지 4초 → 0.5초.

**어려워지는 것 / 대가**
- 포털은 카드↔게임 배경 **화풍 격차를 가리던** 장치이기도 했다. 아이리스는 가리지 않는다 —
  다만 사이에 버블이 있어 카드는 더 이상 "문"이 아니고, 편지→그림과 같은 종류의 컷이 된다.
  판정은 아이/편집장(BACKLOG "화풍 격차" 조건 갱신).
- 거절률이 높으면 24슬롯이 방해물이라는 뜻이다 — 이 결정의 부작용이 아니라 **가시화**다.
- 2026-07-25 개정 스펙의 "포털 = 게임곡 전주 1마디" 설계가 통째로 사라진다. 되돌리려면 git history.
- 한마디 첫 낭독은 콜드 합성(1줄이라 세션당 1회).

## Alternatives

- **포털 유지 + 버튼만 추가** — 4초 뜸이 그대로라 "바로 열린다"는 편집장 요구와 어긋난다. 기각.
- **한마디를 슬롯별 48줄로 저작(1-B)** — 선택→반영은 좋지만 아이가 듣기 전에 버튼을 누르면 낭비.
  A로 먼저 배선하고 시간 분포를 본 뒤 승격(BACKLOG). 보류.
- **버튼 대신 선택 카드 2장 재사용(2-C)** — 입력 수단이 하나로 남지만 "그냥 갈래" 카드 그림 24장 저작 +
  카드가 답변으로 오인될 위험. 기각.
- **버튼을 버블과 동시에(3-A)** — 4세가 친구가 말하는 중에 아무 버튼이나 누른다. 기각(이탈률이
  편지보다 높으면 되돌린다 — 브리프 disproof).
```

- [ ] **Step 2: README·0016 헤더**
  - `docs/decisions/README.md`: `- [ADR-0041]…` 줄 **위**에 추가:
    ```
    - [ADR-0042](0042-the-chat-asks-the-button-opens.md) — **챗이 묻고, 버튼이 연다 — 게임 진입에서 포털을 걷어낸다**(편집장 결정 2026-08-28: 1-A 공통 1줄 "좋아! 그럼 지금 진짜로 같이 해 볼까?" · 2-B UI어 [게임하기][건너뛰기] · 3-B 낭독 뒤 버튼 · 중앙 아이리스 450ms). 0016이 기각했던 안을 되살린 근거 = 기각 3개 중 2개(타이밍 계약·로컬 버블)는 편지 보류 패턴이 선례로 해소, 1개는 제품 판정. 0016 결정 2·3만 대체(원칙 1·4·5 유지). 편지·게임이 같은 `flushHeldQuestion` 한 벌. 계측 `game_offered/declined` 신설 — **사전 거절을 처음으로 센다**
    ```
  - `grep -n "ADR-0016" docs/decisions/README.md`로 0016 줄을 찾아 끝에 ` · **결정 2·3(카드탭=시작·포털)은 ADR-0042가 대체**` 추가.
  - `docs/decisions/0016-game-shell-silent-portal-ritual.md:7` `superseded-by:` → `superseded-by: 0042 (결정 2·3만 — 카드탭=시작·포털 의식. 원칙 1·4·5는 살아 있다)`

- [ ] **Step 3: BACKLOG** — `docs/BACKLOG.md`
  - :189 → `- [ ] **카드↔게임 배경 화풍 격차 근본 해결** — 조건: **아이리스 진입(ADR-0042) 라이브 후에도** 격차 체감(아이/편집장 판정). 포털이 가리던 이음매가 이제 드러난다. 방향 = 게임 풀배경 13종 카드 계열 재생성.`
  - DEFER 목록에 한 줄 추가(위 줄 바로 아래):
    `- [ ] **[게임] 한마디를 슬롯별 에코로 승격(브리프 1-B)** — 조건: \`game_offered→game_started\` 시간 분포 **중앙값 > 한마디 낭독 길이(≈2s)** (아이가 듣고 누른다는 증거). 아니면 공통 1줄 유지. 저작 = 카드별 에코 토큰 48개 + 공통 꼬리, 팔레트 옆. \`[확인법]\` \`grep -c "GAME_OFFER_TEXT" src/lib/gameOfferCopy.ts\` ≥1 (현재 1 = 미승격, 정상). (S)`

- [ ] **Step 4: PLAYTEST-QUEUE C 개정** — `docs/PLAYTEST-QUEUE.md` 섹션 C에서
  - 제목 줄 `**한 번에 닫히는 것**: … · **게임 문턱(종이)**` → `… · **게임 제안(한마디→버튼→아이리스)**`
  - 절차 6번 교체:
    `6. **질문 5**까지 답한다 — 카드를 고르면 내 답이 먼저 뜨고, 친구가 "좋아! 그럼 지금 진짜로 같이 해 볼까?" 한 뒤 **[게임하기] [건너뛰기]**가 뜬다. 첫 판은 **[게임하기]**: 화면 한가운데에서 게임이 둥글게 퍼지며 열린다. (그다음 판은 처음부터 다시 가서 **[건너뛰기]**를 누른다)`
  - 체크 항목 중 `🔴 밀었더니 곧바로 종이가 넘어가는가…`와 `안 눌렀을 때 오른쪽 아래 페이지 귀퉁이가…` 두 항목을 **삭제**하고 다음 셋을 넣는다:
    - `- [ ] **버튼이 친구 말이 끝난 뒤에 뜨는가** — 말하는 중에 이미 떠 있으면 실패(결정 3-B). 소리를 끈 채로도 1~2초 뒤엔 뜨는가`
    - `- [ ] **[게임하기]를 누르면 반 초 안에 게임(시연)이 가운데서 퍼지며 열리는가** — 카드가 커지거나 빛이 고이거나 종이가 넘어가면 실패(전부 걷어냈다). 이 순간 챗 배경음이 **뚝 끊기지 않고** 게임곡으로 넘어가는가(귀)`
    - `- [ ] **[건너뛰기]를 누르면 게임 없이 다음 질문이 오는가** — 오지 않으면 즉시 알려주세요(막다른 버튼 = ADR-0042의 최대 위험)`

- [ ] **Step 5: 스펙 정정** — `docs/superpowers/specs/2026-08-28-game-entry-offer-design.md`
  - §3.3 `[건너뛰기] = Button variant="ghost"` → `variant="outline"`(사유: 무대 배경 위 가독성 — ghost는 글자만 남아 부모 눈에 안 띈다).
  - §3.6 두 번째 문장부터 교체: `빠른 페이드는 FADE_STEP_FAST=0.15 × FADE_TICK_MS=200 → 데스크탑 0.30은 2틱 = 400ms(bgmCore.ts 주석의 실측). 아이리스 450ms 안에 0에 닿으므로 **계수는 바꾸지 않는다** — 스펙 초안의 "1.4s → 0.35로 상향"은 계산 착오였다(15틱은 느린 계수 0.02의 값). bgmCore.test.ts의 상한만 PORTAL_POOL_MS(2000) → GAME_OPEN_MS(450)로 조인다.`

- [ ] **Step 6: docs-lint + 커밋**

```bash
npm run docs-lint
git branch --show-current
git add docs/decisions/0042-the-chat-asks-the-button-opens.md docs/decisions/README.md docs/decisions/0016-game-shell-silent-portal-ritual.md docs/BACKLOG.md docs/PLAYTEST-QUEUE.md docs/superpowers/specs/2026-08-28-game-entry-offer-design.md
git commit -m "docs(ADR-0042): 챗이 묻고 버튼이 연다 — 0016 결정 2·3 대체, BACKLOG 화풍격차 조건·에코 승격 조건, PLAYTEST C 개정 (ADR-0042 3/3)"
```

---

### Task 11: reviewer 검수 → 트레일러 → 푸시 → PR 본문 갱신

- [ ] **Step 1: reviewer 스폰**(태스크당 1회 — 상시 승인). 프롬프트에 넣을 것: 스펙 경로 · 플랜 경로 · 커밋 3개 범위(`git log --oneline origin/main..HEAD`) · 실측 증거 경로(Task 9) · 확인 요청 = 근본원인/의도 · 호출부 전수(`flushHeldQuestion`·`sfxGameClose`·`hasUnconsumedOffer`·스테이지 2개) · 타이밍 계약(게임 중 fetch 0) · 절대룰(#3 배포 안내 포함 — track-funnel · #4 .env · #9 브랜치).
- [ ] **Step 2: FAIL이면 고치고 `SendMessage`로 재검수. PASS면 마지막 커밋에 트레일러 정정** — 세 커밋의 `Reviewed-by: reviewer (PENDING …)`를 `Reviewed-by: reviewer (PASS)`로: `git rebase -i`는 불가(비대화형)이므로 **새 빈 커밋 대신** `git commit --amend`는 마지막 것만 가능 → 마지막 문서 커밋에 `Reviewed-by: reviewer (PASS)` 트레일러를 amend로 추가하고, 앞 두 커밋은 PR 본문에 "검수는 3/3 커밋 트레일러 참조"로 적는다(review_gate가 트레일러를 어느 커밋에서 찾는지는 `scripts/review_gate.ts`를 읽고 따른다 — 막히면 그 규칙대로).
- [ ] **Step 3: 푸시 + PR 상태 확인**

```bash
git branch --show-current
gh pr view 1293 --json state,baseRefName -q '{state,baseRefName}'   # OPEN · main
git push
gh pr ready 1293
```
- [ ] **Step 4: PR #1293 본문 체크박스 갱신**(`gh pr edit 1293 --body-file -`): 구현·테스트·CDP 실측·문서·reviewer 전부 체크, 증거 경로·머지 후 배포(`track-funnel`) 명시.

---

## Self-Review (작성 후 점검)

**Spec coverage**
- §3.1 트리거·보류·핸들러·finishGame·복원 → Task 4·6 ✓ · §3.2 Message → Task 4 ✓ · §3.3 ChatLog+버튼+게이트 → Task 5·6 ✓ · §3.4 워딩 → Task 2 ✓ · §3.5 GameStage → Task 7 ✓ · §3.6 오디오 → Task 7(상수 유지, 테스트 상한) ✓ · §3.7 ChoiceCards → Task 8 ✓ · §3.8 계측 → Task 1 ✓ · §3.9 storyResume → Task 3 ✓ · §3.10 삭제 → Task 7·8 ✓ · §4 오류 처리 → Task 4(retry held-question)·6(슬롯 없음→flush) ✓ · §5 테스트 → 각 태스크 ✓ · §6 문서·배포 → Task 10·11 ✓ (배포는 머지 후 §8.0 — 이 플랜 밖) · §0 S1~S9 → Task 9(S1·S2·S3·S4·S6)·Task 8 Step 5(S7)·Task 1(S8 절반, 나머지 배포 후)·Task 11(S9) ✓

**Placeholder scan** — "적절히"·"TBD"·"Similar to Task N" 없음. Task 7 5-i의 "블록 전부 삭제"는 삭제 대상 `data-fx` 이름을 5-j grep과 Step 1 테스트가 잠근다.

**Type consistency** — `heldQuestionRef.current = { question, ctx }`(Task 4 Step 4·5·7, Task 6 Step 7) · `deliverHeldQuestionRef.current?.()`(Task 4 Step 6 대입, Task 6 Step 5 호출, gameOfferWiring 가드) · `hasUnconsumedOffer(messages, "game-offer")`(Task 3 정의, Task 6 Step 7·10, storyResume `resolveReplayPlan`) · `GameOfferButtons({ decided, onPlay, onSkip })`(Task 5 정의, Task 6 Step 11 사용) · `onGameOfferPlay(offer: { question; cardIdx })`(ChatLog props ↔ `handleGameOfferPlay` 시그니처) · `sfxGameClose`(Task 7 Step 4 정의, Step 5-f·테스트) · `GAME_OPEN_MS`(Task 7 Step 3 정의, GameStage·bgmCore.test) ✓

**커밋 묶음 규칙** — pre-commit이 전체 `npm test`를 돌리므로 중간 상태에서 실패하는 가드(`launchCriticalGuards`·`gameOfferWiring`)가 있는 동안은 커밋하지 않는다: 커밋은 3개(Task 1~6 · Task 7~8 · Task 10).
