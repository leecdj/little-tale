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
