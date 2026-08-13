/**
 * [게임 G-sparkle] 반짝이 팡 — 순수 로직. React 없음.
 * 스킬: .claude/skills/game-design (감정=마법 / 조작=터치 / 보상=반짝이 폭발 / 피날레=무지개)
 * 슬롯: magic.2 Q5 — pop을 마법 버전으로 대체(대사 "무지개 방울... 터뜨리며 가자").
 *
 * ## pop과 무엇이 다른가
 * pop은 방울이 **아래→위로 흐르고** 시간 지나면 사라진다(놓치면 손해). 반짝이 팡은
 * 반짝이가 **사방으로 통통 튀어다니고**(벽 반사), 사라지지 않는다 — 위협·실패 없는 놀이터.
 * 톡 터뜨리면 펑, 연속하면 화면 전체가 화려해지고, 다 터뜨리면 무지개(세상 변화).
 *
 * ## 결정성
 * `Math.random` 없음(테스트·resume 안전). 초기 위치·속도는 id 기반 결정적 값.
 */
import { graceRadius, hitDist2 } from "./hitGeometry.ts";

/**
 * 터뜨려야 할 반짝이 수. 실측 후 12→16 (사용자 판정 2026-07-26 "10~15초는 되어야").
 * 동시 표시(ON_SCREEN_BASE·difficultyAt)는 그대로라 화면이 더 붐비지 않는다 —
 * 이 숫자는 "얼마나 오래 노나"만 정한다.
 */
export const SPARKLE_TARGET = 16;

/** 동시에 화면을 튀어다니는 반짝이 수. 진행할수록 는다(1→2→3층) */
export const ON_SCREEN_BASE = 6;

/** 반짝이 반지름(화면 폭 %) — 탭 히트 판정. 4~8세라 넉넉하게 */
export const SPARKLE_R = 9;

/**
 * 먹구름 반지름(화면 폭 %) — 탭 히트 판정. 방울(9)보다 살짝 작게(8) 둬서 "실수로 근처를 눌러도
 * 잘 안 걸리게" 한다(§10.4 벌 없는 챌린지 — 만지면 콤보만 리셋, 실패·목숨 없음).
 */
export const CLOUD_R = 8;

/** 콤보 유지 창(ms). 이 안에 또 터뜨리면 콤보가 쌓인다 */
export const COMBO_WINDOW_MS = 1200;

/** 콤보 상한 */
export const COMBO_MAX = 12;

/** 기본 속도(%/s). 통통 튀는 느낌 */
const SPEED_BASE = 26;
/** 진행 끝의 속도 배수 — 후반이 살짝 빠르다(가벼운 챌린지) */
const SPEED_MAX_MUL = 1.7;
/** 먹구름의 방울 추적 가속(%/s²) — 방울 사이로 파고들어 오탭 리스크를 만든다(R3 난이도↑).
 *  탄도가 부드럽게 휘는 정도로만 — 급선회하면 4~8세가 "읽고 피할" 시간이 없다 */
const CLOUD_PURSUIT = 26;

/** 벽 안쪽 여백(%) — 반짝이가 가장자리에 끼지 않게 */
const MARGIN = 8;

export type Sparkle = {
  id: number;
  /** 화면 %, 좌하단 기준 */
  x: number;
  y: number;
  vx: number;
  vy: number;
  popped: boolean;
  /** 회전·깜빡임 위상 — 렌더 연출용 */
  phase: number;
  /** [ST-G G-5] 큰 방울 — 터지면 작은 방울 2개로 분열(연쇄). twoStage 프리셋만. 분열 산물은 false */
  big: boolean;
};

/**
 * 먹구름 — 만지면 안 되는 것(§10.4). 방울처럼 통통 튀지만 목표에 안 세고, 톡 누르면 콤보만 리셋된다.
 * 뾰족·어두운 셰이프로 "만지면 안 되겠다"가 즉시 읽혀야 한다(shape language, game-design 스킬).
 */
export type Cloud = { id: number; x: number; y: number; vx: number; vy: number; phase: number };

export type SparkleState = {
  t: number;
  sparkles: Sparkle[];
  /** 만지면 안 되는 먹구름들(§10.4) */
  clouds: Cloud[];
  /** 터뜨린 수 */
  popped: number;
  combo: number;
  lastPopT: number;
  nextId: number;
  /** 이번 tick에 새로 터진 것 — 렌더가 연출로 소비하고 비운다 */
  justPopped: { x: number; y: number; combo: number }[];
  /** 이번 입력에 먹구름을 눌러 콤보가 끊긴 자리 — 렌더가 뿅 연출로 소비 */
  justZapped: { x: number; y: number }[];
  /** [ST-G G-4] 목표물 거동 프리셋(슬롯별 조준 감각 차별화). 이동식만 바꾼다 — 판정 불변. */
  motion: SparkleMotion;
  /** [ST-G G-5] 2단 팝 — 큰 방울이 작은 2개로 분열(연쇄 쾌감). 스폰만 바뀜, 클리어 목표 불변. */
  twoStage: boolean;
};

/** 진행도에 따른 속도·동시개수·먹구름 수 */
export function difficultyAt(popped: number) {
  const f = Math.min(1, popped / SPARKLE_TARGET);
  const speedMul = 1 + (SPEED_MAX_MUL - 1) * f;
  const onScreen = ON_SCREEN_BASE + (f < 0.5 ? 0 : 1); // 6 → 7
  // 먹구름은 처음부터 3개(사용자 확정 2026-07-21 — 1→2 점증은 초반이 밋밋했다).
  // "무엇을 톡할지 읽기" 챌린지는 상수 3으로 충분하고, 벌 없음(콤보 리셋만)은 그대로.
  const cloudCount = 3;
  return { speedMul, onScreen, cloudCount };
}

/**
 * id 기반 결정적 초기 반짝이 — 화면 중앙 근처에서 방사형으로 흩어진다.
 * (Math.random 없이도 서로 다른 방향·위치로 퍼지게 한다)
 */
function makeSparkle(id: number, t: number, speedMul: number, big = false): Sparkle {
  // 황금각으로 방향을 흩어 고르게 퍼진다
  const ang = (id * 2.399963) % (Math.PI * 2);
  // 큰 방울은 살짝 느리게(맞히기 쉽게, 연쇄의 시작점다움)
  const spd = SPEED_BASE * speedMul * (0.85 + ((id * 7) % 5) * 0.06) * (big ? 0.82 : 1);
  // 시작 위치도 id로 살짝 흩는다(중앙 40~60%)
  const x = 42 + ((id * 13) % 17);
  const y = 40 + ((id * 29) % 20);
  return {
    id,
    x,
    y,
    vx: Math.cos(ang) * spd,
    vy: Math.sin(ang) * spd,
    popped: false,
    phase: (id * 1.7) % (Math.PI * 2),
    big,
  };
}

/** [ST-G G-5] twoStage 프리셋에서 이 스폰 id가 큰 방울인가 — 결정적(격번). 분열 산물은 항상 작다 */
function isBigSpawn(id: number, twoStage: boolean): boolean {
  return twoStage && id % 2 === 0;
}

/** id 기반 결정적 먹구름 — 방울보다 약간 느리게(읽고 피할 시간). 최대 2개라 id 1·2 고정 */
function makeCloud(id: number, speedMul: number): Cloud {
  const ang = (id * 1.9 + 2) % (Math.PI * 2);
  const spd = SPEED_BASE * speedMul * 0.78; // 방울보다 느리게
  const x = 30 + ((id * 27) % 40);
  const y = 55 + ((id * 17) % 28);
  return { id, x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, phase: (id * 2.1) % (Math.PI * 2) };
}

/**
 * [ST-G G-4] 목표물 거동 프리셋 — 같은 sparkle 엔진·다슬롯의 조준 감각 차별화(spec §13.3).
 * **엔진 분기가 아니라 이동식만 바꾸는 데이터 층**. 판정(SPARKLE_R)·먹구름·콤보 전부 불변.
 * - bounce: 현행 직선 + 벽 반사(통통 튀기). 예측 조준.
 * - drift: 속도 절반 + 부드러운 상하 살랑(둥둥 드리프트). 느긋한 조준(가장 쉬움).
 * - spiral: 속도 벡터를 매 프레임 회전(소용돌이) + 완만한 하강(나선). 곡선을 읽어 조준.
 */
export type SparkleMotion = "bounce" | "drift" | "spiral";

/** 각속도(rad/s) — spiral이 휘는 정도. 급하면 4~8세가 못 읽어 완만하게 */
const SPIRAL_W = 2.1;
/** spiral 하강(%/s) — 위치에만 적용해 속도 폭주 방지 */
const SPIRAL_FALL = 8;

/**
 * 한 반짝이의 한 프레임 이동 — 거동 프리셋별. 벽 반사는 공통(가장자리 안 낌).
 * 순수·결정적(Math.random 없음). 렌더 아닌 엔진이 소비하지만 슬롯별 IF가 아니라 프리셋 1개 값으로 반응.
 */
export function sparkleMotionStep(
  sp: Sparkle,
  motion: SparkleMotion,
  dt: number,
  t: number,
): { x: number; y: number; vx: number; vy: number } {
  let { x, y, vx, vy } = sp;
  if (motion === "drift") {
    // 둥둥 — 느리게 떠다니며 상하로 살랑(속도 절반 + 사인 흔들림)
    x += vx * 0.5 * dt;
    y += (vy * 0.5 + Math.sin(t / 750 + sp.phase) * 7) * dt;
  } else if (motion === "spiral") {
    // 나선 — 속도 벡터 회전(소용돌이, 속도 보존) + 위치 하강
    const c = Math.cos(SPIRAL_W * dt);
    const s = Math.sin(SPIRAL_W * dt);
    const rvx = vx * c - vy * s;
    const rvy = vx * s + vy * c;
    vx = rvx;
    vy = rvy;
    x += vx * dt;
    y += vy * dt - SPIRAL_FALL * dt;
  } else {
    // bounce(통통) — 현행 직선
    x += vx * dt;
    y += vy * dt;
  }
  // 벽 반사(공통)
  if (x < MARGIN) { x = MARGIN; vx = Math.abs(vx); }
  else if (x > 100 - MARGIN) { x = 100 - MARGIN; vx = -Math.abs(vx); }
  if (y < MARGIN) { y = MARGIN; vy = Math.abs(vy); }
  else if (y > 100 - MARGIN) { y = 100 - MARGIN; vy = -Math.abs(vy); }
  return { x, y, vx, vy };
}

export function createSparkleState(opts?: { motion?: SparkleMotion; twoStage?: boolean }): SparkleState {
  const { speedMul, onScreen, cloudCount } = difficultyAt(0);
  const twoStage = opts?.twoStage ?? false;
  const sparkles: Sparkle[] = [];
  for (let i = 1; i <= onScreen; i++) sparkles.push(makeSparkle(i, 0, speedMul, isBigSpawn(i, twoStage)));
  const clouds: Cloud[] = [];
  for (let i = 1; i <= cloudCount; i++) clouds.push(makeCloud(i, speedMul));
  return { t: 0, sparkles, clouds, popped: 0, combo: 0, lastPopT: -9999, nextId: onScreen + 1, justPopped: [], justZapped: [], motion: opts?.motion ?? "bounce", twoStage };
}

/** 화면 좌표(%)에서 가장 가까운 안 터진 반짝이의 id. 없으면 null */
export function sparkleAt(s: SparkleState, x: number, y: number, aspect = 1): number | null {
  let best: number | null = null;
  // 첫 성공 전에는 판정을 넉넉히 — 한 번 터뜨려 보면 규칙이 몸에 남는다(hitGeometry.graceRadius).
  // ⚠️ 먹구름(cloudAt)에는 절대 적용하지 않는다 — 성공은 관대, 실패는 정확.
  const r = graceRadius(SPARKLE_R, s.popped);
  let bestD = r * r;
  for (const sp of s.sparkles) {
    if (sp.popped) continue;
    const d = hitDist2(sp.x, sp.y, x, y, aspect);
    if (d <= bestD) {
      bestD = d;
      best = sp.id;
    }
  }
  return best;
}

/** 화면 좌표(%)에서 가장 가까운 먹구름의 id. 없으면 null. **위험물이라 여유 배수 없음** */
export function cloudAt(s: SparkleState, x: number, y: number, aspect = 1): number | null {
  let best: number | null = null;
  let bestD = CLOUD_R * CLOUD_R;
  for (const c of s.clouds) {
    const d = hitDist2(c.x, c.y, x, y, aspect);
    if (d <= bestD) {
      bestD = d;
      best = c.id;
    }
  }
  return best;
}

/**
 * 화면을 톡 눌렀다.
 * - 빈 곳: 아무 일 없음(페널티 없음). 콤보 유지 — 놀이터라 헛탭도 벌하지 않는다.
 * - 반짝이: 터짐 + 콤보(창 안이면 +1, 아니면 1로 리셋).
 * - **먹구름**(§10.4): 콤보만 0으로 리셋 + 뿅(justZapped). 목숨·실패·터뜨림 카운트 없음(벌 없는 챌린지).
 * - 반짝이·먹구름 둘 다 잡히면 **더 가까운 것**이 이긴다(공정).
 *
 * @param aspect 스테이지 높이/너비(`hitGeometry.ts`). 기본 1 = 옛 정사각 가정.
 *   방울은 `targetRadius`로 관대하게, **먹구름은 그림 크기 그대로** — 보이지 않는
 *   벌칙 구역을 없앤다(검수 2026-07-25).
 */
export function popAt(s: SparkleState, x: number, y: number, aspect = 1): SparkleState {
  // 가장 가까운 반짝이·먹구름과 그 거리(제곱).
  // ⚠️ 여기가 **진짜 판정**이다(sparkleAt은 조회용) — 첫 성공 전 여유를 여기에도 똑같이 준다.
  //    안 그러면 "조회는 잡히는데 안 터지는" 어긋남이 생긴다.
  const spR = graceRadius(SPARKLE_R, s.popped);
  let spId: number | null = null;
  let spD = spR * spR;
  for (const sp of s.sparkles) {
    if (sp.popped) continue;
    const d = hitDist2(sp.x, sp.y, x, y, aspect);
    if (d <= spD) {
      spD = d;
      spId = sp.id;
    }
  }
  let clId: number | null = null;
  let clD = CLOUD_R * CLOUD_R;
  for (const c of s.clouds) {
    const d = hitDist2(c.x, c.y, x, y, aspect);
    if (d <= clD) {
      clD = d;
      clId = c.id;
    }
  }

  // 먹구름이 잡혔고, 방울이 없거나 먹구름이 더 가까우면 → 진행 칸 -1(바닥 0) + 콤보 리셋.
  // R3(사용자 판정 2026-07-22): 잘못 눌러도 칸이 안 깎이니 너무 쉬웠다 — 스테이크 부여.
  // 게임오버·초기화는 없다(스테이크≠벌 — dodgeEngine.HIT_PENALTY 주석과 같은 원칙).
  if (clId !== null && (spId === null || clD < spD)) {
    const cloud = s.clouds.find((c) => c.id === clId)!;
    return {
      ...s,
      popped: Math.max(0, s.popped - 1),
      combo: 0,
      justZapped: [...s.justZapped, { x: cloud.x, y: cloud.y }],
    };
  }
  if (spId === null) return s; // 빈 곳 — 페널티 없음

  const inWindow = s.t - s.lastPopT <= COMBO_WINDOW_MS;
  const combo = inWindow ? Math.min(COMBO_MAX, s.combo + 1) : 1;
  const sparkles = s.sparkles.map((sp) => (sp.id === spId ? { ...sp, popped: true } : sp));
  const hit = s.sparkles.find((sp) => sp.id === spId)!;

  // [ST-G G-5] 큰 방울은 작은 2개로 분열 — 터진 자리에서 바깥으로 튀어나간다(연쇄의 씨앗).
  // 클리어 목표는 불변(SPARKLE_TARGET): 분열 산물은 필드 재보충을 대체할 뿐이라 총 팝 수 그대로.
  let nextId = s.nextId;
  if (hit.big) {
    const { speedMul } = difficultyAt(s.popped);
    for (let k = 0; k < 2; k++) {
      const ang = (nextId * 2.399963 + k * Math.PI) % (Math.PI * 2);
      const spd = SPEED_BASE * speedMul * 0.95;
      sparkles.push({
        id: nextId,
        x: hit.x,
        y: hit.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        popped: false,
        phase: (nextId * 1.7) % (Math.PI * 2),
        big: false, // 분열 산물은 작다(더 안 쪼개진다)
      });
      nextId += 1;
    }
  }

  return {
    ...s,
    sparkles,
    popped: s.popped + 1,
    combo,
    lastPopT: s.t,
    nextId,
    justPopped: [...s.justPopped, { x: hit.x, y: hit.y, combo }],
  };
}

/**
 * 한 프레임 전진 — 반짝이가 움직이고 벽에 튄다. 안 터진 게 부족하면 새로 낸다.
 * @param dtMs 프레임 간격(ms)
 */
export function tick(s: SparkleState, dtMs: number): SparkleState {
  const dt = dtMs / 1000;
  const t = s.t + dtMs;
  const { speedMul, onScreen, cloudCount } = difficultyAt(s.popped);

  // 콤보 창이 지나면 끊긴다
  let combo = s.combo;
  if (combo > 0 && t - s.lastPopT > COMBO_WINDOW_MS) combo = 0;

  // 먹구름 이동(벽 반사) + **방울 추적**(R3, 사용자 판정 2026-07-22: 먹구름이 방울 사이로
  // 파고들어야 "무엇을 톡할지 읽기"가 진짜 챌린지가 된다 — 너무 쉬움 해소).
  // 가장 가까운 방울 쪽으로 완만히 조향(가속 한정·최고속 clamp) — 결정적(Math.random 없음).
  //
  // R4(사용자 판정 2026-07-22) — 추적의 자충수 2개 방지:
  // ① **끝판 교착**: 남은 방울 ≤2면 추적을 끈다. 안 끄면 먹구름 3개가 마지막 방울에 몰려 겹치고,
  //    "실패해야 새 방울이 생기는" 역설로 클리어 불가가 된다(실플레이 확정). 연출로도 맞다 —
  //    거의 다 터뜨리면 먹구름이 힘을 잃는다.
  // ② **캠핑 방지**: 방울과 겹침 거리(반지름 합) 안에서는 조향을 멈춰 관성으로 스쳐 지나간다 —
  //    파고들되 방울 위에 눌러앉지 않는다.
  const alive = s.sparkles.filter((sp) => !sp.popped);
  const pursuitOn = alive.length > 2;
  const cloudMax = SPEED_BASE * speedMul * 0.85; // 0.78→0.85: 읽을 시간은 남기되 더 섞이게
  const clouds: Cloud[] = s.clouds.map((c) => {
    let { x, y, vx, vy } = c;
    let nearest: Sparkle | null = null;
    let nd = Infinity;
    for (const sp of alive) {
      const d = (sp.x - x) ** 2 + (sp.y - y) ** 2;
      if (d < nd) { nd = d; nearest = sp; }
    }
    const dist = nearest ? Math.sqrt(nd) || 1 : Infinity;
    if (nearest && pursuitOn && dist > SPARKLE_R + CLOUD_R) {
      vx += ((nearest.x - x) / dist) * CLOUD_PURSUIT * dt;
      vy += ((nearest.y - y) / dist) * CLOUD_PURSUIT * dt;
      const spd = Math.hypot(vx, vy);
      if (spd > cloudMax) { vx = (vx / spd) * cloudMax; vy = (vy / spd) * cloudMax; }
    }
    x += vx * dt;
    y += vy * dt;
    if (x < MARGIN) { x = MARGIN; vx = Math.abs(vx); }
    else if (x > 100 - MARGIN) { x = 100 - MARGIN; vx = -Math.abs(vx); }
    if (y < MARGIN) { y = MARGIN; vy = Math.abs(vy); }
    else if (y > 100 - MARGIN) { y = 100 - MARGIN; vy = -Math.abs(vy); }
    return { ...c, x, y, vx, vy };
  });
  while (clouds.length < cloudCount) clouds.push(makeCloud(clouds.length + 1, speedMul));

  const sparkles: Sparkle[] = [];
  for (const sp of s.sparkles) {
    if (sp.popped) continue; // 터진 건 다음 프레임에 사라진다(연출은 렌더가 justPopped로)
    // [ST-G G-4] 거동 프리셋별 이동(벽 반사 포함). bounce=현행.
    const moved = sparkleMotionStep(sp, s.motion, dt, t);
    sparkles.push({ ...sp, ...moved });
  }

  // 아직 터뜨릴 게 남았는데 화면이 비면 새 반짝이를 낸다
  let nextId = s.nextId;
  const remaining = SPARKLE_TARGET - s.popped; // 앞으로 터뜨려야 할 총량
  while (sparkles.length < Math.min(onScreen, remaining)) {
    sparkles.push(makeSparkle(nextId, t, speedMul, isBigSpawn(nextId, s.twoStage)));
    nextId += 1;
  }

  return { ...s, t, sparkles, clouds, combo, nextId, justPopped: [], justZapped: [] };
}

export function isCleared(s: SparkleState): boolean {
  return s.popped >= SPARKLE_TARGET;
}
