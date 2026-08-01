/**
 * [게임 문턱] 파문의 불티 — **상행 음 하나 = 알갱이 하나**. React·DOM 의존 0의 순수 모듈.
 *
 * ## 왜 필요했나 (2026-08-02)
 * 죽은 구간을 없애 파문이 2초 내내 균일하게 자라게 만들었지만(면적 선형화), 그래도 남는 게 있었다:
 * **계속 자라기만 하고 사건이 없다.** 균일한 성장은 정지보다 낫지만 그 자체로는 심심하다.
 *
 * 전주는 이미 8분음표 상행을 울리고 있는데(portalIntro) **화면에 짝이 없었다** — 소리만 있고
 * 그림이 없는 순간이다. 그래서 음 하나마다 빛 알갱이 하나를, **그 순간 밝은 띠가 있는 자리**에 띄운다.
 * 소리와 그림이 한 식(같은 8분음표 격자·같은 반지름)을 공유한다.
 *
 * ⚠️ "파티클을 더 뿌린다"는 이 작업의 금지선이었다. 이것이 그 아래가 아닌 이유는 **1:1 결속**이다 —
 *    개수·시각·위치가 전부 상행 음에서 나온다. 음과 무관하게 뿌리면 그건 그냥 파티클이다.
 *
 * ## 왜 결정론인가
 * 각도를 난수로 두면 매번 다른 그림이 된다. 문턱 의식은 **매번 같아야** 한다(ADR-0016) —
 * 반복이 "이 소리 나오면 놀이다"라는 기대를 만든다. 황금각은 난수 없이도 알갱이를 고르게 흩는다.
 */
import { PORTAL_SNAP_MS, RIPPLE } from "./portalTiming.ts";

export type PortalMote = {
  /** 몇 번째 8분음표인가 — 상행 음과 1:1 */
  i: number;
  /** 파문 시작 기준 발화 시각(ms). 그 음이 울리는 바로 그 순간이다 */
  atMs: number;
  /** 원점 기준 각도(rad) */
  angle: number;
  /** 원점→가장 먼 모서리 거리 대비 위치(0~1). 그 순간 **밝은 띠**가 있는 자리 */
  dist01: number;
};

/**
 * 황금각 ≈ 137.5°. 연속한 알갱이가 한쪽에 뭉치지 않고 고르게 퍼진다 —
 * 해바라기 씨앗 배치와 같은 이유. 난수 0으로 매번 같은 그림을 만든다.
 */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function portalMotes(spreadMs: number): PortalMote[] {
  const n = Math.max(1, Math.round(spreadMs / PORTAL_SNAP_MS));
  const [r0, r1] = RIPPLE.hole;
  return Array.from({ length: n }, (_, i) => {
    // 파문은 **면적**이 선형이라 반지름은 √로 따라온다(GameStage의 hole 변환과 같은 식).
    // t = i × 8분음표일 때 드러난 면적 = i/n 이므로 반지름은 아래와 같다.
    const holePct = r0 + (r1 - r0) * Math.sqrt(i / n);
    return {
      i,
      atMs: i * PORTAL_SNAP_MS,
      angle: i * GOLDEN_ANGLE,
      // 띠의 정점은 구멍 가장자리 바깥 ring.peak만큼이다 — 알갱이는 띠 위에 앉는다
      dist01: Math.max(0, (holePct + RIPPLE.ring.peak) / 100),
    };
  });
}

/**
 * 원점(뷰포트 %)에서 **가장 먼 모서리까지의 거리**(px).
 * `radial-gradient`의 100%가 곧 이 거리라, 알갱이를 띠 위에 정확히 얹으려면 같은 기준을 써야 한다.
 */
export function farthestCornerPx(originXPct: number, originYPct: number, w: number, h: number): { ox: number; oy: number; r: number } {
  const ox = (originXPct / 100) * w;
  const oy = (originYPct / 100) * h;
  const r = Math.max(
    Math.hypot(ox, oy),
    Math.hypot(w - ox, oy),
    Math.hypot(ox, h - oy),
    Math.hypot(w - ox, h - oy),
  );
  return { ox, oy, r };
}

/**
 * 원점에서 (ux,uy) 방향으로 나아갈 때 **화면 안에 머무는 최대 거리**(px).
 *
 * ## 왜 필요했나 (2026-08-02 브라우저 실측)
 * 띠의 100%는 **가장 먼 모서리**까지의 거리다. 그래서 그 반지름의 원은 대부분 화면 밖이고,
 * 각도만 보고 좌표를 찍으면 뒤쪽 불티가 통째로 안 보인다 — 실측에서 8개 중 5개가
 * `-411,510`·`-187,-93` 같은 화면 밖 좌표였다. **가장 크고 높은 음의 불티가 안 보이는** 상태였다.
 *
 * 그래서 띠 위 좌표를 이 값으로 자른다. 잘린 불티는 그 방향의 화면 가장자리에 앉는데,
 * 그곳이 곧 빛이 향하는 곳이라 "빛의 앞머리"라는 그림은 그대로다.
 */
export function maxReachPx(ox: number, oy: number, ux: number, uy: number, w: number, h: number, margin: number): number {
  const lim: number[] = [];
  if (ux > 1e-6) lim.push((w - margin - ox) / ux);
  if (ux < -1e-6) lim.push((margin - ox) / ux);
  if (uy > 1e-6) lim.push((h - margin - oy) / uy);
  if (uy < -1e-6) lim.push((margin - oy) / uy);
  const t = lim.length ? Math.min(...lim) : 0;
  return Math.max(0, t);
}

/**
 * 불티의 화면 좌표(왼쪽 위 기준 px) — 렌더가 그대로 쓰는 최종 형태.
 * 좌표 계산을 순수 함수로 빼는 이유는 "화면 밖" 회귀를 테스트가 잡게 하기 위해서다.
 */
export function motePositions(
  spreadMs: number,
  originXPct: number,
  originYPct: number,
  w: number,
  h: number,
  size: number,
): { i: number; atMs: number; x: number; y: number }[] {
  const { ox, oy, r } = farthestCornerPx(originXPct, originYPct, w, h);
  // 여백 = 알갱이 반지름 — 중심이 이 안에 있으면 알갱이의 절반 이상이 화면에 남는다
  const margin = size / 2;
  return portalMotes(spreadMs).map((mt) => {
    const ux = Math.cos(mt.angle);
    const uy = Math.sin(mt.angle);
    const d = Math.min(mt.dist01 * r, maxReachPx(ox, oy, ux, uy, w, h, margin));
    return {
      i: mt.i,
      atMs: mt.atMs,
      x: Math.round(ox + ux * d - size / 2),
      y: Math.round(oy + uy * d - size / 2),
    };
  });
}
