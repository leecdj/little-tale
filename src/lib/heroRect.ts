/**
 * heroRect — 캐릭터가 **원판에 있던 자리·크기 그대로** 카드 프레임 안에 서게 하는 좌표 계산.
 *
 * 편집장 2026-08-31: "캐릭터 길이를 늘리지 말고 그냥 캐릭터 그 자체로 두자".
 * 무대판이 하는 일은 **흰 배경을 무대로 바꾸는 것뿐**이어야 한다 — 거기에 «주인공 키» 같은
 * 배율을 곱하는 순간 «같은 픽셀이라 크기가 보장된다»는 이 설계의 근거가 깨지고, 무대 137장마다
 * 지면선을 맞추는 노동이 따라온다.
 *
 * (JSX가 아니라 순수 계산이라 `.ts`에 둔다 — 컴포넌트 안에 있으면 node 테스트가 못 읽는다.)
 */

/** 캐릭터가 원판 안에서 차지하던 자리(0~1) + 원판 자체의 종횡비(w/h) */
export type HeroPlacedBox = {
  box: { x: number; y: number; w: number; h: number };
  srcAspect: number;
};

/**
 * 원판이 `object-contain`으로 프레임에 놓였을 때 **캐릭터가 차지하는 사각형**(0~1).
 *
 * 순백 카드가 하는 일을 좌표로 다시 쓴 것이다 — 그래서 순백 카드와 무대판에서 캐릭터가
 * 같은 자리에 온다. 비율이 프레임과 같은 초상(3:4)에서는 `box` 그대로다.
 */
export function heroRectInFrame(
  { box, srcAspect }: HeroPlacedBox,
  frameAspect: number,
): { left: number; top: number; width: number; height: number } {
  const fitsByWidth = srcAspect > frameAspect;
  const drawW = fitsByWidth ? 1 : srcAspect / frameAspect;
  const drawH = fitsByWidth ? frameAspect / srcAspect : 1;
  return {
    left: (1 - drawW) / 2 + box.x * drawW,
    top: (1 - drawH) / 2 + box.y * drawH,
    width: box.w * drawW,
    height: box.h * drawH,
  };
}
