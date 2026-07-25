/**
 * [게임 G6-rhythm] 리듬/스텝 — 순수 로직. React 없음.
 * 스킬: .claude/skills/game-design (감정=박자 타는 신남 / 조작=정점에 톡 / 보상=폴짝+음계 상승 /
 * 성취=콤보 축제 / 세상변화=발판 길 완성). 배정표 A.1 #5·9·10·19·21이 스킨으로 소비.
 *
 * ## 계약 (배정표 A.0-3 — 반증 확정)
 * **"박자 창 안 탭 = 한 동작"** 하나뿐이다. 동작의 그림(점프·걸음·도장)은 렌더 스킨이 그린다 —
 * 음정·정숙 같은 부가 축을 엔진에 넣으면 §11.2 엔진 분기 오염(ST-C 게이트 항목).
 *
 * ## 판정 설계 (4~8세)
 * - 통통 튀는 빛이 박자에 맞춰 **다음 발판에 앉는다**(렌더). 탭은 **화면 아무 데나** — 조준이 없어
 *   터치 타깃 크기 문제가 원천에서 사라진다(스킬 v2 수치 기준의 상위 해법).
 *   ⚠️ v2까지는 "발판이 캐릭터 앞으로 날아온다"였는데, 이 그림이 dodge와 같아 아이가 점프게임으로
 *   오독했다(사용자 실플레이 2026-07-23). 판정은 그대로 두고 렌더 문법만 징검다리로 바꿨다 —
 *   자세한 경위는 `RhythmGame.tsx` 헤더.
 * - 창은 관대하되 스킬을 요구(±HIT_WINDOW_MS=170): 비트 주기 800ms에 창 340ms(43%), 후반 560ms에
 *   61%. 이전 220ms(49%)는 "너무 쉽다"(사용자 실플레이 2026-07-23) — 4~8세 좌절 안 되게 적당히 좁힘.
 * - **미스(창 밖 탭) = 칸 -1(바닥 0) + 콤보 끊김** — 스테이크≠벌(ADR-0015).
 *   단 **시작 돌(steps 0)은 예외** — 창 밖 탭도 성공(관대 판정, `tapAt` docstring). 둘째 돌부터 본판정.
 * - **안 누르면 페널티 없음** — 그 비트는 조용히 지나가고(콤보만 끊김) 발판은 다시 온다(기다림 허용).
 *
 * ## 결정성
 * Math.random/Date.now 없음. 비트 스케줄은 lastBeatAt + 주기에서 파생.
 */

/** 완성해야 할 스텝 수(다른 게임 TARGET과 같은 진행 문법) */
/**
 * 완성해야 할 스텝 수(= 진행 칸).
 * 10 → 9 (사용자 판정 2026-07-26). 처음엔 "4개 줄여"로 6까지 내렸는데 화면에서 보고
 * **너무 짧다**고 판단해 9로 확정했다. 세로 폰에서 길이 화면을 대각으로 가로지르므로
 * 칸이 많을수록 뒤쪽 발판이 원근으로 뭉개진다 — 크기는 STONE_W·FAR_SCALE로 따로 올렸다.
 */
export const RHYTHM_TARGET = 9;

/** 비트 주기(ms) — 후반에 살짝 빨라진다(beatMsAt) */
export const BEAT_MS_BASE = 800;
/** 후반 최소 주기 — 반응 여유를 지킨다 */
export const BEAT_MS_MIN = 560;

/** 판정 창 반폭(ms) — 정점 앞뒤로 이만큼 안이면 성공. 4~8세라 아주 관대하게 */
export const HIT_WINDOW_MS = 170;

/** 콤보 상한 — 소리 피치·연출 강도를 여기까지 키운다 */
export const COMBO_MAX = 10;

/** 첫 비트까지의 리드타임(비트 수) — 아이가 리듬을 눈으로 먼저 본다(무언어 온보딩) */
export const PAD_LEAD_BEATS = 3;

export type RhythmState = {
  /** 경과 ms */
  t: number;
  /** 완성한 스텝 수(진행 칸) */
  steps: number;
  combo: number;
  misses: number;
  /** 판정을 마친(성공 또는 지나간) 마지막 비트의 정점 시각. null=아직 첫 비트 전 */
  lastBeatAt: number | null;
  /** 이번 탭에 성공한 스텝 — 렌더가 폴짝 연출로 소비하고 비운다 */
  justStepped: { combo: number }[];
  /** 이번 탭이 미스였던 순간 — 렌더가 "앗" 연출로 소비 */
  justMissed: { t: number }[];
};

export function createRhythmState(): RhythmState {
  return { t: 0, steps: 0, combo: 0, misses: 0, lastBeatAt: null, justStepped: [], justMissed: [] };
}

/** 진행도에 따른 비트 주기 — 스텝이 쌓일수록 살짝 빨라진다 */
export function beatMsAt(steps: number): number {
  const f = Math.min(1, steps / RHYTHM_TARGET);
  return Math.round(BEAT_MS_BASE - (BEAT_MS_BASE - BEAT_MS_MIN) * f);
}

/** 다음 판정 비트의 정점 시각(ms) — 렌더·판정이 공유하는 유일한 스케줄 함수 */
export function nextBeatAt(s: RhythmState): number {
  const period = beatMsAt(s.steps);
  return s.lastBeatAt === null ? period * PAD_LEAD_BEATS : s.lastBeatAt + period;
}

/**
 * 한 프레임 전진 — 정점+창 반폭이 지나도록 탭이 없었으면 그 비트는 조용히 지나간다
 * (벌 없음 — 콤보만 끊김).
 */
export function tick(s: RhythmState, dtMs: number): RhythmState {
  const t = s.t + dtMs;
  const due = nextBeatAt(s);
  if (t > due + HIT_WINDOW_MS) {
    return { ...s, t, lastBeatAt: due, combo: 0 };
  }
  return { ...s, t };
}

/**
 * 화면 탭 — 다음 비트 정점과의 거리로 판정.
 * 창 안: 스텝 +1(콤보 +1), 비트 소비. 창 밖: 미스 — 칸 -1(바닥 0)·콤보 0. 비트는 안 소비
 * (같은 발판에 재도전 가능 — 놓쳐도 길이 끊기지 않는다).
 *
 * ## 시작 돌 관대 판정 (첫 5초 멘탈모델, 2026-07-24)
 * `steps === 0`(시작 돌)에서는 **창 밖 탭도 성공**으로 받는다. 첫 판정 비트는 리드 2.4s
 * 뒤에 오는데, 신나서 바로 연타하는 아이는 규칙을 배우기도 전에 미스음 연발을 듣는다 —
 * 첫인상이 벌이면 "빛이 앉는 순간 톡"을 배울 기회가 없다(스킬: 첫 탭이 반드시 성공하게.
 * AI 자동 시연 금지와 다르다 — 누르는 건 아이다). 그레이스 성공은 비트 그리드를 탭 시각으로
 * **재앵커**한다(lastBeatAt = t): 빛이 새 돌에서 다시 출발해 한 주기 뒤 착지 — 게임이 아이의
 * 첫 걸음을 따라온다. 둘째 돌부터는 기존 판정 그대로라 리듬 학습은 훼손되지 않고,
 * 미끄러져 0으로 돌아온 경우에도 시작 돌은 언제나 친절하다(재출발 좌절 방지).
 * 부수 효과: 시작 돌에선 미스가 구조적으로 불가능 — "바닥 0"이 식이 아니라 구조로 보장된다.
 */
export function tapAt(s: RhythmState): RhythmState {
  const due = nextBeatAt(s);
  const dist = Math.abs(s.t - due);

  if (dist <= HIT_WINDOW_MS) {
    const combo = Math.min(COMBO_MAX, s.combo + 1);
    return {
      ...s,
      steps: s.steps + 1,
      combo,
      lastBeatAt: due,
      justStepped: [...s.justStepped, { combo }],
    };
  }
  if (s.steps === 0) {
    const combo = Math.min(COMBO_MAX, s.combo + 1);
    return {
      ...s,
      steps: 1,
      combo,
      lastBeatAt: s.t,
      justStepped: [...s.justStepped, { combo }],
    };
  }
  return {
    ...s,
    steps: Math.max(0, s.steps - 1),
    combo: 0,
    misses: s.misses + 1,
    justMissed: [...s.justMissed, { t: s.t }],
  };
}

export function isCleared(s: RhythmState): boolean {
  return s.steps >= RHYTHM_TARGET;
}

/** 진행도(0~1) — 음악 강도용 */
export function progress01(s: RhythmState): number {
  return Math.min(1, s.steps / RHYTHM_TARGET);
}

/**
 * 다음 정점까지의 위상(0=출발 … 1=지금이 정점). 렌더의 발판 접근에 쓴다.
 * ⚠️ 첫 비트는 주기가 아니라 **리드타임 전체(0→첫 정점)에 걸쳐 연속 진행**한다 —
 *    v1은 마지막 한 주기만 움직여서 처음 1.8초간 발판이 멀리 정지했고, 그 사이 탭이
 *    전부 미스라 "점프가 안 된다"로 읽혔다(사용자 라이브 판정 2026-07-22). 판정 로직
 *    (nextBeatAt/tapAt)은 불변 — 렌더 파생만 바꾼다.
 */
export function beatPhase(s: RhythmState): number {
  const due = nextBeatAt(s);
  const start = s.lastBeatAt ?? 0;
  const span = due - start;
  if (s.t >= due) return 1;
  return Math.max(0, Math.min(1, (s.t - start) / span));
}

/**
 * 지금 탭하면 성공인가 — 판정(tapAt)과 같은 식. 렌더가 "지금!" 신호(발판 금빛)에 쓴다.
 * 신호와 판정이 한 식을 공유해야 "빛나는데 미스"가 구조적으로 불가능하다.
 */
export function inHitWindow(s: RhythmState): boolean {
  return Math.abs(s.t - nextBeatAt(s)) <= HIT_WINDOW_MS;
}

/**
 * 연타 삼킴 — 콩/미끄덩 **애니메이션 중의 스트레이 탭**을 판정에 안 태울지(렌더가 소비).
 * 그레이스 성공 직후 연타가 "성공→즉시 미스" 진자가 되는 걸 막는다.
 *
 * ⚠️ **판정상 성공할 탭은 절대 삼키지 않는다** — 창 안 탭·시작 돌(그레이스) 탭은 애니메이션
 * 중에도 항상 통과한다. 초안은 이 예외가 없어서 후반(주기 656ms↓)에 "늦은 성공 → 다음 창
 * 초입 이른 성공" 간격(최소 period − 2×창 = 302ms)이 콩 애니(340ms)보다 짧아 **정상 탭이
 * 소리도 판정도 없이 증발**했다(reviewer 2026-07-24 FAIL — 성공 무신호는 미스보다 나쁘다).
 * 안전 마진은 "주기 > 애니"가 아니라 "주기 − 2×창 > 애니"로 계산해야 한다.
 *
 * @param lastStepAt 마지막 성공 시각(렌더의 콩 시작) @param lastMissAt 마지막 미스 시각
 * @param hopMs·slipMs 렌더 애니메이션 길이 — 렌더 상수라 인자로 받는다(엔진은 연출을 모른다)
 */
export function isTapSwallowed(
  s: RhythmState,
  lastStepAt: number,
  lastMissAt: number,
  hopMs: number,
  slipMs: number,
): boolean {
  if (inHitWindow(s) || s.steps === 0) return false;
  return s.t - lastStepAt < hopMs || s.t - lastMissAt < slipMs;
}
