/**
 * [게임 G-lure] 유인(달래기) — 순수 로직. React 없음.
 * 스킬: .claude/skills/game-design (감정=유대 / 조작=도토리 놓기 / 보상=다람쥐 폴짝+하트 / 세상변화=친구가 됨)
 * 슬롯: friendship.1 Q5(걸림돌) — 대사 "다람쥐 가족이 길을 콕 막고 있어… 친해져야 지나갈 수 있겠어!"
 * 설계: 로스터 spec §9.6(G3), 감정-우선 설계(사용자 승인 2026-07-21).
 *
 * ## pop·dodge·sparkle과 무엇이 다른가 (게임마다 달라야 함 — 스킬)
 * - 대상: **살아있는 생명체**(다람쥐)가 아이 행동에 반응한다. 장애물/방울이 아니다.
 * - 조작: 톡 눌러 **도토리를 놓는다** → 가장 가까운 수줍은 다람쥐가 조심조심 다가와 먹는다.
 * - 감정: 위기 대응(액션)이 아니라 **돌봄·유대**. 실패·위협 없음(놀이터).
 * - 피날레: 다람쥐 가족이 다 모여 친구가 된다(세상이 다정해짐).
 *
 * ## 결정성
 * `Math.random`/`Date.now` 없음(테스트·resume 안전). 초기 위치는 id 기반 결정적 값.
 */
import { hitDist2 } from "./hitGeometry.ts";

/**
 * 친구로 만들 다람쥐 수. 실측 후 5→8 (사용자 판정 2026-07-26 "lure는 8마리로 할까").
 * 5마리는 3.2초로 전 게임 중 가장 짧았다 — 다람쥐 가족과 친해지는 이야기인데
 * 친해질 새가 없었다. 8마리면 10초대에 들어온다(길이 계측 표는 leafEngine 참조).
 */
export const LURE_TARGET = 8;

/** 다람쥐 반경(화면 폭 %) — 도토리 도달·탭 판정. 4~8세라 넉넉하게 */
export const SQUIRREL_R = 9;

/**
 * 다람쥐 **그림** 폭(화면 폭 %). 배치(makeSquirrel)와 렌더(LureGame)가 **같은 값**을 봐야 한다.
 *
 * ## 왜 엔진에 있나
 * 옛 코드는 크기를 `LureGame.tsx`에, 간격을 여기에 따로 뒀다. 그래서 마리 수를 5→8로 늘렸을 때
 * 간격만 좁아지고 크기는 그대로라 **이웃끼리 겹쳤다**. 한쪽만 고치면 다시 깨지는 구조라 묶었다.
 * (같은 유형의 사고가 이번 주에만 장애물·돗자리·다람쥐 셋에서 났다.)
 *
 * ## 왜 15 → 26인가 (폰 실검수 2026-07-26)
 * 사용자 판정: "에셋이 모바일에서는 너무 작고 다람쥐도 너무 작던데".
 * 15%는 390px 폰에서 59px = **9.7mm** — 손톱만 했다. 26%면 101px ≈ 16.8mm로,
 * 4~8세가 "다람쥐 가족"으로 알아볼 수 있는 크기가 된다.
 */
export const SQUIRREL_W = 26;

/** 다람쥐가 도토리로 다가가는 속도(%/s). 폴짝폴짝 오는 여정이 보이도록 */
const APPROACH_SPEED = 34;

/** 먹는 시간(ms). 이 뒤 친구가 된다 */
const EAT_MS = 350;

/** 친구가 된 다람쥐가 모이는 자리(화면 %, 좌하단 기준) */
const GATHER_X = 50;
const GATHER_Y = 16;
/** 모임 자리로 미끄러지는 속도(%/s). 22→30: 마지막 다람쥐의 모임 여정이 너무 길지 않게(R3-1) */
const GATHER_SPEED = 30;
/** 모임 도착 판정 반경(%) — 이 안이면 "모였다" (R3-1 피날레 완결) */
export const GATHER_R = 8;

/** 콤보 창(ms) — 이 안에 다음 친구가 생기면 연쇄(하트↑·연출↑). 벌 없음(놀이터) */
export const COMBO_WINDOW_MS = 1600;

export type SquirrelPhase = "hidden" | "approaching" | "eating" | "befriended";

export type Squirrel = {
  id: number;
  /** 화면 %, 좌하단 기준 */
  x: number;
  y: number;
  /** 덤불 자리(수줍게 빼꼼) */
  homeX: number;
  homeY: number;
  phase: SquirrelPhase;
  /** 다가가는 도토리 위치 */
  targetX: number;
  targetY: number;
  /** 현재 phase 경과(ms) — 먹기 타이머 */
  phaseT: number;
  /** idle 흔들림 위상 */
  bob: number;
};

export type Acorn = { id: number; x: number; y: number; taken: boolean };

export type LureState = {
  t: number;
  squirrels: Squirrel[];
  acorns: Acorn[];
  /** 친구가 된 수 */
  befriended: number;
  /** 콤보(창 안 연쇄 친구) — 연출 강도 */
  combo: number;
  /** 마지막 친구가 된 시각(ms) — 콤보 창 판정 */
  lastFedT: number;
  nextAcornId: number;
  /** 이번 tick에 새로 먹은 자리 — 렌더가 하트 연출로 소비하고 비운다 */
  justFed: { x: number; y: number }[];
};

/**
 * id 기반 결정적 다람쥐 — 위쪽에 고르게 흩어 덤불에서 빼꼼(Math.random 없이).
 */
function makeSquirrel(id: number): Squirrel {
  // ## 배치는 **크기에서 파생된다** (실측 2026-07-26)
  // 옛 배치는 개수와 무관하게 한 줄(x = 15 + (id-1)*70/(N-1))이었다. 5→8마리로 늘리자
  // 간격만 17.5%→10%로 좁아지고 스프라이트 폭은 그대로라 **이웃끼리 겹쳤다**.
  // 그래서 줄 수를 상수로 박지 않고 **한 줄에 몇 마리가 안 겹치고 들어가는지**로 계산한다 —
  // SQUIRREL_W를 키우면 줄 수가 알아서 늘어난다(이번에 15%→26%로 키우자 2줄→3줄이 됐다).
  const inset = SQUIRREL_W / 2 + 2; // 양끝 다람쥐가 화면 밖으로 안 나가게
  const usable = 100 - inset * 2; // 중심이 놓일 수 있는 폭
  // n마리를 한 줄에 놓으면 간격은 usable/(n-1)이다. 그게 스프라이트 폭보다 커야 안 겹친다.
  // ⚠️ 처음엔 `usable / (W*1.12)`로 계산했는데, 간격이 (n-1)로 나뉜다는 걸 빼먹어
  //    한 줄에 2마리만 들어갔고 **가운데가 텅 빈 두 기둥**이 됐다(실측 2026-07-26).
  const perRow = Math.max(1, 1 + Math.floor(usable / (SQUIRREL_W * 1.08)));
  const rows = Math.ceil(LURE_TARGET / perRow);
  const row = Math.floor((id - 1) / perRow);
  const col = (id - 1) % perRow;
  const inRow = Math.min(perRow, LURE_TARGET - row * perRow);
  // 줄마다 반 칸씩 어긋나게 — 격자가 아니라 흩어놓은 것처럼 보인다
  const stagger = (row % 2) * (usable / Math.max(1, perRow - 1)) * 0.25;
  const homeX = inRow > 1 ? inset + stagger + (col * (usable - stagger)) / (inRow - 1) : 50;
  // ## 세로는 화면을 넓게 쓴다
  // 폰 실검수에서 "아래쪽이 텅 비었다"가 같이 보였다 — 옛 배치는 y 50~72(위쪽 1/4)에만 몰려
  // 아래 40%가 빈 풀밭이었다. 이제 36~76에 걸쳐 흩는다(모임 자리 GATHER_Y=16은 비워 둔다).
  const yTop = 76;
  const ySpan = 40;
  const homeY = (rows > 1 ? yTop - (row * ySpan) / (rows - 1) : 56) + ((id * 13) % 5) - 2;
  return {
    id,
    x: homeX,
    y: homeY,
    homeX,
    homeY,
    phase: "hidden",
    targetX: homeX,
    targetY: homeY,
    phaseT: 0,
    bob: (id * 1.7) % (Math.PI * 2),
  };
}

export function createLureState(): LureState {
  const squirrels: Squirrel[] = [];
  for (let i = 1; i <= LURE_TARGET; i++) squirrels.push(makeSquirrel(i));
  return { t: 0, squirrels, acorns: [], befriended: 0, combo: 0, lastFedT: -9999, nextAcornId: 1, justFed: [] };
}

/**
 * 아직 안 온(수줍은) 다람쥐 중 (x,y)에 가장 가까운 것. 없으면 null.
 * @param aspect 스테이지 높이/너비(`hitGeometry.ts`). 기본 1 = 옛 정사각 가정.
 *   반경 제한이 없는 "가장 가까운" 판정이라 여유 배수는 쓰지 않고 순위만 화면 기준으로 바로잡는다.
 */
export function nearestHidden(s: LureState, x: number, y: number, aspect = 1): number | null {
  let best: number | null = null;
  let bestD = Infinity;
  for (const sq of s.squirrels) {
    if (sq.phase !== "hidden") continue;
    const d = hitDist2(sq.x, sq.y, x, y, aspect);
    if (d < bestD) {
      bestD = d;
      best = sq.id;
    }
  }
  return best;
}

/**
 * 화면을 톡 눌러 그 자리에 도토리를 놓는다.
 * 가장 가까운 수줍은 다람쥐가 그 도토리로 다가온다(유인). 모두 이미 왔으면 아무 일 없음(놀이터).
 */
export function dropAcorn(s: LureState, x: number, y: number): LureState {
  const id = nearestHidden(s, x, y);
  if (id === null) return s; // 다 온 상태 — 페널티 없음
  const acorn: Acorn = { id: s.nextAcornId, x, y, taken: false };
  const squirrels = s.squirrels.map((sq) =>
    sq.id === id ? { ...sq, phase: "approaching" as const, targetX: x, targetY: y, phaseT: 0 } : sq,
  );
  return { ...s, squirrels, acorns: [...s.acorns, acorn], nextAcornId: s.nextAcornId + 1 };
}

function stepToward(x: number, y: number, tx: number, ty: number, dist: number): { x: number; y: number; reached: boolean } {
  const dx = tx - x;
  const dy = ty - y;
  const d = Math.hypot(dx, dy);
  if (d <= dist || d === 0) return { x: tx, y: ty, reached: d <= SQUIRREL_R };
  return { x: x + (dx / d) * dist, y: y + (dy / d) * dist, reached: false };
}

/**
 * 한 프레임 전진 — 다가오는 다람쥐가 도토리로 이동, 도착하면 먹고 친구가 된다.
 * @param dtMs 프레임 간격(ms)
 */
export function tick(s: LureState, dtMs: number): LureState {
  const dt = dtMs / 1000;
  const t = s.t + dtMs;
  const justFed: { x: number; y: number }[] = [];
  let befriended = s.befriended;
  let acorns = s.acorns;
  let combo = s.combo;
  let lastFedT = s.lastFedT;
  // 콤보 창이 지나면 끊긴다(벌 없음 — 연출만 약해진다)
  if (combo > 0 && t - lastFedT > COMBO_WINDOW_MS) combo = 0;

  const squirrels = s.squirrels.map((sq) => {
    if (sq.phase === "hidden") {
      // 수줍게 제자리 빼꼼(살아있는 세상은 렌더의 bob으로)
      return sq;
    }
    if (sq.phase === "approaching") {
      const mv = stepToward(sq.x, sq.y, sq.targetX, sq.targetY, APPROACH_SPEED * dt);
      if (mv.reached || (mv.x === sq.targetX && mv.y === sq.targetY)) {
        // 도토리에 도착 — 먹기 시작. 그 도토리를 taken 처리하고 하트 연출 신호
        justFed.push({ x: sq.targetX, y: sq.targetY });
        acorns = acorns.map((a) => (!a.taken && Math.hypot(a.x - sq.targetX, a.y - sq.targetY) < 0.5 ? { ...a, taken: true } : a));
        return { ...sq, x: mv.x, y: mv.y, phase: "eating" as const, phaseT: 0 };
      }
      return { ...sq, x: mv.x, y: mv.y };
    }
    if (sq.phase === "eating") {
      const phaseT = sq.phaseT + dtMs;
      if (phaseT >= EAT_MS) {
        befriended += 1;
        // 콤보: 직전 친구 후 창 안이면 연쇄 +1, 아니면 1로 시작
        combo = lastFedT > -9999 && t - lastFedT <= COMBO_WINDOW_MS ? combo + 1 : 1;
        lastFedT = t;
        return { ...sq, phase: "befriended" as const, phaseT: 0 };
      }
      return { ...sq, phaseT };
    }
    // befriended — 모임 자리로 스르르
    const mv = stepToward(sq.x, sq.y, GATHER_X, GATHER_Y, GATHER_SPEED * dt);
    return { ...sq, x: mv.x, y: mv.y };
  });

  return { ...s, t, squirrels, acorns, befriended, combo, lastFedT, justFed };
}

export function isCleared(s: LureState): boolean {
  return s.befriended >= LURE_TARGET;
}

/**
 * 전원이 모임 자리에 도착했는가 — **종료 조건**(R3-1, 사용자 판정 2026-07-22).
 * ⚠️ 클리어 조건(isCleared: 마지막이 먹은 순간) ≠ 종료 조건(모두 모인 것을 눈으로 확인).
 * 마지막 다람쥐가 모이기 전에 끝나던 버그의 수정 — 렌더는 이게 참이 된 뒤에만 onClear를 예약한다.
 */
export function allGathered(s: LureState): boolean {
  if (s.befriended < LURE_TARGET) return false;
  return s.squirrels.every(
    (sq) => sq.phase === "befriended" && Math.hypot(sq.x - GATHER_X, sq.y - GATHER_Y) <= GATHER_R,
  );
}

/** 진행도(0~1) — 음악 강도·연출용 */
export function progress01(s: LureState): number {
  return Math.min(1, s.befriended / LURE_TARGET);
}
