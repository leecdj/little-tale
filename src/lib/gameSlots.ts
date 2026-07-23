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
import { PREVIEW_OFFER_AFTER_QUESTION } from "./storyConstants.ts";
import { postAnswerPresentation } from "./sceneProgress.ts";
import type { ObstacleArt, LureArt, SparkleArt, RhythmArt, EchoArt, CatchArt, LeafArt, GameVariantParams } from "../components/games/gameAssets.ts";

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
 * ⚠️ `pop`(PopGame·popEngine)은 sparkle이 대체 — dead code, 별도 정리.
 * ⚠️ `find`(관찰) 폐기 — Q2 배치가 재미없어 제거(game-design 스킬: 게임은 Q5+, 놀이터).
 */
export type GameId = "sparkle" | "dodge" | "lure" | "rhythm" | "echo" | "catch" | "leaf";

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
   * 카드 변형(§11.2) — `[카드A용, 카드B용]`(A=팔레트 options[0], B=options[1]).
   * 아이가 고른 카드의 판타지를 게임이 그대로 플레이하게 카피·스킨·연출 파라미터만 바꾼다.
   * **엔진 분기 오염 금지** — 조작은 1개 유지, 판타지·연출·카피만 카드를 따른다.
   * 빈 객체 `{}` = 기본 카피 그대로(기본 카피가 이미 그 카드 편일 때).
   * ⚠️ 없으면 현행 단일 카피(하위호환). 적용은 `resolveGameSlot`이 한다 — 폴백 카드
   *    (팔레트 id 없음)는 cardIdx가 null이라 자동으로 기본 카피(§11.4 회귀 0).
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
  intro?: string;
  outro?: string;
  playLabel?: string;
  /** 스킨 채널 — 카드의 명사에 맞는 아트로 갈아끼운다(예: 도토리→꽃잎) */
  obstacleArt?: ObstacleArt;
  lureArt?: LureArt;
  rhythmArt?: RhythmArt;
  echoArt?: EchoArt;
  catchArt?: CatchArt;
  leafArt?: LeafArt;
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
    intro: v.intro ?? slot.intro,
    outro: v.outro ?? slot.outro,
    playLabel: v.playLabel ?? slot.playLabel,
    obstacleArt: v.obstacleArt ?? slot.obstacleArt,
    lureArt: v.lureArt ?? slot.lureArt,
    rhythmArt: v.rhythmArt ?? slot.rhythmArt,
    echoArt: v.echoArt ?? slot.echoArt,
    catchArt: v.catchArt ?? slot.catchArt,
    leafArt: v.leafArt ?? slot.leafArt,
    variantParams: v.params ?? slot.variantParams,
  };
}

/**
 * 슬롯을 둘 수 없는 질문.
 * - Q10: 인터스티셜(피날레 풀스크린)과 동시 개방 (`sceneProgress.ts` — completedSceneIndex===5)
 * - Q4: 미리보기 티저 **오퍼 턴** — Q4에 답한 직후 오퍼 카드가 뜨고 Q5가 보류된다
 *   (`PREVIEW_OFFER_AFTER_QUESTION`은 "요청 경계" 번호라 답한 질문 번호로는 -1).
 * 문서 규칙이 아니라 **코드 가드**다 — 24조합을 사람이 저작할 때 조용히 깨지는 걸 막는다.
 */
export function isSlotAllowedAt(question: number): boolean {
  if (postAnswerPresentation(question) === "interstitial") return false;
  if (question === PREVIEW_OFFER_AFTER_QUESTION - 1) return false;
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
 *    관찰 게임이 재미없어 폐기됐다. Q8(성공 축하)·Q4(티저)·Q10만 게임 금지.
 * 2. **저작 대사가 이미 그 행동을 말하는 조합**을 고른다. 게임에 맞춰 대사를 고치지 않는다.
 *    → 24조합 실제 장애물 대사 명사 인덱스 + 라이브 슬롯 카피 실증 = 로스터 spec **§8**.
 * 3. `outro`는 게임 결과만 — 이야기 서술은 에코가 한다(`GameSlot.outro` 주석).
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
    intro: "앗, 낙엽 더미에 폭 빠졌어! 낙엽을 폴짝 넘을 때마다 아침 해가 조금씩 더 떠올라 — 다 넘고 환한 아침을 맞자!",
    outro: "폴짝폴짝! 낙엽을 다 넘자 아침 해가 환하게 떠올랐어!",
    playLabel: "폴짝폴짝, 아침으로!",
    obstacleArt: { low: "leafPile", jumpOnly: true, dodgePattern: "even", dodgeDawn: true },
    variants: [
      {},
      {
        intro: "앗, 낙엽 더미에 폭 빠졌어! 데굴데굴 구르며 낙엽 사이를 빠져나가자 — 하나씩 지날 때마다 아침 해가 조금씩 더 떠올라!",
        outro: "데굴데굴! 낙엽을 다 지나자 아침 해가 환하게 떠올랐어!",
        playLabel: "데굴데굴, 아침으로!",
        params: { dodgeLocomotion: "roll" },
      },
    ],
    reason:
      'Q5 위기1 · adventure.ep0.obstacle 대사 "낙엽 더미에 폭 빠졌어… 어떻게 나오지?" + ' +
      '카드 A"폴짝 뛰어나오자"/B"데굴데굴 굴러 나오자"(배정표 #1). 시소 선례로 jumpOnly, ' +
      "구르기는 이동 연출 변형(A.0-5 — 조작 불변). " +
      "ST-H 접음(아이 판정 전 철회, 2026-07-23), 아침 연출만 존속 — 어둠 추격은 끝판 스테이크가 " +
      "감당이 안 돼(검수 2연속 FAIL: 한 실수에 칸 2개) 걷어내고 dodgeDawn만 켠다. " +
      "카피는 그림자 전제를 버리고 '넘을수록 아침이 밝아온다'로 재저작 — 화면(진행도 비례 밝아짐)과 1:1. " +
      "카드 A/B는 조작이 그대로라 안 건드림(선택→반영 유지).",
  },

  /**
   * 마법 숲 — 점프 버섯이 잔뜩(ST-C 배정표 #5). **rhythm(G6) 1호 슬롯** — 신규 종.
   * 대사가 "밟을 때마다 뿅뿅 튀어 올라"라 박자 게임과 정확히 맞는 유일 조합(A.1).
   * 축 0 표: 목표물=점프 버섯 발판 / 위험물=없음(미스는 타이밍 판정 자체 — 창 밖 탭=칸 -1) /
   * 피날레=버섯길 완주+셸 celebrate / 배경=마법 숲 저녁(아기 별 스토리 톤).
   * 카드 A 폴짝 건너뛰기 / B 박자에 맞춰 사뿐사뿐 — 같은 조작(정점 탭), 카피만 변형(§11.2).
   * ⚠️ 신규 종 아이 판정 게이트(§13) — 실패 시 이 슬롯은 dodge 스킨으로 후퇴.
   */
  "magic.0": {
    afterQuestion: 5,
    game: "rhythm",
    intro: "앗, 점프 버섯이 줄줄이 놓였어! 빛이 다음 버섯에 앉는 순간 톡— 눌러서 징검다리처럼 하나씩 밟고 건너가자!",
    outro: "뿅! 뿅! 박자에 딱딱 맞춰 버섯을 하나씩 밟고 빛나는 길을 다 만들었어!",
    playLabel: "폴짝폴짝 건너뛰자!",
    rhythmArt: { pad: "mushroomPad", bg: "magicForest" },
    variants: [
      {},
      {
        intro: "앗, 점프 버섯이 줄줄이! 통통 튀는 빛에 맞춰 톡톡— 눌러서 사뿐사뿐 밟고 지나가자!",
        outro: "통통통! 튀는 빛에 딱딱 맞춰 사뿐사뿐 다 밟고 지나갔어!",
        playLabel: "통통 박자 타자!",
      },
    ],
    reason:
      'Q5 위기1 · magic.ep0.obstacle 대사 "점프 버섯이 뿅뿅 튀어 올라" + 카드 A"🐸 폴짝폴짝 건너뛰자!"/' +
      'B"🎵 통통 박자에 맞춰 가자!"(배정표 #5). 에코가 이야기(아기 별·요정 반응)를 잇는다 — outro는 게임 결과만.',
  },

  /**
   * 마법사 탑 — 계단이 미끄럼틀로 변신(ST-B 배치2 #6, A.5). dodge jumpOnly + 마법 책더미 스킨.
   * 두 카드 모두 "미끄러져 내려가기" — slide 이동 연출(기울기+모션라인, 조작 불변). ⚠️아트 리스크
   * 프로토(배정표 #6) — B는 반짝 궤적으로 차별("손 번쩍 슝"의 속도감. 정지 이미지라 포즈 변경 불가).
   */
  "magic.1": {
    afterQuestion: 5,
    game: "dodge",
    intro: "우와, 계단이 씽— 미끄럼틀로 변신했어! 미끄러져 내려가면서 둥둥 뜬 마법 책을 폴짝 넘어 보자!",
    outro: "씽—! 마법 책을 하나도 안 부딪히고 다 뛰어넘었어!",
    playLabel: "씽~ 미끄러지자!",
    obstacleArt: { low: "spellbookPile", jumpOnly: true, dodgePattern: "sprint", dodgeCollect: true },
    variants: [
      { params: { dodgeLocomotion: "slide" } },
      {
        intro: "우와, 계단이 씽— 미끄럼틀로 변신했어! 손을 번쩍 들고 슝— 내려가면서 마법 책을 폴짝 넘어 보자!",
        outro: "슝—! 손 번쩍 들고도 마법 책을 다 뛰어넘었어! 정말 용감했어!",
        playLabel: "손 번쩍, 슝!",
        params: { dodgeLocomotion: "slide", dodgeTrail: "spark" },
      },
    ],
    reason:
      'Q5 위기1 · magic.ep1.obstacle 대사 "계단→미끄럼틀" + 카드 A"씽~ 미끄러져 내려가자"/' +
      'B"손 번쩍 들고 슝 내려가자"(배정표 #6). 둘 다 미끄럼 — slide 연출 공통, B는 반짝 궤적.',
  },

  /**
   * 하늘 사탕성 — 젤리 길이 통통(ST-B 배치2 #8, A.5). dodge jumpOnly + 젤리 언덕 스킨.
   * B "데굴데굴 굴러가자" = roll 이동 연출 재사용(#1과 동일 변형 층).
   */
  "magic.3": {
    afterQuestion: 5,
    game: "dodge",
    intro: "우와, 젤리 길이 통통 출렁거려! 푹신 점프로 젤리 언덕을 폴짝폴짝 건너가 보자!",
    outro: "통통! 젤리 언덕을 다 뛰어넘었어! 엉덩이가 푹신푹신했지?",
    playLabel: "푹신 점프!",
    obstacleArt: { low: "jellyMound", jumpOnly: true, dodgePattern: "cluster" },
    variants: [
      {},
      {
        intro: "우와, 젤리 길이 통통 출렁거려! 데굴데굴 구르면서 젤리 언덕 사이를 지나가 보자!",
        outro: "데굴데굴! 젤리 언덕을 요리조리 다 지나쳤어! 통통 튕겼지?",
        playLabel: "데굴데굴 굴러가자!",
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
    intro: "앗, 마루가 삐거덕 미끄러워! 강아지가 쌔근쌔근 자고 있어. 빛이 다음 방석에 앉는 순간 톡— 눌러서 소리 없이 살금살금 밟고 건너가자!",
    outro: "살금… 살금… 박자에 딱딱 맞춰 방석을 밟고 강아지도 안 깨우고 다 건넜어!",
    playLabel: "살금살금 건너가자!",
    rhythmArt: { pad: "cushionPad", bg: "livingRoomNight" },
    variants: [
      {},
      {
        intro: "앗, 마루가 삐거덕 미끄러워! 빛이 방석에 앉을 때 뒤꿈치로 콩콩— 펭귄처럼 쫑쫑 소리 없이 밟고 건너가자!",
        outro: "콩콩! 콩콩! 펭귄처럼 박자 타며 방석을 밟고 마루를 다 건넜어!",
        playLabel: "펭귄처럼 쫑쫑!",
      },
    ],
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
    intro: "펑! 밀가루 봉투가 터져서 하얀 밀가루가 부엌 가득 둥실둥실 떠올랐어! 톡— 잡아서 그릇에 다시 담자!",
    outro: "톡톡! 떠오른 밀가루를 하나도 안 놓치고 다 잡아서 그릇에 소복이 담았어!",
    playLabel: "톡 잡아 담자!",
    catchArt: { bg: "kitchenFlour", items: ["flourMound"] },
    variants: [
      {},
      {
        intro: "펑! 밀가루 봉투가 터져서 하얀 밀가루가 둥실둥실 떠올랐어! 유령처럼 우우— 팔 휘저으며 톡톡 잡아 담자!",
        outro: "우우~ 유령처럼 팔 휘저으며 떠오른 밀가루를 하나도 안 놓치고 다 잡았어!",
        playLabel: "유령처럼 잡자!",
      },
    ],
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
    intro: "치익— 스프링클러 물줄기가 마당을 가로막았어! 물방울 사이로 폴짝폴짝 뛰어가 보자!",
    outro: "촥촥! 물줄기를 다 뛰어넘었어! 물방울이 시원했지?",
    playLabel: "폴짝 뛰어가자!",
    obstacleArt: { low: "waterJet", jumpOnly: true, dodgePattern: "even" },
    variants: [
      {},
      {
        intro: "치익— 스프링클러 물줄기가 마당을 가로막았어! 반짝 무지개 사이로 쏙쏙 빠져나가 보자!",
        outro: "쏙쏙! 무지개 사이로 다 빠져나갔어! 반짝반짝했지?",
        playLabel: "무지개 사이로 쏙!",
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
    intro: "퍽! 베개가 터져서 깃털 눈보라가 몰아쳐! 깃털을 후~ 불어 날리면서 지나가 보자!",
    outro: "후우~! 깃털을 몽땅 날려 보냈어! 방이 다시 포근포근해졌네?",
    playLabel: "후~ 불어 날리자!",
    sparkleArt: { look: "fluff", bg: "bedroomNight", hazard: "alarmClock", finale: "starglow", motion: "drift" },
    // [T5] 깃털 기본 FX = blow(터지지 않고 작아지며 후~ 날아감). 이전엔 폴백이 burst라 "깃털이 터지는"
    // 모순(사용자 검수). 카드A=blow(동일)·카드B=waft. 깃털은 절대 burst 안 함.
    variantParams: { sparkleStyle: "blow" },
    variants: [
      { params: { sparkleStyle: "blow" } },
      {
        intro: "퍽! 베개가 터져서 깃털 눈보라가 몰아쳐! 깃털을 살살 쓸어내면서 지나가 보자!",
        outro: "샤르르~ 깃털이 사르르 내려앉았어! 포근포근!",
        playLabel: "살살 쓸어내자!",
        params: { sparkleStyle: "waft" },
      },
    ],
    reason:
      'Q5 위기1 · family.ep3.obstacle 대사 "깃털 눈보라" + 카드 A"깃털을 후 불며 가자"(blow)/' +
      'B"깃털 살살 쓸어내며 가자"(재저작, 배정표 A.2 — 옛 "이불 돌돌"은 이동이라 모순). ' +
      "위험물=알람시계·피날레=별빛(A.5 스킨 4요소 정합).",
  },

  /**
   * 시냇가 — 물고기 물보라가 앞을 가린다(ST-B 배정표 #2). sparkle 물방울 스킨 + 시냇가 낮 배경.
   * 카드 B는 재저작("메롱 빠져나가기"→"물방울 팡팡" — §11.2 재저작 예외, 배정표 A.2).
   */
  "adventure.1": {
    afterQuestion: 5,
    game: "sparkle",
    intro: "푸슛! 물고기들이 뿜은 물보라가 앞을 가렸어! 물장구 팡팡, 물방울을 맞받아치며 가자!",
    outro: "첨벙첨벙! 물방울을 몽땅 터뜨렸어! 물고기들도 신났네?",
    playLabel: "물장구 팡팡!",
    sparkleArt: { look: "spray", bg: "streamDay", hazard: "pufferfish", finale: "splash", motion: "bounce", twoStage: true },
    variants: [
      {},
      {
        intro: "푸슛! 물고기들이 뿜은 물보라가 앞을 가렸어! 물방울을 팡팡 튀기면서 지나가 보자!",
        outro: "팡팡! 물방울을 신나게 다 튀겼어! 물고기들도 신났네?",
        playLabel: "물방울 팡팡!",
      },
    ],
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
    intro: "에취! 민들레 홀씨가 잔뜩 날아와 앞을 가렸어! 후~ 불어 날리면서 달려가 보자!",
    outro: "후우~! 홀씨를 몽땅 날려 보냈어! 에취도 뚝 그쳤네?",
    playLabel: "후~ 불어 날리자!",
    sparkleArt: { look: "fluff", bg: "meadowDay", hazard: "bee", motion: "spiral" },
    variants: [
      { params: { sparkleStyle: "blow" } },
      {
        intro: "에취! 민들레 홀씨가 잔뜩 날아와 앞을 가렸어! 나비처럼 살랑살랑, 홀씨를 흩날리며 가자!",
        outro: "살랑살랑~ 홀씨가 나비처럼 예쁘게 흩어졌어!",
        playLabel: "살랑살랑 지나가자!",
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
    intro: "앗, 동굴이 깜깜해서 길이 안 보여! 깜깜한 곳을 톡 누르면 메아리가 퍼지고 빛나는 돌이 반짝— 빛나는 돌을 톡톡 이어서 길을 밝히자!",
    outro: "반짝! 반짝! 메아리로 빛나는 돌을 다 이어서 동굴이 환하게 밝아졌어! 출구가 보여!",
    playLabel: "메아리로 길 밝히자!",
    echoArt: { bg: "caveDark", stone: "glowCrystal", decoy: "caveBomb" }, // [T4] rock→진짜 폭탄(움직임)
    variants: [
      {},
      {
        intro: "앗, 동굴이 깜깜해서 길이 안 보여! 랄랄라~ 톡 누르면 메아리가 노래처럼 퍼지고 빛나는 돌이 반짝— 톡톡 이어서 길을 밝히자!",
        outro: "랄랄라~ 메아리가 노래하며 빛나는 돌을 다 이어서 동굴이 환해졌어! 출구가 보여!",
        playLabel: "랄랄라 메아리로!",
      },
    ],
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
    intro: "우아— 무지개 방울이 잔뜩 떠올랐어! 통통 튀는 방울을 톡톡 터뜨려 보자!",
    // 게임 결과만. "길이 열렸다" 같은 이야기 서술은 에코가 한다(§8.2)
    outro: "펑! 펑! 방울을 다 터뜨리자 무지개가 스르르 떠올랐어!",
    playLabel: "톡톡 터뜨리자!",
    // 카드 변형(§11.2): A "뿅뿅 터뜨리며 가자" = 기본 카피 그대로 / B "후~ 크게 불며 가자" =
    // 같은 톡인데 방울이 터지지 않고 바람에 둥실 날아간다(blow FX — 렌더 층만, popAt 동일).
    variants: [
      {},
      {
        intro: "우아— 무지개 방울이 잔뜩 떠올랐어! 방울을 톡 건드려서 후~ 바람에 날려 보내자!",
        outro: "후우~! 방울을 몽땅 날려 보내자 무지개가 스르르 떠올랐어!",
        playLabel: "후~ 불어 날리자!",
        params: { sparkleStyle: "blow" },
      },
    ],
    reason:
      "Q5 위기1이고 magic.explore.2.b 대사가 " +
      '"무지개 방울이 잔뜩 부풀어 앞을 가려 버렸어" + 카드A "뿅뿅 터뜨리며 가자"다. ' +
      "반짝이 팡(통통 튀는 반짝이를 톡 → 무지개)이 이 순간의 마법 버전 — pop을 대체(game-design 스킬).",
  },

  /**
   * 소풍 언덕 — 바람에 날아간 소풍(ST-D G7 신규 엔진 catch, 배정표 #16). catch + 소풍 물건·언덕 스킨.
   * Q5 위기1 · friendship.ep3 "바람이 휭! 돗자리가 두둥실 날아갔어! 잡아야 앞으로 가!" + 카드
   * A"🏃 뛰어가서 잡자"/B"🍱 도시락으로 눌러 놓자"(friendship.ep3.obstacle) — 탭=톡 잡기로 매핑.
   * 리서치 검증(2026-07-23): 관대 판정·느린 상승·무벌 escape. 서사 브리지 = 돗자리+소풍 물건이
   * 다 날아올랐고, 톡 잡아 돗자리에 다시 차린다(피날레=소풍상 완성).
   */
  "friendship.3": {
    afterQuestion: 5,
    game: "catch",
    intro: "앗, 바람이 휭! 돗자리랑 소풍 물건이 몽땅 두둥실 떠올랐어! 톡 눌러 잡아서 돗자리에 다시 차리자!",
    outro: "톡톡! 날아가던 소풍 물건을 하나도 안 놓치고 다 잡아서 돗자리에 소풍상을 예쁘게 차렸어!",
    playLabel: "톡 잡아서 차리자!",
    catchArt: { bg: "picnicHill", items: ["sandwich", "picnicApple", "juiceCup"] },
    variants: [
      {},
      {
        intro: "앗, 바람이 휭! 돗자리랑 소풍 물건이 몽땅 두둥실 떠올랐어! 톡 눌러 잡아서 도시락처럼 돗자리에 꾹 눌러 차리자!",
        outro: "톡톡! 날아가던 물건을 다 잡아 돗자리에 꾹꾹 눌러 차렸어! 바람에도 얌전해졌어!",
        playLabel: "톡 잡아 눌러 놓자!",
      },
    ],
    reason:
      'Q5 위기1 · friendship.ep3 "바람에 돗자리가 날아감(잡아야 앞으로)" + 카드 A"🏃 뛰어가서 잡자"/' +
      'B"🍱 도시락으로 눌러 놓자"(friendship.ep3.obstacle) — 탭=톡 잡기로 자연 매핑(B=잡아서 눌러 ' +
      "놓기 카피). 신규 엔진 catchEngine(떠오르는 물건 톡 잡기, 리서치 검증 튜닝). 온보딩 내장(§13.4).",
  },

  /**
   * 잔디 운동장 — 스프링클러 물줄기(ST-B 배치3 #15, A.6). family.2와 같은 스킨 클러스터(재사용).
   */
  "friendship.2": {
    afterQuestion: 5,
    game: "dodge",
    intro: "치익— 잔디밭 스프링클러가 물줄기를 쏘아 올려 길을 막았어! 물줄기 사이로 폴짝폴짝 뛰어 보자!",
    outro: "촥촥! 물줄기를 다 뛰어넘었어! 잔디 냄새가 시원했지?",
    playLabel: "폴짝 뛰자!",
    obstacleArt: { low: "waterJet", jumpOnly: true, dodgePattern: "sprint" },
    variants: [
      {},
      {
        intro: "치익— 잔디밭 스프링클러가 물줄기를 쏘아 올려 길을 막았어! 반짝 무지개 사이로 쏙쏙 빠져나가 보자!",
        outro: "쏙쏙! 무지개 사이로 다 빠져나갔어! 눈부셨지?",
        playLabel: "무지개 사이로 쏙!",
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
    intro: "앗, 커다란 책수레가 길을 떡 막았어! 수레 밑으로 살금살금 기어서, 책더미는 폴짝 넘어서 가자!",
    outro: "쏙쏙, 폴짝! 수레도 책더미도 다 지나갔어! 소리도 안 냈네?",
    playLabel: "살금살금 기어가자!",
    // 수레 밑 개구부 ≈ 하단 40%(생성 프롬프트 고정) — DUCK_GAP/0.4 시각 정렬. E2E로 육안 보정.
    obstacleArt: { low: "spellbookPile", high: "bookCart", highOpening: 0.4, dodgePattern: "even" },
    // ⚠️ 풀 dodge(점프+숙이기)라 두 카드 모두 카피가 양쪽 동작을 안내해야 한다(reviewer 2026-07-22 —
    //    카드=유일 동작 관행이 처음 안 맞는 슬롯).
    variants: [
      {},
      {
        intro: "앗, 커다란 책수레가 길을 떡 막았어! 책더미는 폴짝 넘고, 수레가 오면 쏙 숙여서 조용히 지나가 보자!",
        outro: "폴짝, 쏙! 책더미도 수레도 다 지나갔어! 사서 선생님도 몰랐을걸?",
        playLabel: "폴짝 지나가자!",
      },
    ],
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
    intro: "어라, 무대 커튼 자락이 앞을 가렸어! 재주넘기로 폴짝폴짝 넘어가 보자!",
    outro: "폴짝! 커튼 자락을 멋지게 다 뛰어넘었어!",
    playLabel: "재주넘기 폴짝!",
    obstacleArt: { low: "curtainFold", jumpOnly: true, dodgePattern: "cluster", dodgeCollect: true },
    variants: [
      {},
      {
        intro: "어라, 무대 커튼 자락이 앞을 가렸어! 빙글빙글 돌면서 커튼 사이를 빠져나가 보자!",
        outro: "빙글빙글~ 커튼 사이를 멋지게 다 지나쳤어!",
        playLabel: "빙글빙글 돌자!",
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
    intro: "앗, 물감이 알록달록 쏟아져서 커다란 웅덩이가 됐어! 빛이 다음 물감 자리에 앉는 순간 톡— 손도장 콩콩 찍으며 물감 웅덩이를 건너가자!",
    outro: "콩! 콩! 알록달록 손도장을 딱딱 박자에 맞춰 찍으며 물감 웅덩이를 다 건넜어!",
    playLabel: "손도장 콩콩!",
    rhythmArt: { pad: "paintBlob", bg: "artRoomPaint" },
    variants: [
      {},
      {
        intro: "앗, 물감이 알록달록 쏟아져서 커다란 웅덩이가 됐어! 빛이 물감 자리에 앉을 때 딱 맞춰 발도장 콩콩— 알록달록 발자국 찍으며 건너가자!",
        outro: "콩! 콩! 알록달록 발도장을 박자에 맞춰 찍으며 물감 웅덩이를 다 건넜어!",
        playLabel: "발도장 콩콩!",
      },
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
    intro: "덜컹덜컹! 울퉁불퉁 자갈밭이 나타났어! 요리조리 폴짝, 자갈 무더기를 피해서 가 보자!",
    outro: "요리조리! 자갈을 하나도 안 밟고 다 지나갔어!",
    playLabel: "요리조리 피하자!",
    obstacleArt: { low: "pebbleCluster", jumpOnly: true, dodgePattern: "sprint" },
    variants: [
      {},
      {
        intro: "덜컹덜컹! 울퉁불퉁 자갈밭이 나타났어! 천천히 콩콩, 자갈 무더기를 하나씩 넘어가 보자!",
        outro: "콩콩! 자갈 무더기를 천천히 다 넘어갔어! 씩씩했어!",
        playLabel: "천천히 콩콩!",
      },
    ],
    reason:
      'Q5 위기1 · growth.ep3.obstacle 대사 "울퉁불퉁 자갈밭" + 카드 A"지그재그로 요리조리 피하자"/' +
      'B"천천히 콩콩 넘어가자"(배정표 #20). 둘 다 점프 통과 — 카피만 갈린다.',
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
    intro: "앗, 시냇가 진흙탕이 질퍽질퍽 앞을 막았어! 빛이 다음 나뭇잎에 앉는 순간 톡— 신발 벗고 뽁뽁 밟으며 건너가자!",
    outro: "뽁! 뽁! 나뭇잎을 딱딱 박자에 맞춰 밟으며 진흙탕을 다 건넜어!",
    playLabel: "뽁뽁 밟으며 가자!",
    rhythmArt: { pad: "leafStep", bg: "creekMud" },
    variants: [
      {},
      {
        intro: "앗, 시냇가 진흙탕이 질퍽질퍽! 빛이 다음 나뭇잎에 앉는 순간 톡— 징검다리처럼 사뿐사뿐 밟으며 건너가자!",
        outro: "사뿐! 사뿐! 나뭇잎을 징검다리처럼 박자 타며 밟고 진흙탕을 다 건넜어!",
        playLabel: "징검다리 사뿐사뿐!",
      },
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
    intro: "앗, 민들레 홀씨 구름이 앞을 온통 막았어! 후~ 불어 헤치면서 지나가 보자!",
    outro: "후우~! 홀씨를 몽땅 날려 보냈어! 하얀 눈 같았지?",
    playLabel: "후~ 불어 헤치자!",
    sparkleArt: { look: "fluff", bg: "meadowDay", hazard: "bee", motion: "drift" },
    variants: [
      { params: { sparkleStyle: "blow" } },
      {
        intro: "앗, 민들레 홀씨 구름이 앞을 온통 막았어! 홀씨를 톡톡 터뜨리면서 지나가 보자!",
        outro: "톡톡! 홀씨를 뿅뿅 다 터뜨렸어! 하얗게 흩날렸지?",
        playLabel: "톡톡 터뜨리자!",
      },
    ],
    reason:
      'Q5 위기1 · nature.ep1.obstacle 대사 "홀씨 구름" + 카드 A"후~ 불어서 헤치자"(blow)/' +
      'B"홀씨 톡톡 터뜨리며 가자"(재저작, A.2 — 옛 "데굴데굴"은 이동이라 모순). ' +
      "adventure.2 홀씨 클러스터 전체 재사용 — 신규 에셋 0.",
  },

  /**
   * 큰 나무 낙엽 — 낙엽 놀이(ST-E G8 신규 엔진 leaf, 배정표 A.4). leaf(쓸기) + 오색 낙엽·단풍 언덕 스킨.
   * Q5 위기1 · nature.ep2 낙엽 놀이("낙엽 침대에 풍덩 / 낙엽을 훌훌 흩날려") + 카드 A"🍂 폴짝 뛰어
   * 나오자"/B"🌪️ 낙엽을 헤치고 나오자"(nature.ep2.obstacle). 리서치 검증(2026-07-23): 쓸기가 잎을
   * 흩날리며 동시에 더미로 모아 카드B(분산 동사)를 봉합. 로스터 유일 비-탭 제스처.
   */
  "nature.2": {
    afterQuestion: 5,
    game: "leaf",
    intro: "우수수— 큰 나무에서 단풍잎이 잔뜩 흩날려! 손가락으로 쓱쓱 쓸어서 가운데로 낙엽 산을 쌓고 풍덩 뛰어들자!",
    outro: "쓱쓱! 오색 단풍잎을 몽땅 모아 커다란 낙엽 산에 풍덩 뛰어들었어!",
    playLabel: "쓱쓱 쓸어 모으자!",
    leafArt: { bg: "autumnHill", leaves: ["leafRed", "leafOrange", "leafGold"] },
    variants: [
      {},
      {
        intro: "우수수— 큰 나무에서 단풍잎이 잔뜩 흩날려! 손가락으로 쓱쓱 쓸어 오색 잎을 훌훌 흩날리며 낙엽 산을 쌓자!",
        outro: "쓱쓱! 오색 단풍잎을 훌훌 흩날리며 몽땅 모아 커다란 낙엽 산을 쌓았어!",
        playLabel: "훌훌 쓸어 모으자!",
      },
    ],
    reason:
      'Q5 위기1 · nature.ep2 낙엽 놀이 + 카드 A"🍂 폴짝 뛰어 나오자"/B"🌪️ 낙엽을 헤치고 나오자"' +
      "(nature.ep2.obstacle) — 쓸기가 잎을 흩날리며 동시에 모아 카드B 봉합(리서치 2026-07-23). " +
      "신규 엔진 leafEngine(쓸어 모으기·바람 돌풍 스테이크). 온보딩 내장(§13.4).",
  },

  /**
   * 단풍 언덕 낙엽 — 낙엽 놀이(ST-E G8, 배정표 A.4). leaf 재사용(nature.2와 같은 스킨).
   * Q5 위기1 · nature.ep3 낙엽 놀이("낙엽 더미에 풍덩 / 잎을 하늘로 날려") + 카드 A"🍂 한 번 풍덩
   * 들어가 보자"/B"🌬️ 잎을 하늘로 날려 보자"(nature.ep3.obstacle). 쓸기가 잎을 날리며 모아 봉합.
   */
  "nature.3": {
    afterQuestion: 5,
    game: "leaf",
    intro: "우수수— 단풍 언덕에 오색 낙엽이 산더미로 흩날려! 손가락으로 쓱쓱 쓸어 낙엽 산을 크게 쌓고 풍덩 빠져 보자!",
    outro: "쓱쓱! 오색 단풍잎을 몽땅 모아 커다란 낙엽 산에 풍덩 빠졌어!",
    playLabel: "쓱쓱 쓸어 모으자!",
    leafArt: { bg: "autumnHill", leaves: ["leafRed", "leafOrange", "leafGold"] },
    variants: [
      {},
      {
        intro: "우수수— 단풍 언덕에 오색 낙엽이 산더미로 흩날려! 쓱쓱 쓸어 모아 잎을 하늘로 휙휙 날리며 낙엽 산을 쌓자!",
        outro: "쓱쓱! 오색 잎을 하늘로 휙휙 날리며 몽땅 모아 커다란 낙엽 산을 쌓았어!",
        playLabel: "휙휙 쓸어 모으자!",
      },
    ],
    reason:
      'Q5 위기1 · nature.ep3 낙엽 놀이 + 카드 A"🍂 한 번 풍덩 들어가 보자"/B"🌬️ 잎을 하늘로 날려 ' +
      '보자"(nature.ep3.obstacle) — 쓸기가 잎을 날리며 모아 카드B 봉합. leafEngine 재사용(nature.2 ' +
      "스킨). 온보딩 내장(§13.4).",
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
    intro: "앗, 놀이터에 커다란 시소가 앞을 막았네! 폴짝 뛰어넘어서 지나가 보자!",
    // 게임 결과만. "친구에게 갔어" 같은 이야기 서술은 에코가 한다(§8.2)
    outro: "휘잉! 시소를 요리조리 다 뛰어넘었어! 하나도 안 부딪혔네?",
    playLabel: "폴짝 뛰어넘자!",
    // 시소는 점프 어포던스만 또렷하다 → jumpOnly. low만 시소 스킨(seesaw-low).
    obstacleArt: { low: "seesawLow", jumpOnly: true, dodgePattern: "cluster" },
    // 카드 변형(§11.2): A "달려가 슝 뛰어넘자"(재저작 — 옛 "밑으로 기어가자"는 jumpOnly와 모순,
    // §11.2 재저작 예외) / B "시소를 타고 폴짝 넘자" = 기본 카피 그대로. 둘 다 점프 동사 — 조작 불변.
    variants: [
      {
        intro: "앗, 놀이터에 커다란 시소가 앞을 막았네! 다다다 달려가서 슝— 뛰어넘어 보자!",
        outro: "슝! 힘껏 달려서 시소를 다 뛰어넘었어! 하나도 안 부딪혔네?",
        playLabel: "달려서 뛰어넘자!",
      },
      {},
    ],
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
    intro: "앗, 다람쥐 가족이 길을 콕 막고 있어! 도토리를 살살 놓아서 친구가 되어 보자!",
    // 게임 결과만. "친구랑 함께 갔어" 같은 이야기 서술은 에코가 한다(§8.2)
    outro: "톡톡! 도토리를 놓자 다람쥐들이 쪼르르 다가와 친구가 됐어!",
    playLabel: "도토리를 놓아 주자!",
    // 대사 "다람쥐 가족" + 카드 "도토리를 놓아 주자"에 맞춘 대상·먹이 아트(§9.6 결정 ①)
    lureArt: { target: "squirrel", food: "acorn" },
    // 카드 변형(§11.2): A "꽃잎을 살짝 놓아 주자"(재저작 — 옛 "손 흔들어 인사"는 놓기 메커닉과 모순,
    // §11.2 재저작 예외. petal 스프라이트는 옛 pop 목표물 재활용) / B "도토리" = 기본 그대로.
    // 둘 다 "놓기" 동사 — 조작 불변, 먹이 스킨만 갈린다.
    variants: [
      {
        intro: "앗, 다람쥐 가족이 길을 콕 막고 있어! 고운 꽃잎을 살짝 놓아서 친구가 되어 보자!",
        outro: "톡톡! 꽃잎을 놓자 다람쥐들이 쪼르르 다가와 킁킁— 친구가 됐어!",
        playLabel: "꽃잎을 놓아 주자!",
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
