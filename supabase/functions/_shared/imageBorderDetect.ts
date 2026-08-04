/**
 * imageBorderDetect.ts — 흰 테두리 두께를 세는 **순수** 로직.
 *
 * imagescript(Deno URL import)와 분리한 이유: 이 판정이 이 파이프라인에서 가장 잘 틀리는 곳인데
 * Deno 런타임 없이는 테스트할 수 없었다. 픽셀 접근자만 받으면 node에서 검사된다.
 */
/** 이 값 이상이면 "흰색". 파스텔 하늘(#E6F0FF 등)을 테두리로 오인하지 않을 만큼 높게 잡는다. */
export const WHITE_MIN = 245;
/** 한 줄을 테두리로 볼 흰 픽셀 비율. 둥근 모서리는 줄 양끝만 희므로 100%를 요구하면 못 잡는다. */
const LINE_WHITE_RATIO = 0.94;
/** 안전 상한 — 이보다 깊이 자르지 않는다. 흰 배경이 넓은 장면(눈밭·구름)에서 폭주를 막는다. */
const MAX_INSET_RATIO = 0.16;

/**
 * 사방에서 안쪽으로 훑어 **연속된 흰 줄 수**를 센다.
 * 순수 함수 — 픽셀 접근자만 받으므로 imagescript 없이 테스트할 수 있다.
 * 정사각을 유지해야 하므로 네 변 중 **가장 두꺼운 쪽**에 맞춘다.
 */
export function detectBorderInset(
  width: number,
  height: number,
  isWhite: (x: number, y: number) => boolean,
  opts?: { lineWhiteRatio?: number; maxInsetRatio?: number },
): number {
  const ratio = opts?.lineWhiteRatio ?? LINE_WHITE_RATIO;
  const cap = Math.floor(Math.min(width, height) * (opts?.maxInsetRatio ?? MAX_INSET_RATIO));
  if (cap <= 0 || width <= 0 || height <= 0) return 0;

  const lineIsBorder = (pick: (i: number) => [number, number], len: number): boolean => {
    let white = 0;
    for (let i = 0; i < len; i++) {
      const [x, y] = pick(i);
      if (isWhite(x, y)) white++;
    }
    return white / len >= ratio;
  };

  let top = 0, bottom = 0, left = 0, right = 0;
  while (top < cap && lineIsBorder((i) => [i, top], width)) top++;
  while (bottom < cap && lineIsBorder((i) => [i, height - 1 - bottom], width)) bottom++;
  while (left < cap && lineIsBorder((i) => [left, i], height)) left++;
  while (right < cap && lineIsBorder((i) => [width - 1 - right, i], height)) right++;

  // 정사각 유지 — 가장 두꺼운 변에 맞춰 대칭으로 자른다(한 변만 자르면 비율이 깨진다).
  return Math.min(Math.max(top, bottom, left, right), cap);
}
