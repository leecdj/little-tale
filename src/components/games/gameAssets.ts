/**
 * [게임 프로토타입] 생성 에셋 로더
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md
 *
 * 에셋은 Gemini로 생성했고(scripts/gen_game_assets.mjs) 크로마키 그린 배경이 붙어 있다.
 * Gemini가 알파 채널을 못 만들기 때문 — 그래서 런타임에 1회 컷아웃한다.
 * 컷아웃은 모서리 시드 flood fill이라 배경이 정확히 #00FF00이 아니어도 동작한다.
 */
import { useEffect, useState } from "react";
import { cutoutSprite } from "./spriteCutout";
import type { DodgePattern } from "./dodgeEngine";
import type { SparkleMotion } from "./sparkleEngine";

/**
 * 런타임에 컷아웃해 쓰는 스프라이트.
 * ⚠️ 여기 등록된 것만 로드된다 — 안 쓰는 에셋을 남기면 매 진입마다 헛되이 컷아웃한다.
 * 러너 폐기로 rock/puddle/gate/star를 뺐었다(파일은 보존). 피하기 게임이 rock(낮은
 * 장애물)과 gate(숙여서 통과하는 아치)를 되살렸다 — puddle/star는 아직 소비부가 없다.
 */
export const GAME_ASSET_SRC = {
  cloud: "/assets/game/cloud.webp",
  // 터뜨리기(Pop) 목표물
  bubble: "/assets/game/bubble.webp",
  orb: "/assets/game/orb.webp",
  petal: "/assets/game/petal.webp",
  bomb: "/assets/game/bomb.webp",
  // 피하기(Dodge) 장애물 — 러너 폐기 때 목록에서 뺐던 것을 되살렸다.
  // 파일을 지우지 않아뒀던 판단이 맞았다("legacy 발견 시 플래그만", 작업 원칙 5).
  rock: "/assets/game/rock.webp",
  // 낮은 꽃 아치 — 숙여야 지나갈 수 있는 높은 장애물
  gate: "/assets/game/gate.webp",
  // friendship.0 시소 스킨 — 대사 "커다란 시소가 앞을 가로막아"(로스터 §8). 슬롯 obstacleArt 오버라이드로만 로드.
  // ⚠️ 시소는 자연 어포던스가 점프뿐이라 friendship.0은 점프 전용(jumpOnly, §10.1) — seesaw-high(숙이기)는 제거됨.
  seesawLow: "/assets/game/seesaw-low.webp", // 뛰어넘는 낮은 시소
  // adventure.0 낙엽 더미 스킨(ST-B 배정표 #1) — 점프 전용
  leafPile: "/assets/game/leaf-pile.webp",
  // ST-B 배치2 dodge 장애물 스킨(A.5)
  jellyMound: "/assets/game/jelly-mound.webp", // magic.3 사탕성 — 젤리 언덕
  waterJet: "/assets/game/water-jet.webp", // family.2 마당 — 스프링클러 물줄기 아치
  spellbookPile: "/assets/game/spellbook-pile.webp", // growth.0 도서관 — 마법 책더미(magic.1은 slide로 교체돼 미사용)
  // ST-B 배치3 dodge 장애물 스킨(A.6)
  bookCart: "/assets/game/book-cart.webp", // growth.0 도서관 — 책수레(high, 밑으로 기어가기)
  curtainFold: "/assets/game/curtain-fold.webp", // growth.1 무대 — 커튼 자락(low)
  pebbleCluster: "/assets/game/pebble-cluster.webp", // growth.3 자전거 동산 — 자갈 무더기(low)
  // sparkle 위험물 스킨(R6) — 테마별 "만지면 안 되는 것"(기본 bomb=먹구름은 밤하늘 전용)
  pufferfish: "/assets/game/pufferfish.webp", // 물보라(adventure.1) — 가시 복어
  bee: "/assets/game/bee.webp", // 홀씨밭(adventure.2) — 뿡뿡 벌
  alarmClock: "/assets/game/alarm-clock.webp", // 침대방(family.3) — 밤에 울리면 안 되는 알람시계
  // G6 리듬/스텝 발판 스킨(ST-C, A.1 #5·9·10·19·21)
  mushroomPad: "/assets/game/mushroom-pad.webp", // magic.0 마법 숲 — 통통 점프 버섯
  cushionPad: "/assets/game/cushion-pad.webp", // family.0 거실 살금 — 조용히 딛는 방석 발판(ST-C)
  flourMound: "/assets/game/flour-mound.webp", // family.1 부엌 밀가루 — 콩콩 딛는 밀가루 더미 발판(ST-C)
  paintBlob: "/assets/game/paint-blob.webp", // growth.2 미술 물감 — 콩콩 찍는 무지개 물감 방울 발판(ST-C)
  leafStep: "/assets/game/leaf-step.webp",
  // ── [카드↔아트 정합 2026-07-26] 카드가 다른 물건을 말하는데 게임 그림이 하나였던 2슬롯 ──
  // 감사 방법: renderAuthoredTurn으로 24슬롯 카드 A/B를 렌더하고 resolveGameSlot 결과를 비교 →
  //   10슬롯은 갈리고 14는 동일. 동일 14 중 12는 정상(두 카드가 같은 동작을 다르게 말함)이고
  //   나머지 2가 진짜 갭이었다.
  mudStep: "/assets/game/mud-step.webp", // nature.0 카드A "맨발로 뽁뽁" — B(나뭇잎)만 있고 A가 없었다
  handPrintPad: "/assets/game/hand-print-pad.webp", // growth.2 카드A "손바닥 콩콩"
  footPrintPad: "/assets/game/foot-print-pad.webp", // growth.2 카드B "발바닥 콩콩" // nature.0 시냇가 진흙 — 밟고 건너는 넓적 나뭇잎 징검다리(ST-C)
  glowCrystal: "/assets/game/glow-crystal.webp", // echo G5 — 어둠 속 이어 밝히는 발광석(ST-D)
  caveBomb: "/assets/game/cave-bomb.webp", // [T4] echo 방해물 — 진짜 폭탄(이전 rock 대체)
  sandwich: "/assets/game/sandwich.webp", // catch G7 — 바람에 떠오르는 소풍 샌드위치(ST-D)
  picnicApple: "/assets/game/picnic-apple.webp", // catch G7 — 소풍 사과(ST-D)
  juiceCup: "/assets/game/juice-cup.webp", // catch G7 — 소풍 주스컵(ST-D)
  leafRed: "/assets/game/leaf-red.webp", // leaf G8 — 쓸어 모으는 단풍(빨강, ST-E)
  leafOrange: "/assets/game/leaf-orange.webp", // leaf G8 — 단풍(주황, ST-E)
  leafGold: "/assets/game/leaf-gold.webp", // leaf G8 — 단풍(노랑, ST-E)
  // 유인(lure) G3 — friendship.1 "다람쥐 가족" 대사(§8.4). target=대상, food=놓는 먹이. 슬롯 lureArt로 로드.
  squirrel: "/assets/game/squirrel.webp",
  acorn: "/assets/game/acorn.webp",
  // [연속 배지 2026-07-26] 콤보 숫자가 앉는 별 훈장 받침 — 이모지(🔥) 대체(DESIGN.md §9)
  comboBurst: "/assets/game/combo-burst.webp",
} as const;

/**
 * 배경 밴드도 컷아웃을 태운다. 배경 제거가 목적이 아니라 **여백 트림**이 목적이다 —
 * 생성 파이프라인이 1:1 정사각이라 가로 밴드 그림 위아래에 흰 여백이 남고,
 * 그대로 늘리면 스케일이 무너진다(2026-07-18 브라우저 검증).
 */
export const GAME_BG_SRC = {
  far: "/assets/game/bg-far.webp",
  mid: "/assets/game/bg-mid.webp",
  ground: "/assets/game/ground-tile.webp",
} as const;

/**
 * 풀프레임 배경 — 화면 전체를 덮는 단일 배경 이미지. 컷아웃/트림을 태우지 않는다.
 * dodge의 가로 밴드(GAME_BG_SRC)는 정사각 생성물이라 위아래 여백을 flood-fill로 트림해야
 * 하지만, 이건 생성 후 흰 테두리를 crop해 여백이 없다(sips 중앙 크롭). CSS background-image로
 * 통째로 cover 한다 — sparkle(반짝이 팡) 밤하늘.
 */
export const GAME_FULLBG_SRC = {
  skyNight: "/assets/game/sky-night.webp",
  forest: "/assets/game/forest-clearing.webp", // 유인(lure) 따뜻한 숲 빈터
  streamDay: "/assets/game/stream-day.webp", // sparkle adventure.1 물보라(ST-B)
  meadowDay: "/assets/game/meadow-day.webp", // sparkle adventure.2 홀씨(ST-B)
  bedroomNight: "/assets/game/bedroom-night.webp", // sparkle family.3 침대방 깃털(ST-B 배치2)
  magicForest: "/assets/game/magic-forest.webp", // rhythm magic.0 마법 숲(ST-C)
  livingRoomNight: "/assets/game/living-room-night.webp", // rhythm family.0 거실 밤 살금(ST-C)
  kitchenFlour: "/assets/game/kitchen-flour.webp", // rhythm family.1 밀가루 눈밭 부엌(ST-C)
  artRoomPaint: "/assets/game/art-room-paint.webp", // rhythm growth.2 물감 웅덩이 미술 교실(ST-C)
  creekMud: "/assets/game/creek-mud.webp", // rhythm nature.0 시냇가 진흙탕(ST-C)
  caveDark: "/assets/game/cave-dark.webp", // echo G5 adventure.3 깜깜 동굴(ST-D)
  picnicHill: "/assets/game/picnic-hill.webp", // catch G7 friendship.3 소풍 언덕(ST-D)
  autumnHill: "/assets/game/autumn-hill.webp", // leaf G8 nature.3 단풍 언덕(ST-E)
  // [쌍둥이 해소 2026-07-26] leaf 2슬롯이 같은 autumnHill을 써서 **완전히 같은 화면**이었다.
  // nature 시드 장소는 ["시냇가","꽃밭","큰 나무","단풍 언덕"] — seed2는 "큰 나무"인데
  // 언덕이 나와 중복이자 대사 불일치였다("발밑에 알록달록 낙엽이 잔뜩" vs "갈색 낙엽 산").
  bigTreeAutumn: "/assets/game/big-tree-autumn.webp", // leaf G8 nature.2 큰 나무 아래
  magicTower: "/assets/game/magic-tower.webp", // slide G9 magic.1 깜깜한 마법 탑 내부(ST-F)
  // ── [B5 · 검수 2026-07-25] 피하기(dodge) 슬롯별 세로 배경 8종 ──
  // dodge만 배경 채널이 없어 8슬롯이 가로 밴드 하나를 공유했다 — 도서관·작은 무대 슬롯도 야외
  // 언덕이 나와 챗 대사와 어긋났고, 가로 밴드라 세로 폰에서 **상단 54%가 빈 하늘**이었다
  // (24슬롯 전량 촬영에서 발견). 다른 6엔진과 같은 세로 풀블리드로 통일한다.
  walkPathDawn: "/assets/game/walk-path-dawn.webp", // dodge adventure.0 숲속 산책길·아침
  candyCastleSky: "/assets/game/candy-castle-sky.webp", // dodge magic.3 하늘 사탕성
  yardSprinkler: "/assets/game/yard-sprinkler.webp", // dodge family.2 마당 그네·스프링클러
  playgroundDay: "/assets/game/playground-day.webp", // dodge friendship.0 놀이터
  schoolField: "/assets/game/school-field.webp", // dodge friendship.2 잔디 운동장
  libraryQuiet: "/assets/game/library-quiet.webp", // dodge growth.0 도서관(정숙)
  stageCurtain: "/assets/game/stage-curtain.webp", // dodge growth.1 작은 무대
  bikeHill: "/assets/game/bike-hill.webp", // dodge growth.3 자전거 동산
} as const;

export type GameFullBgKey = keyof typeof GAME_FULLBG_SRC;

/**
 * 반짝이 팡(sparkle)의 슬롯별 스킨(ST-B, 배정표 A.1) — 대사 명사에 맞는 목표물 룩과 배경.
 * obstacleArt(dodge)·lureArt(lure)와 같은 원리의 **additive 채널** — 없으면 현행(무지개 방울·밤하늘).
 * look은 CSS 렌더 팔레트만 바꾼다(엔진 무관): spray=물방울(파랑·청록), fluff=홀씨(크림·솜털).
 * hazard(R6) = "만지면 안 되는 것" 스프라이트 — 테마 정합(밤하늘=먹구름, 물=복어, 홀씨밭=벌).
 * 엔진의 Cloud 상태·판정은 그대로고 그림만 갈린다(사용자 판정 2026-07-22 "천둥은 물과 안 맞아").
 * finale(R6c) = 클리어 "세상 변화" 연출 — 기본 rainbow(무지개 아치). 물속엔 무지개가 부정합이라
 * 물살 슬롯은 splash(물보라 아치+물방울 축포 — 무지개와 같은 배경 연출 문법의 물 버전, 순수 CSS).
 */
export type SparkleArt = {
  look?: "spray" | "fluff";
  bg?: GameFullBgKey;
  hazard?: GameSpriteKey;
  finale?: "rainbow" | "splash" | "starglow";
  /**
   * [ST-G G-4] 목표물 거동 프리셋(슬롯별 조준 감각 차별화, spec §13.3). ObstacleArt.dodgePattern과
   * 같은 원리 — `createSparkleState` 생성 opt로 엔진에 넘어간다(이동식만·판정 불변). 없으면 bounce.
   */
  motion?: SparkleMotion;
  /** [ST-G G-5] 2단 팝 — 큰 방울이 작은 2개로 분열(연쇄 쾌감). 클리어 목표 불변. 1~2슬롯. */
  twoStage?: boolean;
};

/**
 * 리듬/스텝(G6)의 슬롯별 스킨(ST-C) — 발판(비트에 맞춰 도착하는 것)과 배경. 대사 명사와 일치(축 0).
 * 다른 채널과 같은 additive 원리 — 없으면 기본(버섯·마법 숲). rhythm만 소비.
 */
export type RhythmArt = { pad?: GameSpriteKey; bg?: GameFullBgKey };

export type GameBgKey = keyof typeof GAME_BG_SRC;
export type GameSpriteKey = keyof typeof GAME_ASSET_SRC;
export type LoadedSprite = { src: string; aspect: number };

/**
 * 조합별 장애물 아트 오버라이드 — 슬롯이 자기 이야기의 명사에 맞는 스프라이트를 지정한다
 * (로스터 spec §2 "에셋 테마"). dodge가 소비: 없으면 기본 rock(low)·gate(high).
 * - `highOpening`: high 스프라이트의 개구부(아래에서부터 비어 있는) 비율. gate는 0.76.
 *   ⚠️ 옛 주석의 `GATE_H = DUCK_GAP / highOpening`은 **더는 사실이 아니다**(2026-09-01).
 *   아치 높이는 이제 `dodgeGeometry.ts`가 **숙인 주인공에서 유도**한다 — 주인공 폭에 상한이
 *   걸려 작아지면 아치도 따라 줄어야 하는데, 고정 `DUCK_GAP` 기준이면 아치만 홀로 커졌다.
 *   이 값이 하는 일은 그대로다: 스프라이트의 어디까지가 «지나갈 구멍»인지 알려 준다.
 */
export type ObstacleArt = {
  low?: GameSpriteKey;
  high?: GameSpriteKey;
  highOpening?: number;
  jumpOnly?: boolean;
  /**
   * [B5 · 검수 2026-07-25] 슬롯별 **세로 풀블리드 배경**. 없으면 옛 가로 밴드(useGameBackgrounds).
   *
   * ## 왜 뒤늦게 생겼나
   * dodge만 이 채널이 없어 8슬롯(로스터의 33%)이 배경 하나를 공유했다. 24슬롯을 전량 촬영하고서야
   * 보였다 — 6장만 봤을 땐 "쌍둥이 3쌍"으로 보였는데 24장을 늘어놓으니 dodge 8장이 통째로 같았다.
   * 부작용도 컸다: 챗은 "도서관"·"작은 무대"라고 말하는데 화면은 야외 언덕이었고(대사↔화면 불일치),
   * 가로 밴드라 세로 폰에서 **상단 54%가 단색 하늘**이었다.
   * 이 필드 하나로 둘 다 사라진다 — 다른 6엔진이 이미 쓰는 그 구조를 그대로 복제한 것뿐이다.
   */
  bg?: GameFullBgKey;
  /**
   * [ST-G G-1] 장애물 리듬 프리셋(슬롯별 체감 차별화, spec §13.3). jumpOnly와 나란히 여기 두는 이유 =
   * 둘 다 `createDodgeState` **생성 opt**로 엔진에 넘어가는 dodge 전용 값(엔진 분기 아님·간격 데이터).
   * `GameVariantParams`(렌더 전용)와 분리 — 이 값은 엔진이 소비한다.
   */
  dodgePattern?: DodgePattern;
  /** [ST-G G-2] 점프 정점 수집물(별·반딧불) 켜기 — "피하며 줍기". 미수집 무벌. collect 프리셋 슬롯만. */
  dodgeCollect?: boolean;
  /**
   * 진행할수록 **세계가 변한다** — 통과 수에 비례해 이 연출이 짙어진다(세상 축적 ⑤).
   * "dodge는 잘해도 화면에 남는 게 없다"는 진단을 고치는 **렌더 전용** 값이다 —
   * 엔진(판정·스테이크·클리어 조건)은 전혀 건드리지 않는다. 같이 있던 어둠 추격은 접었다
   * (2026-07-23 — 끝판 스테이크 복잡도, `dodgeEngine.ts` 상단 [ST-H 접음] 주석).
   *
   * ## 왜 boolean에서 종류로 바뀌었나 (검수 2026-07-26)
   * 옛 `dodgeDawn?: boolean`은 "아침 밝아짐" 하나뿐이라 **8슬롯 중 1곳**(walkPathDawn)만
   * 켜져 있었다. 나머지 7개는 아무리 잘해도 세계가 그대로였다 — dodge가 24슬롯의 1/3인데
   * 그 대부분이 축적 신호 없이 돈 셈이다.
   *
   * 그렇다고 전부 `dawn`을 켜면 안 된다 — 옛 주석이 옳게 짚었듯 "9슬롯 전부 아침이면
   * 그것대로 획일화"다. 그래서 **세계마다 다른 변화**를 준다: 도서관은 창빛이 넓어지고,
   * 무대는 조명이 오르고, 물보라 마당엔 무지개가 선다. 정보는 같고 그림은 다르다.
   *
   * 발밑 자국 같은 **누적 오브젝트는 여기서 불가능하다** — 월드가 초당 38~58% 흐르므로
   * 0.8초면 화면 밖이다(브라우저 실측 2026-07-23). 그래서 축적을 화면 전체로 옮긴 것이다.
   */
  dodgeGlow?: DodgeGlow;
};

/**
 * dodge 세계 변화의 종류. 각 값은 `DodgeGame`의 그라디언트 하나에 대응한다.
 * 새 dodge 배경을 추가하면 여기서 어울리는 걸 고른다 — 안 고르면 세계가 안 변한다.
 */
export type DodgeGlow =
  /** 새벽빛이 아래에서 차오른다 — 길·언덕처럼 하늘이 보이는 야외 */
  | "dawn"
  /** 노을이 진다 — 운동장·놀이터처럼 하루가 저무는 야외 */
  | "sunset"
  /** 무지개가 선다 — 물보라·사탕하늘처럼 색이 어울리는 세계 */
  | "rainbow"
  /** 무대 조명이 밝아진다 — 커튼·무대 */
  | "spotlight"
  /** 창으로 든 빛이 넓어진다 — 도서관처럼 실내 */
  | "window";

/**
 * 유인(lure) 게임의 슬롯별 아트 — 대상(유인할 생명체)과 먹이(놓는 것). 대사 명사와 일치(로스터 §2·§8·§9.6).
 * obstacleArt(dodge 전용)와 **별도 필드**로 둔다 — 라이브 dodge를 안 건드리고 대상 아트 채널을 더한다(additive).
 * 다른 유인 슬롯은 다른 생명체/먹이를 지정한다(예: 새·빵조각).
 */
export type LureArt = { target: GameSpriteKey; food: GameSpriteKey };

/**
 * 미끄럼길 밝히기(slide, G9)의 슬롯별 스킨(ST-F) — 배경(밝히기 전 깜깜한 세계)만.
 * 다른 채널과 같은 additive 원리 — 없으면 기본(마법 숲 어둠). slide만 소비.
 * 빛길·캐릭터는 절차적 렌더(SVG 무지개 경로)라 배경 이미지만 갈아끼운다.
 */
export type SlideArt = { bg?: GameFullBgKey };

/**
 * 메아리 길찾기(echo, G5) 슬롯별 아트 — 배경(어둠)·발광석(이어 밝힐 것)·바위(만지면 안 되는 것).
 * 라이브 게임을 안 건드리는 additive 채널(rhythmArt·sparkleArt 선례). 없으면 깜깜 동굴·수정·바위.
 */
export type EchoArt = { bg?: GameFullBgKey; stone?: GameSpriteKey; decoy?: GameSpriteKey };

/**
 * 소풍 잡기(catch, G7) 슬롯별 아트 — 배경·떠오르는 물건 스프라이트들(kind 순). additive 채널.
 * 없으면 소풍 언덕 + 샌드위치·사과·주스컵.
 */
export type CatchArt = { bg?: GameFullBgKey; items?: GameSpriteKey[] };

/**
 * 낙엽 모으기(leaf, G8) 슬롯별 아트 — 배경·낙엽 스프라이트들(kind 순). additive 채널.
 * 없으면 단풍 언덕 + 오색 단풍(빨강·주황·노랑).
 */
export type LeafArt = { bg?: GameFullBgKey; leaves?: GameSpriteKey[] };

/**
 * 카드 변형(variant)의 연출 파라미터 — 로스터 spec §11.2. **렌더 층 전용**: 엔진은 이 값을 모른다
 * (엔진 분기 오염 금지). 타입을 여기(leaf)에 두는 이유 = gameSlots ↔ 게임 컴포넌트 순환 import 차단(§11.2).
 * - `sparkleStyle`: 목표물을 없애는 연출 — `burst`(뿅, 기본) | `blow`(후~ 멀리 날림) |
 *   `waft`(나비처럼 살랑 흩어짐 — adventure.2 카드 B). 엔진 popAt 동일, 톡의 결과 그림만 다르다.
 * - `dodgeLocomotion`: 주인공 이동 연출 — `roll`(장애물 사이를 데굴데굴 구르며 전진, 점프 조작 불변).
 *   "데굴데굴/빙글" 카드 3건(배정표 A.0-5)이 소비. ⚠️ ST-B 프로토 게이트 — 실패 시 카드 재저작 후퇴.
 */
export type GameVariantParams = {
  sparkleStyle?: "burst" | "blow" | "waft";
  /** dodge 이동 연출 — roll(데굴 구르기)·slide(미끄럼 자세: 기울기+모션라인). 조작 불변 */
  dodgeLocomotion?: "roll" | "slide";
  /** dodge 주인공 궤적 연출 — rainbow(무지개 사이로)·spark(반짝 슝). 렌더만 */
  dodgeTrail?: "rainbow" | "spark";
};

/**
 * 게임 장애물 스프라이트의 컷아웃 삭제 상한 — 카드 초상 기본값(0.86)보다 높다.
 * 얇은 장애물(시소 판 등)은 배경 green이 정당하게 90%+라 기본 가드에 오판 실패한다
 * (2026-07-21 시소 94% 실측). 캐릭터 초상은 `cutoutPortraitSprite`(uniformBg 모드)를 쓴다.
 */
const GAME_SPRITE_MAX_REMOVED = 0.97;

/**
 * 스프라이트 에셋을 컷아웃해 로드한다.
 * 실패해도 원본 src를 돌려주므로 게임은 계속된다(소리·연출과 같은 원칙: 가산점이지 의존 아님).
 *
 * ## `keys`를 받는 이유 (F2 — 프레임 감사 2026-07-19)
 * 초안은 전역 목록을 통째로 컷아웃했다. 게임이 1종일 땐 5장이라 무시할 만했지만,
 * 게임이 늘면 **매 진입마다 안 쓰는 게임의 에셋까지** flood fill한다.
 * 게임이 자기가 쓸 키만 넘긴다.
 *
 * ⚠️ `keys`는 **참조 안정적**이어야 한다 — 컴포넌트 밖 상수로 두거나 `useMemo`.
 *    인라인 배열을 넘기면 매 렌더마다 effect가 다시 돌아 컷아웃을 반복한다.
 */
export function useGameSprites(
  keys: readonly GameSpriteKey[],
): Partial<Record<GameSpriteKey, LoadedSprite>> {
  const [sprites, setSprites] = useState<Partial<Record<GameSpriteKey, LoadedSprite>>>({});

  useEffect(() => {
    let alive = true;
    void Promise.all(
      keys.map(async (k) => {
        const r = await cutoutSprite(GAME_ASSET_SRC[k], GAME_SPRITE_MAX_REMOVED);
        return [k, { src: r.src, aspect: r.aspect }] as const;
      }),
    ).then((entries) => {
      if (alive) setSprites(Object.fromEntries(entries));
    });
    return () => {
      alive = false;
    };
  }, [keys]);

  return sprites;
}

/**
 * 배경 밴드 — 여백을 트림하고 실제 종횡비를 돌려준다.
 * 스프라이트와 달리 **하늘·언덕·지면 3장은 어느 게임에도 쓰인다**(프레임 감사에서 진짜
 * 프레임으로 분류). 그래서 게임별로 나누지 않는다.
 */
export function useGameBackgrounds(): Partial<Record<GameBgKey, LoadedSprite>> {
  const [bgs, setBgs] = useState<Partial<Record<GameBgKey, LoadedSprite>>>({});

  useEffect(() => {
    let alive = true;
    const keys = Object.keys(GAME_BG_SRC) as GameBgKey[];
    void Promise.all(
      keys.map(async (k) => {
        const r = await cutoutSprite(GAME_BG_SRC[k]);
        return [k, { src: r.src, aspect: r.aspect }] as const;
      }),
    ).then((entries) => {
      if (alive) setBgs(Object.fromEntries(entries));
    });
    return () => {
      alive = false;
    };
  }, []);

  return bgs;
}
