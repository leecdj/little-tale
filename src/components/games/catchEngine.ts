/**
 * [게임 G7-catch] 소풍 잡기 — 순수 로직. React 없음.
 * 스킬: .claude/skills/game-design (감정=날아가는 걸 잡는 다급함+뿌듯함 / 조작=떠오르는 물건 톡 잡기 /
 *   보상=돗자리로 쏙+반짝+음계 / 성취=소풍상 완성 / 세상변화=텅 빈 언덕→차려진 소풍).
 * 슬롯: friendship.3 Q5 — 대사 "바람이 휭! 돗자리가 날아갔어! 잡아야 앞으로 가!".
 *
 * ## 리서치 검증(2026-07-23, general-purpose 리서치 — kids-game-research §1.6 + 웹 베스트프랙티스)
 * "떠 있는 물건 톡"은 4-8세 스위트스팟(풍선/거품 장르). escape는 유일 리스크 →
 * **관대·느린 상승·화면밖 소멸 없음·무벌·재투입**으로 완화(아래 상수 근거).
 *
 * ## 이전 게임과 무엇이 다른가
 * - 조작: 위로 떠올라 날아가는 걸 **잡기**(sparkle 벽반사·불사와 다름 — 상승 escape·하단 축적존).
 * - 카메라·색감: 밝은 소풍 언덕(어둠 echo·밤하늘 sparkle과 정반대 톤).
 *
 * ## 스테이크≠벌 (ADR-0015, friendship 젠틀)
 * - 물건 톡 = 잡음(진행 +1·콤보 +1). 못 잡고 위로 놓침 = **콤보만 0**(칸 안 깎음) + 그 물건은
 *   화면 밖으로 안 나가고 위에서 스르륵 다시 내려와 재상승(재도전). 게임오버·초기화·시간압박 없음.
 *
 * ## 결정성
 * Math.random/Date.now 없음. 초기 위치·속도·흔들림은 id 기반 결정적.
 */
import { graceRadius, hitDist2 } from "./hitGeometry.ts";

/**
 * 잡아야 할 물건 수(진행 칸). 실측 후 10→16 (사용자 판정 2026-07-26 "10~15초는 되어야").
 * 화면 밀도는 안 바뀐다 — 동시 표시는 ON_SCREEN(5)이 따로 잡고, 물건은 잡히는 대로
 * 보충되기 때문이다. 즉 여기 숫자는 "얼마나 오래 노나"만 정한다.
 */
export const CATCH_TARGET = 16;

/** 동시에 떠다니는 물건 수 */
export const ON_SCREEN = 5;

/** 탭 히트 반경(화면 폭 %) — 움직이는 타깃이라 sparkle(9)보다 크게(리서치: 관대 판정 1순위) */
export const HIT_R = 11;

/** 콤보 상한 */
export const COMBO_MAX = 10;

/** 기본 상승 속도(%/s) — 느리게(리서치: sparkle 26보다 느린 ~15, 물건당 4세 ≥3-4초 확보) */
const RISE_BASE = 20;
/** 진행 끝의 상승 배수 — 후반이 살짝 빠르되 완만(≤1.3배, 리서치) */
const RISE_MAX_MUL = 1.4;
/** 좌우 흔들림 진폭(%) — 완만하게(벽반사·추적 없음, 예측가능) */
const SWAY_AMP = 7;
/** 흔들림 각속도 */
const SWAY_W = 1.6;
/** 이 높이(%)를 넘으면 "놓침" — 화면 밖(100)이 아니라 88에서 되돌린다(소멸 없음, 상실감 회피) */
const ESCAPE_Y = 88;

export type Item = {
  id: number;
  /** 화면 %, 좌하단 기준 */
  x: number;
  /** 기준 x(흔들림의 중심) */
  baseX: number;
  y: number;
  vy: number;
  /** 흔들림 위상 */
  phase: number;
  /** 종류 인덱스(렌더 스킨용 — 샌드위치·과일·컵…) */
  kind: number;
};

export type CatchState = {
  t: number;
  items: Item[];
  /** 잡은 수 */
  caught: number;
  combo: number;
  misses: number;
  nextId: number;
  /** 이번 탭에 잡은 것 — 렌더가 돗자리로 쏙+반짝으로 소비 */
  justCaught: { x: number; y: number; combo: number; kind: number }[];
  /** 이번 프레임에 놓쳐 되돌아간 것 — 렌더가 "앗, 다시 온다" 연출로 소비 */
  justEscaped: { x: number; y: number }[];
};

/** 결정적 물건 — id로 x·속도·종류·흔들림을 흩는다(Math.random 없이) */
function makeItem(id: number, mul: number): Item {
  const baseX = 16 + ((id * 27) % 68); // 16~84%
  const vy = RISE_BASE * mul * (0.85 + ((id * 7) % 5) * 0.06);
  return { id, x: baseX, baseX, y: -6 - ((id * 13) % 10), vy, phase: (id * 1.7) % (Math.PI * 2), kind: id % 4 };
}

/** 진행도에 따른 상승 배수 — 잡을수록 살짝 빨라진다(완만) */
function riseMul(caught: number): number {
  const f = Math.min(1, caught / CATCH_TARGET);
  return 1 + (RISE_MAX_MUL - 1) * f;
}

export function createCatchState(): CatchState {
  const items: Item[] = [];
  for (let i = 1; i <= ON_SCREEN; i++) items.push(makeItem(i, 1));
  return { t: 0, items, caught: 0, combo: 0, misses: 0, nextId: ON_SCREEN + 1, justCaught: [], justEscaped: [] };
}

/**
 * 한 프레임 전진 — 물건이 떠오르고 완만히 흔들린다. ESCAPE_Y를 넘으면 놓침(콤보 0·되돌림·재상승).
 * 부족하면 새 물건을 낸다. 화면 밖으로 완전히 안 내보낸다(상실감 회피).
 */
export function tick(s: CatchState, dtMs: number): CatchState {
  const dt = dtMs / 1000;
  const t = s.t + dtMs;
  const mul = riseMul(s.caught);
  let combo = s.combo;
  const justEscaped: { x: number; y: number }[] = [];

  const items: Item[] = s.items.map((it) => {
    let { y, vy, phase } = it;
    y += vy * dt;
    phase += SWAY_W * dt;
    const x = Math.max(4, Math.min(96, it.baseX + Math.sin(phase) * SWAY_AMP));
    // 놓침 — 화면 밖으로 안 내보내고 되돌린다(소멸 없음). 콤보만 끊긴다(칸 불감).
    if (y >= ESCAPE_Y) {
      justEscaped.push({ x, y: ESCAPE_Y });
      combo = 0;
      // 다시 바닥에서 새로 떠오르게(재도전) — 종류·기준x는 유지
      return { ...it, x: it.baseX, y: -6, vy: RISE_BASE * mul * (0.85 + ((it.id * 7) % 5) * 0.06), phase };
    }
    return { ...it, x, y, phase };
  });

  // 아직 잡을 게 남았는데 화면이 비면 새 물건을 낸다
  let nextId = s.nextId;
  const remaining = CATCH_TARGET - s.caught;
  while (items.length < Math.min(ON_SCREEN, remaining) + 0) {
    items.push(makeItem(nextId, mul));
    nextId += 1;
  }

  return { ...s, t, items, combo, nextId, justCaught: [], justEscaped };
}

/**
 * 화면을 톡 눌렀다 — 반경 안 가장 가까운 물건을 잡는다.
 * 잡음: 진행 +1·콤보 +1, 그 물건은 판에서 빠진다(돗자리로). 빈 곳: 아무 일 없음(무벌).
 *
 * @param aspect 스테이지 높이/너비(`hitGeometry.ts`). 기본 1 = 옛 정사각 가정.
 *   위험물이 없는 게임이라 반경 전체에 여유 배수를 준다(움직이는 타깃 = 관대하게).
 */
export function tapAt(s: CatchState, x: number, y: number, aspect = 1): CatchState {
  let best: Item | null = null;
  // 첫 성공 전에는 판정을 넉넉히 — 한 번 잡아 보면 규칙이 몸에 남는다(hitGeometry.graceRadius)
  const r = graceRadius(HIT_R, s.caught);
  let bestD = r * r;
  for (const it of s.items) {
    const d = hitDist2(it.x, it.y, x, y, aspect);
    if (d <= bestD) {
      bestD = d;
      best = it;
    }
  }
  if (!best) return s; // 빈 곳 — 페널티 없음

  const combo = Math.min(COMBO_MAX, s.combo + 1);
  const items = s.items.filter((it) => it.id !== best!.id);
  // 잡을 게 남았으면 곧바로 새 물건 보충(끝판 교착 방지 — 항상 도달 가능)
  const caught = s.caught + 1;
  const remaining = CATCH_TARGET - caught;
  let nextId = s.nextId;
  const mul = riseMul(caught);
  while (items.length < Math.min(ON_SCREEN, remaining)) {
    items.push(makeItem(nextId, mul));
    nextId += 1;
  }
  return {
    ...s,
    items,
    caught,
    combo,
    nextId,
    justCaught: [...s.justCaught, { x: best.x, y: best.y, combo, kind: best.kind }],
  };
}

export function isCleared(s: CatchState): boolean {
  return s.caught >= CATCH_TARGET;
}

/** 진행도(0~1) — 음악 강도·돗자리 채움용 */
export function progress01(s: CatchState): number {
  return Math.min(1, s.caught / CATCH_TARGET);
}
