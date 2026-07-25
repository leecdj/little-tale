/**
 * [가독] 스프라이트가 배경에서 떨어져 보이게 하는 테두리.
 *
 * ## 무엇이 문제였나 (24슬롯 전량 촬영, 2026-07-25)
 * 생성 스프라이트에는 이미 **흰 외곽선 3px**이 들어 있다(`gen_game_assets.mjs` CHROMAKEY 규약).
 * 그래서 어두운 세계에서는 잘 읽힌다. 문제는 **밝은 세계**다 — 흰 외곽선이 밝은 배경에 녹아
 * 사라진다. 최악은 `family.1`(catch): 흰 밀가루 뭉치가 흰 부엌 배경 위에 있어 아이가
 * **목표물이 어디 있는지 못 찾는다.** 같은 엔진인 `friendship.3`(소풍 언덕)은 멀쩡하다 —
 * 엔진 문제가 아니라 **스킨-배경 대비 문제**라 렌더 층에서 끝난다.
 *
 * 반대 방향의 실패도 있다. `adventure.3`(echo)의 폭탄은 어둠 연출로 `brightness(0.6)` +
 * 낮은 opacity가 걸려 **검은 폭탄이 검은 동굴에 묻힌다** — 밝은 데서 폰을 보는 아이에겐
 * 존재하지 않는 것과 같다.
 *
 * ## 처방 — 양방향 테두리
 * 흰 외곽선 **바깥에 먹색 테두리**를 한 겹 두른다(0 오프셋 drop-shadow = 실루엣을 따라 도는 후광).
 * 밝은 배경에서는 먹색이 잡아주고, 어두운 배경에서는 원래 흰 외곽선이 잡아준다.
 * → 어느 세계에 놓아도 목표물이 배경에서 떨어진다. 슬롯별 분기가 필요 없다.
 *
 * ⚠️ 이건 **렌더 전용**이다. 판정 반경(hitGeometry)·엔진 상태와 무관하다.
 */

/** 먹색 — DESIGN.md `--ink`(28 30% 22%)와 같은 색상환. 순수 흑보다 다정하다 */
const INK = "28 30% 22%";

/**
 * 목표물용 테두리 — "이건 만져야 하는 것".
 * 실루엣 밀착 1겹(형태를 또렷하게) + 살짝 퍼진 1겹(배경에서 띄운다).
 * @param cast 바닥으로 떨어지는 그림자(선택) — 게임별 기존 값을 그대로 이어 붙인다.
 */
export function targetRim(cast?: string): string {
  return [
    `drop-shadow(0 0 2px hsl(${INK} / 0.55))`,
    `drop-shadow(0 0 7px hsl(${INK} / 0.28))`,
    cast,
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * 위험물용 테두리 — "이건 만지면 안 되는 것".
 * 목표물보다 **한 단계 더 진하게** 둘러 어둠 속에서도 실루엣이 살아 있게 한다.
 * 어둠이 컨셉인 세계(echo 동굴)에서도 위험물만은 보여야 공정하다 — 안 보이는 위험은
 * 난이도가 아니라 불공정이다(game-design: 스테이크≠벌).
 */
export function hazardRim(cast?: string): string {
  return [
    `drop-shadow(0 0 2px hsl(0 0% 100% / 0.5))`,
    `drop-shadow(0 0 8px hsl(${INK} / 0.45))`,
    cast,
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * 주인공용 테두리 — 아이 자신의 캐릭터는 **어떤 배경에서도** 사라지면 안 된다.
 * `magic.1`(slide)에서 배경·길·주인공이 전부 같은 명도의 파스텔이라 캐릭터가 묻혔다.
 */
export function heroRim(cast?: string): string {
  return [
    `drop-shadow(0 0 2.5px hsl(0 0% 100% / 0.9))`,
    `drop-shadow(0 0 9px hsl(${INK} / 0.35))`,
    cast,
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * 어둠 연출 속 위험물의 **최저 가시성 바닥**.
 * echo는 진행도에 따라 어둠이 걷히는데(litFrac), 초반엔 폭탄이 거의 안 보였다.
 * 바닥을 깔아 "어둡지만 있다는 건 보인다"를 보장한다.
 */
export const HAZARD_MIN_OPACITY = 0.72;
/** 어둠 연출용 밝기 하한 — 이보다 어둡게 깎지 않는다 */
export const HAZARD_MIN_BRIGHTNESS = 0.85;
