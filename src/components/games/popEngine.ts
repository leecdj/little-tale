/**
 * [게임 프로토타입] 터뜨리기(Pop!) — 순수 게임 로직
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md
 *
 * ## 왜 러너를 버리고 이 게임인가
 * 러너는 주인공이 **정지 이미지 1장**이라 아무리 배경을 화려하게 해도 얼어 보였다.
 * 실제 러너는 달리기 프레임 4~6장을 교체하는데, 우리 캐릭터는 아이가 생성한 단일 이미지다.
 * 터뜨리기는 캐릭터가 정지해도 자연스럽고(아래에서 응원), 탭 하나로 가장 큰 시각 피드백이 나온다.
 *
 * ## 설계 원칙 (러너에서 그대로 승계)
 *   ① 주인공 행동과 일치 · ② 탭만 · ③ 실패 없음
 * 놓친 방울은 화면 위로 사라질 뿐 벌점이 없다. Game Over·타이머·감점 없음.
 *
 * React 의존 0 — 프레임 루프는 PopGame이 rAF로 돌리고 여기는 순수 함수만 둔다.
 */

/** 목표 개수 — 이만큼 터뜨리면 클리어 */
export const POP_TARGET = 12;

/**
 * 방울 반지름(화면 폭 %). NN/g 어린이 터치 타겟 하한은 2cm(390px 화면에서 약 76px)이고,
 * 최소 배율 0.85에서도 이를 넘어야 한다. 11이면 73px로 미달이라 12로 잡았다.
 */
export const BUBBLE_R = 12;

/** 위로 떠오르는 속도(화면 높이 %/초) */
const RISE_MIN = 9;
const RISE_MAX = 15;

/** 화면에 동시에 떠 있는 목표 개수 */
const ON_SCREEN = 5;

/** 이 시간 안에 다시 터뜨리면 콤보가 이어진다 */
export const COMBO_WINDOW_MS = 1100;

/** 콤보 상한 — 소리 피치와 파티클 양이 여기까지만 커진다 */
export const COMBO_MAX = 8;

export type BubbleKind = "bubble" | "orb" | "petal";

export type Bubble = {
  id: number;
  /** 화면 가로 위치(%) — 중심 */
  x: number;
  /** 화면 세로 위치(%) — 아래에서 0, 위로 갈수록 증가 */
  y: number;
  /** 상승 속도(%/s) */
  vy: number;
  /** 좌우 흔들림 진폭(%) */
  wobble: number;
  /** 흔들림 위상 */
  phase: number;
  kind: BubbleKind;
  /** 크기 배율 0.8~1.2 */
  scale: number;
};

export type PopState = {
  bubbles: Bubble[];
  /** 터뜨린 개수 */
  popped: number;
  /** 현재 콤보 (연속으로 터뜨린 수) */
  combo: number;
  /** 마지막으로 터뜨린 시각(ms) */
  lastPopAt: number;
  elapsedMs: number;
  cleared: boolean;
  nextId: number;
  /** 이번 tick에 터진 방울들 — 파티클 연출 트리거 */
  justPopped: Array<{ x: number; y: number; kind: BubbleKind; combo: number }>;
};

const KINDS: BubbleKind[] = ["bubble", "orb", "petal"];

export function createPopState(): PopState {
  return {
    bubbles: [],
    popped: 0,
    combo: 0,
    lastPopAt: -99999,
    elapsedMs: 0,
    cleared: false,
    nextId: 1,
    justPopped: [],
  };
}

function spawn(state: PopState, rand: () => number): Bubble {
  return {
    id: state.nextId,
    // 가장자리에 딱 붙지 않게 — 손가락이 화면 밖으로 나가지 않도록
    x: BUBBLE_R + rand() * (100 - BUBBLE_R * 2),
    y: -BUBBLE_R,
    vy: RISE_MIN + rand() * (RISE_MAX - RISE_MIN),
    wobble: 1.5 + rand() * 3.5,
    phase: rand() * Math.PI * 2,
    kind: KINDS[Math.min(KINDS.length - 1, Math.floor(rand() * KINDS.length))],
    scale: 0.85 + rand() * 0.35,
  };
}

/** 흔들림을 포함한 실제 가로 위치 */
export function bubbleX(b: Bubble, elapsedMs: number): number {
  return b.x + Math.sin(elapsedMs / 620 + b.phase) * b.wobble;
}

/**
 * 탭 판정 — 화면 좌표(%)에서 가장 가까운 방울 하나를 터뜨린다.
 * 여러 개가 겹치면 **가장 위에 그려진(마지막) 것**이 아니라 가장 가까운 것을 고른다:
 * 4-8세는 조준이 부정확하므로 "누른 것 같은 것"이 터져야 한다.
 */
export function popAt(state: PopState, px: number, py: number): PopState {
  if (state.cleared) return state;
  let bestIdx = -1;
  let bestDist = Infinity;
  for (let i = 0; i < state.bubbles.length; i++) {
    const b = state.bubbles[i];
    const dx = bubbleX(b, state.elapsedMs) - px;
    const dy = b.y - py;
    const d = Math.sqrt(dx * dx + dy * dy);
    // 관대한 판정 — 반지름의 1.35배까지 인정
    if (d < BUBBLE_R * b.scale * 1.35 && d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  if (bestIdx < 0) return state;

  const hit = state.bubbles[bestIdx];
  const inCombo = state.elapsedMs - state.lastPopAt <= COMBO_WINDOW_MS;
  const combo = Math.min(COMBO_MAX, inCombo ? state.combo + 1 : 1);
  const popped = state.popped + 1;

  return {
    ...state,
    bubbles: state.bubbles.filter((_, i) => i !== bestIdx),
    popped,
    combo,
    lastPopAt: state.elapsedMs,
    cleared: popped >= POP_TARGET,
    justPopped: [...state.justPopped, { x: bubbleX(hit, state.elapsedMs), y: hit.y, kind: hit.kind, combo }],
  };
}

export function tick(state: PopState, dtMs: number, rand: () => number = Math.random): PopState {
  const dt = dtMs / 1000;
  const elapsedMs = state.elapsedMs + dtMs;

  // 콤보는 창이 지나면 끊긴다
  const combo = elapsedMs - state.lastPopAt > COMBO_WINDOW_MS ? 0 : state.combo;

  if (state.cleared) {
    return { ...state, elapsedMs, combo, justPopped: [] };
  }

  // 상승 + 화면 위로 나간 것 제거 (③ 실패 없음 — 놓쳐도 벌점 0)
  const bubbles = state.bubbles
    .map((b) => ({ ...b, y: b.y + b.vy * dt }))
    .filter((b) => b.y < 100 + BUBBLE_R * 2);

  // 화면에 늘 일정 수가 떠 있게 채운다
  let nextId = state.nextId;
  const next = { ...state, nextId };
  while (bubbles.length < ON_SCREEN) {
    const b = spawn({ ...next, nextId }, rand);
    bubbles.push(b);
    nextId += 1;
  }

  return {
    ...state,
    bubbles,
    nextId,
    elapsedMs,
    combo,
    justPopped: [],
  };
}
