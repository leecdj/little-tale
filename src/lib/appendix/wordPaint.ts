/**
 * 슬롯 4 — **낱말 쓰기**(칠해서 깨우기)의 순수 판정층.
 *
 * 결정 = 편집장 1-D(2026-08-06, 결정 브리프 · 핑크퐁 "listen, write, memorize" 공식의 쓰기 단계).
 * 획순 인식은 **일부러 없다** — 글자 안쪽을 칠하면 색이 차오르고, 덮은 비율이 문턱을 넘으면
 * 낱말이 깨어난다. 획순·정확도 판정은 4세에게 벌이 된다(game-design 스킬: 무벌·부분완료).
 *
 * 조작은 기기 중립이다 — Pointer Events 하나로 폰(문지르기)과 컴퓨터(마우스 끌기)를 같이 받는다.
 * 카피에도 "손가락"을 쓰지 않는다(편집장 지적 2026-08-06 — 컴퓨터에선 손가락이 아니다).
 *
 * 왜 캔버스가 아니라 격자인가: 판정을 **캔버스 픽셀에서 떼어내** 노드 테스트가 가능하게 한다.
 * 컴포넌트는 글자 모양을 이 격자(마스크)로 내리고, 붓 자국을 같은 격자에 찍는다.
 * 격자 한 칸 = CSS 4px(`CELL`) — 붓(≥20px)보다 훨씬 작아 판정 오차가 붓 굵기에 묻힌다.
 */

/** 격자 한 칸의 CSS px — 컴포넌트와 판정층이 같은 값을 봐야 한다. */
export const PAINT_CELL_PX = 4;

/** 깨어나는 문턱 — 글자 면적의 65%를 덮으면 완성(관대 = 부분완료 정신). */
export const WAKE_THRESHOLD = 0.65;

export interface PaintGrid {
  cols: number;
  rows: number;
  /** 글자 안쪽 = 1. `cols × rows`. */
  mask: Uint8Array;
  /** 칠한 자리 = 1. mask와 같은 크기. */
  paint: Uint8Array;
  /** mask의 1 개수 — coverage 분모(만들 때 한 번 센다). */
  maskCount: number;
}

/** 마스크(글자 알파)를 받아 판을 만든다. maskCount 0이면 성립 불가 — 호출부가 폴백한다. */
export function createPaintGrid(cols: number, rows: number, mask: Uint8Array): PaintGrid {
  let maskCount = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) maskCount++;
  return { cols, rows, mask, paint: new Uint8Array(cols * rows), maskCount };
}

/**
 * 붓 도장 — (x, y) 중심 반지름 r(전부 **격자 좌표**)의 원을 칠한다.
 * 마스크 밖도 paint에는 찍되 coverage는 마스크 안만 센다 — 밖을 칠해도 벌이 없고(무벌),
 * 시각층은 마스크로 잘라 그리므로 밖은 보이지도 않는다.
 * 반환 = 이번 도장으로 **새로 덮인 마스크 칸 수**(0이면 시각 갱신을 건너뛸 수 있다).
 */
export function stampBrush(grid: PaintGrid, x: number, y: number, r: number): number {
  const { cols, rows, mask, paint } = grid;
  const r2 = r * r;
  let newly = 0;
  const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(cols - 1, Math.ceil(x + r));
  const y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(rows - 1, Math.ceil(y + r));
  for (let gy = y0; gy <= y1; gy++) {
    const dy = gy - y;
    for (let gx = x0; gx <= x1; gx++) {
      const dx = gx - x;
      if (dx * dx + dy * dy > r2) continue;
      const i = gy * cols + gx;
      if (paint[i]) continue;
      paint[i] = 1;
      if (mask[i]) newly++;
    }
  }
  return newly;
}

/**
 * 붓 **획** — 이전 점에서 지금 점까지 도장을 이어 찍는다.
 * 포인터 이벤트는 듬성듬성 온다(빠른 손 = 한 프레임에 수십 px) — 점만 찍으면 점선이 된다.
 */
export function stampStroke(grid: PaintGrid, x0: number, y0: number, x1: number, y1: number, r: number): number {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / Math.max(1, r * 0.5)));
  let newly = 0;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    newly += stampBrush(grid, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r);
  }
  return newly;
}

/** 덮은 비율(0~1) — 마스크 안만 센다. 마스크가 비면 0(깨어날 수 없음 — 호출부 폴백). */
export function coverage(grid: PaintGrid): number {
  if (grid.maskCount === 0) return 0;
  let covered = 0;
  const { mask, paint } = grid;
  for (let i = 0; i < mask.length; i++) if (mask[i] && paint[i]) covered++;
  return covered / grid.maskCount;
}

/** 깨어났는가 — 문턱 하나로 판정한다(호출부마다 숫자를 들고 다니지 않게). */
export function isAwake(grid: PaintGrid): boolean {
  return coverage(grid) >= WAKE_THRESHOLD;
}
