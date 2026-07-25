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
 * 더 느리게 갈 일이 생기면 다음 칸은 4000ms(2마디)다 —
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
 * 파문 기하 — **마스크 구멍**과 그 가장자리를 타는 **밝은 띠**.
 *
 * ⚠️ clip-path 3층 구성(구 RIPPLE_RADII)은 폐기됐다. clip-path는 요소를 원 **안에만**
 *    보이게 하지 구멍을 뚫지 않아서, 실제로는 게임이 처음부터 노출되고 빛이 그것을
 *    덮어가는 정반대 그림이 나왔다(2026-07-25 브라우저 확증).
 *    덮개에 마스크로 구멍을 내야 "원점에서 게임이 드러난다"가 된다.
 */
/**
 * 카드 퇴장 키프레임 시각(0~1, PORTAL_MS 기준).
 *
 * ## 왜 상수로 빼는가 — 겹침 사고 (사용자 판정 2026-07-26)
 * "게임 배경이랑 카드랑 겹쳐서 나오는 구간이 있더라. 카드가 깔끔하게 사라지고
 *  게임 세상이 보여야 하는데."
 *
 * 옛 값은 카드 opacity가 `[0, 0.175, 0.25, 0.53]`에서 1→1→1→0이었다. 즉 카드는
 * **500ms~1060ms**에 걸쳐 사라지는데, 구멍(hole)은 **500ms부터** 열린다.
 * 겹침 창 **560ms** 동안 드러난 게임 위에 반투명 카드가 얹혔다.
 *
 * ## 계약
 * **카드는 구멍이 열리기 전에 완전히 사라진다.** 즉 마지막 키프레임 ≤ poolFraction().
 * 파문의 서사(카드가 빛을 머금다 → 그 자리에서 세계가 열림)도 이쪽이 더 맞다 —
 * 카드가 빛으로 변해 사라진 **다음** 그 점에서 세상이 피어난다.
 * 모션 원칙 "exit faster than enter"와도 일치한다.
 *
 * ⚠️ 이 불변식은 `portalTiming.test.ts`가 지킨다. 값을 만질 때 테스트를 같이 본다.
 */
export const CARD_EXIT = {
  /** 키프레임 시각(0~1) — 마지막이 곧 "카드가 완전히 사라지는 순간" */
  times: [0, 0.5, 0.82, 1].map((k) => k * (PORTAL_POOL_MS / PORTAL_MS)) as [number, number, number, number],
  /** 불투명도 — 뜸 동안 버티다 마지막 구간에 빠르게 빠진다 */
  opacity: [1, 1, 0.7, 0] as [number, number, number, number],
  /** 숨 들이켜기 → 살짝 오므라들며 빛으로 */
  scale: [1, 1.06, 1.03, 0.98] as [number, number, number, number],
};

export const RIPPLE = {
  /**
   * 마스크 구멍 반지름 [시작%, 끝%].
   *
   * ⚠️ radial-gradient에서 **100%가 곧 원점→가장 먼 모서리**다(기본 farthest-corner).
   *    즉 구멍이 100%에 닿으면 이미 전체가 드러난 상태다 — 그 위로 더 키우면
   *    화면 밖 이동이라 아무도 못 본다. 예전 값 155는 파문을 포털의 58% 지점에서
   *    끝내버려, 그림은 1.16초에 도착하고 음악은 2.0초에 오는 842ms 구멍을 만들었다
   *    (2026-07-25 실측). 끝값은 100을 살짝만 넘긴다 — feather가 걷힐 여유.
   * 시작은 -feather: 그래야 t=0에 덮개가 **완전히** 불투명하다(0이면 원점에 구멍이 남는다).
   */
  hole: [-5, 106] as [number, number],
  /** 구멍 가장자리 페더(%p) — 딱딱한 경계를 없앤다 */
  feather: 5,
  /** 밝은 띠의 구멍 반지름 대비 오프셋(%p). inner<peak<outer<fade */
  ring: { inner: -2, peak: 4, outer: 16, fade: 24 },
};
