/**
 * [판정 기하] 정규화 좌표의 원을 **화면에서도 원**으로 만든다.
 *
 * ## 무엇이 문제였나 (검수 2026-07-25)
 * 탭 게임 6종은 포인터를 `((x-left)/box.width)*100`, `((bottom-y)/box.height)*100`으로
 * 정규화한 뒤 `(dx² + dy²) <= R²`로 판정한다. 그런데 **그림**은 `width`의 `R*2`%를
 * `aspectRatio: 1`로 그린다 — 즉 스프라이트는 화면에서 진짜 원이다.
 *
 * 두 좌표의 단위가 다르다: `dx`는 "너비의 %", `dy`는 "높이의 %".
 * 화면이 정사각형이 아니면 판정만 세로로 늘어난 **타원**이 된다.
 *
 * ```
 *   아이폰 세로 390×844 (aspect 2.16) · sparkle R=9
 *     그림  — 지름 70px 원
 *     판정  — 70 × 152px 타원   ← 그림 위·아래 41px 바깥도 "맞음"
 * ```
 *
 * 목표물에서는 이게 관대함이지만, **위험물에서는 보이지 않는 벌칙 구역**이었다.
 * 아이는 빈 하늘을 눌렀는데 먹구름을 만진 것으로 처리돼 진행 칸을 잃는다.
 * 4~8세에게 이건 난이도가 아니라 불공정이다(game-design: 스테이크≠벌).
 *
 * ## 어떻게 고치나
 * `dy`에 `aspect`(= 스테이지 높이/너비)를 곱해 **가로 단위로 환산**한다.
 * 그러면 판정 원 = 그림 원이 된다.
 *
 * ⚠️ `aspect` 기본값은 **1**이다 — 안 넘기면 옛 동작(정사각 가정) 그대로라 회귀가 0이다.
 *    실제 화면 비율은 렌더 층(각 Game 컴포넌트)이 `box.height / box.width`로 넘긴다.
 *    엔진은 여전히 순수하다(DOM 모름).
 */

/**
 * 정규화 좌표 두 점의 **화면상** 거리 제곱(가로 % 단위).
 * @param aspect 스테이지 높이/너비. 1이면 옛 동작(정사각 가정).
 */
export function hitDist2(ax: number, ay: number, bx: number, by: number, aspect = 1): number {
  const dx = ax - bx;
  const dy = (ay - by) * aspect;
  return dx * dx + dy * dy;
}

/** `hitDist2`의 제곱근 — 거리 자체를 비교/표시해야 하는 곳(echo 등)에서 쓴다. */
export function hitDist(ax: number, ay: number, bx: number, by: number, aspect = 1): number {
  return Math.sqrt(hitDist2(ax, ay, bx, by, aspect));
}

/**
 * 목표물 판정 여유 배수.
 *
 * 종횡비를 보정하면 세로 판정이 그림 크기로 **줄어든다**. 목표물까지 줄이면 4~8세에게
 * 갑자기 어려워지므로, 목표물만 반경을 넓혀 **화면 어느 방향으로도 관대**하게 만든다.
 *
 * 검증(game-design 수치 기준 v2): 탭 타깃 판정 ≥18mm, 권장 2cm.
 * sparkle R=9 · 390px 폭 기준 — 그림 70px(≈18.5mm) → 판정 87px(≈23mm)로 권장치를 넘는다.
 *
 * **위험물에는 절대 곱하지 않는다.** 성공은 관대하게, 실패는 정확하게.
 */
export const TARGET_GENEROSITY = 1.25;

/** 목표물 판정 반경 — 여유 배수 적용. 위험물엔 쓰지 않는다. */
export function targetRadius(r: number): number {
  return r * TARGET_GENEROSITY;
}

/**
 * 스테이지 DOM 사각형 → `aspect`(높이/너비).
 * 0 나눗셈·미측정 박스에서는 1(정사각 가정 = 옛 동작)로 안전하게 떨어진다.
 */
export function aspectOf(box: { width: number; height: number } | null | undefined): number {
  if (!box || box.width <= 0 || box.height <= 0) return 1;
  return box.height / box.width;
}
