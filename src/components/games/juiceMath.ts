/**
 * [게임필 공용] 연출 수학 — 순수 함수. React·DOM 무관.
 *
 * 계획: docs/superpowers/plans/2026-07-20-game-feel-layer-plan.md (P2)
 * 루브릭: docs/superpowers/specs/2026-07-20-game-feel-rubric.md
 *
 * ## 왜 별도 파일인가
 * 흔들림·idle·스쿼시·히트스톱은 **어느 게임이든 계산이 같다**(그 게임의 규칙이 아니다).
 * 지금 터뜨리기에만 손으로 박혀 있고 피하기엔 없다. 게임이 4~5종이 되면 매번 다시
 * 짤 수 없으므로 여기로 모은다. 렌더(React)와 분리돼 있어 `node --test`로 검증된다.
 *
 * ## 원칙
 * - 전부 순수 함수. 같은 입력 → 같은 출력. `Date.now()`·`Math.random()` 없음.
 * - 시간은 밀리초. 좌표·크기는 무단위(호출부가 px·%로 해석).
 * - reduced-motion은 **호출부**가 판단한다. 여기선 값만 만든다.
 */

/** 3.14159… 대신 명시적으로 둔다(가독성) */
const TAU = Math.PI * 2;

// ───────────────────────────── C. 피격 흔들림 ─────────────────────────────

/**
 * 화면 흔들림 — GDC 2016 (Squirrel Eiserloh) "trauma" 모델.
 *
 * 충격량을 **제곱**해서 쓰는 게 핵심이다. 선형이면 작은 충격도 크게 흔들려 산만하고,
 * 제곱이면 큰 충격만 크게 흔들려 "타격감"이 선명해진다.
 *
 * @param trauma  0~1. 사건 순간 1로 올리고 시간에 따라 0으로 감쇠시킨다(호출부 책임).
 * @param t       현재 시각(ms). 흔들림이 매 프레임 방향을 바꾸도록 위상에 쓴다.
 * @param maxPx   trauma=1일 때 최대 진폭(px).
 * @returns {x, y} 오프셋(px)
 */
export function traumaShake(
  trauma: number,
  t: number,
  maxPx = 16,
): { x: number; y: number } {
  const k = clamp01(trauma) ** 2; // ⚠️ 제곱 — 선형 금지
  if (k === 0) return { x: 0, y: 0 };
  // x·y가 서로 다른 주기로 흔들려 한 축으로 쏠리지 않게 한다
  const x = Math.sin(t / 16) * maxPx * k;
  const y = Math.cos(t / 11) * (maxPx * 0.7) * k;
  return { x, y };
}

/**
 * 사건 이후 경과로 trauma를 선형 감쇠시킨다.
 * @param sinceMs  사건 이후 경과(ms)
 * @param durMs    흔들림 지속(ms)
 * @returns 0~1
 */
export function traumaDecay(sinceMs: number, durMs: number): number {
  if (sinceMs < 0 || sinceMs >= durMs) return 0;
  return 1 - sinceMs / durMs;
}

// ───────────────────────────── B. idle 생명감 ─────────────────────────────

/**
 * 가만히 서 있을 때의 상하 bob. 정지 이미지 1장이라도 "숨 쉰다"고 느껴지게 한다.
 * 러너 폐기 사유("얼어 보였다")를 transform만으로 해소하는 핵심.
 *
 * @param t         현재 시각(ms)
 * @param ampPx     진폭(px). 계획서 가정 11 — 4~8세 대상이라 2~4px로 작게.
 * @param periodMs  한 주기(ms). 0.8~1.2s = 편안한 숨 리듬.
 * @returns 세로 오프셋(px). 위로 뜰 때 양수.
 */
export function idleBob(t: number, ampPx = 3, periodMs = 1000): number {
  return Math.sin((t / periodMs) * TAU) * ampPx;
}

// ───────────────────────────── B. 스쿼시&스트레치 ─────────────────────────────

/**
 * 수직 속도에 따른 스쿼시(눌림)·스트레치(늘어남).
 * 상승 중엔 세로로 늘고, 낙하·착지엔 세로로 눌린다. 부피 보존(scaleX = 1/scaleY 근사)으로
 * "고무공" 느낌을 준다.
 *
 * @param vy        수직 속도(양수 = 상승). 게임 단위 그대로.
 * @param vyMax     정규화 기준 속도. |vy| = vyMax일 때 최대 변형.
 * @param maxDelta  최대 변형량(0.15 = ±15%).
 * @returns {scaleX, scaleY} — 1.0이 원본.
 */
export function squashStretch(
  vy: number,
  vyMax = 100,
  maxDelta = 0.15,
): { scaleX: number; scaleY: number } {
  const n = clamp(vy / vyMax, -1, 1);
  const scaleY = 1 + n * maxDelta; // 상승 → 세로 늘어남
  // 부피 보존: 세로가 늘면 가로가 준다. 음수 방지 위해 나눗셈 대신 대칭 근사.
  const scaleX = 1 - n * maxDelta;
  return { scaleX, scaleY };
}

/**
 * 착지 순간의 스쿼시 — 착지 직후 짧게 납작해졌다 돌아온다.
 * squashStretch가 "운동 중" 변형이라면 이건 "충격" 변형이다.
 *
 * @param sinceLandMs 착지 후 경과(ms)
 * @param durMs       스쿼시 지속(ms)
 * @param amount      최대 눌림(0.2 = 20% 납작)
 * @returns {scaleX, scaleY}
 */
export function landSquash(
  sinceLandMs: number,
  durMs = 180,
  amount = 0.18,
): { scaleX: number; scaleY: number } {
  if (sinceLandMs < 0 || sinceLandMs >= durMs) return { scaleX: 1, scaleY: 1 };
  // 반원 곡선: 착지 순간 최대, 부드럽게 복귀
  const k = Math.sin((1 - sinceLandMs / durMs) * (Math.PI / 2));
  return { scaleX: 1 + amount * k, scaleY: 1 - amount * k };
}

// ───────────────────────────── C. 히트스톱 ─────────────────────────────

/**
 * 히트스톱 — 타격 순간 월드를 잠깐 멈춰 "충격의 무게"를 만든다.
 * GDC/juice 관행: 33~100ms 정지가 타격감의 본체다.
 *
 * 구현은 "tick의 dt를 0으로" 방식이다(계획서 가정 3). 이 함수는 **지금 멈춰야 하는지**와
 * **남은 정지시간**을 알려준다. 렌더는 계속되므로 흔들림·플래시는 보인다.
 *
 * @param sinceHitMs 타격 후 경과(ms)
 * @param stopMs     정지 지속(ms)
 * @returns 남은 정지시간(ms). 0이면 월드가 다시 흐른다.
 */
export function hitStopRemaining(sinceHitMs: number, stopMs: number): number {
  if (sinceHitMs < 0 || sinceHitMs >= stopMs) return 0;
  return stopMs - sinceHitMs;
}

/** 히트스톱이 지금 활성인가 */
export function isHitStopped(sinceHitMs: number, stopMs: number): boolean {
  return hitStopRemaining(sinceHitMs, stopMs) > 0;
}

// ───────────────────────────── 공용 유틸 ─────────────────────────────

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function clamp01(v: number): number {
  return clamp(v, 0, 1);
}
