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
import { CHARACTER_REVEAL_DEADLINE_QUESTION } from "./storyConstants.ts";
import { postAnswerPresentation } from "./sceneProgress.ts";
import type { ObstacleArt, LureArt, SparkleArt, RhythmArt, EchoArt, CatchArt, LeafArt, SlideArt, GameVariantParams, GameFullBgKey } from "../components/games/gameAssets.ts";

/**
 * 게임 종류. 늘리면 `registry.ts`의 `Record<GameId,...>`가 등록 누락을 typecheck로 잡는다.
 * - `sparkle` 반짝이 팡 — 통통 튀는 반짝이를 톡, 무지개 피날레(magic.2 Q5). game-design 스킬로 제작
 * - `dodge`   피하기   — 점프/숙이기(Q5)
 * - `lure`    유인      — 도토리를 놓아 수줍은 다람쥐를 친구로(friendship.1 Q5). 첫 비-액션 게임(로스터 §9)
 * - `rhythm`  리듬/스텝 — 발판이 박자에 맞춰 도착한 순간 톡, 폴짝+음계 상승(ST-C·G6). 첫 청각 주인공 게임
 * - `echo`    메아리 길찾기 — 깜깜 동굴을 톡 눌러 빛 파동을 퍼뜨려 발광석을 순서대로 이어 길을 밝힌다
 *             (adventure.3 Q5·G5·ST-D). 첫 발견형(어둠이 주인공). game-design 스킬로 제작.
 * - `catch`   소풍 잡기 — 바람에 떠오르는 소풍 물건을 톡 잡아 하단 돗자리에 모은다(friendship.3 Q5·
 *             G7·ST-D). 리서치 검증(관대·느린 상승·무벌 escape). game-design 스킬로 제작.
 * - `leaf`    낙엽 모으기 — 낙엽을 **쓸어(스와이프)** 중앙 더미로 모아 산을 쌓고 풍덩(nature.2·3 Q5·
 *             G8·ST-E). **로스터 유일 비-탭 제스처**. 리서치 검증(정적 트랩 회피·바람 돌풍 스테이크).
 * ⚠️ `pop`(PopGame·popEngine)은 sparkle이 대체했고 **2026-08-02에 삭제**했다(777줄).
 *    `GameId`에 없어 어떤 슬롯도 열 수 없는 도달 불가 코드였다(게임 감사 GAM-P1-007).
 * ⚠️ `find`(관찰) 폐기 — Q2 배치가 재미없어 제거(game-design 스킬: 게임은 Q5+, 놀이터).
 */
export type GameId = "sparkle" | "dodge" | "lure" | "rhythm" | "echo" | "catch" | "leaf" | "slide";

export type GameSlot = {
  /**
   * 이 질문에 답한 직후 게임이 뜬다.
   * 금지 구간은 리빌 턴(Q1~Q2)·Q10(인터스티셜) 둘뿐 — `isSlotAllowedAt` 참조.
   * ⚠️ 초안 주석의 "Q2·Q6·Q8만 유효"는 **미검증 가정이었다**(2026-07-19 정정).
   *    실제 위기 비트는 **Q5·Q7**이고 코드는 이미 둘 다 허용한다.
   *    근거: `companionBeats.ts:9-20`, spec `2026-07-19-game-story-mapping.md` §1
   */
  afterQuestion: number;
  game: GameId;
  /**
   * [ADR-0016] intro/outro/playLabel 필드는 **없다** — 셸은 서사를 말하지 않는다.
   * 데모 시절 셸이 챗을 모사하던 유산이라, 실제 챗 배선 후엔 같은 사건을 두 화자가
   * 두 번 말했다(위기=챗 위기 버블, 해결=챗 result/에코가 이미 말한다 — 음성 포함).
   * 진입은 카드 탭("~하자!" 청유형 = 놀이 승낙) → 포털 의식, 복귀는 자동이다.
   * 게임 세계가 챗 서사와 맞는지는 **팔레트 위기 비트 ↔ 스킨 정합 감사**가 담당한다.
   */
  /**
   * 이 슬롯의 장애물 아트 오버라이드(선택). 없으면 게임 기본 스프라이트.
   * "시소인데 바위" 같은 대사-아트 불일치를 슬롯별로 해소한다(로스터 spec §2·§8).
   * dodge만 소비 — sparkle 등 장애물 없는 게임은 무시한다.
   */
  obstacleArt?: ObstacleArt;
  /**
   * 유인(lure) 게임의 슬롯별 대상·먹이 아트(선택). 대사 명사와 일치(§9.6 결정).
   * lure만 소비 — 다른 게임은 무시한다. obstacleArt와 별도 필드(dodge 무접촉·additive).
   */
  lureArt?: LureArt;
  /**
   * 반짝이 팡(sparkle)의 슬롯별 스킨(선택, ST-B) — 목표물 룩·배경. 대사 명사와 일치(배정표 A.1).
   * sparkle만 소비 — 없으면 현행(무지개 방울·밤하늘). obstacleArt·lureArt와 같은 additive 채널.
   */
  sparkleArt?: SparkleArt;
  /**
   * 리듬/스텝(rhythm)의 슬롯별 발판·배경 스킨(선택, ST-C). 대사 명사와 일치(축 0).
   * rhythm만 소비 — 없으면 기본(버섯·마법 숲). 다른 채널과 같은 additive 원리.
   */
  rhythmArt?: RhythmArt;
  /**
   * 메아리 길찾기(echo)의 슬롯별 스킨(선택, ST-D) — 배경(어둠)·발광석·바위. echo만 소비.
   * 없으면 기본(깜깜 동굴·수정·바위). 다른 채널과 같은 additive 원리.
   */
  echoArt?: EchoArt;
  /**
   * 소풍 잡기(catch)의 슬롯별 스킨(선택, ST-D) — 배경·물건들. catch만 소비. additive.
   */
  catchArt?: CatchArt;
  /**
   * 낙엽 모으기(leaf)의 슬롯별 스킨(선택, ST-E) — 배경·낙엽들. leaf만 소비. additive.
   */
  leafArt?: LeafArt;
  /**
   * 미끄럼길 밝히기(slide)의 슬롯별 스킨(선택, ST-F) — 배경(깜깜한 세계). slide만 소비. additive.
   */
  slideArt?: SlideArt;
  /**
   * 카드 변형(§11.2) — `[카드A용, 카드B용]`(A=팔레트 options[0], B=options[1]).
   * 아이가 고른 카드의 판타지를 게임이 그대로 플레이하게 **스킨·연출 파라미터**를 바꾼다.
   * (카피 변형은 ADR-0016으로 소멸 — 셸이 말을 안 하므로 바꿀 카피가 없다.)
   * **엔진 분기 오염 금지** — 조작은 1개 유지, 판타지·연출만 카드를 따른다.
   * 빈 객체 `{}` = 기본 그대로. 적용은 `resolveGameSlot`이 한다 — 폴백 카드
   * (팔레트 id 없음)는 cardIdx가 null이라 자동으로 기본(§11.4 회귀 0).
   */
  variants?: [GameSlotVariant, GameSlotVariant];
  /**
   * 연출 파라미터(렌더 층 전용) — 보통 `resolveGameSlot`이 variant에서 채워 넣는 **출력 필드**.
   * GameStage → 게임 컴포넌트로 흘러간다. 엔진은 모른다.
   */
  variantParams?: GameVariantParams;
  /** 저작 근거 — 검수용. 런타임 미사용 */
  reason: string;
};

/** 카드 한 장에 대한 변형 — 모두 선택. 없는 필드는 기본 슬롯 값을 쓴다(§11.2 계약) */
export type GameSlotVariant = {
  /** 스킨 채널 — 카드의 명사에 맞는 아트로 갈아끼운다(예: 도토리→꽃잎) */
  obstacleArt?: ObstacleArt;
  lureArt?: LureArt;
  rhythmArt?: RhythmArt;
  echoArt?: EchoArt;
  catchArt?: CatchArt;
  leafArt?: LeafArt;
  slideArt?: SlideArt;
  /** 연출 파라미터 — 렌더 층 전용(gameAssets.ts 주석 참조) */
  params?: GameVariantParams;
};

/**
 * 슬롯에 카드 변형을 적용해 **평평한 GameSlot**으로 돌려준다 — 소비부(GameStage 렌더)는
 * variant의 존재를 모른 채 기존 필드만 읽는다(§11.2 "gameSlotFor 시그니처 불변" 결정).
 * @param cardIdx 아이가 고른 카드의 위치(0=A, 1=B). **팔레트 출처가 아닐 때는 null** —
 *   Q5 폴백 카드(id 없음)는 텍스트가 슬롯과 무관하므로 variant를 태우지 않는다(§11.4).
 */
export function resolveGameSlot(slot: GameSlot, cardIdx: 0 | 1 | null): GameSlot {
  const v = cardIdx === null ? undefined : slot.variants?.[cardIdx];
  if (!v) return slot;
  return {
    ...slot,
    obstacleArt: v.obstacleArt ?? slot.obstacleArt,
    lureArt: v.lureArt ?? slot.lureArt,
    rhythmArt: v.rhythmArt ?? slot.rhythmArt,
    echoArt: v.echoArt ?? slot.echoArt,
    catchArt: v.catchArt ?? slot.catchArt,
    leafArt: v.leafArt ?? slot.leafArt,
    slideArt: v.slideArt ?? slot.slideArt,
    variantParams: v.params ?? slot.variantParams,
  };
}

/**
 * 이 질문에 답한 직후에 게임을 띄워도 되는가.
 *
 * 금지 구간 둘:
 *  · **리빌 턴**(Q1~Q2) — 편지가 주인공을 데려오는 자리다(ADR-0045). 한 턴에 사건이 둘이면
 *    아이는 둘 다 흘려보낸다. 리빌은 마감 자리(Q2)까지 언제든 열릴 수 있으므로 구간으로 막는다.
 *  · **인터스티셜**(Q10) — 장면 전환이 그 자리를 이미 쓴다.
 *
 * [ADR-0045] 옛 금지 구간은 Q4(티저 편지)였다. 티저가 사라지면서 그 턴은 풀렸다 —
 * 다만 저작된 슬롯은 전부 Q5라(`afterQuestion: 5` × 24) 이 변경으로 **실제 배치는 하나도
 * 움직이지 않는다**. 게임은 몰입 뒤 Q5+에 놓는다는 규율(game-design)이 여전히 1차 게이트다.
 */
export function isSlotAllowedAt(question: number): boolean {
  if (postAnswerPresentation(question) === "interstitial") return false;
  if (question <= CHARACTER_REVEAL_DEADLINE_QUESTION) return false;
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
 *    리듬은 상승(Q6). ⚠️ 게임은 몰입 뒤 Q5+에 놓는다(game-design 스킬). Q2는 너무 이르고,
 *    관찰 게임이 재미없어 폐기됐다. Q8(성공 축하)·리빌 턴(Q1~Q2)·Q10만 게임 금지.
 * 2. **저작 대사가 이미 그 행동을 말하는 조합**을 고른다. 게임에 맞춰 대사를 고치지 않는다.
 *    → 24조합 실제 장애물 대사 명사 인덱스 + 라이브 슬롯 카피 실증 = 로스터 spec **§8**.
 * 3. 서사는 챗이 전담한다(ADR-0016) — 슬롯은 배치·스킨·변형 파라미터만 가진다.
 */
export const GAME_SLOTS: Readonly<Record<string, GameSlot>> = {
  /**
   * 산책길 — 낙엽 더미에 폭 빠졌다(ST-B 배정표 #1). dodge 점프 전용 + 낙엽 스킨.
   * 카드 B "데굴데굴 굴러 나오자"는 **이동 연출 변형**(dodgeLocomotion=roll — 점프 조작 불변,
   * 장애물 사이를 구르며 전진). ⚠️ A.0-5 프로토 게이트 — 아이 판정 실패 시 카드 재저작 후퇴.
   */
  "adventure.0": {
    afterQuestion: 5,
    game: "dodge",
    obstacleArt: { low: "leafPile", jumpOnly: true, dodgePattern: "even", dodgeGlow: "dawn", bg: "walkPathDawn" },
    variants: [
      {},
      {
        params: { dodgeLocomotion: "roll" },
      },
    ],
    reason:
      'Q5 위기1 · adventure.ep0.obstacle 대사 "낙엽 더미에 폭 빠졌어… 어떻게 나오지?" + ' +
      '카드 A"폴짝 뛰어나오자"/B"데굴데굴 굴러 나오자"(배정표 #1). 시소 선례로 jumpOnly, ' +
      "구르기는 이동 연출 변형(A.0-5 — 조작 불변). " +
      "ST-H 접음(아이 판정 전 철회, 2026-07-23), 세상 변화만 존속 — 어둠 추격은 끝판 스테이크가 " +
      "감당이 안 돼(검수 2연속 FAIL: 한 실수에 칸 2개) 걷어내고 dodgeGlow만 켠다. " +
      "카드 A/B는 조작이 그대로라 안 건드림(선택→반영 유지).",
  },

  /**
   * 마법 숲 — 점프 버섯이 잔뜩(ST-C 배정표 #5). **rhythm(G6) 1호 슬롯** — 신규 종.
   * 대사가 "밟을 때마다 뿅뿅 튀어 올라"라 박자 게임과 정확히 맞는 유일 조합(A.1).
   * 축 0 표: 목표물=점프 버섯 발판 / 위험물=없음(미스는 타이밍 판정 자체 — 창 밖 탭=칸 -1) /
   * 피날레=버섯길 완주+셸 celebrate / 배경=마법 숲 저녁(아기 별 스토리 톤).
   * 카드 A 폴짝 건너뛰기 / B 박자에 맞춰 사뿐사뿐 — 같은 조작(정점 탭). 서사 차이는 챗 에코가 전담(ADR-0016).
   * ⚠️ 신규 종 아이 판정 게이트(§13) — 실패 시 이 슬롯은 dodge 스킨으로 후퇴.
   */
  "magic.0": {
    afterQuestion: 5,
    game: "rhythm",
    rhythmArt: { pad: "mushroomPad", bg: "magicForest" },
    reason:
      'Q5 위기1 · magic.ep0.obstacle 대사 "점프 버섯이 뿅뿅 튀어 올라" + 카드 A"🐸 폴짝폴짝 건너뛰자!"/' +
      'B"🎵 통통 박자에 맞춰 가자!"(배정표 #5). 게임 뒤 이야기 서술은 에코(아기 별·요정 반응)가 잇는다.',
  },

  /**
   * 마법사 탑 — 계단이 미끄럼틀로 변신(ST-F). **slide 엔진**(G9): 아래로 쓸어 깜깜한 미끄럼길을
   * 앞으로 밝히면 주인공이 빛을 타고 씽 내려간다. 카드 동사("미끄러져 내려가자")=조작(밝혀서 미끄러지기)이
   * 일치 — 이전 dodge(책 뛰어넘기)는 카드↔조작 부정합이라 교체(2-axis 정합 감사, 2026-07-23).
   * 두 카드 모두 "미끄러져 내려가기"라 slide 하나로 수렴 — 변형 불필요(조작·연출 동일).
   */
  "magic.1": {
    afterQuestion: 5,
    game: "slide",
    slideArt: { bg: "magicTower" },
    reason:
      'Q5 위기1 · magic.ep1.obstacle 대사 "계단→미끄럼틀" + 카드 A"씽~ 미끄러져 내려가자"/' +
      'B"손 번쩍 들고 슝 내려가자"(배정표 #6). 둘 다 미끄럼 — 아래로 쓸어 빛길을 밝히는 slide 엔진으로 정합.',
  },

  /**
   * 하늘 사탕성 — 젤리 길이 통통(ST-B 배치2 #8, A.5). dodge jumpOnly + 젤리 언덕 스킨.
   * B "데굴데굴 굴러가자" = roll 이동 연출 재사용(#1과 동일 변형 층).
   */
  "magic.3": {
    afterQuestion: 5,
    game: "dodge",
    obstacleArt: { low: "jellyMound", jumpOnly: true, dodgePattern: "even", dodgeGlow: "rainbow", bg: "candyCastleSky" },
    variants: [
      {},
      {
        params: { dodgeLocomotion: "roll" },
      },
    ],
    reason:
      'Q5 위기1 · magic.ep3.obstacle 대사 "젤리 길" + 카드 A"푹신 점프로 건너자"/' +
      'B"데굴데굴 굴러가자"(배정표 #8). 시소 선례 jumpOnly + roll 연출 재사용(A.0-5).',
  },

  /**
   * 거실 살금 — 미끄러운 마루(ST-C 리듬/스텝, A.1 #9). rhythm + 방석 발판·거실 밤 스킨.
   * Q5 위기1 · family.ep0 "미끄러운 마루(댕댕이 깨움) 살금살금 건너기" + 카드 A"양말 벗고 맨발로
   * 콩콩"/B"펭귄처럼 뒤꿈치로 쫑쫑"(family.ep0.obstacle) — 둘 다 박자 맞춰 발 딛기 = 리듬 정합.
   * 배경의 자는 강아지 = 크라이시스 정합(깨우면 안 됨 → 소리 없이 박자 타며 건넌다).
   */
  "family.0": {
    afterQuestion: 5,
    game: "rhythm",
    rhythmArt: { pad: "cushionPad", bg: "livingRoomNight" },
    reason:
      'Q5 위기1 · family.ep0 미끄러운 마루(살금살금 건너기) + 카드 A"🧦 양말 벗고 맨발로 콩콩"/' +
      'B"🐧 펭귄처럼 뒤꿈치로 쫑쫑"(family.ep0.obstacle) — 둘 다 박자 맞춰 발 딛기 = 리듬 정합. ' +
      "스킨: 방석 발판+거실 밤(자는 강아지=크라이시스 정합). 온보딩은 리듬 엔진 자동 상속(§13.4).",
  },

  /**
   * 부엌 밀가루 — 밀가루 눈밭(ST-C 리듬/스텝, A.1 #10). rhythm + 밀가루 더미 발판·밀가루 부엌 스킨.
   * Q5 위기1 · family.ep1 "밀가루 봉투가 펑! 부엌이 온통 밀가루 눈밭이라 앞이 안 보여" + 카드
   * A"발자국 콩콩 찍으며 건너자"/B"밀가루 유령처럼 걷자"(family.ep1.obstacle) — 둘 다 박자 맞춰
   * 발 딛기 = 리듬 정합.
   */
  "family.1": {
    afterQuestion: 5,
    game: "catch",
    catchArt: { bg: "kitchenFlour", items: ["flourMound"] },
    reason:
      'Q5 위기1 · family.ep1 "밀가루 봉투 펑 → 밀가루 뭉게구름 둥실 떠오름" + 카드 A"❄️ 톡톡 잡아 ' +
      '그릇에 담자"/B"👻 유령처럼 휘휘 잡자"(family.ep1.obstacle) — 둘 다 떠오른 것 톡 잡기 = catch 정합. ' +
      "[T8] 리듬→catch 재분배(catch 1→2, companion 위기·bookProse 재프레임 동반). 스킨: 밀가루 뭉치 재사용+밀가루 부엌.",
  },

  /**
   * 마당 그네 — 스프링클러 물줄기(ST-B 배치2 #11, A.5). dodge jumpOnly + 물줄기 아치 스킨.
   * B "무지개 사이로 빠져나가자" = 무지개 궤적 연출(카드의 판타지를 주인공 궤적으로).
   */
  "family.2": {
    afterQuestion: 5,
    game: "dodge",
    obstacleArt: { low: "waterJet", jumpOnly: true, dodgePattern: "even", dodgeGlow: "rainbow", bg: "yardSprinkler" },
    variants: [
      {},
      {
        params: { dodgeTrail: "rainbow" },
      },
    ],
    reason:
      'Q5 위기1 · family.ep2.obstacle 대사 "물줄기 가로막음" + 카드 A"물방울 맞으며 뛰어가자"/' +
      'B"무지개 사이로 빠져나가자"(배정표 #11). 물줄기 아치=점프 전용, B는 무지개 궤적 연출.',
  },

  /**
   * 포근한 침대방 — 베개 깃털 눈보라(ST-B 배치2 #12, A.5). sparkle fluff 룩 + 밤 침실 배경 +
   * 위험물=알람시계(밤에 울리면 안 돼) + 피날레=별빛 아치(밤 침실에 무지개 부정합 — R6c 교훈 선적용).
   * 카드 B는 재저작("이불 돌돌"→"살살 쓸어내기" — 배정표 A.2).
   */
  "family.3": {
    afterQuestion: 5,
    game: "sparkle",
    sparkleArt: { look: "fluff", bg: "bedroomNight", hazard: "alarmClock", finale: "starglow", motion: "drift" },
    // [T5] 깃털 기본 FX = blow(터지지 않고 작아지며 후~ 날아감). 이전엔 폴백이 burst라 "깃털이 터지는"
    // 모순(사용자 검수). 카드A=blow(동일)·카드B=waft. 깃털은 절대 burst 안 함.
    variantParams: { sparkleStyle: "blow" },
    variants: [
      { params: { sparkleStyle: "blow" } },
      {
        params: { sparkleStyle: "waft" },
      },
    ],
    reason:
      'Q5 위기1 · family.ep3.obstacle 대사 "깃털 눈보라" + 카드 A"깃털을 후 불자"(blow — 불기는 태블릿 ' +
      '제스처 불가라 톡-후-둥실이 최선 근사, 유지)/B"깃털을 톡톡 날리자"(2026-07-24 카드동사↔조작 정합 ' +
      '재저작 — 옛 "살살 쓸어내기"는 leaf 스와이프 제스처라 tap 엔진과 충돌). ' +
      "위험물=알람시계·피날레=별빛(A.5 스킨 4요소 정합).",
  },

  /**
   * 시냇가 — 물고기 물보라가 앞을 가린다(ST-B 배정표 #2). sparkle 물방울 스킨 + 시냇가 낮 배경.
   * 카드 B는 재저작("메롱 빠져나가기"→"물방울 팡팡" — §11.2 재저작 예외, 배정표 A.2).
   */
  "adventure.1": {
    afterQuestion: 5,
    game: "sparkle",
    sparkleArt: { look: "spray", bg: "streamDay", hazard: "pufferfish", finale: "splash", motion: "bounce", twoStage: true },
    reason:
      'Q5 위기1 · adventure.ep1.obstacle 대사 "물보라 때문에 앞이 안 보여" + 카드 A"물장구로 ' +
      '맞받아치자"/B"물방울 팡팡 튀기며 가자"(재저작, 배정표 A.2). 탭=물방울 팡이 이 순간의 게임 버전.',
  },

  /**
   * 초록 언덕 — 민들레 홀씨가 앞을 가린다(ST-B 배정표 #3). sparkle 홀씨 스킨 + 언덕 낮 배경.
   * A=blow(후~ 불기, magic.2-B 변형 재사용) / B=waft(나비처럼 살랑 — 새 FX, 렌더만).
   */
  "adventure.2": {
    afterQuestion: 5,
    game: "sparkle",
    sparkleArt: { look: "fluff", bg: "meadowDay", hazard: "bee", motion: "spiral" },
    variants: [
      { params: { sparkleStyle: "blow" } },
      {
        params: { sparkleStyle: "waft" },
      },
    ],
    reason:
      'Q5 위기1 · adventure.ep2.obstacle 대사 "하얀 홀씨(에취)" + 카드 A"후~ 불며 달리자"/' +
      'B"나비처럼 살랑 가자"(배정표 #3). A=blow 재사용, B=waft 젠틀 FX — 둘 다 탭 조작 불변.',
  },

  /**
   * 깜깜 동굴 — 메아리로 길 밝히기(ST-D G5 신규 엔진 echo, 배정표 A.1). echo + 발광석·바위·동굴 스킨.
   * Q5 위기1 · adventure.ep3 "동굴이 깜깜해 길이 안 보임 → 사랑해~/랄랄라~ 외치니 메아리가 큰 길을
   * 알려 줬어" + 카드 A"📣 사랑해~ 외치자"/B"🎵 랄랄라~ 노래하자"(adventure.ep3.obstacle) — 둘 다
   * 소리(메아리)로 어둠 속 길을 밝히기 = echo 정합. 첫 발견형 게임(어둠이 주인공).
   */
  "adventure.3": {
    afterQuestion: 5,
    game: "echo",
    echoArt: { bg: "caveDark", stone: "glowCrystal", decoy: "caveBomb" }, // [T4] rock→진짜 폭탄(움직임)
    reason:
      'Q5 위기1 · adventure.ep3 "깜깜 동굴, 사랑해~/랄랄라~ 외치니 메아리가 큰 길을 알려 줬어" + ' +
      '카드 A"📣 사랑해~ 외치자"/B"🎵 랄랄라~ 노래하자"(adventure.ep3.obstacle) — 둘 다 소리(메아리)로 ' +
      "어둠 속 길 밝히기 = echo 정합. 신규 엔진 echoEngine(어둠 톡→빛 파동→발광석 잇기). 온보딩 내장(§13.4).",
  },

  /**
   * 반짝 연못 — 무지개 방울이 앞을 가린다.
   * ⚠️ 초안은 `adventure.0 @ Q6`이었으나 **서사 접합이 없었다** — 그 자리 대사는
   *    "빛이 점점 커져! 어? 커다란 그림자가 휙 지나갔어!"로 방울과 무관하다.
   *    여기로 옮긴 이유는 아래 reason 참조(spec §4).
   */
  "magic.2": {
    afterQuestion: 5,
    game: "sparkle",
    sparkleArt: { motion: "bounce", twoStage: true }, // [ST-G G-4] 캐논 "통통 튀는 방울" + [G-5] 2단 팝
    // 카드 변형(§11.2): B "후~ 크게 불며 가자" = 같은 톡인데 방울이 터지지 않고 바람에 둥실
    // 날아간다(blow FX — 렌더 층만, popAt 동일). A는 기본.
    variants: [
      {},
      {
        params: { sparkleStyle: "blow" },
      },
    ],
    reason:
      "Q5 위기1이고 magic.explore.2.b 대사가 " +
      '"무지개 방울이 잔뜩 부풀어 앞을 가려 버렸어" + 카드A "뿅뿅 터뜨리며 가자"다. ' +
      "반짝이 팡(통통 튀는 반짝이를 톡 → 무지개)이 이 순간의 마법 버전 — pop을 대체(game-design 스킬).",
  },

  /**
   * 소풍 언덕 — 바람에 떠오른 소풍 물건(ST-D G7 신규 엔진 catch, 배정표 #16). catch + 소풍 물건·언덕 스킨.
   * Q5 위기1 · friendship.ep3 "바람이 휘잉! 돗자리 위 물건들이 두둥실 떠올랐어!" + 카드
   * A"🏃 폴짝 뛰어 잡자"/B"🧺 바구니로 받아 내자"(friendship.ep3.obstacle) — 탭=톡 잡기로 매핑.
   * [정합 재저작 2026-07-24] 옛 픽션("돗자리가 날아감→잡기")은 화면(돗자리 고정·물건이 떠오름)과
   * 부정합이라 팔레트를 게임에 맞춰 재저작(감사 spec 2026-07-24, 사용자 확정 문안) — 서사 브리지
   * 없이 화면과 1:1. 리서치 검증(2026-07-23): 관대 판정·느린 상승·무벌 escape. 피날레=소풍상 완성.
   */
  "friendship.3": {
    afterQuestion: 5,
    game: "catch",
    catchArt: { bg: "picnicHill", items: ["sandwich", "picnicApple", "juiceCup"] },
    reason:
      'Q5 위기1 · friendship.ep3 "바람에 돗자리 위 소풍 물건들이 떠오름" + 카드 A"🏃 폴짝 뛰어 잡자"/' +
      'B"🧺 바구니로 받아 내자"(friendship.ep3.obstacle, 2026-07-24 정합 재저작) — 탭=톡 잡기로 ' +
      "자연 매핑. 신규 엔진 catchEngine(떠오르는 물건 톡 잡기, 리서치 검증 튜닝). 온보딩 내장(§13.4).",
  },

  /**
   * 잔디 운동장 — 스프링클러 물줄기(ST-B 배치3 #15, A.6). family.2와 같은 스킨 클러스터(재사용).
   */
  "friendship.2": {
    afterQuestion: 5,
    game: "dodge",
    obstacleArt: { low: "waterJet", jumpOnly: true, dodgePattern: "even", dodgeGlow: "sunset", bg: "schoolField" },
    variants: [
      {},
      {
        params: { dodgeTrail: "rainbow" },
      },
    ],
    reason:
      'Q5 위기1 · friendship.ep2.obstacle 대사 "물줄기 가로막음" + 카드 A"물줄기 사이로 뛰자"/' +
      'B"무지개 사이로 빠지자"(배정표 #15). family.2와 동일 계열 — waterJet·무지개 궤적 재사용.',
  },

  /**
   * 도서관 — 책수레가 길목을 막았다(ST-B 배치3 #17, A.6). **첫 풀 dodge**(점프+숙이기 모두):
   * 수레 밑은 시소와 달리 자연 개구부(바퀴·다리)라 숙이기 어포던스가 성립(배정표 #17).
   * 카드 B는 재저작("살살 밀어 옮기기"→"옆으로 폴짝" — A.2). 정숙 테마(도서관).
   */
  "growth.0": {
    afterQuestion: 5,
    game: "dodge",
    // 수레 밑 개구부 ≈ 하단 40%(생성 프롬프트 고정) — DUCK_GAP/0.4 시각 정렬. E2E로 육안 보정.
    obstacleArt: { low: "spellbookPile", high: "bookCart", highOpening: 0.4, dodgePattern: "even", dodgeGlow: "window", bg: "libraryQuiet" },
    // ⚠️ 풀 dodge(점프+숙이기) — "카드=유일 동작" 관행이 처음 안 맞는 슬롯(reviewer 2026-07-22).
    //    동작 안내는 무언어 온보딩(게임 내 어포던스)이 담당한다(ADR-0016).
    reason:
      'Q5 위기1 · growth.ep0.obstacle 대사 "책수레가 떡 막았어(조용히)" + 카드 A"수레 밑으로 살금 ' +
      '기어가자"(숙이기)/B"수레 옆으로 폴짝 지나가자"(재저작, A.2). 수레=high(밑 개구부)·책더미=low — ' +
      "점프+숙이기 온전한 첫 슬롯.",
  },

  /**
   * 작은 무대 — 커튼 자락이 앞을 가렸다(ST-B 배치3 #18, A.6). dodge jumpOnly + 커튼 스킨.
   * B "빙글빙글 돌아 빠지자" = roll 이동 연출 재사용(회전 — A.0-5).
   */
  "growth.1": {
    afterQuestion: 5,
    game: "dodge",
    obstacleArt: { low: "curtainFold", jumpOnly: true, dodgePattern: "even", dodgeCollect: true, dodgeGlow: "spotlight", bg: "stageCurtain" },
    variants: [
      {},
      {
        params: { dodgeLocomotion: "roll" },
      },
    ],
    reason:
      'Q5 위기1 · growth.ep1.obstacle 대사 "커튼" + 카드 A"재주넘기로 폴짝 넘자"/B"빙글빙글 돌아 ' +
      "빠지자\"(배정표 #18). 커튼 자락=low 점프 전용, B는 roll 연출 재사용.",
  },

  /**
   * 미술 물감 — 물감 웅덩이(ST-C 리듬/스텝, A.1 #21). rhythm + 물감 방울 발판·미술 교실 스킨.
   * Q5 위기1 · growth.ep2 "물감 웅덩이가 앞을 막아 → 손도장/발도장 콩콩 찍으며 건너기" + 카드
   * A"손도장 콩콩 찍으며 건너자"/B"발도장 콩콩 찍으며 건너자"(growth.ep2.obstacle) — 둘 다 박자
   * 맞춰 도장 찍기 = 리듬 정합.
   */
  "growth.2": {
    afterQuestion: 5,
    game: "rhythm",
    rhythmArt: { pad: "paintBlob", bg: "artRoomPaint" },
    // [카드↔아트 정합 2026-07-26] "손바닥"과 "발바닥"이 같은 물감 방울로 나왔다.
    // 발판 자체는 중립(물감)이 맞지만 **찍히는 자국**은 카드를 따라야 한다. 조작 불변.
    variants: [
      { rhythmArt: { pad: "handPrintPad", bg: "artRoomPaint" } },
      { rhythmArt: { pad: "footPrintPad", bg: "artRoomPaint" } },
    ],
    reason:
      'Q5 위기1 · growth.ep2 물감 웅덩이(도장 찍으며 건너기) + 카드 A"🖐️ 손도장 콩콩 찍으며 ' +
      '건너자"/B"👣 발도장 콩콩 찍으며 건너자"(growth.ep2.obstacle) — 둘 다 박자 맞춰 도장 찍기 = ' +
      "리듬 정합. 스킨: 무지개 물감 방울 발판+미술 교실(바닥 손·발도장). 온보딩 리듬 엔진 상속(§13.4).",
  },

  /**
   * 자전거 동산 — 울퉁불퉁 자갈밭(ST-B 배치3 #20, A.6). dodge jumpOnly + 자갈 무더기 스킨.
   */
  "growth.3": {
    afterQuestion: 5,
    game: "dodge",
    obstacleArt: { low: "pebbleCluster", jumpOnly: true, dodgePattern: "even", dodgeGlow: "dawn", bg: "bikeHill" },
    reason:
      'Q5 위기1 · growth.ep3.obstacle 대사 "울퉁불퉁 자갈밭" + 카드 A"🦘 성큼성큼 크게 뛰어넘자"/' +
      'B"🐰 콩콩 가볍게 뛰어넘자"(2026-07-24 카드동사↔조작 정합 재저작 — 옛 "지그재그로 피해/천천히"는 ' +
      "점프 엔진과 어긋나 대담·가볍게 두 점프로. 자갈밭=낮은 장애물이라 둘 다 점프, 카드그림도 맨발 점프).",
  },

  /**
   * 시냇가 진흙 — 진흙탕 징검다리(ST-C 리듬/스텝, A.1 #19). rhythm + 넓적 나뭇잎 발판·시냇가 스킨.
   * Q5 위기1 · nature.ep0 "진흙탕이 질퍽질퍽 → 맨발로 뽁뽁/넓적 나뭇잎 징검다리 밟으며 건너기" +
   * 카드 A"맨발로 뽁뽁 걸어가자"/B"나뭇잎을 밟으며 가자"(nature.ep0.obstacle) — 둘 다 박자 맞춰
   * 발 딛기 = 리듬 정합. 발판=밟고 건너는 넓적 나뭇잎(양 카드 공통 스텝 타깃).
   */
  "nature.0": {
    afterQuestion: 5,
    game: "rhythm",
    rhythmArt: { pad: "leafStep", bg: "creekMud" },
    // [카드↔아트 정합 2026-07-26] 카드가 **다른 물건**을 말하는데 발판 그림이 하나였다 —
    // A는 "맨발"인데 화면엔 나뭇잎이 깔렸다. A만 진흙 디딤(맨발 자국)으로 가른다.
    // 조작(박자 맞춰 딛기)은 완전히 불변 — 스킨 채널만 바뀐다(§11.2 계약).
    variants: [
      { rhythmArt: { pad: "mudStep", bg: "creekMud" } },
      {},
    ],
    reason:
      'Q5 위기1 · nature.ep0 진흙탕(맨발 뽁뽁/나뭇잎 징검다리 밟으며 건너기) + 카드 A"🦶 맨발로 ' +
      '뽁뽁 걸어가자"/B"🌿 나뭇잎을 밟으며 가자"(nature.ep0.obstacle) — 둘 다 박자 맞춰 발 딛기 = ' +
      "리듬 정합. 스킨: 넓적 나뭇잎 발판+시냇가 진흙탕(연잎 징검다리). 온보딩 리듬 엔진 상속(§13.4).",
  },

  /**
   * 꽃밭 — 민들레 홀씨 구름(ST-B 배치3 #22, A.6). sparkle 홀씨 클러스터 전체 재사용
   * (fluff 룩·meadowDay 배경·bee 위험물 — adventure.2와 동일). 피날레=무지개 기본(꽃밭 하늘 정합).
   * 카드 B는 재저작("데굴데굴"→"톡톡 터뜨리기" — A.2).
   */
  "nature.1": {
    afterQuestion: 5,
    game: "sparkle",
    sparkleArt: { look: "fluff", bg: "meadowDay", hazard: "bee", motion: "drift" },
    variants: [
      { params: { sparkleStyle: "blow" } },
      {},
    ],
    reason:
      'Q5 위기1 · nature.ep1.obstacle 대사 "홀씨 구름" + 카드 A"후~ 불어서 헤치자"(blow)/' +
      'B"홀씨 톡톡 터뜨리며 가자"(재저작, A.2 — 옛 "데굴데굴"은 이동이라 모순). ' +
      "adventure.2 홀씨 클러스터 전체 재사용 — 신규 에셋 0.",
  },

  /**
   * 큰 나무 낙엽 — 낙엽 놀이(ST-E G8 신규 엔진 leaf, 배정표 A.4). leaf(쓸기) + 오색 낙엽·단풍 언덕 스킨.
   * Q5 위기1 · nature.ep2 낙엽 놀이 + 카드 A"🍂 낙엽을 쓸어 모으자"/B"🍁 낙엽에 풍덩 뛰어들자"
   * (nature.ep2.obstacle). [정합 재저작 2026-07-24] 옛 겉면 카피("빠졌어→나오자")는 게임(모아서
   * 풍덩)과 방향이 반대라 팔레트를 게임에 맞춰 재저작(감사 spec 2026-07-24, 사용자 확정 문안) —
   * A=쓸어 모으기(조작), B=풍덩(피날레)이 화면과 1:1. 로스터 유일 비-탭 제스처.
   */
  "nature.2": {
    afterQuestion: 5,
    game: "leaf",
    // [쌍둥이 해소 2026-07-26] nature.2·3이 같은 autumnHill을 써서 완전히 같은 화면이었다.
    // 시드 장소가 seed2="큰 나무" / seed3="단풍 언덕"이라 배경이 원래 갈렸어야 한다 —
    // 대사도 갈린다("발밑에 알록달록 낙엽이 잔뜩" vs "갈색 낙엽들이 산처럼 수북").
    leafArt: { bg: "bigTreeAutumn", leaves: ["leafRed", "leafOrange", "leafGold"] },
    reason:
      'Q5 위기1 · nature.ep2 낙엽 놀이 + 카드 A"🍂 낙엽을 쓸어 모으자"/B"🍁 낙엽에 풍덩 뛰어들자"' +
      "(nature.ep2.obstacle, 2026-07-24 정합 재저작 — 쓸기·산·풍덩이 화면과 1:1). " +
      "신규 엔진 leafEngine(쓸어 모으기·바람 돌풍 스테이크). 온보딩 내장(§13.4).",
  },

  /**
   * 단풍 언덕 낙엽 — 낙엽 놀이(ST-E G8, 배정표 A.4). leaf 재사용(nature.2와 같은 스킨).
   * Q5 위기1 · nature.ep3 · 카드 A"🍂 낙엽을 쓸어 모으자"(조작=쓸기)/B"🍁 낙엽 산에 풍덩 뛰어들자"(피날레)
   * — 2026-07-24 카드동사↔조작 정합 재저작(옛 "풍덩 들어가/날리기"는 쓸어모으기 엔진과 어긋남). nature.2와 동일 패턴.
   */
  "nature.3": {
    afterQuestion: 5,
    game: "leaf",
    leafArt: { bg: "autumnHill", leaves: ["leafRed", "leafOrange", "leafGold"] },
    reason:
      'Q5 위기1 · nature.ep3 · 카드 A"🍂 낙엽을 쓸어 모으자"(조작=쓸기)/B"🍁 낙엽 산에 풍덩 뛰어들자"(피날레) ' +
      "— 2026-07-24 카드동사↔조작 정합 재저작(nature.2와 동일). leafEngine 재사용. 온보딩 내장(§13.4).",
  },

  /**
   * 놀이터 — 시소가 앞을 가로막는다. **피하기(dodge)의 첫 스킨**(T5b-4).
   * ⚠️ 새 게임을 안 만든다 — magic.2가 pop을 쓰듯, 같은 dodge 컴포넌트에 카피만 바꿔 붙였다.
   *    이게 "게임 1종 + 스킨"의 실증이다(spec §9.5). 성공하면 이동 계열 9조합이 dodge 1종으로
   *    덮여 안 C(4종)가 성립한다.
   * ⚠️ 초안은 rock·gate(바위·꽃 아치)를 공유해 "시소인데 바위"로 보였다(사용자 판정 2026-07-20).
   *    S2에서 obstacleArt로 시소 스킨을 붙였다(로스터 §2·§8).
   * ⚠️ **점프 전용**(jumpOnly, §10.1): 실플레이에서 "숙이기가 시소로 안 읽힌다"(사용자 2026-07-21).
   *    시소는 자연 어포던스가 **점프뿐**(중앙 피벗이 밑을 막아 duck 장애물이 못 됨) — 숙이기를 빼고
   *    넘는 시소만 낸다. "폴짝 넘자" 카드와 정확히 일치. (duck 스킨은 gate 아치 쓰는 슬롯이 담당.)
   */
  "friendship.0": {
    afterQuestion: 5,
    game: "dodge",
    // 시소는 점프 어포던스만 또렷하다 → jumpOnly. low만 시소 스킨(seesaw-low).
    obstacleArt: { low: "seesawLow", jumpOnly: true, dodgePattern: "even", dodgeGlow: "sunset", bg: "playgroundDay" },
    // 두 카드("달려가 슝 뛰어넘자"/"시소를 타고 폴짝 넘자") 모두 점프 동사 — 연출 변형 불요(ADR-0016 후 빈 쌍 정리).
    reason:
      "Q5 위기1이고 friendship.explore.0.b 대사가 " +
      '"커다란 시소가 앞을 딱 가로막았어" + 카드 A"달려가 슝 뛰어넘자"/B"시소를 타고 폴짝 넘자"다. ' +
      "시소는 넘는 장애물이라 피하기의 점프와 일치. 옛 카드 A(밑으로 기어가자)는 시각적으로 안 읽혀 " +
      "재저작했다(§10.1 jumpOnly + §11.2 재저작 예외) — 두 카드 모두 점프 동사로 정합.",
  },

  /**
   * 나무 아지트 — 다람쥐 가족이 길을 막는다. **유인(lure)의 첫 슬롯**(G3, 첫 비-액션 게임).
   * 대사가 이미 "친해져야 지나갈 수 있겠어" + 카드 "도토리를 놓아 주자"라 유인 게임이 그대로 붙는다(§8·§9).
   * 대상 아트는 lureArt로 슬롯이 지정(§9.6 결정 ① — 대사 명사 "다람쥐"와 일치). 톤=gentle(registry).
   */
  "friendship.1": {
    afterQuestion: 5,
    game: "lure",
    // 대사 "다람쥐 가족" + 카드 "도토리를 놓아 주자"에 맞춘 대상·먹이 아트(§9.6 결정 ①)
    lureArt: { target: "squirrel", food: "acorn" },
    // 카드 변형(§11.2): A "꽃잎을 살짝 놓아 주자"(재저작 — 옛 "손 흔들어 인사"는 놓기 메커닉과 모순,
    // §11.2 재저작 예외. petal 스프라이트는 옛 pop 목표물 재활용) / B "도토리" = 기본 그대로.
    // 둘 다 "놓기" 동사 — 조작 불변, 먹이 스킨만 갈린다.
    variants: [
      {
        lureArt: { target: "squirrel", food: "petal" },
      },
      {},
    ],
    reason:
      "Q5 걸림돌이고 friendship.ep1.obstacle 대사가 " +
      '"다람쥐 가족이 오도카니 앉아 길을 콕 막고 있어… 친해져야 지나갈 수 있겠어!" + ' +
      '카드 A"꽃잎을 살짝 놓아 주자"/B"도토리를 놓아 주자"다. 유인(놓아서 다람쥐를 친구로)이 ' +
      "이 순간의 게임 버전 — 첫 비-액션 게임(로스터 §9). 옛 카드 A(손 흔들어 인사)는 놓기 메커닉과 " +
      "모순이라 재저작했다(§11.2 재저작 예외) — 두 카드 모두 놓기 동사로 정합.",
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

/**
 * 해석된 슬롯이 쓰는 풀프레임 배경 키 — 없으면 undefined.
 *
 * ⚠️ 아트 채널을 손으로 나열하지 않는다. 채널이 늘 때마다(sparkle→rhythm→echo→
 *    catch→leaf→slide…) 나열을 갱신하는 걸 잊으면 그 슬롯만 배경 프리페치가
 *    조용히 빠진다 — 실제로 slide(magic.1)가 그렇게 누락됐다(2026-07-25).
 *    `bg`를 가진 아트 객체를 값에서 찾으므로 새 채널이 자동으로 잡힌다.
 */
export function slotBgKey(slot: GameSlot): GameFullBgKey | undefined {
  for (const v of Object.values(slot)) {
    if (v && typeof v === "object" && "bg" in v) {
      const bg = (v as { bg?: GameFullBgKey }).bg;
      if (bg) return bg;
    }
  }
  return undefined;
}
