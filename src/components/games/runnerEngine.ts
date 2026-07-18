/**
 * [게임 프로토타입] 원탭 러너 — 순수 게임 로직
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md §3
 *
 * 설계 원칙 3개 (리서치 근거 §1):
 *   ① 주인공 행동과 일치 — 위기 "미끄러운 바위 넘기"를 아이가 직접 수행
 *   ② 탭만 — 화면 전체가 타겟 (NN/g 어린이 2cm 규칙 초과 충족)
 *   ③ 실패 없음 — 부딪히면 뒤로 밀릴 뿐, Game Over·점수·타이머·목숨 전부 없음
 *
 * React 의존 0 — 프레임 루프는 RunnerGame이 rAF로 돌리고 여기는 순수 함수만 둔다.
 * 연출 트리거(justHit/justLanded/justCollected/shakeMs)도 여기서 계산해 렌더가 판단하지 않게 한다.
 */

/** 진행도 %/초 — 기본 속도. 구간 배속과 곱해진다. */
const BASE_RATE = 3.0;

/** 충돌 1회당 잃는 진행도(%). 잃지만 실패하지 않는다. */
export const HIT_PENALTY = 8;

/** 이 횟수만큼 부딪히면 장애물 밀도를 낮춘다 — 4세 안전판 */
export const RELIEF_AFTER_HITS = 3;

/** 밀도 40% 감소 = 간격 1/0.6배 */
const RELIEF_GAP_MULTIPLIER = 1 / 0.6;

/** 점프 1회의 체공 시간(ms) — 이 동안 장애물 위를 지난다 */
export const JUMP_DURATION_MS = 620;

/** 점프 중 이 높이(0~1) 이상이면 장애물을 넘은 것으로 판정 */
const CLEAR_HEIGHT = 0.35;

/** 충돌 시 화면 흔들림 지속(ms) */
export const SHAKE_MS = 320;

/** 별은 점프 정점 부근에서만 닿는다 — 점프할 이유를 만든다 */
const STAR_MIN_HEIGHT = 0.45;

export type Obstacle = {
  /** 진행도 축 위의 위치(%) */
  pos: number;
  kind: "rock" | "puddle";
};

/** 수집 별 — 맞히면 기분이 좋고, 놓쳐도 아무 손해가 없다(원칙 ③) */
export type Star = { pos: number };

export type RunnerState = {
  /** 0~100. 100이면 클리어 */
  progress: number;
  /** 누적 충돌 횟수 */
  hits: number;
  /** 점프 시작 후 경과(ms). null이면 지면 */
  jumpElapsedMs: number | null;
  obstacles: Obstacle[];
  stars: Star[];
  starsCollected: number;
  /** 다음 장애물을 놓을 진행도 위치 */
  nextSpawnPos: number;
  cleared: boolean;
  /** 게임 시작 후 누적(ms) — 달리기 사이클 위상에 쓴다 */
  elapsedMs: number;
  /** 이번 tick에 충돌했는지 — 연출 트리거 */
  justHit: boolean;
  /** 이번 tick에 착지했는지 — 먼지 파티클 트리거 */
  justLanded: boolean;
  /** 이번 tick에 먹은 별 개수 — 팝 연출 트리거 */
  justCollected: number;
  /** 남은 화면 흔들림(ms) */
  shakeMs: number;
};

/**
 * 난이도 자체 상승 곡선 (스펙 §3.2).
 * 연령 분기가 없으므로(4~8세 단일 경험) 분기 대신 곡선으로 4세와 8세를 함께 만족시킨다.
 * 4세는 도입 구간에서 성취감, 8세는 절정 구간에서 긴장감.
 */
export function speedFor(progress: number): number {
  if (progress < 25) return 1.0;
  if (progress < 70) return 1.25;
  return 1.5;
}

/** 구간별 장애물 간격(진행도 %) — 좁을수록 어렵다 */
export function baseGapFor(progress: number): number {
  if (progress < 25) return 14;
  if (progress < 70) return 10;
  return 7;
}

/** 충돌 누적에 따른 실제 간격 — RELIEF_AFTER_HITS 이상이면 넓어진다 */
export function gapFor(progress: number, hits: number): number {
  const base = baseGapFor(progress);
  return hits >= RELIEF_AFTER_HITS ? base * RELIEF_GAP_MULTIPLIER : base;
}

/** 점프 높이 0~1 (포물선). 지면이면 0 */
export function jumpHeight(jumpElapsedMs: number | null): number {
  if (jumpElapsedMs === null) return 0;
  const t = jumpElapsedMs / JUMP_DURATION_MS;
  if (t <= 0 || t >= 1) return 0;
  return 4 * t * (1 - t); // 정점 1.0 at t=0.5
}

/**
 * 스쿼시&스트레치 배율 — 점프 상승엔 늘고, 정점엔 평평하고, 착지 직후엔 눌린다.
 * 캐릭터가 "살아 있다"고 느끼게 하는 가장 값싼 장치.
 */
export function squashStretch(jumpElapsedMs: number | null, sinceLandMs: number): { sx: number; sy: number } {
  if (jumpElapsedMs !== null) {
    const t = jumpElapsedMs / JUMP_DURATION_MS;
    // 상승(0~0.4) 늘어남 → 정점 평상 → 하강(0.6~1) 다시 늘어남
    const stretch = t < 0.4 ? 1 - t / 0.4 : t > 0.6 ? (t - 0.6) / 0.4 : 0;
    return { sx: 1 - 0.16 * stretch, sy: 1 + 0.22 * stretch };
  }
  // 착지 후 180ms 동안 눌렸다 복원
  if (sinceLandMs < 180) {
    const k = 1 - sinceLandMs / 180;
    return { sx: 1 + 0.3 * k, sy: 1 - 0.28 * k };
  }
  return { sx: 1, sy: 1 };
}

export function createRunnerState(): RunnerState {
  return {
    progress: 0,
    hits: 0,
    jumpElapsedMs: null,
    obstacles: [],
    stars: [],
    starsCollected: 0,
    nextSpawnPos: baseGapFor(0),
    cleared: false,
    elapsedMs: 0,
    justHit: false,
    justLanded: false,
    justCollected: 0,
    shakeMs: 0,
  };
}

/** 탭 = 점프. 공중에서는 무시(연타로 날 수 없음) */
export function jump(state: RunnerState): RunnerState {
  if (state.jumpElapsedMs !== null || state.cleared) return state;
  return { ...state, jumpElapsedMs: 0 };
}

/**
 * 한 프레임 진행.
 * @param dtMs 경과 시간(ms)
 * @param rand 장애물 종류 추첨 — 테스트에서 고정 가능
 */
export function tick(state: RunnerState, dtMs: number, rand: () => number = Math.random): RunnerState {
  if (state.cleared) {
    return { ...state, justHit: false, justLanded: false, justCollected: 0, shakeMs: Math.max(0, state.shakeMs - dtMs) };
  }

  const prevProgress = state.progress;
  const advance = (BASE_RATE * speedFor(prevProgress) * dtMs) / 1000;
  let progress = prevProgress + advance;

  // 점프 진행 — 이번 프레임에 착지했으면 먼지 파티클 트리거
  let jumpElapsedMs: number | null = state.jumpElapsedMs === null ? null : state.jumpElapsedMs + dtMs;
  let justLanded = false;
  if (jumpElapsedMs !== null && jumpElapsedMs >= JUMP_DURATION_MS) {
    jumpElapsedMs = null;
    justLanded = true;
  }

  /** 진행도 p를 지나는 순간의 점프 높이 — 프레임 끝이 아니라 통과 시점으로 판정 */
  const heightAtCrossing = (p: number) =>
    jumpHeight(
      state.jumpElapsedMs === null
        ? null
        : state.jumpElapsedMs + (dtMs * (p - prevProgress)) / Math.max(advance, 1e-6),
    );

  // 장애물 — 구간 교차로 검사해 프레임 드랍에서도 놓치지 않는다
  let hits = state.hits;
  let justHit = false;
  let shakeMs = Math.max(0, state.shakeMs - dtMs);
  const crossedObstacle = state.obstacles.find((o) => o.pos > prevProgress && o.pos <= progress);
  if (crossedObstacle && heightAtCrossing(crossedObstacle.pos) < CLEAR_HEIGHT) {
    hits += 1;
    justHit = true;
    shakeMs = SHAKE_MS;
    // ③ 실패 없음 — 뒤로 밀릴 뿐. 절대 음수가 되지 않는다.
    progress = Math.max(0, progress - HIT_PENALTY);
  }

  // 별 — 점프 정점 부근에서만 닿는다. 놓쳐도 손해 0.
  let starsCollected = state.starsCollected;
  let justCollected = 0;
  const remainingStars: Star[] = [];
  for (const s of state.stars) {
    const crossed = s.pos > prevProgress && s.pos <= progress;
    if (crossed && heightAtCrossing(s.pos) >= STAR_MIN_HEIGHT) {
      starsCollected += 1;
      justCollected += 1;
      continue;
    }
    if (s.pos > progress) remainingStars.push(s);
  }

  const obstacles = state.obstacles.filter((o) => o.pos > progress);

  // 생성 — 장애물 사이 중간에 별을 하나씩 띄운다(점프할 이유)
  let nextSpawnPos = state.nextSpawnPos;
  while (nextSpawnPos < progress + 60 && nextSpawnPos < 96) {
    obstacles.push({ pos: nextSpawnPos, kind: rand() < 0.5 ? "rock" : "puddle" });
    const gap = gapFor(nextSpawnPos, hits);
    remainingStars.push({ pos: nextSpawnPos + gap / 2 });
    nextSpawnPos += gap;
  }

  const cleared = progress >= 100;

  return {
    progress: Math.min(100, progress),
    hits,
    jumpElapsedMs,
    obstacles,
    stars: remainingStars,
    starsCollected,
    nextSpawnPos,
    cleared,
    elapsedMs: state.elapsedMs + dtMs,
    justHit,
    justLanded,
    justCollected,
    shakeMs,
  };
}
