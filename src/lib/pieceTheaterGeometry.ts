/**
 * [조각 극장] 마법진 기하 — **한 사실은 한 곳**(커널 P1).
 *
 * 이 무대는 기하가 두 군데서 그려진다:
 *   ① 순회 궤도 = `tailwind.config.ts`의 `piece-tour` 키프레임(transform translate)
 *   ② 정지 좌표·도착 수렴 슬롯 = `PieceTheaterLoader`의 `orbitSlots`/`restingTransform`
 *
 * 초판은 반지름 34/31을 두 파일에 각각 적어 뒀다. 한쪽만 고치면 조각이 도착 순간 "점프"하거나,
 * 물결이 고리에 닿는 순간 반짝인다는 **인과 연출이 조용히 깨진다** — 화면은 계속 그럴듯해서
 * 아무도 모른다. 그래서 숫자를 여기 하나로 모으고 tailwind가 이 파일을 import한다.
 *
 * ⚠️ 이 파일은 **tailwind.config.ts가 빌드 시각에 읽는다.** React·DOM·경로 별칭(`@/`)에
 *    의존하는 것을 절대 넣지 말 것 — 넣는 순간 CSS 빌드가 깨진다.
 */

/** 마법진 궤도(무대 대비 %) — 심장·고리·물결·조각이 같은 중심과 반지름을 공유해야 원이 맞는다. */
export const ORBIT = {
  cx: 50,
  cy: 45,
  /** 가로 반지름(무대 폭 대비 %) */
  r: 34,
  /** 세로 반지름(무대 높이 대비 %) — 아래 대기 문구 자리를 비우려고 가로보다 살짝 납작하다 */
  ry: 31,
} as const;

/** 조각 폭(무대 대비 %) — 5장이 궤도에서 서로 겹치지 않는 최대치. */
export const PIECE_W = 20;

/** 한 바퀴 도는 시간(ms) — tailwind `piece-tour` 주기. 카드별 위상은 음수 delay로 나눈다. */
export const TOUR_MS = 26000;

/** 심장 박동 = 물결 = 조각 반짝임의 공통 주기(ms) — 셋이 같아야 인과로 읽힌다. */
export const PULSE_MS = 2600;

/** 순회 원을 몇 각형으로 쪼개 보간할지. 12각형의 사그마는 반지름의 3.4%(무대의 1.2%)라 원으로 읽힌다. */
export const TOUR_STEPS = 12;

/** i번째 조각의 출발 각도(도) — 균등 분산(-90°부터 시계방향). 5장 미만이어도 원이 균형 잡힌다. */
export const slotAngle = (i: number, count: number) => -90 + (360 / count) * i;

/**
 * 각도(도) → 궤도 위의 중심 오프셋(무대 대비 %). 순회·정지·수렴이 전부 이 한 식을 쓴다.
 *
 * `snapZero`가 필요한 이유: cos(±90°)·sin(0°/180°)는 정확히 0이 아니라 ±1e-15 언저리라
 * **각도에 따라 부호가 뒤집힌다.** 그대로 두면 같은 12시 자리가 0% 프레임에선 `-0.00%`,
 * 100% 프레임에선 `0.00%`로 찍혀 한 바퀴가 문자열로는 안 닫힌다(회귀 테스트가 실제로 잡았다).
 * 화면은 같아도 "닫혔다"를 기계가 확인할 수 없게 된다.
 */
const snapZero = (v: number) => (Math.abs(v) < 1e-9 ? 0 : v);

export function orbitOffset(deg: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: snapZero(ORBIT.r * Math.cos(rad)), y: snapZero(ORBIT.ry * Math.sin(rad)) };
}

/**
 * 조각 한 장의 궤도 순회 키프레임 — **회전을 쓰지 않는다**.
 *
 * 옛 구조는 래퍼를 rotate(360deg)로 돌리고 카드를 rotate(-360deg)로 되돌려 수평을 지켰다.
 * 두 애니메이션이 같은 시각에 시작한다는 가정 위에 서 있어서, 둘 중 하나만 재시작하면
 * (리마운트·HMR·display:none 복귀) 위상이 어긋나 **카드가 영구히 뒤집힌 채 돈다** —
 * 개발 서버에서 실측(5장 중 4장 net -179.6°). 카드는 아이가 고른 그림이라 뒤집히면 안 된다.
 *
 * 새 구조: 카드마다 **무대와 같은 크기의 상자**를 씌우고 그 상자만 translate로 옮긴다.
 * %는 상자(=무대) 기준이라 원이 무대 비율을 따라가고, 회전이 0이므로 카드는 **구조적으로**
 * 항상 똑바로 선다. 애니메이션도 카드당 1개뿐이라 위상이 어긋날 짝 자체가 없다.
 */
export function pieceTourFrames(): Record<string, { transform: string }> {
  const frames: Record<string, { transform: string }> = {};
  for (let i = 0; i <= TOUR_STEPS; i++) {
    const { x, y } = orbitOffset(slotAngle(i, TOUR_STEPS));
    frames[`${((i / TOUR_STEPS) * 100).toFixed(4)}%`] = {
      transform: `translate(${x.toFixed(2)}%, ${y.toFixed(2)}%)`,
    };
  }
  return frames;
}
