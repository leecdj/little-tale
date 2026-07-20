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

/**
 * 게임 종류. 늘리면 `registry.ts`의 `GAME_REGISTRY`가 `Record<GameId,...>`라
 * 등록 누락을 typecheck가 잡는다.
 * - `pop`   터뜨리기 — 탭 계열, 위기1(Q5)
 * - `dodge` 피하기   — 이동 계열, 위기1(Q5)
 * - `find`  살펴보기 — 관찰, 낌새(Q2). 위협 없는 탐색 게임(로스터 §7)
 */
export type GameId = "pop" | "dodge" | "find";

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
  /**
   * 3층 — **게임 결과만** 말한다. ⚠️ **이야기를 서술하지 않는다.**
   *
   * Q5 뒤에 게임을 놓으면 다음 턴 첫 버블이 이미 카드별 에코로 교체된다
   * (`companionTemplates.ts:196-199` — `say[0] = ep.obstaclePlay.echoes[bi][cardIdx]`).
   * 예: "뿅뿅! 무지개 방울을 터뜨리며 물가를 걸었어!"
   * outro가 같은 사건을 또 서술하면 아이는 **같은 장면을 두 번 듣는다**
   * (design-reviewer 2026-07-19, spec §8.2).
   *
   * 역할 분담: **outro = 게임 결과 / echo = 이야기 서술.**
   * 에코는 이미 카드별로 저작돼 있어 범용 outro보다 정확하다 — 죽이지 말고 살린다.
   */
  outro: string;
  /**
   * 진입 화면 시작 버튼 문구(선택). 없으면 게임 무관 기본값.
   * 조합의 카드 동사를 그대로 쓰면 아이가 뭘 할지 바로 안다.
   */
  playLabel?: string;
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
 *
 * ## 저작 규칙 (T5a 역산 + 비트별 배치 리서치 — spec `2026-07-20-game-8-roster.md` §7)
 * 1. **게임을 비트의 성격에 맞춰 놓는다** — 액션(pop·dodge)은 위기1(Q5)·위기2(Q7),
 *    **관찰(find)은 낌새(Q2)**, 리듬은 상승(Q6). ⚠️ 초안은 "Q2는 안 맞는다"였으나
 *    **틀렸다** — Q2는 관찰 게임의 자연 서식지다(22/24 조합이 "먼저 뭘 살펴볼까"). Q8만 비운다.
 * 2. **저작 대사가 이미 그 행동을 말하는 조합**을 고른다. 게임에 맞춰 대사를 고치지 않는다.
 * 3. `outro`는 게임 결과만 — 이야기 서술은 에코가 한다(`GameSlot.outro` 주석).
 */
export const GAME_SLOTS: Readonly<Record<string, GameSlot>> = {
  /**
   * 반짝 연못 — 무지개 방울이 앞을 가린다.
   * ⚠️ 초안은 `adventure.0 @ Q6`이었으나 **서사 접합이 없었다** — 그 자리 대사는
   *    "빛이 점점 커져! 어? 커다란 그림자가 휙 지나갔어!"로 방울과 무관하다.
   *    여기로 옮긴 이유는 아래 reason 참조(spec §4).
   */
  "magic.2": {
    afterQuestion: 5,
    game: "pop",
    intro: "자— 무지개 방울을 하나도 남기지 말고 톡톡 터뜨려 보자!",
    // 게임 결과만. "길이 열렸다" 같은 이야기 서술은 에코가 한다(§8.2)
    outro: "우아, 방울을 전부 터뜨렸어! 대단한걸?",
    playLabel: "터뜨리러 가자!",
    reason:
      "Q5는 위기1(obstaclePlay)이고, magic.explore.2.b의 저작 대사가 이미 " +
      '"무지개 방울이 잔뜩 부풀어 앞을 가려 버렸어" + 카드A "뿅뿅 터뜨리며 가자"다. ' +
      "게임을 만들 필요도 대사를 고칠 필요도 없는 유일한 조합 — 역산이 찾아낸 자리다.",
  },

  /**
   * 놀이터 — 시소가 앞을 가로막는다. **피하기(dodge)의 첫 스킨**(T5b-4).
   * ⚠️ 새 게임을 안 만든다 — magic.2가 pop을 쓰듯, 같은 dodge 컴포넌트에 카피만 바꿔 붙였다.
   *    이게 "게임 1종 + 스킨"의 실증이다(spec §9.5). 성공하면 이동 계열 9조합이 dodge 1종으로
   *    덮여 안 C(4종)가 성립한다.
   * ⚠️ 에셋(rock·arch)은 지금 magic/adventure와 공유다 — 이야기당 게임 1회라 아이는 비교
   *    못 하고, 테마별 전용 장애물 아트는 런칭 후 폴리시다(과투자 금지). reason 참조.
   */
  "friendship.0": {
    afterQuestion: 5,
    game: "dodge",
    intro: "앗, 놀이터에 커다란 시소가 앞을 막았네! 폴짝 뛰거나 쏙 숙여서 지나가 보자!",
    // 게임 결과만. "친구에게 갔어" 같은 이야기 서술은 에코가 한다(§8.2)
    outro: "휘잉! 시소를 요리조리 다 지나쳤어! 하나도 안 부딪혔네?",
    playLabel: "지나가 보자!",
    reason:
      "Q5 위기1이고 friendship.explore.0.b의 저작 대사가 " +
      '"커다란 시소가 앞을 딱 가로막았어" + 카드 "시소 밑으로 기어가자(숙이기)"·' +
      '"시소를 타고 폴짝 넘자(점프)"다. 시소는 넘거나 밑으로 지나가는 장애물이라 ' +
      "피하기의 점프/숙이기와 정확히 일치 — 대사를 고치지 않고 붙는다.",
  },

  /**
   * 시냇가 — 네잎클로버가 "보였다 숨었어". **살펴보기(find)의 첫 조합**(G5).
   * ⚠️ 게임을 **Q2(낌새)**에 놓는다 — 위기가 아니라 관찰이다(로스터 §7 배치 규칙).
   *    "보였다 숨었어"가 peek 메커니즘과 정확히 일치 — find 게임을 부른 자리.
   * ⚠️ 프로토타입은 CSS 은신처+반짝(테마 아트 없음). 조합별 클로버·둥지 아트는 에셋
   *    오버라이드(로스터 §2)에서.
   */
  "nature.0": {
    afterQuestion: 2,
    game: "find",
    intro: "어? 반짝이는 게 여기저기 숨었다 나왔다 해! 잘 보고 있다가 톡 찾아 보자!",
    // 게임 결과만. 이야기 진행은 다음 턴이 맡는다
    outro: "우아, 반짝이는 걸 다 찾았어! 눈이 반짝반짝하네!",
    playLabel: "찾아 보자!",
    reason:
      "Q2 낌새이고 nature.explore.0의 저작 대사가 " +
      '"네잎클로버가 보였다 숨었어! 먼저 어디부터 가 볼까?"다. "보였다 숨었어"가 ' +
      "find의 peek(잠깐 보였다 숨는 목표물) 메커니즘과 정확히 일치 — " +
      "관찰 게임을 Q2에 놓은 첫 실증(로스터 §7 배치 규칙).",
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
