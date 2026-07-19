/**
 * [게임 배선] 게임 슬롯 — 어느 이야기의 어느 지점에 게임이 들어가는가
 * 계약: docs/superpowers/specs/2026-07-18-story-game-timing-contract.md (D4·D10)
 * 계획: docs/superpowers/plans/2026-07-18-story-game-integration-plan.md T2
 *
 * ## 키가 `theme.seed`인 이유
 * 24조합 = 6테마 × 4배경(seed)이고, "어느 배경 이야기의 어디에 게임을 넣나"가 저작 단위다.
 * ⚠️ 초안은 `"adventure.2"`를 "무지개 폭포"로 착각했는데, `adventure.goal.2`의 `2`는
 *    **goal 인덱스지 seed 인덱스가 아니다**(design-reviewer 2026-07-18).
 *    seed는 배경/에피소드를 정하고, 목표는 아이가 Q3에서 고른다 — 둘은 다른 축이다.
 *
 * ## 왜 `companionPalette.ts`에 안 넣나
 * 관심사 분리(팔레트=대사 저작 / 슬롯=인터랙션 배치)이고, 팔레트는 4,000줄 파일이라
 * 다른 세션이 저작 중일 때 충돌한다. 나중에 합치고 싶으면 그때 합칠 수 있다(one-way 아님).
 */
import { PREVIEW_AFTER_QUESTION } from "./storyConstants.ts";
import { postAnswerPresentation } from "./sceneProgress.ts";

/** 지금은 터뜨리기 1종. 게임이 늘면 여기에 추가된다 */
export type GameId = "pop";

export type GameSlot = {
  /**
   * 이 질문에 답한 직후 게임이 뜬다.
   * 금지 구간은 Q4(티저)·Q10(인터스티셜) 둘뿐 — `isSlotAllowedAt` 참조.
   * ⚠️ 초안 주석의 "Q2·Q6·Q8만 유효"는 **미검증 가정이었다**(2026-07-19 정정).
   *    실제 위기 비트는 **Q5·Q7**이고 코드는 이미 둘 다 허용한다.
   *    근거: `companionBeats.ts:9-20`, spec `2026-07-19-game-story-mapping.md` §1
   */
  afterQuestion: number;
  game: GameId;
  /** 2층 — 진입 서사 이유. 아이가 "왜 지금 이걸 하는지" 알게 한다 */
  intro: string;
  /** 3층 — 복귀 결과 접합. 게임 결과가 이야기로 이어진다 */
  outro: string;
  /** 저작 근거 — 검수용. 런타임 미사용 */
  reason: string;
};

/**
 * 슬롯을 둘 수 없는 질문.
 * - Q10: 인터스티셜(피날레 풀스크린)과 동시 개방 (`sceneProgress.ts` — completedSceneIndex===5)
 * - Q4: 미리보기 티저 경계 (`PREVIEW_AFTER_QUESTION`)
 * 문서 규칙이 아니라 **코드 가드**다 — 24조합을 사람이 저작할 때 조용히 깨지는 걸 막는다.
 */
export function isSlotAllowedAt(question: number): boolean {
  if (postAnswerPresentation(question) === "interstitial") return false;
  if (question === PREVIEW_AFTER_QUESTION) return false;
  return true;
}

/**
 * ⚠️ **이 테이블이 게임의 유일한 게이트다.** 비우면 게임은 어디서도 뜨지 않는다.
 * 초안엔 `VITE_STORY_GAME` flag도 있었으나 제거했다(2026-07-19) — 런칭 전이라 "프로덕션에서
 * 껐다 켜기"라는 flag 본래 목적이 없고, 테이블과 **중복 게이트**였다. 실제 비용도 치렀다:
 * 검증 조합이 2배(companion × game)가 되면서 "프로덕션 조합 미검증" 갭이 생겼다.
 *
 * key = `${theme}.${seed}`
 * T2는 **1조합만** 채운다 — 계약이 맞는지 검증하는 게 목적이고,
 * 24조합 전량 저작은 T5a다(게임이 여러 종이 된 뒤에 해야 매핑이 의미를 갖는다).
 */
export const GAME_SLOTS: Readonly<Record<string, GameSlot>> = {
  "adventure.0": {
    afterQuestion: 6,
    game: "pop",
    intro: "우아— 반짝이는 방울이 잔뜩 떠올랐어! 톡톡 터뜨려서 길을 열어 보자!",
    outro: "펑! 펑! 방울이 다 터지자 앞이 환해졌어. 이제 갈 수 있겠다!",
    reason: "Q6은 갈등 정점(Phase D)이고 장면3 경계다. 숲속 산책길에서 길이 막히는 상황과 맞는다.",
  },
};

/**
 * 이 테마·시드·질문에 게임이 있으면 슬롯을 돌려준다.
 * 슬롯이 없거나 금지 구간이면 `null` — 호출부는 현행 경로를 그대로 탄다.
 */
export function gameSlotFor(theme: string | undefined, seed: number | undefined, question: number): GameSlot | null {
  if (!theme || seed === undefined) return null;
  if (!isSlotAllowedAt(question)) return null;
  const slot = GAME_SLOTS[`${theme}.${seed}`];
  if (!slot || slot.afterQuestion !== question) return null;
  return slot;
}
