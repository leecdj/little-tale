/**
 * [피하기 판정 기하] **그림과 판정을 같은 계산에서 낸다.** React 없음 — 순수.
 *
 * ## 무엇이 문제였나 (편집장 시연 영상 판정 2026-09-01)
 * 피하기는 판정이 `HIT_HALF_W = 7`(화면 **폭** 고정)이었는데, 그림은 스프라이트 종횡비 ×
 * 화면 **세로**로 그려졌다. 두 자가 다르니 뷰포트마다 어긋난다:
 *
 * ```
 *   폰 390×844   주인공+장애물이 실제 겹치는 반경 36.9%p  ← 판정의 5.3배
 *   데스크탑 1440×900                          11.4%p  ← 판정의 1.6배
 * ```
 *
 * 그래서 세 증상이 한 원인에서 나왔다 — **잎더미가 몸을 0.95초 관통해도 아무 일이 없고**
 * (겹쳤지만 판정 밴드 밖), **몸으로 들이받고 나서 뛰어도 통과**로 찍히고(밴드 안 아무 프레임
 * 하나면 성공이던 옛 규칙), **다 지나간 뒤에 피격**이 나서 넉백이 이미 지나간 장애물 쪽으로
 * 밀었다.
 *
 * `hitGeometry.ts`가 2026-07-25에 탭 게임 6종에 대해 같은 병("판정 ≠ 그림")을 고쳤다.
 * 피하기·리듬·미끄럼만 그 처방을 못 받았고, 그중 **몸통 충돌이 있는 건 피하기뿐**이다.
 * 이 파일이 피하기 몫이다.
 *
 * ## 계약 — 넘을 수 있는 것만 낸다
 * 판정을 그림에 맞추는 것만으로는 부족하다. 맞추고 나면 **폰에서는 애초에 못 넘는 크기**라는
 * 게 드러난다(겹침 73.7%p vs 점프가 커버하는 24.1%p = 3.1배). 지금까지 게임이 성립한 건
 * 판정이 그림을 무시했기 때문이다. 그래서 이 모듈은 두 가지를 **동시에** 책임진다:
 *
 *   ① 그림 치수(CSS가 쓴다)   ② 그 그림에서 유도한 판정 폭(엔진이 쓴다)
 *
 * 그리고 `dodgeGeometry.test.ts`가 **넘을 수 있는가**를 스킨 × 뷰포트 전수로 잠근다:
 * `겹침 폭 ≤ 회피를 유지할 수 있는 거리`. 이건 프록시가 아니라 계약이다 — 깨지면 그 조합에서
 * 아이가 물리적으로 통과할 수 없다.
 *
 * ## 왜 폭에 상한이 필요한가
 * 세로 치수(%높이)에 종횡비를 곱해 가로를 얻으면, 세로로 긴 폰에서 폭이 폭발한다.
 * 주인공은 폰에서 화면 폭의 **35.7%**, 장애물이 **38%** — 둘이 화면의 74%를 차지하는데
 * 점프가 커버하는 건 24%다. 상한을 걸면 폰에서만 줄고 데스크탑은 그대로다.
 *
 * ⚠️ 상한이 걸리면 `object-contain`이 **세로도 함께** 줄인다. 이 모듈은 그 축소를 미리
 *    계산해 돌려주므로, 렌더는 letterbox 없이 정확한 폭·높이를 그대로 쓴다.
 *    (옛 코드는 상한만 걸고 높이를 그대로 둬서, 남은 세로 공간의 절반만큼 장애물이
 *     **바닥에서 떠 있었다** — 폰에서 자갈 무더기가 28px 부유.)
 */

import { HERO_H_PCT, ROCK_H_PCT, DUCK_SCALE_Y } from "./dodgeEngine.ts";

/**
 * 주인공 그린 폭 상한(%p 화면 폭). 폰에서만 걸린다(데스크탑 자연폭 10~17%p).
 *
 * 이 값이 **판정 기하의 지배항**이다 — 주인공은 매 장애물마다 겹침 폭에 더해지므로,
 * 장애물을 아무리 줄여도 주인공이 넓으면 계약이 안 닫힌다. 폰 실측 35.7%p가 그 이유였다.
 *
 * ⚠️ 상한이 걸리는 순간 **초상 종횡비가 판정에서 사라진다** — 버킷에 1:1·0.576·3:4가 섞여
 *    있어도(3세대 혼재) 폰에서는 전부 같은 폭이 된다. 뜻밖의 이득이고, 의존해도 된다.
 */
export const HERO_MAX_W_PCT = 22;

/**
 * 낮은 장애물 그린 폭 상한(%p 화면 폭). 38→26.
 *
 * ## 이 값은 «점프가 덮는 폭 − 주인공»의 나머지다
 * 겹침 폭 = 주인공 + 장애물이고, 그 합이 «점프가 덮는 거리»(체공 위 시간 × 속도)를 넘으면
 * 아이가 못 넘는다. 즉 **주인공·장애물·속도·체공이 하나의 예산을 나눠 쓴다.**
 *
 * ## 12 → 26 → 18 (편집장 실플레이 2회, 2026-09-01)
 * - 12: 계약은 만족했지만 «장애물이 너무 작다».
 * - 26: 체공을 1.5배로 늘려 예산을 키웠더니 «너무 늦게 떨어진다 · 슬로우모션».
 *       체공은 아이 눈에 **즉시** 보이는 값이라 예산을 여기서 사면 안 된다.
 * - 18: 체공은 거의 원래대로(1.1배) 두고 **속도**에서 예산을 샀다. 속도를 올리면 반응
 *       시간이 줄어드는데, 그건 스폰을 화면 밖으로 밀어(`SPAWN_X`) 되샀다.
 *
 * 남은 한도는 **반응 시간**이다 — 18%p에서 1.11초로, 4~8세 단순 반응(0.5~0.9초) 위에 있다.
 * 22%p면 0.95초, 26%p면 0.72초로 떨어져 4세가 못 따라온다. 그래서 여기서 멈췄다.
 */
export const OBSTACLE_MAX_W_PCT = 18;

/**
 * 숙인 주인공 위로 남겨 둘 개구부 여유 배수. 아치 높이를 **주인공에서 유도**할 때 쓴다.
 *
 * 옛 코드는 아치를 `DUCK_GAP`(고정 13%)에서 유도했는데, 주인공 폭에 상한이 걸리면 주인공이
 * 작아지므로 고정값은 과하게 커진다(폰에서 아치 폭 44%p·상한 없음). 주인공에 묶으면
 * **주인공이 줄면 아치도 같이 줄어** 상한을 따로 둘 필요가 없다.
 */
export const DUCK_CLEARANCE = 1.15;

/** 낮은 장애물을 «넘었다»고 볼 여유(% 화면 높이). 그린 높이에 이만큼 더 올라가야 통과 */
export const LOW_CLEAR_MARGIN = 1.5;

/**
 * 스프라이트별 **코어 비율** — bbox 폭 중 실제로 «부딪히는» 몫.
 * 실측: `node scripts/measure_dodge_silhouette.mjs` (정의·근거는 그 파일 주석).
 *
 * 잎더미의 가장자리는 발목 높이라 스쳐도 부딪힘이 아니다 — 넘어야 하는 건 높은 가운데다.
 * 값이 1.00인 스프라이트(책더미·책수레)는 실루엣이 실제로 각지고 꽉 차 있다는 뜻이지
 * 미측정이 아니다.
 *
 * ⚠️ 스프라이트를 새로 뽑거나 교체하면 **측정 스크립트를 다시 돌린다.** 안 돌리면 판정이
 *    옛 그림을 보고 있게 된다 — 그게 이 파일이 고치려는 바로 그 병이다.
 */
export const SPRITE_CORE: Record<string, number> = {
  rock: 0.98,
  gate: 0.97,
  bookCart: 1.0,
  leafPile: 0.75,
  jellyMound: 0.94,
  waterJet: 0.83,
  spellbookPile: 1.0,
  curtainFold: 0.7,
  pebbleCluster: 0.82,
  seesawLow: 0.82,
};

/**
 * 주인공 코어 비율 — **1.0(관대함 없음)**.
 *
 * 초상은 아이마다 생성되므로 빌드 시점에 실루엣을 잴 수 없다. 기준 초상을 재 봤더니
 * 다리 구간이 bbox 폭을 꽉 채웠다(실측 1.00). 추정으로 깎으면 «안 닿았는데 맞았다»가
 * 아니라 «닿았는데 안 맞았다»가 되는데, 후자는 아이가 규칙을 못 배운다.
 * 기존 계약 그대로 — **성공은 관대하게, 실패는 정확하게**(`hitGeometry.ts`).
 */
export const HERO_CORE = 1.0;

/** 코어 비율 조회 — 모르는 키는 1.0(안 깎는다) */
export function coreOf(key: string | undefined): number {
  return (key && SPRITE_CORE[key]) ?? 1;
}

/** 한 스프라이트의 그린 치수 — 폭 상한이 걸리면 `object-contain`처럼 높이도 같이 준다 */
function fit(nominalH: number, spriteAspect: number, maxW: number, aspectHW: number) {
  const wantW = nominalH * spriteAspect * aspectHW;
  if (wantW <= maxW) return { w: wantW, h: nominalH };
  return { w: maxW, h: nominalH * (maxW / wantW) };
}

/** 렌더가 넘기는 스프라이트 모양. `aspect`는 컷아웃이 돌려주는 bbox 종횡비(w/h) */
export type SpriteShape = { aspect: number; key?: string };

export type DodgeGeometry = {
  /** 주인공 — 폭은 %p 화면 폭, 높이는 % 화면 높이 */
  heroW: number;
  heroH: number;
  /** 낮은 장애물 */
  lowW: number;
  lowH: number;
  /** 높은 장애물(아치) */
  highW: number;
  highH: number;
  /** 아치 개구부 높이(% 화면 높이) — 숙인 주인공이 여기로 지나간다 */
  openingH: number;
  /** 주인공 중심에서 이 거리 안이면 낮은 장애물과 겹친 것(%p 화면 폭) */
  lowHalfSpan: number;
  /** 높은 장애물 겹침 반경 */
  highHalfSpan: number;
  /** 낮은 장애물을 넘었다고 볼 높이(% 화면 높이) — 그린 높이 + 여유 */
  lowClearY: number;
};

/**
 * 뷰포트와 스프라이트 모양에서 **그림 치수와 판정 폭을 한 번에** 낸다.
 *
 * @param aspectHW 스테이지 높이/너비 (`hitGeometry.aspectOf(box)`와 같은 값)
 * @param hero     주인공 초상. 없으면(로딩 전) 3:4로 가정 — 폰에서는 어차피 상한이 걸린다
 * @param low      낮은 장애물 스프라이트
 * @param high     높은 장애물 스프라이트. `highOpening`은 그 스프라이트에서 개구부가 차지하는 몫
 */
export function dodgeGeometry(
  aspectHW: number,
  hero: SpriteShape | null,
  low: SpriteShape | null,
  high: SpriteShape | null,
  highOpening: number,
): DodgeGeometry {
  const h = fit(HERO_H_PCT, hero?.aspect ?? 0.75, HERO_MAX_W_PCT, aspectHW);
  const l = fit(ROCK_H_PCT, low?.aspect ?? 1, OBSTACLE_MAX_W_PCT, aspectHW);

  // 아치는 **주인공에서 유도한다** — 숙인 키 위로 여유를 두고, 그 개구부가 스프라이트에서
  // 차지하는 몫으로 되나눠 전체 높이를 얻는다. 주인공이 상한에 걸려 작아지면 아치도 따라 준다.
  const openingH = h.h * DUCK_SCALE_Y * DUCK_CLEARANCE;
  const g = fit(openingH / highOpening, high?.aspect ?? 1, Infinity, aspectHW);

  const heroHalf = (h.w * HERO_CORE) / 2;
  return {
    heroW: h.w,
    heroH: h.h,
    lowW: l.w,
    lowH: l.h,
    highW: g.w,
    highH: g.h,
    openingH: g.h * highOpening,
    lowHalfSpan: heroHalf + (l.w * coreOf(low?.key)) / 2,
    highHalfSpan: heroHalf + (g.w * coreOf(high?.key)) / 2,
    lowClearY: l.h + LOW_CLEAR_MARGIN,
  };
}
