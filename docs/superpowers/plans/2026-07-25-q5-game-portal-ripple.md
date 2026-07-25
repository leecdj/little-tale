# Q5 게임 진입 — 빛의 파문 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Q5에서 힌트 카드를 탭한 뒤 게임으로 넘어가는 전환을, 카드 확대(업스케일 2.9배) 대신 카드 자리에서 빛 띠가 퍼지는 파문으로 바꾸고, 포털 소리를 게임 BGM의 1마디 전주로 재작곡해 챗 음악→게임 음악이 한 흐름으로 이어지게 한다.

**Architecture:** 타이밍·음표 스케줄·페이드 계수를 **React 없는 순수 모듈**로 분리해 `node --test`로 검증하고, DOM/모션은 그 순수 모듈을 소비만 한다. 게임 BGM 지연은 `gameMusic`에 arm/take 상태를 두고 **StoryStudio의 이벤트 핸들러**에서 건다(자식 effect가 부모보다 먼저 도는 React 순서 문제 회피).

**Tech Stack:** Vite + React 18 + TypeScript, `motion/react`, WebAudio(순수 합성), `node --test`

## Global Constraints

- 설계 원본은 `docs/superpowers/specs/2026-07-25-q5-game-portal-ripple-design.md`. 값이 충돌하면 **스펙이 아니라 이 계획의 값**을 쓴다(아래 드리프트 항목 참조).
- **스펙 드리프트 정정 2건**: (1) 스펙은 "게임 7종"이라 하지만 main 실측은 `GAME_REGISTRY` **8종**(`slide` 추가)이고 `startGameMusic()` 호출부는 **9곳**(+`PopGame`). (2) 그래도 **게임 파일은 한 줄도 고치지 않는다** — 지연은 `gameMusic` 내부 상태로 처리한다.
- `PORTAL_MS = 2000` (= `gameMusic`의 `BAR` 2.0s × 1000). 이 등식은 테스트로 고정한다.
- `PORTAL_POOL_MS = 500` (뜸 = 1박).
- `PORTAL_REDUCED_MS = 450` — **현행 유지**. reduced-motion 경로는 전주도 지연도 쓰지 않는다.
- 테스트는 `npm test`(`node --test`, 모든 `*.test.ts`). **vitest는 이 환경에서 hang하므로 쓰지 않는다.**
- 타입체크는 반드시 `npm run typecheck`(= `tsc -p tsconfig.app.json`). `tsc -p tsconfig.json` 금지.
- 브랜치는 `feat/q5-portal-ripple` 하나. main 직접 커밋 금지, 본인 머지 금지.
- Edge Function 변경 없음 → `supabase functions deploy` 불필요.

## File Structure

| 파일 | 책임 | 신규/수정 |
|---|---|---|
| `src/components/games/portalTiming.ts` | 포털의 시간·기하 상수와 파생 계산. **React·DOM 의존 0** | 신규 |
| `src/components/games/portalTiming.test.ts` | 위 모듈 + 마디 정렬 등식 가드 | 신규 |
| `src/components/games/portalIntro.ts` | 포털 전주의 **음표 스케줄을 순수 데이터로** 생성 | 신규 |
| `src/components/games/portalIntro.test.ts` | 조성·박자·끝맺음 정렬 검증 | 신규 |
| `src/components/games/gameAudio.ts` | `sfxPortalOpen()`이 위 스케줄을 `tone()`으로 재생 | 수정 |
| `src/components/games/gameMusic.ts` | `armGameMusicDelay()` / `takeStartDelay()` 추가, `startGameMusic()`이 소비 | 수정 |
| `src/components/games/gameMusic.test.ts` | arm/take 계약 추가 | 수정 |
| `src/lib/bgmCore.ts` | `fadeStepFor(fast)` — 페이드 계수 순수 함수 | 수정 |
| `src/lib/bgmCore.test.ts` | 빠른 페이드가 뜸 안에 끝나는지 계산 검증 | 수정 |
| `src/hooks/useBgm.ts` | `fastFade` 옵션 수용 | 수정 |
| `src/components/games/registry.ts` | `prefetchGame(id)` — lazy 청크 선로드 | 수정 |
| `src/components/games/registry.test.ts` | 전 GameId에 prefetch 존재 | 신규 |
| `src/components/games/GameStage.tsx` | 다이브 제거 → 파문 3층 + 뜸 | 수정 |
| `src/components/games/gameStageSource.test.ts` | 삭제 대상 심볼이 사라졌는지 정적 소스 가드 | 신규 |
| `src/pages/StoryStudio.tsx` | 프리페치 + `armGameMusicDelay` + `fastFade` 배선 | 수정 |

---

### Task 1: 포털 타이밍을 순수 모듈로 분리하고 마디에 정렬

`PORTAL_MS`가 `gameMusic`의 한 마디와 같다는 것이 이 설계 전체의 근거다. 상수를 React 파일 안에 두면 `node --test`가 import할 수 없으므로(모듈이 `motion/react`를 끌고 온다) 먼저 순수 모듈로 뺀다.

**Files:**
- Create: `src/components/games/portalTiming.ts`
- Create: `src/components/games/portalTiming.test.ts`
- Modify: `src/components/games/GameStage.tsx:115-117` (상수 선언 → import로 교체)

**Interfaces:**
- Produces: `PORTAL_MS: 2000`, `PORTAL_POOL_MS: 500`, `PORTAL_REDUCED_MS: 450`, `PORTAL_SPREAD_MS: 1500`, `poolFraction(): number`, `RIPPLE_RADII: { world: [number, number]; light: [number, number]; glow: [number, number] }`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`src/components/games/portalTiming.test.ts`:

```ts
import test from "node:test";
import assert from "node:assert/strict";
import { PORTAL_MS, PORTAL_POOL_MS, PORTAL_SPREAD_MS, PORTAL_REDUCED_MS, poolFraction, RIPPLE_RADII } from "./portalTiming.ts";
import { __music } from "./gameMusic.ts";

test("포털 길이 = 게임 BGM 정확히 1마디 (이 설계의 근거)", () => {
  assert.equal(PORTAL_MS, __music.BAR * 1000);
});

test("뜸 = 정확히 1박, 파문 = 3박", () => {
  assert.equal(PORTAL_POOL_MS, __music.BEAT * 1000);
  assert.equal(PORTAL_SPREAD_MS, PORTAL_MS - PORTAL_POOL_MS);
  assert.equal(PORTAL_SPREAD_MS, __music.BEAT * 3 * 1000);
});

test("poolFraction은 키프레임 times에 그대로 쓸 수 있는 0~1 비율", () => {
  const f = poolFraction();
  assert.ok(f > 0 && f < 1);
  assert.equal(f, PORTAL_POOL_MS / PORTAL_MS);
});

test("파문 3층 반지름은 세계 < 밝은띠 < 옅은번짐 순서이고 시작·끝 모두 그 순서를 지킨다", () => {
  const { world, light, glow } = RIPPLE_RADII;
  assert.ok(world[0] < light[0] && light[0] < glow[0], "시작 반지름 순서");
  assert.ok(world[1] < light[1] && light[1] < glow[1], "끝 반지름 순서");
  assert.ok(world[1] >= 150, "세계는 화면 대각선을 넘겨 덮어야 한다");
});

test("reduced-motion 문턱은 현행 450ms을 유지한다", () => {
  assert.equal(PORTAL_REDUCED_MS, 450);
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `npx tsx --test src/components/games/portalTiming.test.ts` 가 아니라 프로젝트 러너를 쓴다 — `npm test 2>&1 | grep -A5 portalTiming`
Expected: FAIL — `Cannot find module './portalTiming.ts'`

- [ ] **Step 3: 모듈을 만든다**

`src/components/games/portalTiming.ts`:

```ts
/**
 * [게임 여정] 포털(빛의 파문)의 시간·기하 — React·DOM 의존 0의 순수 모듈.
 *
 * ## 왜 별도 파일인가
 * `PORTAL_MS`가 `gameMusic`의 한 마디와 같다는 것이 이 연출 전체의 근거다(스펙 §2.3).
 * 그 등식을 테스트로 고정하려면 `node --test`가 import할 수 있어야 하는데,
 * `GameStage.tsx`는 `motion/react`를 끌고 와 테스트 러너에서 로드되지 않는다.
 *
 * ## 왜 2000ms인가 (감이 아니다)
 * `gameMusic`은 BPM 120이라 BAR = 2.0s. 포털이 정확히 1마디면 파문이 화면 끝에
 * 닿는 순간이 게임 BGM 첫 마디 다운비트와 같은 시각이 된다. 1900ms는 마디에서
 * 100ms 어긋나고 2500ms는 1.25마디라 첫 박이 도착과 안 맞는다.
 * 더 느리게 갈 일이 생기면 다음 칸은 3000ms(1.5마디) 또는 4000ms(2마디)다 —
 * **마디 격자를 벗어나는 값은 쓰지 않는다.**
 */

/** 포털 총 길이 = gameMusic BAR(2.0s) × 1000. 이 등식은 portalTiming.test.ts가 지킨다 */
export const PORTAL_MS = 2000;

/**
 * 뜸(anticipation) = 1박. 카드 자리에 빛이 고이고 카드가 숨을 들이켜는 구간.
 * "급작스럽다"를 없애는 것은 총 길이가 아니라 이 예비동작이다(사용자 판정 2026-07-25).
 * 챗 BGM이 물러나는 구간이기도 하다 — 이 창 안에 0이 되어야 겹침이 사라진다.
 */
export const PORTAL_POOL_MS = 500;

/** 파문(spread) = 3박. 뜸이 끝나고 빛 띠가 밖으로 퍼지는 구간 */
export const PORTAL_SPREAD_MS = PORTAL_MS - PORTAL_POOL_MS;

/** reduced-motion 문턱 — 연출 없이 입력만 잠시 막는다(현행 유지) */
export const PORTAL_REDUCED_MS = 450;

/** 키프레임 times에 그대로 넣는 뜸 비율(0~1) */
export function poolFraction(): number {
  return PORTAL_POOL_MS / PORTAL_MS;
}

/**
 * 파문 3층의 clip-path circle() 반지름 [시작%, 끝%].
 * 세 반지름의 **차이가 곧 빛 띠의 두께**다 — 차가 일정해 확산 내내 두께가 유지된다.
 * 세계(가장 안쪽)만 화면을 덮고, 그 바깥 고리에서 밝은 띠와 옅은 번짐이 보인다.
 */
export const RIPPLE_RADII = {
  world: [0, 150] as [number, number],
  light: [5, 163] as [number, number],
  glow: [9, 178] as [number, number],
};
```

- [ ] **Step 4: 통과를 확인한다**

Run: `npm test 2>&1 | tail -8`
Expected: `fail 0`, 그리고 portalTiming 테스트 5개가 pass에 포함

- [ ] **Step 5: GameStage가 이 상수를 쓰게 바꾼다**

`src/components/games/GameStage.tsx`에서 아래 두 줄을 **삭제**한다.

```ts
const PORTAL_MS = 1300;
const PORTAL_REDUCED_MS = 450;
```

그 자리에 import를 추가한다(파일 상단 import 블록 끝).

```ts
import { PORTAL_MS, PORTAL_REDUCED_MS } from "./portalTiming";
```

주석 블록의 `PORTAL_MS` 설명(현행 "문턱 의식 길이 — sfxPortalOpen 라이저(~1.1s)와 동기")도 함께 지운다 — 근거가 바뀌었고 `portalTiming.ts`가 원본이다.

- [ ] **Step 6: 타입체크 + 테스트**

Run: `npm run typecheck && npm test 2>&1 | tail -6`
Expected: typecheck 무출력(성공), `fail 0`

- [ ] **Step 7: 커밋**

```bash
git add src/components/games/portalTiming.ts src/components/games/portalTiming.test.ts src/components/games/GameStage.tsx
git commit -m "feat(game): 포털 타이밍을 순수 모듈로 분리 + 1마디(2000ms)에 정렬"
```

---

### Task 2: 게임 BGM 지연 시작 (arm/take)

게임 BGM이 `t=0`에 시작해 포털 전주와 겹친다. `t=PORTAL_MS`로 미뤄야 하는데 **게임 파일 9곳을 고치지 않는다** — `gameMusic` 내부에 예약 상태를 둔다.

⚠️ **React 순서 함정:** 자식의 mount effect는 부모의 effect보다 **먼저** 실행된다. 그래서 `GameStage`의 `useEffect`에서 arm하면 이미 늦다. arm은 Task 6에서 **StoryStudio의 onSelect 이벤트 핸들러**(GameStage 마운트 이전)에서 건다.

**Files:**
- Modify: `src/components/games/gameMusic.ts`
- Modify: `src/components/games/gameMusic.test.ts`

**Interfaces:**
- Consumes: `PORTAL_MS` (Task 1)
- Produces: `armGameMusicDelay(ms: number): void`, `__music.takeStartDelay(): number` (테스트·내부용, 읽으면 0으로 소비됨)

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`src/components/games/gameMusic.test.ts` **맨 끝에 추가**한다(기존 테스트는 건드리지 않는다).

⚠️ 이 테스트들은 모듈 전역 상태를 공유한다. **서로의 실행 순서에 기대지 않도록** 각 테스트가 자기 전제를 직접 세운다(arm 하거나, 소비해서 비우거나).

```ts
test("armGameMusicDelay: 걸어둔 지연을 한 번만 소비한다", () => {
  armGameMusicDelay(2000);
  assert.equal(__music.takeStartDelay(), 2000);
  assert.equal(__music.takeStartDelay(), 0, "두 번째 읽기는 0 — 다음 게임이 옛 지연을 물려받지 않는다");
});

test("armGameMusicDelay: 걸지 않았으면 0 (기존 즉시 시작 동작 보존)", () => {
  __music.takeStartDelay(); // 앞 테스트와 무관하게 비운 상태에서 시작
  assert.equal(__music.takeStartDelay(), 0);
});

test("armGameMusicDelay: 음수·NaN은 0으로 방어된다", () => {
  armGameMusicDelay(-500);
  assert.equal(__music.takeStartDelay(), 0);
  armGameMusicDelay(Number.NaN);
  assert.equal(__music.takeStartDelay(), 0);
});
```

같은 파일의 import 줄을 아래로 바꾼다.

```ts
import { __music, armGameMusicDelay } from "./gameMusic.ts";
```

- [ ] **Step 2: 실패를 확인한다**

Run: `npm test 2>&1 | grep -B2 -A6 "armGameMusicDelay"`
Expected: FAIL — `armGameMusicDelay is not a function`

- [ ] **Step 3: 구현한다**

`src/components/games/gameMusic.ts`의 `let muted = false;` 아래에 상태를 추가한다.

```ts
/**
 * 다음 startGameMusic()이 사용할 시작 지연(초). 0이면 즉시 시작(기존 동작).
 *
 * ## 왜 모듈 상태인가
 * 포털(2000ms) 동안 게임 BGM이 울리면 포털 전주와 겹친다. 그렇다고 게임 9곳의
 * `startGameMusic()` 호출부를 고치면 공유 계약이 넓어지고 회귀 위험이 생긴다.
 * 대신 **부르는 쪽이 미리 예약**하고 startGameMusic이 조용히 소비한다.
 *
 * ⚠️ 예약은 GameStage의 effect에서 걸면 늦는다 — React는 자식 mount effect를
 *    부모보다 먼저 실행하므로 게임의 startGameMusic()이 이미 돈다.
 *    반드시 GameStage가 마운트되기 **전**(StoryStudio의 선택 핸들러)에 건다.
 */
let pendingStartDelayS = 0;

/**
 * 다음 게임 BGM 시작을 이만큼 미룬다. 한 번 소비되면 초기화되므로
 * 예약 후 게임이 안 뜨더라도 다음 게임에 새지 않는다.
 */
export function armGameMusicDelay(ms: number): void {
  pendingStartDelayS = Number.isFinite(ms) && ms > 0 ? ms / 1000 : 0;
}

/** 예약된 지연을 읽고 비운다 */
function takeStartDelay(): number {
  const s = pendingStartDelayS;
  pendingStartDelayS = 0;
  return s;
}
```

`startGameMusic()`의 `nextNoteTime` 계산 한 줄을 바꾼다.

```ts
  nextNoteTime = c.currentTime + 0.08 + takeStartDelay();
```

`__music` export에 `takeStartDelay`를 더한다.

```ts
export const __music = { BPM, BPM_MAX, BEAT, BAR, PROGRESSION, MELODY, MASTER_GAIN, beatNow, setMusicTempo, takeStartDelay };
```

- [ ] **Step 4: 통과를 확인한다**

Run: `npm test 2>&1 | tail -6`
Expected: `fail 0`

각 테스트가 자기 전제를 직접 세우므로 선언 순서를 바꿔도 통과해야 한다. 실패하면 `takeStartDelay()`가 소비 후 0으로 비우지 않는 것이다.

- [ ] **Step 5: 커밋**

```bash
git add src/components/games/gameMusic.ts src/components/games/gameMusic.test.ts
git commit -m "feat(game): 게임 BGM 시작 지연 예약(armGameMusicDelay) — 게임 파일 무수정"
```

---

### Task 3: 포털 전주를 C major 1마디로 재작곡

현행 `sfxPortalOpen()`은 220→880Hz(A조) 글리산도라 C major 게임곡과 조성이 다르고 박자가 없다. 음표 스케줄을 순수 데이터로 만들어 검증한 뒤 재생만 `tone()`에 맡긴다.

**Files:**
- Create: `src/components/games/portalIntro.ts`
- Create: `src/components/games/portalIntro.test.ts`
- Modify: `src/components/games/gameAudio.ts:161-173`

**Interfaces:**
- Consumes: `PORTAL_MS`, `PORTAL_POOL_MS`, `PORTAL_SPREAD_MS` (Task 1)
- Produces: `type PortalNote = { from: number; to?: number; durMs: number; type: OscillatorType; gain: number; delayMs: number }`, `portalIntroSchedule(): PortalNote[]`, `PENTATONIC_RISE: number[]`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`src/components/games/portalIntro.test.ts`:

```ts
import test from "node:test";
import assert from "node:assert/strict";
import { portalIntroSchedule, PENTATONIC_RISE } from "./portalIntro.ts";
import { PORTAL_MS, PORTAL_POOL_MS, PORTAL_SPREAD_MS } from "./portalTiming.ts";
import { __music } from "./gameMusic.ts";

test("전주의 마지막 음이 포털 종료 시각을 넘지 않는다 — 게임곡 첫 박에 자리를 내준다", () => {
  const end = Math.max(...portalIntroSchedule().map((n) => n.delayMs + n.durMs));
  assert.ok(end <= PORTAL_MS, `전주 끝 ${end}ms > 포털 ${PORTAL_MS}ms`);
});

test("전주가 포털 끝까지 이어져 무음 구간을 남기지 않는다", () => {
  const end = Math.max(...portalIntroSchedule().map((n) => n.delayMs + n.durMs));
  assert.ok(end >= PORTAL_MS - 120, `전주 끝 ${end}ms — 포털 끝과 120ms 이상 벌어지면 소리가 먼저 죽는다`);
});

test("뜸 구간은 도미넌트(G)로 시작해 해소를 요구한다", () => {
  const pool = portalIntroSchedule().filter((n) => n.delayMs === 0);
  assert.ok(pool.length >= 1, "뜸에 울리는 음이 있어야 한다");
  // G2 = 98Hz, G3 = 196Hz — 둘 다 G
  assert.ok(pool.every((n) => Math.abs(n.from - 98) < 1 || Math.abs(n.from - 196) < 1), "뜸은 G 페달");
  assert.ok(pool.every((n) => n.durMs <= PORTAL_POOL_MS + 40), "뜸 음이 파문 구간을 침범하지 않는다");
});

test("파문은 C 펜타토닉 상행 8분음표 6개 — 3박에 정확히 들어맞는다", () => {
  const eighth = (__music.BEAT / 2) * 1000; // 250ms
  assert.equal(PENTATONIC_RISE.length, 6);
  assert.equal(PENTATONIC_RISE.length * eighth, PORTAL_SPREAD_MS);
  // 상행
  for (let i = 1; i < PENTATONIC_RISE.length; i++) {
    assert.ok(PENTATONIC_RISE[i] > PENTATONIC_RISE[i - 1], `${i}번째 음이 상행이 아니다`);
  }
  // C4에서 시작해 한 옥타브 위 C5로 닫는다
  assert.ok(Math.abs(PENTATONIC_RISE[0] - 261.63) < 0.01);
  assert.ok(Math.abs(PENTATONIC_RISE[5] - 523.25) < 0.01);
});

test("펜타 음은 전부 C장5음계(C D E G A) 안에 있다 — 게임곡 어느 코드 위에서도 불협이 없다", () => {
  const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
  for (const f of PENTATONIC_RISE) {
    assert.ok(scale.some((s) => Math.abs(s - f) < 0.01), `${f}Hz는 C 펜타토닉이 아니다`);
  }
});

test("도착 반짝을 넣지 않는다 — 도착의 소리는 게임곡 첫 마디 그 자체", () => {
  const sched = portalIntroSchedule();
  const oldSparkle = sched.filter((n) => n.from > 1400 && n.delayMs > PORTAL_MS - 400);
  assert.equal(oldSparkle.length, 0, "포털 끝 무렵의 고음 반짝은 게임곡 다운비트와 충돌한다");
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `npm test 2>&1 | grep -A4 "portalIntro"`
Expected: FAIL — `Cannot find module './portalIntro.ts'`

- [ ] **Step 3: 모듈을 만든다**

`src/components/games/portalIntro.ts`:

```ts
/**
 * [게임 여정] 포털 전주 — 음표 스케줄만 담는 순수 모듈(WebAudio 의존 0).
 *
 * ## 왜 "효과음"이 아니라 "전주"인가
 * 현행 sfxPortalOpen은 220→880Hz(A3→A5) 글리산도였다. 게임 BGM은 C major·BPM 120이라
 * **조성도 박자도 맞지 않아** 포털이 끝나고 곡이 시작되면 두 소리가 남남이었다.
 * 이 스케줄은 게임곡과 같은 조성·템포로, 마지막 펜타 음이 끝나는 자리에
 * 게임곡 첫 마디 C 화음이 들어오도록 짜여 있다 — **도착 효과음이 따로 없다.**
 *
 * ## 3박 구조
 *   뜸(0~500ms)      G 페달(도미넌트) — 해소를 요구한다
 *   릴리즈(500ms)     B3 이끔음 — C로 가고 싶어지는 음
 *   파문(500~2000ms)  C 펜타토닉 상행 8분음표 6개 → 마지막 C5가 다운비트 직전에 닫힌다
 */
import { PORTAL_POOL_MS, PORTAL_SPREAD_MS } from "./portalTiming";

export type PortalNote = {
  from: number;
  to?: number;
  durMs: number;
  type: OscillatorType;
  gain: number;
  delayMs: number;
};

/** C 장5음계 상행 — 게임곡의 어느 코드(C·Am·F·G) 위에서도 불협이 없다 */
export const PENTATONIC_RISE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];

/** 8분음표 길이(ms) — BPM 120에서 250ms. 6음 × 250 = 1500ms = 파문 3박 */
const EIGHTH_MS = PORTAL_SPREAD_MS / PENTATONIC_RISE.length;

export function portalIntroSchedule(): PortalNote[] {
  const notes: PortalNote[] = [
    // ① 뜸 — G 페달. 주파수를 거의 안 올린다(기대는 아직 해소되지 않는다)
    { from: 98, to: 98, durMs: PORTAL_POOL_MS + 20, type: "sine", gain: 0.26, delayMs: 0 },
    { from: 196, to: 196, durMs: PORTAL_POOL_MS + 20, type: "triangle", gain: 0.09, delayMs: 0 },
    // ② 릴리즈 — B3 이끔음. 파문이 나가는 타격점
    { from: 246.94, durMs: 150, type: "triangle", gain: 0.2, delayMs: PORTAL_POOL_MS },
  ];
  // ③ 파문 — 상행 8분음표. 각 음에 옥타브 위 배음을 옅게 얹어 "빛"의 질감을 준다
  PENTATONIC_RISE.forEach((f, i) => {
    const at = PORTAL_POOL_MS + i * EIGHTH_MS;
    notes.push({ from: f, durMs: EIGHTH_MS - 10, type: "triangle", gain: 0.2, delayMs: at });
    notes.push({ from: f * 2, durMs: EIGHTH_MS - 70, type: "sine", gain: 0.055, delayMs: at });
  });
  return notes;
}
```

- [ ] **Step 4: 통과를 확인한다**

Run: `npm test 2>&1 | tail -6`
Expected: `fail 0`

- [ ] **Step 5: sfxPortalOpen이 이 스케줄을 재생하게 바꾼다**

`src/components/games/gameAudio.ts`에서 기존 `sfxPortalOpen`의 **주석과 본문 전체**를 아래로 교체한다.

```ts
/**
 * 포털 열림 — 이야기→게임 문턱 의식(ADR-0016)의 **여는 괄호**.
 * 매 게임 **같은 소리**여야 한다 — 반복이 "이 소리 나오면 놀이다"라는 기대를 만든다.
 *
 * ⚠️ 효과음이 아니라 **게임 BGM의 전주 1마디**다(스펙 2026-07-25 §2.4).
 *    조성·템포가 `gameMusic`(C major·BPM 120)과 같고, 마지막 음이 끝나는 자리에
 *    게임곡 첫 마디 C 화음이 들어온다. 그래서 **도착 반짝이 없다** — 있으면
 *    다운비트와 겹쳐 두 소리가 서로를 먹는다.
 *    음표 스케줄은 `portalIntro.ts`가 원본이고 테스트가 지킨다.
 */
export function sfxPortalOpen(): void {
  for (const n of portalIntroSchedule()) tone(n);
}
```

파일 상단 import에 아래를 추가한다.

```ts
import { portalIntroSchedule } from "./portalIntro";
```

⚠️ `tone()`의 시그니처는 `{ from, to?, durMs, type?, gain?, delayMs? }`라 `PortalNote`가 그대로 들어간다. 새 필드를 만들지 말 것.

- [ ] **Step 6: 타입체크 + 테스트**

Run: `npm run typecheck && npm test 2>&1 | tail -6`
Expected: typecheck 성공, `fail 0`

- [ ] **Step 7: 커밋**

```bash
git add src/components/games/portalIntro.ts src/components/games/portalIntro.test.ts src/components/games/gameAudio.ts
git commit -m "feat(game): 포털 SFX를 C major 1마디 전주로 재작곡 (도착 반짝 삭제)"
```

---

### Task 4: 챗 BGM을 뜸 안에 물러나게 한다

`FADE_STEP = 0.02` / `FADE_TICK_MS = 200`이면 데스크탑 0.30 → 0에 **3.0초**가 걸려, 게임 시작 후에도 챗 테마곡이 1.7초 더 겹친다. 게임 진입에서만 빠른 계수를 쓴다.

**Files:**
- Modify: `src/lib/bgmCore.ts`
- Modify: `src/lib/bgmCore.test.ts`
- Modify: `src/hooks/useBgm.ts`

**Interfaces:**
- Consumes: `stepToward` (기존), `BGM_BASE_VOLUME`, `BGM_BASE_VOLUME_MOBILE` (기존)
- Produces: `FADE_STEP_FAST: 0.15`, `fadeStepFor(fast: boolean): number`; `UseBgmOptions`에 `fastFade?: boolean`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`src/lib/bgmCore.test.ts` 맨 끝에 추가한다.

```ts
test("빠른 페이드는 데스크탑·모바일 모두 뜸(500ms) 안에 0에 닿는다", () => {
  const TICK_MS = 200;
  const POOL_MS = 500;
  for (const base of [BGM_BASE_VOLUME, BGM_BASE_VOLUME_MOBILE]) {
    let v = base;
    let ticks = 0;
    while (v > 0 && ticks < 50) {
      v = stepToward(v, 0, fadeStepFor(true));
      ticks++;
    }
    assert.equal(v, 0, `base ${base}가 0에 수렴하지 않았다`);
    assert.ok(ticks * TICK_MS <= POOL_MS, `base ${base}: ${ticks * TICK_MS}ms > 뜸 ${POOL_MS}ms`);
  }
});

test("느린 페이드는 기존 값 그대로 — 낭독 덕킹·일반 전환의 부드러움을 안 건드린다", () => {
  assert.equal(fadeStepFor(false), FADE_STEP);
});
```

같은 파일 import에 `fadeStepFor`, `FADE_STEP`, `stepToward`, `BGM_BASE_VOLUME_MOBILE`이 포함되도록 보강한다(이미 있으면 그대로).

- [ ] **Step 2: 실패를 확인한다**

Run: `npm test 2>&1 | grep -A4 "빠른 페이드"`
Expected: FAIL — `fadeStepFor is not a function`

- [ ] **Step 3: 구현한다**

`src/lib/bgmCore.ts`에 추가한다(`BGM_LOOP_CROSSFADE_S` 아래).

```ts
/**
 * 페이드 한 틱 이동량(느림) — 낭독 덕킹·일반 전환용. 기존 값 그대로.
 * ⚠️ 여기가 원본이다. `useBgm`은 이 값을 import해서 쓴다(상수 중복 금지).
 */
export const FADE_STEP = 0.02;

/**
 * 페이드 한 틱 이동량(빠름) — **게임 진입 전용**.
 *
 * ## 왜 필요한가
 * 느린 계수로는 데스크탑 0.30 → 0에 200ms × 15틱 = **3.0초**가 걸린다. 포털은 2.0초라
 * 게임 BGM이 시작된 뒤에도 챗 테마곡이 1초 넘게 겹쳐 울렸다(2026-07-25 계측).
 * 0.15면 데스크탑 0.30 → 0.15 → 0으로 **2틱 = 400ms**, 모바일 0.18도 2틱이라
 * 둘 다 뜸(500ms) 안에 물러난다. 겹침이 0이 된다.
 */
export const FADE_STEP_FAST = 0.15;

/** 이 전환에 쓸 페이드 계수 — 게임 진입만 빠르게 */
export function fadeStepFor(fast: boolean): number {
  return fast ? FADE_STEP_FAST : FADE_STEP;
}
```

`src/hooks/useBgm.ts`를 고친다. 기존 상수 선언을 지우고 import로 바꾼다.

```ts
// 삭제:
// /** 페이드 한 틱 이동량 */
// const FADE_STEP = 0.02;
```

import에 추가한다.

```ts
import { fadeStepFor } from "@/lib/bgmCore";
```

`UseBgmOptions`에 필드를 더한다.

```ts
  /**
   * 게임 진입처럼 **즉시 물러나야** 하는 전환. 켜지면 페이드 계수가 커져
   * 뜸(500ms) 안에 0에 닿는다 — 챗 테마곡과 게임 BGM이 겹치지 않게(스펙 §2.5).
   */
  fastFade?: boolean;
```

시그니처와 두 개의 페이드 인터벌에서 `FADE_STEP`을 `fadeStepFor(fastFade)`로 바꾼다.

```ts
export function useBgm({ active, audible, theme, ducked, muted, isMobile = false, fastFade = false }: UseBgmOptions): void {
```

```ts
        audio.volume = stepToward(audio.volume, targetRef.current, fadeStepFor(fastFade));
```

```ts
        master.gain.value = stepToward(master.gain.value, targetRef.current, fadeStepFor(fastFade));
```

⚠️ `fastFade`는 effect의 의존성 배열에 **넣지 않는다.** 이 훅은 `active`·`theme` 변경 시에만 오디오를 재생성하고 볼륨 요인은 ref로 반영하는 구조다(파일 주석 참조). 인터벌 콜백이 매 틱 최신 prop을 읽으므로 의존성 추가는 오디오를 불필요하게 재생성한다. 대신 `fastFade`를 ref에 담는다.

```ts
  const fastFadeRef = useRef(false);
  fastFadeRef.current = fastFade;
```

그리고 두 콜백에서 `fadeStepFor(fastFadeRef.current)`를 쓴다.

- [ ] **Step 4: 통과를 확인한다**

Run: `npm run typecheck && npm test 2>&1 | tail -6`
Expected: typecheck 성공, `fail 0`

- [ ] **Step 5: 커밋**

```bash
git add src/lib/bgmCore.ts src/lib/bgmCore.test.ts src/hooks/useBgm.ts
git commit -m "feat(bgm): 게임 진입 전용 빠른 페이드 — 챗곡이 뜸 안에 물러난다"
```

---

### Task 5: 게임 청크·배경 프리페치

현행 흰 플래시는 lazy 청크 로딩을 흡수하는 커튼이기도 했다. 파문에는 그런 구간이 없으므로 **탭 전에** 준비를 끝낸다. 슬롯은 카드 렌더 시점에 이미 알고 있다(`anticipateGame`).

**Files:**
- Modify: `src/components/games/registry.ts`
- Create: `src/components/games/registry.test.ts`

**Interfaces:**
- Consumes: `GAME_REGISTRY` (기존), `GameId` (기존), `GAME_FULLBG_SRC` (기존, `gameAssets.ts`)
- Produces: `prefetchGame(id: GameId): void`, `prefetchImage(src: string): void`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`src/components/games/registry.test.ts`:

```ts
import test from "node:test";
import assert from "node:assert/strict";
import { GAME_LOADERS } from "./registry.ts";
import { GAME_SLOTS } from "../../lib/gameSlots.ts";

test("모든 슬롯의 game이 프리페치 로더를 갖는다 — 누락되면 그 슬롯만 커튼 없이 로딩된다", () => {
  const ids = new Set(Object.values(GAME_SLOTS).map((s) => s.game));
  for (const id of ids) {
    assert.equal(typeof GAME_LOADERS[id], "function", `${id}에 로더가 없다`);
  }
});

test("GAME_LOADERS의 키가 GAME_SLOTS가 쓰는 게임을 전부 덮는다", () => {
  const used = new Set(Object.values(GAME_SLOTS).map((s) => s.game));
  const known = new Set(Object.keys(GAME_LOADERS));
  for (const id of used) assert.ok(known.has(id), `${id}가 레지스트리에 없다`);
});
```

✅ `registry.ts`가 `node --test`에서 그대로 import된다는 것은 **사전 확인했다**(react `lazy` 포함, `./GameStage` import는 type-only라 소거됨). 파일을 분리할 필요 없다.

- [ ] **Step 2: 실패를 확인한다**

Run: `npm test 2>&1 | grep -A6 "프리페치 로더"`
Expected: FAIL — `GAME_LOADERS` 없음, 또는 react import 실패(위 주의사항대로 대응)

- [ ] **Step 3: 구현한다**

`src/components/games/registry.ts`에서 `GAME_REGISTRY`를 로더 맵 위에 재구성한다.

```ts
/**
 * 동적 import 함수만 담은 맵 — `lazy()`로 감싸기 **전** 단계.
 *
 * ## 왜 분리했나
 * 파문(빛의 파문) 연출에는 lazy 청크 로딩을 가릴 커튼(흰 플래시)이 없다.
 * 그래서 카드가 반짝이기 시작하는 시점(`anticipateGame`)에 **미리** 청크를 받아둔다.
 * 그러려면 `lazy` 컴포넌트가 아니라 import 함수 자체를 부를 수 있어야 한다.
 */
export const GAME_LOADERS: Record<GameId, () => Promise<unknown>> = {
  sparkle: () => import("./SparkleGame"),
  dodge: () => import("./DodgeGame"),
  lure: () => import("./LureGame"),
  rhythm: () => import("./RhythmGame"),
  echo: () => import("./EchoGame"),
  catch: () => import("./CatchGame"),
  leaf: () => import("./LeafGame"),
  slide: () => import("./SlideGame"),
};

/**
 * 청크를 미리 받아둔다. 실패는 조용히 통과 — 프리페치는 가산점이고,
 * 실제 로드는 `Suspense`가, 실패는 `GameErrorBoundary`가 받는다.
 */
export function prefetchGame(id: GameId): void {
  try {
    void GAME_LOADERS[id]?.().catch(() => {});
  } catch {
    /* 프리페치는 가산점 */
  }
}

/** 배경 이미지를 브라우저 캐시에 미리 올린다. 실패는 조용히 통과 */
export function prefetchImage(src: string): void {
  if (typeof window === "undefined" || !src) return;
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
  } catch {
    /* 프리페치는 가산점 */
  }
}
```

기존 `GAME_REGISTRY`를 로더 맵 기반으로 바꾼다(문자열 리터럴 중복 제거).

```ts
export const GAME_REGISTRY: Record<GameId, ComponentType<GameComponentProps>> = {
  sparkle: lazy(() => GAME_LOADERS.sparkle().then((m) => ({ default: (m as { SparkleGame: ComponentType<GameComponentProps> }).SparkleGame }))),
  dodge: lazy(() => GAME_LOADERS.dodge().then((m) => ({ default: (m as { DodgeGame: ComponentType<GameComponentProps> }).DodgeGame }))),
  lure: lazy(() => GAME_LOADERS.lure().then((m) => ({ default: (m as { LureGame: ComponentType<GameComponentProps> }).LureGame }))),
  rhythm: lazy(() => GAME_LOADERS.rhythm().then((m) => ({ default: (m as { RhythmGame: ComponentType<GameComponentProps> }).RhythmGame }))),
  echo: lazy(() => GAME_LOADERS.echo().then((m) => ({ default: (m as { EchoGame: ComponentType<GameComponentProps> }).EchoGame }))),
  catch: lazy(() => GAME_LOADERS.catch().then((m) => ({ default: (m as { CatchGame: ComponentType<GameComponentProps> }).CatchGame }))),
  leaf: lazy(() => GAME_LOADERS.leaf().then((m) => ({ default: (m as { LeafGame: ComponentType<GameComponentProps> }).LeafGame }))),
  slide: lazy(() => GAME_LOADERS.slide().then((m) => ({ default: (m as { SlideGame: ComponentType<GameComponentProps> }).SlideGame }))),
};
```

- [ ] **Step 4: 통과를 확인한다**

Run: `npm run typecheck && npm test 2>&1 | tail -6`
Expected: typecheck 성공, `fail 0`

- [ ] **Step 5: 커밋**

```bash
git add src/components/games/registry.ts src/components/games/registry.test.ts
git commit -m "feat(game): 게임 청크·배경 프리페치 API (파문엔 가릴 커튼이 없다)"
```

---

### Task 6: StoryStudio 배선 — 프리페치 · 지연 예약 · 빠른 페이드

**Files:**
- Modify: `src/pages/StoryStudio.tsx` (`useBgm` 호출부 ~681, `ChoiceCards` 블록 ~2572-2648)

**Interfaces:**
- Consumes: `prefetchGame`, `prefetchImage` (Task 5), `armGameMusicDelay` (Task 2), `PORTAL_MS` (Task 1), `GAME_FULLBG_SRC` (기존), `gameSlotFor`/`resolveGameSlot` (기존)

- [ ] **Step 1: import를 추가한다**

```ts
import { prefetchGame, prefetchImage } from "@/components/games/registry";
import { armGameMusicDelay } from "@/components/games/gameMusic";
import { PORTAL_MS } from "@/components/games/portalTiming";
import { GAME_FULLBG_SRC } from "@/components/games/gameAssets";
```

- [ ] **Step 2: 챗 BGM에 빠른 페이드를 배선한다**

`useBgm({...})` 호출에 한 줄 더한다.

```ts
    // 게임 진입은 뜸(500ms) 안에 물러나야 게임 BGM과 안 겹친다(스펙 §2.5)
    fastFade: gameSlot !== null,
```

- [ ] **Step 3: 기대예고 시점 프리페치 effect를 추가한다**

`useBgm` 블록 아래에 넣는다.

```ts
  /**
   * [파문] 카드가 반짝이기 시작하면(= 이 턴에 게임이 뜬다) 청크·배경을 미리 받는다.
   * 현행 흰 플래시는 로딩을 가리는 커튼이기도 했는데 파문엔 그 구간이 없다.
   * 슬롯은 탭 **전에** 이미 알 수 있다(`gameSlotFor`) — 그래서 여기서 준비가 끝난다.
   */
  useEffect(() => {
    if (!isSproutLevel || !isCompanionChatEnabled()) return;
    const slot = gameSlotFor(storyTheme, variationSeed, currentQuestion);
    if (!slot) return;
    prefetchGame(slot.game);
    const resolved = resolveGameSlot(slot, null);
    const bgKey =
      resolved.sparkleArt?.bg ?? resolved.rhythmArt?.bg ?? resolved.echoArt?.bg ??
      resolved.catchArt?.bg ?? resolved.leafArt?.bg;
    if (bgKey) prefetchImage(GAME_FULLBG_SRC[bgKey]);
  }, [isSproutLevel, storyTheme, variationSeed, currentQuestion]);
```

⚠️ `resolveGameSlot(slot, null)`은 카드 인덱스 없이 기본 변형을 푼다. 배경은 카드 A/B에 따라 갈리지 않으므로(변형은 `variantParams` 쪽) 프리페치 목적엔 충분하다. 카드 선택 전이라 인덱스를 알 수도 없다.

- [ ] **Step 4: 게임 BGM 지연을 선택 핸들러에서 예약한다**

`onSelect` 안, `setGameSlot(resolveGameSlot(slot, cardIdx));` **바로 위**에 넣는다.

```ts
                              // [파문] 게임 BGM을 포털 1마디 뒤로 미룬다 — 전주와 겹치지 않게.
                              //  ⚠️ 여기(이벤트 핸들러)에서 걸어야 한다. GameStage의 effect는 늦다 —
                              //     React는 자식 mount effect를 부모보다 먼저 실행하므로
                              //     게임의 startGameMusic()이 이미 돌아버린다.
                              //  reduced-motion은 포털이 450ms 하드컷이라 전주도 지연도 쓰지 않는다.
                              const prefersReduced =
                                typeof window !== "undefined" &&
                                window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
                              armGameMusicDelay(prefersReduced ? 0 : PORTAL_MS);
```

- [ ] **Step 5: 타입체크 + 테스트**

Run: `npm run typecheck && npm test 2>&1 | tail -6`
Expected: typecheck 성공, `fail 0`

- [ ] **Step 6: 커밋**

```bash
git add src/pages/StoryStudio.tsx
git commit -m "feat(studio): 파문 배선 — 프리페치·BGM 지연 예약·빠른 페이드"
```

---

### Task 7: GameStage — 다이브를 파문 3층으로 교체

시각 연출 본체. 모션은 유닛테스트로 못 재므로 **정적 소스 가드**로 삭제 대상이 실제로 사라졌는지 고정하고, 나머지는 브라우저 육안 검증(Task 8)에 맡긴다.

**Files:**
- Modify: `src/components/games/GameStage.tsx`
- Create: `src/components/games/gameStageSource.test.ts`

**Interfaces:**
- Consumes: `PORTAL_MS`, `PORTAL_REDUCED_MS`, `PORTAL_POOL_MS`, `poolFraction`, `RIPPLE_RADII` (Task 1)

- [ ] **Step 1: 실패하는 소스 가드 테스트를 쓴다**

`src/components/games/gameStageSource.test.ts`:

```ts
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SRC = readFileSync(new URL("./GameStage.tsx", import.meta.url), "utf8");

test("현행 다이브 잔재가 남아 있지 않다 — 카드 확대가 화질 붕괴의 원인이었다", () => {
  for (const gone of ["portalDiveGeom", "portal-card", "portal-flash", "portal-spark", "PORTAL_SPARKS"]) {
    assert.ok(!SRC.includes(gone), `${gone}이(가) 아직 남아 있다`);
  }
});

test("파문 3층이 모두 렌더된다", () => {
  for (const layer of ["ripple-glow", "ripple-light", "ripple-world"]) {
    assert.ok(SRC.includes(layer), `${layer} 층이 없다`);
  }
});

test("포털 상수를 파일 안에서 다시 선언하지 않는다 — portalTiming.ts가 원본", () => {
  assert.ok(!/const\s+PORTAL_MS\s*=/.test(SRC), "PORTAL_MS를 재선언했다");
  assert.ok(!/const\s+PORTAL_REDUCED_MS\s*=/.test(SRC), "PORTAL_REDUCED_MS를 재선언했다");
  assert.ok(SRC.includes('from "./portalTiming"'), "portalTiming을 import하지 않는다");
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `npm test 2>&1 | grep -A4 "다이브 잔재"`
Expected: FAIL — `portalDiveGeom이(가) 아직 남아 있다`

- [ ] **Step 3: 다이브 일체를 지운다**

`GameStage.tsx`에서 아래를 **전부 삭제**한다.

- `PORTAL_SPARKS` 상수 선언 블록(주석 포함)
- `portalDiveGeom()` 함수 전체(주석 포함)
- `{phase === "portal" && portalCard && !reduced && (() => { ... })()}` — 카드 다이브 `m.img` 블록 전체
- `{phase === "portal" && !reduced && PORTAL_SPARKS.map(...)}` — 스파크 블록 전체
- `{phase === "portal" && !reduced && (<m.div data-fx="portal-flash" ... />)}` — 플래시 블록 전체
- 기존 `data-fx="portal"` 배경막 `m.div` 블록 전체

파일 상단 주석의 `## Phase 2·다이브 — 카드가 세계로 변한다 (portalCard)` 섹션을 아래로 교체한다.

```
 * ## 빛의 파문 — 카드에서 세계가 피어난다 (2026-07-25 재설계)
 * 아이가 탭한 카드 자리를 원점으로 **세 층의 원형 클립이 함께 커진다**:
 * 세계(라이브 게임) < 밝은 빛 띠 < 옅은 번짐. 세 반지름의 차가 곧 띠의 두께라
 * 확산 내내 두께가 유지되고, 밝은 띠는 세계와 번짐 사이의 **고리로만** 보인다.
 * 화면이 하얘지는 순간이 한 번도 없다 — 두 화풍(카드=플랫 스티커 / 게임 배경=페인팅)이
 * 맞닿는 경계는 언제나 띠 아래에 있고, 띠가 그 자리를 태우며 지나간다.
 * 카드는 **확대하지 않는다**(현행 다이브는 768px 카드를 데스크탑에서 2227px로 늘려
 * 2.9배 업스케일이었다). 뜸(1박) 동안 카드 자리에서 빛을 머금고 숨을 들이켠 뒤 파문이 나간다.
 * 드러나는 것은 정지 이미지가 아니라 **이미 마운트되어 돌아가는 게임 캔버스**라
 * 풀배경이 없는 게임(dodge의 패럴랙스 밴드)에도 그대로 적용된다.
 * 로딩을 가릴 커튼이 없으므로 프리페치는 StoryStudio가 탭 전에 끝낸다.
```

- [ ] **Step 4: 파문 3층과 뜸을 넣는다**

import를 보강한다.

```ts
import type { CSSProperties } from "react";
import { PORTAL_MS, PORTAL_REDUCED_MS, PORTAL_POOL_MS, poolFraction, RIPPLE_RADII } from "./portalTiming";
```

⚠️ `CSSProperties`는 **타입 import로 따로 가져온다.** `GameStage.tsx`는 react를 named import(`{ Suspense, useCallback, … }`)로만 쓰고 있어 `React.` 네임스페이스가 없다 — `React.CSSProperties`라고 쓰면 타입체크에 걸린다.

`Suspense` 블록 **바로 아래**에 넣는다(삭제한 블록들 자리).

```tsx
        {/* ── [빛의 파문] 세 층이 카드 자리에서 함께 커진다. 반지름 차 = 띠 두께.
             reduced-motion은 이 층들을 쓰지 않고 아래 하드컷 배경막만 쓴다. ── */}
        {phase === "portal" && !reduced && (() => {
          const o = portalOrigin(portalCard?.from);
          const at = `${o.x}% ${o.y}%`;
          const pool = poolFraction();
          const ease: [number, number, number, number] = [0.42, 0.04, 0.26, 1];
          const layer = (
            name: string,
            [r0, r1]: [number, number],
            z: string,
            style: CSSProperties,
          ) => (
            <m.div
              key={name}
              data-fx={name}
              aria-hidden
              className={`absolute inset-0 ${z}`}
              style={style}
              initial={{ clipPath: `circle(${r0}% at ${at})` }}
              animate={{ clipPath: [`circle(${r0}% at ${at})`, `circle(${r0}% at ${at})`, `circle(${r1}% at ${at})`] }}
              transition={{ duration: PORTAL_MS / 1000, times: [0, pool, 1], ease }}
            />
          );
          return (
            <>
              {layer("ripple-glow", RIPPLE_RADII.glow, "z-40", {
                background: `radial-gradient(circle at ${at}, hsl(var(--paper)) 0%, hsl(var(--peach) / 0.5) 100%)`,
                opacity: 0.42,
              })}
              {layer("ripple-light", RIPPLE_RADII.light, "z-[45]", {
                background: `radial-gradient(circle at ${at}, #fff 0%, hsl(var(--paper)) 60%, hsl(var(--peach) / 0.6) 100%)`,
              })}
              {/* 세계 층은 배경을 그리지 않는다 — 아래 마운트된 라이브 게임이 그대로 비친다 */}
              {layer("ripple-world", RIPPLE_RADII.world, "z-[46]", { background: "transparent" })}
            </>
          );
        })()}
```

⚠️ `ripple-world`가 `transparent`인데도 필요한 이유: 그 위 두 층이 **더 큰 반지름**으로 덮고 있으므로, 세계 층이 더 작은 반지름으로 그 위에 얹혀 **가운데를 도로 뚫어** 게임을 드러낸다. z-index가 world > light > glow여야 한다.

뜸 동안 카드가 빛을 머금는 연출을 넣는다(카드 그림이 있을 때만).

```tsx
        {/* ── [뜸] 탭한 카드 자리에서 빛이 고이고 숨을 들이켠다. **확대하지 않는다** —
             원래 크기를 살짝 넘겼다 다시 움츠러드는 예비동작만. ── */}
        {phase === "portal" && !reduced && portalCard?.from && (
          <m.img
            data-fx="portal-pool"
            src={portalCard.src}
            alt=""
            aria-hidden
            draggable={false}
            className="absolute z-[47] rounded-xl object-cover"
            style={{
              left: portalCard.from.x,
              top: portalCard.from.y,
              width: portalCard.from.w,
              height: portalCard.from.h,
              transformOrigin: "center center",
            }}
            initial={{ scale: 1, opacity: 1, boxShadow: "0 4px 14px hsl(var(--ink) / 0.28)" }}
            animate={{
              scale: [1, 1.05, 0.97, 0.97],
              opacity: [1, 1, 1, 0],
              boxShadow: [
                "0 4px 14px hsl(var(--ink) / 0.28)",
                "0 0 22px 8px hsl(var(--paper))",
                "0 0 34px 14px hsl(var(--paper))",
                "0 0 34px 14px hsl(var(--paper) / 0)",
              ],
            }}
            transition={{
              duration: PORTAL_MS / 1000,
              times: [0, poolFraction() * 0.7, poolFraction(), poolFraction() + 0.28],
              ease: "easeOut",
            }}
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
          />
        )}
```

reduced-motion 전용 하드컷 배경막을 넣는다.

```tsx
        {/* ── reduced-motion — 연출 없이 게임을 가리다 phase 전환에 즉시 걷힌다 ── */}
        {phase === "portal" && reduced && (
          <div
            data-fx="portal-reduced"
            aria-hidden
            className="absolute inset-0 z-40"
            style={{ background: "hsl(var(--paper))" }}
          />
        )}
```

파일에 원점 계산 헬퍼를 더한다(`portalDiveGeom`을 지운 자리).

```ts
/**
 * 파문의 원점(뷰포트 % — clip-path circle()의 `at`에 그대로 들어간다).
 * 탭한 카드 중심이 원점이다. 좌표가 없으면(폴백 카드·데모) 화면 중앙보다 살짝 아래 —
 * 카드가 원래 있던 자리에 가깝다.
 */
function portalOrigin(from?: { x: number; y: number; w: number; h: number }): { x: number; y: number } {
  if (!from || from.w <= 0 || typeof window === "undefined") return { x: 50, y: 68 };
  return {
    x: Math.round(((from.x + from.w / 2) / window.innerWidth) * 100),
    y: Math.round(((from.y + from.h / 2) / window.innerHeight) * 100),
  };
}
```

- [ ] **Step 5: 타입체크 + 테스트**

Run: `npm run typecheck && npm test 2>&1 | tail -6`
Expected: typecheck 성공, `fail 0` (소스 가드 3개 pass)

- [ ] **Step 6: 커밋**

```bash
git add src/components/games/GameStage.tsx src/components/games/gameStageSource.test.ts
git commit -m "feat(game): 다이브 → 빛의 파문 3층 + 뜸 (카드 확대 폐기)"
```

---

### Task 8: 브라우저 실측 검증

유닛테스트가 못 재는 것들 — 업스케일 0(S1), 뜸 존재(S2), 도착 정렬(S4), 겹침 0(S5), reduced-motion(S6).

**Files:** 없음(검증만). 문제가 나오면 해당 Task로 돌아간다.

- [ ] **Step 1: 개발 서버를 띄운다**

```bash
npm run dev
```

⚠️ "안 열림"이면 좀비 서버부터 확인한다(DEV-LESSONS L2): `lsof -i:8080`. 8081로 떴으면 8080에 좀비가 있는 것.

- [ ] **Step 2: S1 — 업스케일 0을 실측한다**

데스크탑 뷰포트(1920×1080)로 Q5까지 진행해 게임 슬롯이 있는 조합(예: 테마 `magic`)에서 카드를 탭한다. 포털 중에 DevTools 콘솔에서 실행한다.

```js
const el = document.querySelector('[data-fx="portal-pool"]');
const r = el.getBoundingClientRect();
console.log({ 표시: [Math.round(r.width), Math.round(r.height)], 원본: [el.naturalWidth, el.naturalHeight],
  배율: +(r.width / el.naturalWidth).toFixed(2) });
```

Expected: **배율 ≤ 1.0**. (현행 다이브는 데스크탑에서 약 2.9였다.)

- [ ] **Step 3: S2 — 뜸이 존재하는지 본다**

같은 전환을 다시 보며, 탭 직후 **즉시 확산이 시작되지 않고** 카드가 먼저 빛을 머금었다가 살짝 움츠러든 뒤 파문이 나가는지 확인한다.

- [ ] **Step 4: S4 — 도착과 게임곡 첫 박이 한 몸인지 듣는다**

헤드폰으로 듣는다. 파문이 화면 끝에 닿는 순간에 게임 BGM의 첫 C 화음이 들어와야 한다. 별도의 도착 반짝이 들리면 Task 3이 덜 적용된 것이다.

- [ ] **Step 5: S5 — 겹침 0을 실측한다**

탭 직전에 콘솔에서 실행해 챗 BGM이 0에 닿는 시각을 잰다.

```js
window.__t0 = performance.now();
const iv = setInterval(() => {
  const a = document.querySelector('audio');
  const v = a ? a.volume : null;
  if (v === 0 || v === null) { console.log('챗 BGM 0 도달:', Math.round(performance.now() - window.__t0), 'ms'); clearInterval(iv); }
}, 50);
```

Expected: **≤ 500ms**(뜸 안). WebAudio 경로라 `<audio>`가 없으면 이 프로브 대신 귀로 판단한다 — 파문이 퍼지는 동안 챗 테마곡이 들리면 실패다.

⚠️ 이 가드가 **현행 코드에서는 실패해야** 의미가 있다. 확신이 안 서면 `git stash`로 Task 4를 잠시 되돌려 3.0초가 나오는 것을 먼저 확인하고 되돌린다(통과만 하는 가드 금지 — DEV-LESSONS C4).

- [ ] **Step 6: S6 — reduced-motion을 확인한다**

DevTools → Rendering → `Emulate CSS prefers-reduced-motion: reduce`로 켜고 같은 전환을 본다.

Expected: 파문 없이 450ms 뒤 하드컷으로 게임이 뜨고, 게임 BGM이 **즉시** 시작되며(지연 없음) 전주가 들리지 않는다.

- [ ] **Step 7: 모바일 폭에서 반복한다**

DevTools 디바이스 툴바로 390×844에서 Step 2·3을 반복한다. 파문 원점이 카드 자리에 맞는지(화면 중앙이 아니라) 확인한다.

- [ ] **Step 8: 결과를 기록하고 커밋한다**

검증 결과(측정값 포함)를 PR 본문에 적는다. 코드 변경이 없으면 커밋할 것은 없다.

---

### Task 9: 스펙 정정 + 백로그 등록

**Files:**
- Modify: `docs/superpowers/specs/2026-07-25-q5-game-portal-ripple-design.md`
- Modify: `docs/BACKLOG.md`
- Modify: `docs/decisions/0016-game-shell-silent-portal-ritual.md`

- [ ] **Step 1: 스펙의 드리프트를 고친다**

스펙 §4 표와 §2.5의 "7개 게임"을 **8종(`GAME_REGISTRY`) / `startGameMusic()` 호출부 9곳**으로 고치고, 그래도 게임 파일은 무수정임을 명시한다.

- [ ] **Step 2: ADR-0016을 개정한다**

`docs/decisions/0016-game-shell-silent-portal-ritual.md`에 개정 절을 덧붙인다. 폐기된 전제를 분명히 적는다.

```markdown
## 개정 (2026-07-25) — 다이브 폐기, 빛의 파문으로

이 ADR이 이음매 은폐 근거로 든 **"①팔레트 정합(카드=게임=같은 슬롯 세계)"은 실물에서 성립하지 않는다.**
`magic.0` 슬롯 실측: 카드는 굵은 외곽선·한낮의 플랫 스티커, 게임 배경은 외곽선 없는 밤의 색연필 페인팅.
`magic-forest`·`autumn-hill`·`meadow-day` 3종 확인 결과 계열 전체의 성질이다.

또한 다이브(카드 cover 확대)는 768px 카드를 데스크탑에서 약 2227px로 렌더해 **2.9배 업스케일**이었다.

대체 설계는 `docs/superpowers/specs/2026-07-25-q5-game-portal-ripple-design.md`.
문턱 의식이라는 원칙(매번 같은 문법·말은 챗이 행동은 게임이·자동 복귀)은 그대로 유지한다.
```

- [ ] **Step 3: 백로그에 화풍 격차를 올린다**

`docs/BACKLOG.md`에 항목을 추가한다.

```markdown
- 카드↔게임 배경 화풍 격차 — 카드=플랫 스티커 / 게임 배경 13종=색연필 페인팅.
  파문(PR 미정)은 빛 띠로 경계를 덮을 뿐 해소하지 않는다. 근본 해결 = 게임 배경 13종을
  카드 계열로 재생성. 근거·계측은 2026-07-25 스펙 §1.2.
```

- [ ] **Step 4: docs-lint + 커밋**

```bash
npm run docs-lint
git add docs/
git commit -m "docs: 파문 구현 반영 — ADR-0016 개정, 스펙 드리프트 정정, 화풍 격차 백로그"
```

- [ ] **Step 5: push + PR**

```bash
git push -u origin feat/q5-portal-ripple
gh pr create --base main --head feat/q5-portal-ripple --title "feat(game): Q5 게임 진입을 빛의 파문으로"
```

PR 본문에 Task 8의 **측정값**을 넣는다. "될 것" 금지 — 숫자를 적는다.

---

## 자기검토 결과

**스펙 커버리지**: §2.1 소환 은유 → Task 7 / §2.2 파문 3층 → Task 7 / §2.3 길이 2000ms → Task 1 / §2.4 전주 → Task 3 / §2.5 믹스 3건 → Task 2·4·6 / §2.6 프리페치 → Task 5·6 / §2.7 reduced-motion → Task 6·7 / §3 삭제 → Task 7 / §5 안 고치는 것 → Task 9 / §6 검증 S1~S6 → Task 8. **누락 없음.**

**정정 사항 2건**(스펙과 다르게 갈 부분, 위 Global Constraints에 반영):
1. 스펙 §4는 "게임 7종 무변경"이라 하지만 실측은 8종·호출부 9곳. 무변경이라는 결론은 같다.
2. 스펙 §2.5는 지연 예약 주체를 GameStage로 적었으나 **React 자식 effect 선행 문제로 불가** → StoryStudio의 이벤트 핸들러로 옮긴다.

**타입 일관성**: `PORTAL_MS`·`PORTAL_POOL_MS`·`poolFraction()`·`RIPPLE_RADII`(Task 1) → Task 7 소비 / `armGameMusicDelay`·`takeStartDelay`(Task 2) → Task 6 소비 / `portalIntroSchedule`·`PortalNote`(Task 3) → Task 3 내부 소비 / `fadeStepFor`(Task 4) → Task 4 내부 + Task 6 `fastFade` prop / `prefetchGame`·`prefetchImage`·`GAME_LOADERS`(Task 5) → Task 6 소비. **이름 불일치 없음.**
