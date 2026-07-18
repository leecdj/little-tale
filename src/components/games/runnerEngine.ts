/**
 * [게임 프로토타입] 원탭 러너 — 순수 게임 로직
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md §3
 *
 * 설계 원칙 3개 (리서치 §1):
 *   ① 주인공 행동과 일치 · ② 탭만 · ③ 실패 없음(Game Over·점수·타이머 없음)
 *
 * ## 점프 물리 — Celeste 실측 파라미터를 이식
 * 초안은 대칭 포물선이라 "떴다 수직으로 떨어진다"는 느낌이었다. 실제 플랫포머는 비대칭이다:
 *   - 하강 중력 > 상승 중력 (floaty 제거의 단일 최대 레버)
 *   - **apex hang**: |수직속도| < 임계면 중력 ½ — Celeste `HalfGravThreshold = 40`
 *   - **coyote time** 0.1s (`JumpGraceTime`), **jump buffer** 0.1s
 *   근거: https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs
 *        https://maddythorson.medium.com/celeste-forgiveness-31e4a40399f1
 *
 * ## 레벨 리듬 — 균일 간격을 청크 패턴으로
 * 균일 간격이 지루한 이유는 **학습할 패턴이 없어서**다. 청크 라이브러리에서 난이도 밴드로
 * 추첨하고, 같은 청크 연속을 막고, **충돌 직후엔 쉬운 청크를 보장**한다(재시도가 이길 만하게).
 *   근거: https://valdemird.com/blog/game-feel-on-the-web/
 * 별은 실제 점프 궤적을 적분한 **아치**로 깐다 — "여기서 뛰어"를 말없이 가르친다.
 *   근거: https://ontimeworkeres.com/collecting-coins-in-endless-runner-games-a-guide/
 *
 * ## 임팩트
 * **hit stop**(33~100ms 프리즈)이 "부딪혔다" 감각의 본체다 — 흔들림보다 이게 먼저.
 * 화면 흔들림은 **trauma² 곡선**(선형 아님)이라야 큰 타격만 크게 흔들린다.
 *   근거: https://critpoints.net/2017/05/17/hitstophitfreezehitlaghitpausehitshit/
 *        Squirrel Eiserloh, GDC 2016 "Juicing Your Cameras With Math"
 *
 * React 의존 0 — 프레임 루프는 RunnerGame이 rAF로 돌리고 여기는 순수 함수만 둔다.
 */

/** 진행도 %/초 — 기본 전진 속도. 구간 배속과 곱해진다 */
const BASE_RATE = 3.0;

/** 점프 초기 상승 속도 (화면% / 초) */
const JUMP_V0 = 221;
/** 상승 중력 (화면% / 초²) */
const GRAVITY_UP = 790;
/** 하강 중력 — 상승보다 크다. floaty 제거의 핵심 */
const GRAVITY_DOWN = 1100;
/** |수직속도|가 이보다 작으면 중력 ½ (apex hang) — Celeste HalfGravThreshold 이식 */
const HANG_THRESHOLD = 45;
/** apex 중력 배수 */
const HANG_FACTOR = 0.5;

/** 지면을 떠난 뒤에도 이 시간 안엔 점프가 먹는다 (Celeste JumpGraceTime = 0.1s) */
export const COYOTE_MS = 100;
/** 착지 전 이 시간 안의 입력은 저장했다 접지 순간 발사 */
export const JUMP_BUFFER_MS = 100;

/** 충돌 1회당 잃는 진행도(%) */
export const HIT_PENALTY = 8;
/** 이 횟수만큼 부딪히면 쉬운 청크만 나온다 — 4세 안전판 */
export const RELIEF_AFTER_HITS = 3;
/** 충돌 프리즈(ms) — 눈이 충돌을 등록할 시간. 아동용이라 격투게임(150~217ms)보다 짧게 */
export const HIT_STOP_MS = 70;
/** 충돌 시 더해지는 trauma */
const HIT_TRAUMA = 0.62;
/** trauma 감쇠 계수 */
const TRAUMA_DECAY = 2.6;

/** 장애물을 넘었다고 인정하는 최소 높이(화면%) */
const CLEAR_HEIGHT = 9;
/** 별에 닿는 판정 반경(화면%) */
const STAR_REACH = 9;

/**
 * 갈림길 — 아이의 선택이 게임 안으로 들어오는 지점.
 * 기존 러너에서 아이는 "조작자"였지 "저자"가 아니었다(선택이 게임에 없었다).
 * 탭하면 윗길, 가만히 있으면 아랫길 — 조작 학습 비용 0으로 선택을 만든다.
 */
export const FORK_POS = 82;
/** 윗길 지면 높이(화면%) — 점프 최고점(약 31%)보다 충분히 낮아 닿을 수 있어야 한다 */
export const UPPER_LANE_Y = 17;
/** 갈림길 통과 시 이 높이 이상이면 윗길로 판정 */
const FORK_CHOOSE_HEIGHT = 11;

export type ObstacleKind = "rock" | "puddle" | "rockTall";
export type Obstacle = { pos: number; kind: ObstacleKind };
/** 수집 별 — h는 지면 위 높이(화면%) */
export type Star = { pos: number; h: number };

export type RunnerState = {
  progress: number;
  hits: number;
  /** 지면 위 높이(화면%) */
  y: number;
  /** 수직 속도(화면%/초) */
  vy: number;
  /** 접지 여부 */
  grounded: boolean;
  /** 지면을 떠난 뒤 경과(ms) — coyote 판정 */
  airTimeMs: number;
  /** 버퍼된 점프 입력의 남은 유효시간(ms) */
  bufferedJumpMs: number;
  obstacles: Obstacle[];
  stars: Star[];
  starsCollected: number;
  /** 다음 청크를 놓을 위치 */
  nextChunkPos: number;
  /** 직전에 쓴 청크 id — 연속 방지 */
  lastChunkId: string | null;
  /** 다음 청크는 쉬운 것을 보장 (충돌 직후) */
  forceEasyNext: boolean;
  cleared: boolean;
  elapsedMs: number;
  /** 남은 hit stop(ms) — 이 동안 월드가 멈춘다 */
  freezeMs: number;
  /** 0~1. 화면 흔들림 강도는 trauma² */
  trauma: number;
  justHit: boolean;
  justLanded: boolean;
  justCollected: number;
  /** 갈림길에서 아이가 고른 선택 id. null이면 아직 안 고름 */
  chosenId: string | null;
  /** 현재 발이 닿는 지면 높이(화면%) — 윗길을 고르면 UPPER_LANE_Y로 올라간다 */
  groundY: number;
  /** 이번 tick에 갈림길을 통과했는지 — 연출 트리거 */
  justChose: boolean;
};

/** 갈림길 선택지 — 챗의 선택지 두 장을 그대로 받는다 */
export type ForkChoices = { upper: { id: string; label: string }; lower: { id: string; label: string } };

/** 난이도 곡선 — 구간별 전진 배속 */
export function speedFor(progress: number): number {
  if (progress < 25) return 1.0;
  if (progress < 70) return 1.25;
  return 1.5;
}

/** 점프 1회가 커버하는 체공 시간(초) — 별 아치 길이 계산에 쓴다 */
export function jumpAirtimeSec(): number {
  const tUp = JUMP_V0 / GRAVITY_UP;
  const peak = (JUMP_V0 * JUMP_V0) / (2 * GRAVITY_UP);
  const tDown = Math.sqrt((2 * peak) / GRAVITY_DOWN);
  return tUp + tDown;
}

/** 점프 최고 높이(화면%) */
export function jumpPeak(): number {
  return (JUMP_V0 * JUMP_V0) / (2 * GRAVITY_UP);
}

// ─────────────────────────────────────────────────────────────
// 청크 라이브러리 — 균일 간격 대신 "학습 가능한 패턴"
// difficulty: 0=휴식 1=쉬움 2=보통 3=어려움
// items: 청크 시작점 기준 상대 위치
// length: 이 청크가 차지하는 진행도 폭
// ─────────────────────────────────────────────────────────────
type Chunk = {
  id: string;
  difficulty: number;
  length: number;
  items: Array<{ dx: number; kind: ObstacleKind }>;
  /** 아치를 깔 장애물 인덱스들 (해당 장애물 앞에서 점프하도록 유도) */
  arcsAt: number[];
};

// ⚠️ length가 서로 다르게 유지되어야 한다. 같은 난이도 청크의 length가 같으면
//    무엇을 뽑아도 간격이 동일해져 "학습할 패턴"이 사라진다(2026-07-18 테스트가 잡음).
export const CHUNKS: Chunk[] = [
  { id: "breather", difficulty: 0, length: 9, items: [], arcsAt: [] },
  { id: "single-rock", difficulty: 1, length: 12, items: [{ dx: 0, kind: "rock" }], arcsAt: [0] },
  { id: "single-puddle", difficulty: 1, length: 18, items: [{ dx: 0, kind: "puddle" }], arcsAt: [0] },
  { id: "pair-wide", difficulty: 2, length: 20, items: [{ dx: 0, kind: "rock" }, { dx: 10, kind: "puddle" }], arcsAt: [0, 1] },
  { id: "tall-solo", difficulty: 2, length: 15, items: [{ dx: 0, kind: "rockTall" }], arcsAt: [0] },
  { id: "pair-tight", difficulty: 3, length: 17, items: [{ dx: 0, kind: "rock" }, { dx: 6.5, kind: "rock" }], arcsAt: [0] },
  { id: "trio", difficulty: 3, length: 26, items: [{ dx: 0, kind: "puddle" }, { dx: 8, kind: "rock" }, { dx: 16, kind: "rockTall" }], arcsAt: [0, 2] },
];

/**
 * 진행도에 따라 열리는 난이도 상한 — 지수적으로 조여지되 수렴한다.
 * 밴드는 **장애물 구간**(12 ~ FORK_POS-16 = 66) 기준으로 나눈다.
 * 갈림길 도입으로 구간이 94 → 66으로 짧아졌는데 밴드가 옛 기준이면
 * 쉬운 청크만 나와 간격이 균일해진다(= 학습할 패턴이 사라진다).
 */
function difficultyCap(progress: number): number {
  if (progress < 22) return 1;
  if (progress < 40) return 2;
  return 3;
}

/**
 * 난이도 밴드 안에서 추첨하되 직전 청크는 제외한다(연속 방지 쿨다운).
 * `lastId`를 인자로 받는 이유: 한 tick에서 여러 청크를 스폰할 때 state의 값은 낡아 있다.
 */
export function pickChunk(
  opts: { atPos: number; hits: number; forceEasy: boolean; lastId: string | null },
  rand: () => number,
): Chunk {
  const cap = opts.forceEasy || opts.hits >= RELIEF_AFTER_HITS ? 1 : difficultyCap(opts.atPos);
  const pool = CHUNKS.filter((c) => c.difficulty <= cap && c.id !== opts.lastId);
  const usable = pool.length ? pool : CHUNKS.filter((c) => c.difficulty <= cap);
  return usable[Math.min(usable.length - 1, Math.floor(rand() * usable.length))];
}

/**
 * 별 아치 — 실제 점프 궤적을 적분해 그 위에 별을 얹는다.
 * 물리와 리워드가 자동으로 정합되므로 "별을 따라가면 장애물을 넘는다"가 성립한다.
 */
function starArc(takeoffPos: number, rate: number): Star[] {
  const air = jumpAirtimeSec();
  const span = rate * air;
  const out: Star[] = [];
  const n = 5;
  for (let i = 1; i <= n; i++) {
    const f = i / (n + 1);
    const t = f * air;
    // 상승/하강 중력이 다르므로 구간을 나눠 적분
    const tUp = JUMP_V0 / GRAVITY_UP;
    const h =
      t <= tUp
        ? JUMP_V0 * t - 0.5 * GRAVITY_UP * t * t
        : jumpPeak() - 0.5 * GRAVITY_DOWN * (t - tUp) * (t - tUp);
    out.push({ pos: takeoffPos + f * span, h: Math.max(4, h) });
  }
  return out;
}

export function createRunnerState(): RunnerState {
  return {
    progress: 0,
    hits: 0,
    y: 0,
    vy: 0,
    grounded: true,
    airTimeMs: 0,
    bufferedJumpMs: 0,
    obstacles: [],
    stars: [],
    starsCollected: 0,
    nextChunkPos: 12,
    lastChunkId: null,
    forceEasyNext: false,
    cleared: false,
    elapsedMs: 0,
    freezeMs: 0,
    trauma: 0,
    justHit: false,
    justLanded: false,
    justCollected: 0,
    chosenId: null,
    groundY: 0,
    justChose: false,
  };
}

/**
 * 탭 = 점프. 접지 중이거나 coyote 창 안이면 즉시 발사, 아니면 버퍼에 저장.
 * @returns [다음 상태, 이번에 실제로 점프했는지]
 */
export function jump(state: RunnerState): [RunnerState, boolean] {
  if (state.cleared) return [state, false];
  const canJump = state.grounded || state.airTimeMs <= COYOTE_MS;
  if (canJump && state.vy <= 0) {
    return [{ ...state, y: Math.max(state.y, state.groundY + 0.1), vy: JUMP_V0, grounded: false, airTimeMs: 0, bufferedJumpMs: 0 }, true];
  }
  return [{ ...state, bufferedJumpMs: JUMP_BUFFER_MS }, false];
}

export function tick(
  state: RunnerState,
  dtMs: number,
  rand: () => number = Math.random,
  forkChoices: ForkChoices | null = null,
): RunnerState {
  const decayTrauma = (t: number) => Math.max(0, t - t * t * TRAUMA_DECAY * (dtMs / 1000) - 0.15 * (dtMs / 1000));

  if (state.cleared) {
    return { ...state, justHit: false, justLanded: false, justCollected: 0, justChose: false, trauma: decayTrauma(state.trauma) };
  }

  // hit stop — 월드가 멈춘다. 흔들림과 시간만 흐른다.
  if (state.freezeMs > 0) {
    return {
      ...state,
      freezeMs: Math.max(0, state.freezeMs - dtMs),
      elapsedMs: state.elapsedMs + dtMs,
      trauma: decayTrauma(state.trauma),
      justHit: false,
      justLanded: false,
      justCollected: 0,
      justChose: false,
    };
  }

  const dt = dtMs / 1000;
  const prevProgress = state.progress;
  const rate = BASE_RATE * speedFor(prevProgress);
  let progress = prevProgress + rate * dt;

  // ── 수직 물리 (비대칭 중력 + apex hang)
  let { y, vy, grounded, airTimeMs, bufferedJumpMs, groundY } = state;
  let justLanded = false;
  if (!grounded) {
    const base = vy > 0 ? GRAVITY_UP : GRAVITY_DOWN;
    const g = Math.abs(vy) < HANG_THRESHOLD ? base * HANG_FACTOR : base;
    vy -= g * dt;
    y += vy * dt;
    airTimeMs += dtMs;
    // 착지 기준은 0이 아니라 현재 지면(groundY) — 윗길을 고르면 발판이 올라간다
    if (y <= groundY) {
      y = groundY;
      vy = 0;
      grounded = true;
      airTimeMs = 0;
      justLanded = true;
    }
  }
  bufferedJumpMs = Math.max(0, bufferedJumpMs - dtMs);
  // 버퍼된 입력을 접지 순간 발사
  if (grounded && bufferedJumpMs > 0) {
    y = groundY + 0.1;
    vy = JUMP_V0;
    grounded = false;
    airTimeMs = 0;
    bufferedJumpMs = 0;
  }

  /** 진행도 p를 지나는 순간의 높이 — 프레임 끝이 아니라 통과 시점으로 판정 */
  const advance = progress - prevProgress;
  const heightAt = (p: number) => {
    const f = advance > 1e-6 ? (p - prevProgress) / advance : 1;
    return state.y + (y - state.y) * Math.min(1, Math.max(0, f));
  };
  /** 지면 대비 상대 높이 — 장애물은 발밑 기준으로 판정해야 한다 */
  const relHeightAt = (p: number) => heightAt(p) - state.groundY;

  // ── 장애물
  let { hits, forceEasyNext } = state;
  // 감쇠를 먼저 적용한 뒤 이번 충돌분을 더한다 — 같은 프레임에서 방금 넣은 trauma가 깎이지 않게
  let trauma = decayTrauma(state.trauma);
  let justHit = false;
  let freezeMs = 0;
  const crossed = state.obstacles.find((o) => o.pos > prevProgress && o.pos <= progress);
  /** 부딪힌 장애물은 소비된다 — 아래 필터에서 이 위치를 제외하기 위해 기억해 둔다 */
  let consumedPos: number | null = null;
  if (crossed) {
    const need = crossed.kind === "rockTall" ? CLEAR_HEIGHT * 1.7 : CLEAR_HEIGHT;
    if (relHeightAt(crossed.pos) < need) {
      hits += 1;
      justHit = true;
      freezeMs = HIT_STOP_MS;
      trauma = Math.min(1, trauma + HIT_TRAUMA);
      forceEasyNext = true;
      // ③ 실패 없음 — 뒤로 밀릴 뿐. 절대 음수가 되지 않는다.
      progress = Math.max(0, progress - HIT_PENALTY);
      // ⚠️ 부딪힌 장애물은 없앤다. 안 그러면 뒤로 밀린 아이가 같은 바위를 다시 만나
      //    영원히 갇힌다(소프트락). "비틀거리며 지나갔다"로 해석한다.
      consumedPos = crossed.pos;
    }
  }

  // ── 갈림길: 아이의 선택이 게임 안으로 들어오는 지점
  let { chosenId } = state;
  let justChose = false;
  if (chosenId === null && forkChoices && prevProgress < FORK_POS && progress >= FORK_POS) {
    // 탭해서 떠 있으면 윗길, 그대로 달리면 아랫길. 둘 다 "정답" — 실패 없음(원칙 ③)
    const goesUpper = relHeightAt(FORK_POS) >= FORK_CHOOSE_HEIGHT;
    chosenId = goesUpper ? forkChoices.upper.id : forkChoices.lower.id;
    justChose = true;
    if (goesUpper) {
      // 윗길을 골랐으면 발판이 올라간다 — 고른 길 위를 계속 달린다
      groundY = UPPER_LANE_Y;
      if (grounded) {
        y = UPPER_LANE_Y;
      }
    }
  }

  // ── 별
  let { starsCollected } = state;
  let justCollected = 0;
  const stars: Star[] = [];
  for (const s of state.stars) {
    const passed = s.pos > prevProgress && s.pos <= progress;
    if (passed && Math.abs(relHeightAt(s.pos) - s.h) <= STAR_REACH) {
      starsCollected += 1;
      justCollected += 1;
      continue;
    }
    if (s.pos > progress) stars.push(s);
  }

  const obstacles = state.obstacles.filter((o) => o.pos > progress && o.pos !== consumedPos);

  // ── 청크 스폰
  let { nextChunkPos, lastChunkId } = state;
  let guard = 0;
  while (nextChunkPos < progress + 70 && nextChunkPos < FORK_POS - 16 && guard++ < 12) {
    // lastChunkId를 루프 변수로 넘긴다 — state 값은 이 루프 안에서 낡는다
    const chunk = pickChunk({ atPos: nextChunkPos, hits, forceEasy: forceEasyNext, lastId: lastChunkId }, rand);
    for (const it of chunk.items) obstacles.push({ pos: nextChunkPos + it.dx, kind: it.kind });
    for (const idx of chunk.arcsAt) {
      const target = chunk.items[idx];
      if (!target) continue;
      // 장애물보다 앞서 이륙해야 정점에서 넘는다 — 체공 절반만큼 앞
      const takeoff = nextChunkPos + target.dx - (rate * jumpAirtimeSec()) / 2;
      if (takeoff > progress) stars.push(...starArc(takeoff, rate));
    }
    lastChunkId = chunk.id;
    if (chunk.difficulty <= 1) forceEasyNext = false;
    nextChunkPos += chunk.length;
  }

  const cleared = progress >= 100;

  return {
    progress: Math.min(100, progress),
    hits,
    y,
    vy,
    grounded,
    airTimeMs,
    bufferedJumpMs,
    obstacles,
    stars,
    starsCollected,
    nextChunkPos,
    lastChunkId,
    forceEasyNext,
    cleared,
    elapsedMs: state.elapsedMs + dtMs,
    freezeMs,
    trauma,
    justHit,
    justLanded,
    justCollected,
    chosenId,
    groundY,
    justChose,
  };
}
