/**
 * [게임 프로토타입] 피하기(Dodge) — 순수 로직. React 없음.
 * 스펙: docs/superpowers/specs/2026-07-19-game-story-mapping.md §9.5 (이동 계열)
 *
 * ## 왜 "달리기"가 아니라 "제자리에서 피하기"인가
 * 원탭 러너는 폐기됐다 — **주인공이 정지 이미지 1장이라 얼어 보였다**
 * (`2026-07-18-story-game-prototype.md` §6). 아이 캐릭터는 생성 이미지 1장이므로
 * 달리기 프레임 4~6장 교체가 **구조적으로 불가능**하다.
 *
 * 그런데 막힌 건 **달리기 사이클뿐**이다. 점프·숙이기는 프레임 애니메이션이 아니라
 * transform(translateY·scaleY)이라 정지 이미지로도 어색하지 않다.
 * → 주인공은 제자리에서 반응만 하고, **배경과 장애물이 흘러온다.**
 *
 * ## 조작이 카드와 1:1이다
 * 이동 계열 조합의 카드 2장이 정확히 점프/숙이기로 갈린다(T5b-0 전수 조사):
 *   friendship.0  달려가 슝 뛰어넘자     / 시소 타고 폴짝 넘자  (§11.2 재저작 — 둘 다 점프)
 *   adventure.0   폴짝 뛰어나오자        / 데굴데굴 굴러 나오자
 *   magic.3       푹신 점프로 건너자      / 데굴데굴 굴러가자
 * 터뜨리기에서 반증됐던 "카드 = 조작" 모델이 여기서는 성립한다.
 */

import { hitStopRemaining } from "./juiceMath.ts";

/** 통과해야 할 장애물 수. 터뜨리기(POP_TARGET)와 맞춰 진행 표시를 공유한다 */
export const DODGE_TARGET = 12;

/** 주인공이 서 있는 x 위치(화면 폭 %). 제자리 — 여기서 안 움직인다 */
export const HERO_X = 22;

/** 히트박스 반폭(%) — 주인공과 장애물이 겹쳤다고 볼 거리 */
export const HIT_HALF_W = 7;

/** 점프해서 이 높이를 넘으면 낮은 장애물을 통과한다(바닥 기준 화면 높이 %) */
export const JUMP_CLEAR_Y = 16;

/** 점프 초기 속도(%/s) */
export const JUMP_V0 = 112;
/** 상승 중력 — 하강보다 약하다(체공감). Celeste류 비대칭 중력 */
export const GRAV_UP = 250;
/** 하강 중력 — 빠르게 떨어져야 조작이 답답하지 않다 */
export const GRAV_DOWN = 380;
/** 정점 근처에서 중력을 반으로 — "떠 있는" 순간을 만든다 */
export const APEX_V = 26;

/**
 * 높은 장애물(아치)의 개구부 높이 — **숙여야만 지나갈 수 있는 높이**(바닥 기준 화면 %).
 *
 * ⚠️ 이 값은 **주인공 키와의 관계로 정해진다.** 화면이 거짓말을 하면 안 되기 때문이다.
 *   서 있는 주인공 ≈ 12% (폭 17% × 대략 3:4 종횡비)
 *   숙인 주인공   ≈ 6.6% (scaleY 0.55)
 *   → 개구부 9%: 서면 확실히 안 들어가고, 숙이면 확실히 들어간다.
 * 12%로 잡았더니 서 있어도 통과할 것처럼 보였다(주은 판정 2026-07-19).
 */
export const DUCK_GAP = 13;

/**
 * ⚠️ **세로 치수는 전부 "월드 높이 %"다. 폭 %를 섞지 않는다.**
 *
 * 초안은 주인공·바위를 `width: %`(= 화면 **폭** 기준)로 잡고 바닥·점프·개구부는
 * 높이 기준으로 잡았다. 모바일(390×844)은 폭과 높이가 비슷해 우연히 맞았지만
 * 데스크탑(1440×900)에서 폭 기준 요소만 부풀어 **주인공이 아치의 3.85배**가 됐고,
 * 숙여도 개구부에 안 들어가 게임이 성립하지 않았다(실측 2026-07-20).
 * 단위를 섞으면 뷰포트가 바뀔 때 조용히 깨진다.
 */
// ⚠️ 시각 전용 — 충돌은 y(JUMP_CLEAR_Y)·타이밍으로만 판정한다. 값을 키워도 게임 규칙은 불변.
// 18→22 / 10→14: "캐릭터·시소가 너무 작다"(사용자 실플레이 2026-07-21, §10 잔여 → P0 흡수).
// 제약: ROCK_H_PCT < JUMP_CLEAR_Y(16 — 점프로 넘는 그림이 거짓말이 안 되게),
//       HERO_H_PCT × DUCK_SCALE_Y(22×0.52=11.4) < DUCK_GAP(13 — 숙이면 확실히 들어가게, 여유 ≥1.5%p).
export const HERO_H_PCT = 22;
/** 낮은 장애물(바위·시소) 높이 — 점프로 넘어야 하므로 JUMP_CLEAR_Y보다 낮아야 한다 */
export const ROCK_H_PCT = 14;
/** 숙일 때 세로 배율. 0.55→0.52: HERO_H_PCT 22 상향에 맞춰 숙임 여유(개구부 13 − 22×0.52=11.6)를
 *  1.5%p 이상으로 유지한다(dodgeEngine.test "서기와 숙임 사이 여유" 계약) */
export const DUCK_SCALE_Y = 0.52;

/** 숙이기 지속(ms). 누르면 이 시간 동안 낮아진다 */
export const DUCK_MS = 620;

/** 부딪힌 뒤 무적(ms) — 한 장애물에 연속으로 맞지 않게 */
export const HIT_COOLDOWN_MS = 700;

/**
 * 입력 버퍼(ms) — 착지 직전에 누른 점프를 기억했다가 착지 순간 발동한다.
 * "눌렀는데 씹혔다"를 없앤다(루브릭 A). 100ms = Celeste·Mario 관행.
 * ⚠️ 코요테 타임은 넣지 않는다 — 이 게임엔 발판 이탈이 없어(늘 지면 또는 점프) 의미가 없다.
 */
export const JUMP_BUFFER_MS = 100;

/**
 * 히트스톱(ms) — 부딪힌 순간 월드를 멈춰 충격의 무게를 만든다(루브릭 C).
 * 60ms = 문헌 33~100ms의 중간. 렌더는 계속되므로 흔들림·플래시는 보인다.
 */
export const HIT_STOP_MS = 70;

/**
 * 콤보 상한 — 연속 통과 수. 소리 피치·이펙트 강도를 여기까지 키운다.
 * ⚠️ Pop은 시간 윈도우로 콤보를 재지만 피하기는 장애물 간격이 정해져 있어 무의미하다.
 *    그래서 "연속 통과"로 정의한다(계획서 가정 12). 한 번 부딪히면 0으로 끊긴다.
 */
export const COMBO_MAX = 12;

/**
 * 피격 시 진행 칸이 **1 깎인다** (R3, 사용자 판정 2026-07-22: "깎이지 않으니 잘하고 싶다는
 * 의지가 안 생긴다" — 실플레이 확정).
 * ⚠️ 이건 **스테이크지 벌이 아니다** — 스킬의 "벌 없음" 원칙과의 경계:
 *    깎여도 바닥은 0(음수·게임오버·초기화·조롱 없음), 같은 장애물로 다시 얻을 수 있다.
 *    보이는 대가가 있어야 성공이 의미를 갖는다(RITEC 유능감). 옛 판단(0 고정)은 대체됨.
 */
export const HIT_PENALTY = 1;

/** low=점프로만, high=숙이기로만 */
export type ObstacleKind = "low" | "high";

/**
 * [ST-G G-2] 점프 정점 수집물(별·반딧불) — "피하기"→"피하며 줍기"(spec §13.3).
 * 점프 정점 높이에만 뜬다. 점프하며 지나가면 딸려온다(수집=보상 FX+음계). **미수집 무벌**(스테이크≠벌).
 * collect 프리셋 슬롯만 소비 — 판정·클리어 조건 불변(수집은 별개 보너스 카운트).
 */
export type Collectible = { id: number; x: number; y: number; collected: boolean };

/** 수집물이 뜨는 높이(정점 근처) — 점프해야만 닿는다. 점프 정점 ≈26%, JUMP_CLEAR_Y=16 사이 */
export const COLLECT_Y = 22;
/** 수집 반경(%) — 관대하게(4~8세). 점프 궤적이 스쳐도 딸려오게 */
export const COLLECT_R = 9;
/** 수집물 스폰 간격(%) — 장애물과 어긋나게 흩어 일부는 정점에서 줍고 일부는 놓친다(무벌) */
const COLLECT_SPAWN_GAP = 78;

/* ────────────────────────────────────────────────────────────────────────────
 * [ST-H] chase 프리셋 — "피하기"를 "앞서기"로 (사용자 판정 2026-07-23:
 * "rhythm이 너무 재밌어서 dodge가 재미없게 느껴진다")
 *
 * ## 진단
 * dodge의 목표는 **부정형**이었다 — 성공 = "아무 일도 안 일어남". 그리고 지나간 장애물이
 * 사라져 **세상에 아무것도 축적되지 않는다**(game-design 스킬 ⑤ 세상 변화 부재). rhythm은
 * 켜진 돌이 남아 "내가 놓은 길"이 보이는데 dodge는 남는 게 0이었다.
 *
 * ## 설계 — 숫자 하나(chaseX)가 진행·스테이크·긴장을 동시에 표현
 *   x < chaseX          어둠이 삼킨 자리
 *   chaseX < x < HERO_X **내가 켠 불빛** = 어둠과의 격차 = 안전 마진
 *   x > HERO_X          아직 어두운 앞길
 * 별도 게이지 UI가 없다 — 세상이 곧 계기판이다(rhythm의 "정보를 두 곳에 안 그린다"와 같은 원리).
 *
 * ## 스테이크≠벌 (ADR-0015)
 * 어둠이 닿아도 **게임오버·초기화 없음**. 칸 -1 + 어둠이 물러난다(재획득 가능).
 *
 * ## ⚠️ 끝판 자충수 방지 (game-design 스킬 셀프플레이 축 2 · R4 먹구름 사고)
 * "추적·수렴 메커닉은 끝판에서 자충수가 되는지 완주 E2E로 확인 — 실패해야 진행되는 역설 금지."
 * → 남은 장애물이 CHASE_SAFE_REMAIN 이하면 **어둠은 전진도 탈취도 하지 않는다.** 마지막 구간은
 *   구조적으로 항상 클리어 가능하다(테스트로 못박음).
 * ──────────────────────────────────────────────────────────────────────────── */

/** 어둠의 시작 위치(%) — 화면 왼쪽에 살짝 보이게. "왜 달리는지"가 0초에 읽혀야 한다 */
export const CHASE_START_X = 2;
/** 어둠이 올 수 있는 최대 위치(%) — 주인공 뒤 5%. 절대 덮치지 않는다(공포 상한) */
export const CHASE_MAX_X = HERO_X - 5;
/**
 * 어둠이 물러날 수 있는 하한(%) — **항상 화면에 남아 있어야 한다.**
 * ⚠️ 처음엔 -30이었다. 그랬더니 잘 플레이할수록 어둠이 화면 밖으로 사라져 **긴장도 피드백도
 *    같이 사라졌다**(브라우저 실측 2026-07-23: 6개 통과에 gap 10→31, 어둠 완전 소실).
 *    "잘하면 새 연출이 안 보인다"는 역설이라 3%로 올려 늘 한 뼘은 보이게 한다.
 */
export const CHASE_MIN_X = 3;
/** 어둠의 기본 전진 속도(%/s) — 가만있으면 다가온다 */
export const CHASE_CREEP = 2.6;
/**
 * 장애물 하나 통과 시 어둠을 밀어내는 양(%) — 잘하면 격차가 벌어진다(보상).
 * ⚠️ 7이었을 때 **능숙하면 gap이 최대치에 고정**돼 긴장이 사라졌다(실측: 9연속 통과 내내 gap 19).
 *    장애물 간격 동안 다가오는 양(초반 speed38/gap62 → 1.63s × CHASE_CREEP ≈ 4.2%,
 *    후반 speed58/gap50 → 0.86s × ≈ 2.2%)과 **비슷하게** 잡아야 격차가 숨을 쉰다.
 */
export const CHASE_PUSHBACK = 3.2;
/** 피격 시 어둠이 훅 다가오는 양(%) — 실수의 대가가 뒤에서 보인다 */
export const CHASE_SURGE = 5;
/** 어둠이 칸을 뺏은 뒤 물러나는 양(%) — 연속 탈취를 막는다 */
export const CHASE_TAKE_RETREAT = 16;
/** 남은 장애물이 이 수 이하면 어둠이 멈춘다 — 끝판 클리어를 구조적으로 보장 */
export const CHASE_SAFE_REMAIN = 2;

/**
 * [ST-G G-1] 장애물 리듬 프리셋 — 같은 엔진·다른 슬롯의 "또 이거야" 제거(spec §13.3).
 * **엔진 분기가 아니라 스폰 간격 배수만 바꾸는 데이터 층**(반응시간=속도 기준이라 불변, 회복만 달라짐).
 * - even: 현행 일정 간격(차분·예측 가능).
 * - cluster: 2개 붙었다 쉬고 반복(짧은gap↔긴gap 교대) — "두 번 폴짝" 통통 리듬. 평균 배수 ≈1.0(페이싱 보존).
 * - sprint: 앞 1/3 여유 → 막판 간격 좁힘 — 마지막 질주감(클라이맥스). 반응창 불변이라 회복만 촉박.
 */
export type DodgePattern = "even" | "cluster" | "sprint";

/**
 * 프리셋별 다음 스폰까지 간격 배수. spawnId·진행도로 결정적(Math.random 없음).
 * @param spawnId 방금 낸 장애물 id(짝짓기 판정)
 * @param cleared 통과 수(sprint 진행도)
 */
export function patternGapMul(pattern: DodgePattern, spawnId: number, cleared: number): number {
  if (pattern === "cluster") {
    // 홀수 뒤=짧게(짝을 이룸) / 짝수 뒤=길게(쉼). (0.62+1.42)/2≈1.02 → 총 개수·페이싱 보존
    return spawnId % 2 === 1 ? 0.62 : 1.42;
  }
  if (pattern === "sprint") {
    // 앞 60% 여유 → 막판 40% 촉박. 개수는 고정(DODGE_TARGET)이라 "어디서 몰리나"만 바뀜
    return cleared / DODGE_TARGET < 0.6 ? 1.18 : 0.72;
  }
  return 1;
}

export type Obstacle = {
  id: number;
  /** 화면 폭 % — 오른쪽(105)에서 왼쪽으로 흐른다 */
  x: number;
  kind: ObstacleKind;
  /** 주인공을 지나갔는가(통과 판정 완료) */
  resolved: boolean;
};

export type DodgeState = {
  /** 경과 ms */
  t: number;
  obstacles: Obstacle[];
  /** 통과한 장애물 수 */
  cleared: number;
  hits: number;
  /** 주인공 바닥 위 높이(%) */
  y: number;
  vy: number;
  /** 숙이기 종료 시각(ms). t < duckUntil이면 숙인 상태 */
  duckUntil: number;
  /** 무적 종료 시각(ms) */
  invulnUntil: number;
  /** 히트스톱 시작 시각(ms). t - hitStopAt < HIT_STOP_MS면 월드가 멎는다 */
  hitStopAt: number;
  /** 연속 통과 수. 피격 시 0으로 끊긴다 */
  combo: number;
  /** 공중에서 누른 점프의 시각(ms). 착지 시 t - 이 값 <= JUMP_BUFFER_MS면 발동 */
  jumpBufferedAt: number;
  nextSpawnX: number;
  nextId: number;
  /** 배경 스크롤 누적(%) — 렌더가 parallax에 쓴다 */
  scroll: number;
  /**
   * 점프 전용(숙이기 장애물 없음). 시소처럼 **자연 어포던스가 점프뿐**인 스킨용(로스터 §10.1).
   * "시소 밑으로 숙이기"는 시각적으로 안 읽혀(중앙 피벗이 막음) 폐기 — 넘는 것만 낸다.
   */
  jumpOnly: boolean;
  /** [ST-G G-1] 장애물 리듬 프리셋(슬롯별 체감 차별화). 스폰 간격 배수만 바꾼다 — 판정 불변. */
  pattern: DodgePattern;
  /** [ST-G G-2] 점프 정점 수집물. collect 프리셋만 뜬다(빈 배열이면 없음) */
  collectibles: Collectible[];
  /** 주운 수집물 수(보너스 — 클리어 조건과 무관) */
  collected: number;
  /** collect 프리셋 켜짐 — 수집물 스폰 여부 */
  collectEnabled: boolean;
  nextCollectId: number;
  nextCollectX: number;
  /** 이번 프레임 주운 것 — 렌더가 팡+음계로 소비 */
  justCollected: { x: number; y: number; n: number }[];
  /** [ST-H] chase 프리셋 켜짐 — 어둠 추격 + 불빛 트레일 */
  chaseEnabled: boolean;
  /** 어둠의 앞 경계 x(%). 이 왼쪽은 삼켜진 자리, 여기서 HERO_X까지가 내가 켠 불빛(=격차) */
  chaseX: number;
  /**
   * 불빛 자국이 찍힌 시점의 scroll 값들. 렌더가 `x = HERO_X - (scroll - mark)`로 위치를 뽑는다
   * — 위치를 직접 들고 있지 않아 스크롤과 어긋날 수 없다(rhythm pathAt과 같은 "파생" 원칙).
   */
  trailMarks: number[];
  /** 어둠이 칸을 뺏은 순간(ms) — 렌더가 "훅" 연출로 소비. -9999=아직 없음 */
  chaseTookAt: number;
};

export function createDodgeState(opts?: {
  jumpOnly?: boolean;
  pattern?: DodgePattern;
  collect?: boolean;
  chase?: boolean;
}): DodgeState {
  return {
    t: 0,
    obstacles: [],
    cleared: 0,
    hits: 0,
    y: 0,
    vy: 0,
    duckUntil: -1,
    invulnUntil: -1,
    hitStopAt: -9999,
    combo: 0,
    jumpBufferedAt: -9999,
    nextSpawnX: 105,
    nextId: 1,
    scroll: 0,
    jumpOnly: opts?.jumpOnly ?? false,
    pattern: opts?.pattern ?? "even",
    collectibles: [],
    collected: 0,
    collectEnabled: opts?.collect ?? false,
    nextCollectId: 1,
    nextCollectX: 118, // 첫 장애물보다 살짝 뒤에서 시작(어긋나게)
    justCollected: [],
    chaseEnabled: opts?.chase ?? false,
    chaseX: CHASE_START_X,
    trailMarks: [],
    chaseTookAt: -9999,
  };
}

/**
 * 남은 장애물 수 — 끝판 안전장치 판정의 **단일 출처**.
 * ⚠️ 인자를 상태가 아니라 **칸 수**로 받는다. tick 안에서는 이번 프레임에 갱신된 지역변수
 *    `cleared`로 판단해야 해서 상태 객체를 못 넘긴다 — 시그니처를 숫자로 두지 않으면
 *    tick이 자체 인라인 공식을 쓰게 되고(초안이 그랬다) "단일 출처"가 말뿐이 된다.
 */
export function remainingObstacles(cleared: number): number {
  return Math.max(0, DODGE_TARGET - cleared);
}

/** 이 칸 수가 끝판 안전 구간인가 — 전진·탈취를 막는 유일한 판정식 */
export function isChaseFrozen(cleared: number): boolean {
  return remainingObstacles(cleared) <= CHASE_SAFE_REMAIN;
}

/** 상태 기준 편의 래퍼(테스트·렌더용) */
export function chaseFrozen(s: DodgeState): boolean {
  return isChaseFrozen(s.cleared);
}

/** 어둠과 주인공 사이 거리(%) = 내가 켠 불빛의 폭 = 안전 마진. 렌더·테스트 공용 */
export function chaseGap(s: DodgeState): number {
  return HERO_X - s.chaseX;
}

/**
 * 진행도에 따른 난이도.
 * ⚠️ **반응 시간이 기준이다.** 장애물이 화면에 들어와(x=105) 주인공(x=22)에 닿기까지
 *    83% 거리를 이동한다 → 반응시간 = 83 / speed 초.
 *    4~8세 단순 반응시간은 0.5~0.9s라 후반 1.4s도 여유가 있다.
 */
export function difficultyAt(cleared: number) {
  const f = Math.min(1, cleared / DODGE_TARGET);
  if (f < 0.33) return { speed: 38, gap: 62 }; // 반응 2.18s
  if (f < 0.66) return { speed: 48, gap: 55 }; // 반응 1.73s
  return { speed: 58, gap: 50 }; //                반응 1.43s
}

/** 지금 숙인 상태인가 */
export function isDucking(s: DodgeState): boolean {
  return s.t < s.duckUntil;
}

/** 지금 공중인가 */
export function isAirborne(s: DodgeState): boolean {
  return s.y > 0.01;
}

/**
 * 점프. 공중에서는 안 먹는다(2단 점프 없음 — 4세에게 규칙이 하나여야 한다).
 * 숙이는 중에도 점프로 취소 가능 — 잘못 눌렀을 때 만회할 길을 준다.
 */
export function jump(s: DodgeState): DodgeState {
  // 공중이면 입력을 버리지 않고 **기록**한다 — 착지 순간 tick이 꺼내 발동한다.
  if (isAirborne(s)) return { ...s, jumpBufferedAt: s.t };
  return { ...s, y: 0.02, vy: JUMP_V0, duckUntil: -1, jumpBufferedAt: -9999 };
}

/** 숙이기. 공중에서는 안 먹는다 */
export function duck(s: DodgeState): DodgeState {
  if (isAirborne(s)) return s;
  return { ...s, duckUntil: s.t + DUCK_MS };
}

/** 장애물 종류별 회피 조건이 충족됐는가 */
export function avoids(s: DodgeState, kind: ObstacleKind): boolean {
  return kind === "low" ? s.y >= JUMP_CLEAR_Y : isDucking(s);
}

/**
 * 한 프레임 전진.
 * @param dtMs 프레임 간격(ms). 탭 전환 등으로 튀는 값은 호출부가 clamp한다.
 */
export function tick(s: DodgeState, dtMs: number): DodgeState {
  const t = s.t + dtMs;

  // 히트스톱 — 시간은 흐르되(감쇠·연출 타이머용) 월드 이동은 0으로 얼린다.
  // 렌더는 계속 도므로 흔들림·플래시는 보인다(juiceMath 주석과 같은 원칙).
  const frozen = hitStopRemaining(t - s.hitStopAt, HIT_STOP_MS) > 0;
  const dt = frozen ? 0 : dtMs / 1000;

  const { speed, gap } = difficultyAt(s.cleared);

  // --- 주인공 수직 운동(비대칭 중력 + 정점 체공) ---
  let y = s.y;
  let vy = s.vy;
  let jumpBufferedAt = s.jumpBufferedAt;
  const wasMoving = s.y > 0 || s.vy > 0;
  if (wasMoving) {
    const g = vy > 0 ? GRAV_UP : GRAV_DOWN;
    const apex = Math.abs(vy) < APEX_V ? 0.5 : 1; // 정점 근처만 반중력
    vy -= g * apex * dt;
    y += vy * dt;
    if (y <= 0) {
      y = 0;
      vy = 0;
      // 착지 프레임 — 버퍼에 점프가 남아 있으면 곧바로 다시 뛴다(루브릭 A 입력 버퍼)
      if (t - jumpBufferedAt <= JUMP_BUFFER_MS) {
        y = 0.02;
        vy = JUMP_V0;
        jumpBufferedAt = -9999;
      }
    }
  }

  // --- 장애물 이동 + 통과/충돌 판정 ---
  let cleared = s.cleared;
  let hits = s.hits;
  let combo = s.combo;
  let clearedGained = 0; // 이번 프레임 통과 수 — chase 밀어내기·불빛 자국에 쓴다
  let hitsGained = 0; //   이번 프레임 피격 수 — chase 전진에 쓴다
  let invulnUntil = s.invulnUntil;
  let hitStopAt = s.hitStopAt;
  const next: Obstacle[] = [];
  const mid = { t, y, duckUntil: s.duckUntil } as DodgeState;

  for (const o of s.obstacles) {
    const x = o.x - speed * dt;
    let resolved = o.resolved;
    // ⚠️ 관대한 판정: 장애물이 히어로에 겹쳐 있는 **전체 구간 중 아무 프레임**에서라도
    //    회피하면 통과. 회피 못 한 채 히어로를 **완전히 지나가면** 그때 실패.
    //    (초안은 밴드 진입 첫 프레임에만 판정해 성공 창이 1프레임뿐이었다 — "잘 뛰었는데
    //     실패"의 원인. 2026-07-20 사용자 리포트.)
    const inBand = Math.abs(x - HERO_X) <= HIT_HALF_W;
    const passedHero = x < HERO_X - HIT_HALF_W;
    if (!resolved) {
      if (inBand && avoids(mid, o.kind)) {
        // 겹친 어느 순간에 회피 성공 → 통과
        resolved = true;
        cleared += 1;
        clearedGained += 1;
        combo = Math.min(COMBO_MAX, combo + 1);
      } else if (passedHero && t >= invulnUntil) {
        // 회피 못 한 채 완전히 지나감 → 실패. 진행 칸 -1(바닥 0 — 스테이크, HIT_PENALTY 주석)
        resolved = true;
        hits += 1;
        hitsGained += 1;
        cleared = Math.max(0, cleared - HIT_PENALTY);
        combo = 0; // 피격은 콤보를 끊는다
        invulnUntil = t + HIT_COOLDOWN_MS;
        hitStopAt = t; // 월드를 멈춘다
      }
    }
    if (x > -20) next.push({ ...o, x, resolved });
  }

  // --- 스폰 ---
  let nextSpawnX = s.nextSpawnX - speed * dt;
  let nextId = s.nextId;
  if (nextSpawnX <= 105) {
    // 종류는 id 기반 결정적 교대 — Math.random을 쓰지 않아 테스트가 가능하다.
    // 2개마다 종류를 바꿔 "같은 조작만 반복"을 피한다.
    const kind: ObstacleKind = s.jumpOnly ? "low" : Math.floor((nextId - 1) / 2) % 2 === 0 ? "low" : "high";
    const spawnId = nextId;
    next.push({ id: spawnId, x: 105, kind, resolved: false });
    nextId += 1;
    // [ST-G G-1] 프리셋별 간격 배수(even=1). 반응창은 speed 기반이라 불변, 회복 간격만 달라진다.
    nextSpawnX = 105 + gap * patternGapMul(s.pattern, spawnId, s.cleared);
  }

  // --- [ST-G G-2] 수집물(점프 정점 별·반딧불) — collect 프리셋만 ---
  let collectibles = s.collectibles;
  let collected = s.collected;
  let nextCollectId = s.nextCollectId;
  let nextCollectX = s.nextCollectX;
  const justCollected: { x: number; y: number; n: number }[] = [];
  if (s.collectEnabled) {
    const movedC: Collectible[] = [];
    for (const c of s.collectibles) {
      const cx = c.x - speed * dt;
      let got = c.collected;
      // 점프해서 정점 높이에 닿고 x가 겹치면 딸려온다(관대 반경). **미수집 무벌**(스테이크≠벌).
      if (!got && Math.abs(cx - HERO_X) <= COLLECT_R && Math.abs(y - c.y) <= COLLECT_R) {
        got = true;
        collected += 1;
        justCollected.push({ x: cx, y: c.y, n: collected });
      }
      if (cx > -10) movedC.push({ ...c, x: cx, collected: got });
    }
    nextCollectX -= speed * dt;
    if (nextCollectX <= 105) {
      movedC.push({ id: nextCollectId, x: 105, y: COLLECT_Y, collected: false });
      nextCollectId += 1;
      nextCollectX = 105 + COLLECT_SPAWN_GAP;
    }
    collectibles = movedC;
  }

  const scroll = s.scroll + speed * dt;

  // --- [ST-H] 어둠 추격 + 불빛 트레일 — chase 프리셋만 ---
  let chaseX = s.chaseX;
  let trailMarks = s.trailMarks;
  let chaseTookAt = s.chaseTookAt;
  if (s.chaseEnabled) {
    /**
     * 끝판 안전 구간이면 어둠은 **얼어붙는다**(전진·후퇴·탈취 모두 정지) — 자충수 방지의 단일 지점.
     *
     * ⚠️ **프레임 시작값과 반영값 중 "더 진행된 쪽"으로 판단한다.** 반영값(cleared)만 쓰면:
     *    끝판 경계(10/12, 얼음)에서 피격 → 같은 프레임에 10→9로 떨어지며 **얼음이 스스로 풀려**
     *    CHASE_SURGE가 먹고 탈취까지 발동 → 9→8. 실수 한 번에 칸이 **2개** 깎였다
     *    (reviewer 재현 2026-07-23: `{cleared:10, chaseX:17}` + 피격 → `cleared:8`).
     *    안전장치가 지켜야 할 바로 그 지점에서 깨진 것. 시작값만 쓰면 반대로 마지막 통과 직후
     *    한 프레임 늦게 얼어붙는다. 둘 중 큰 쪽이면 양쪽 다 맞다.
     */
    const frozen = isChaseFrozen(Math.max(s.cleared, cleared));

    // 얼어붙으면 **전진·후퇴 둘 다 멈춘다** — 위치를 그대로 붙잡아 클라이맥스의 긴장을 지킨다.
    // (초안은 얼어 있어도 밀어내기를 줬더니 끝판에 어둠이 최대치까지 물러나 긴장이 빠졌다.)
    if (!frozen) {
      chaseX += CHASE_CREEP * dt; //             가만있으면 다가온다
      chaseX += hitsGained * CHASE_SURGE; //     실수하면 훅
      chaseX -= clearedGained * CHASE_PUSHBACK; // 잘하면 밀려난다
    }

    /**
     * 어둠이 닿음 → 칸 -1 + 물러남. 게임오버·초기화 없음(스테이크≠벌).
     *
     * ⚠️ **도착은 조건과 무관하게 항상 "소비"된다(반드시 물러난다).** 칸을 뺏을지만 조건부다.
     *    이전 판은 탈취가 막히면 어둠을 **상한에 주차한 채** 뒀는데, 그러면 막은 게 아니라
     *    **한 프레임 미룬 것**이었다 — 얼음이 풀리는 즉시 재발동해 결국 -2가 났다
     *    (reviewer 재현 2026-07-23: 피격 직후 10→9, 그 뒤 100프레임에 →8. chaseX 13·15·17
     *     전부 동일. 서투른 플레이면 자연히 이 구간에 들어온다).
     *    도착을 항상 소비시키면 "대기 중인 탈취"라는 상태 자체가 사라져 구멍이 닫힌다.
     *
     * 칸을 안 뺏는 두 경우:
     *  - `frozen`  — 끝판 안전 구간(완주 보장)
     *  - `hitsGained > 0` — 같은 프레임 피격과 겹침. 한 프레임에 칸은 최대 1개(무벌)
     */
    if (chaseX >= CHASE_MAX_X) {
      if (!frozen && hitsGained === 0) {
        cleared = Math.max(0, cleared - 1);
        chaseTookAt = t;
      }
      chaseX = CHASE_MAX_X - CHASE_TAKE_RETREAT;
    }
    chaseX = Math.max(CHASE_MIN_X, Math.min(CHASE_MAX_X, chaseX));

    // 통과할 때마다 발밑에 불빛 자국. 어둠에 삼켜지면(자국 x < chaseX) 목록에서 뺀다.
    if (clearedGained > 0) trailMarks = [...trailMarks, scroll];
    trailMarks = trailMarks.filter((m) => HERO_X - (scroll - m) > chaseX - 6);
  }

  return {
    ...s,
    t,
    y,
    vy,
    obstacles: next,
    cleared,
    hits,
    combo,
    jumpBufferedAt,
    invulnUntil,
    hitStopAt,
    nextSpawnX,
    nextId,
    scroll,
    chaseX,
    trailMarks,
    chaseTookAt,
    collectibles,
    collected,
    nextCollectId,
    nextCollectX,
    justCollected,
  };
}

export function isCleared(s: DodgeState): boolean {
  return s.cleared >= DODGE_TARGET;
}
