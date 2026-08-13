/**
 * [게임 G5-echo] 메아리 길찾기 — 순수 로직. React 없음.
 * 스킬: .claude/skills/game-design (감정=어둠 속 소리로 길 밝히는 신기함 / 조작=톡 메아리로
 *   발광석 잇기 / 보상=빛 파동+동굴 울림 / 성취=동굴 전체 밝아짐 / 세상변화=깜깜→환한 빛의 길).
 * 슬롯: adventure.3 Q5 — 대사 "깜깜 동굴, 사랑해~/랄랄라~ 외치니 메아리가 큰 길을 알려 줬어".
 *
 * ## 이전 게임과 무엇이 다른가 (게임마다 달라야 함 — 스킬)
 * - 조작: 어둠을 톡 밝혀 **발광석 길을 순서대로 잇기**(발견형). 리듬(타이밍)·dodge(피하기)·
 *   sparkle(조준 팡)·lure(놓기)와 전혀 다르다.
 * - 어둠이 주인공 — 탭한 곳만 빛이 번진다(명암 대비). 청각(동굴 에코)이 길 안내.
 *
 * ## 스테이크≠벌 (ADR-0015)
 * - 다음 발광석 톡 = 켜짐(진행 +1·콤보 +1). 둔한 바위 톡 = 마지막 켠 돌 -1(바닥 0)·콤보 0.
 *   빈 어둠 톡 = 파동만(무벌). 게임오버·초기화 없음 — 메아리가 다시 알려줘 언제든 재점등.
 *
 * ## 결정성
 * Math.random/Date.now 없음. 발광석·바위 위치는 id 기반 결정적.
 */

import { graceRadius, hitDist } from "./hitGeometry.ts";

/**
 * 이어 밝힐 발광석 수(진행 칸). 실측 후 8→16 (사용자 판정 2026-07-26 "10~15초는 되어야").
 * 8개는 5.0초로 전 게임 중 가장 짧았다. 촘촘해져도 조작은 안 상한다 —
 * 판정 대상은 **언제나 "다음 돌" 하나**뿐이라(tapAt) 밀도가 히트테스트를 어렵게 하지 않는다.
 * 오히려 빛의 길이 점선처럼 이어져 "내가 길을 냈다"가 눈에 더 잘 보인다.
 */
export const ECHO_TARGET = 16;

/** 탭 히트 반경(화면 폭 %) — 4~8세라 넉넉하게(≥18mm 판정) */
export const HIT_R = 11;

/** 흩어진 둔한 바위(만지면 안 되는 것) 수 */
export const DECOY_COUNT = 4;

/** 콤보 상한 — 소리 피치·연출 강도를 여기까지 키운다 */
export const COMBO_MAX = 8;

export type Stone = {
  id: number;
  /** 화면 %, 좌하단 기준 */
  x: number;
  y: number;
  /** [T4] 방해물(폭탄)만 움직인다 — 발광석은 0(고정). 화면 %/s */
  vx?: number;
  vy?: number;
};

/** [T4] 방해물(폭탄) 이동 속도(%/s) — 4~8세가 눈으로 쫓을 만큼 느긋하게 */
const DECOY_SPEED = 13;
/** 벽 안쪽 여백(%) — 폭탄이 가장자리에 끼지 않게 */
const DECOY_MARGIN = 10;

export type EchoState = {
  /** 경과 ms */
  t: number;
  /** 발광석 길 — 순서대로(아래 입구 → 위 출구) */
  stones: Stone[];
  /** 둔한 바위(만지면 스테이크) */
  decoys: Stone[];
  /** 켠 발광석 수 = 다음 타깃 인덱스 */
  lit: number;
  combo: number;
  misses: number;
  /** 이번 탭에 켠 돌 — 렌더가 빛 파동·울림으로 소비 */
  justLit: { x: number; y: number; combo: number }[];
  /** 이번 탭이 바위였던 자리 — 렌더가 둔한 쿵 연출로 소비 */
  justZapped: { x: number; y: number }[];
  /** 빈 어둠 톡 — 렌더가 메아리 파동만 낸다(무벌) */
  justEcho: { x: number; y: number }[];
};

/**
 * 결정적 발광석 길 — 아래(입구)에서 위(출구)로 **부드러운 S자**로 오른다(사용자 검수:
 * "이쁘게 배치"). 세로는 균등 간격, 가로는 완만한 사인 곡선이라 "빛의 길"로 읽힌다(Math.random 없음).
 */
function makeStone(i: number, n: number): Stone {
  const x = 50 + 29 * Math.sin(i * 0.72 + 0.55); // 완만한 곡선(이전 freq 1.15는 들쭉날쭉)
  const y = 15 + (i * 68) / Math.max(1, n - 1); // 15 → 83, 균등 간격
  return { id: i + 1, x, y };
}

/**
 * 연속한 두 돌의 최소 중심 거리(%). 돌은 13% 폭으로 그려지므로 이보다 가까우면 **두 개가
 * 한 덩어리로 보인다.**
 *
 * ## 왜 필요했나 (편집장 실플레이 2026-08-04)
 * "마지막 두 개 클릭해야 하는 게 너무 겹쳐 있어서 2개인지 몰랐어."
 * 실측으로 재현된다 — 사인의 주기가 2π/0.72 ≈ 8.7스텝이라 i=14·15가 **골 근처**에 함께 놓여
 * x가 22.9로 사실상 같아지고(차이 0.1%p 미만), 세로 간격은 68/15 ≈ 4.5%p뿐이다.
 * 13% 폭 원 두 개가 중심 4.5% 간격 = 65% 겹침. 탭 판정은 `nextStone` 하나만 받으므로
 * 기능은 멀쩡했지만, **아이 눈에 길이 하나 짧아 보인다** — 마지막 한 걸음이 사라지는 셈이다.
 *
 * 사인 주파수를 바꾸면 골의 위치만 옮겨 갈 뿐 같은 사고가 다른 인덱스에서 재발한다.
 * 그래서 **곡선은 그대로 두고 최소 간격만 보장**한다: 너무 가까우면 그 돌을 곡선 반대편으로
 * 밀어 낸다(결정적 — Math.random 없음, 문턱 의식과 같은 규율).
 */
export const MIN_STONE_GAP = 9;

/** 곡선 진폭. 반대편으로 밀 때 이 값을 기준으로 되돌린다 */
const STONE_AMP = 29;

/**
 * 최소 간격 보장 — 앞 돌과 너무 가까우면 x를 곡선 중심선 반대편으로 반사한다.
 * 반사는 곡선의 모양(S자)을 유지하면서 붙은 두 점만 떼어 놓는다.
 */
function separateStones(stones: Stone[]): Stone[] {
  const out = stones.map((s) => ({ ...s }));
  for (let i = 1; i < out.length; i++) {
    const prev = out[i - 1];
    const cur = out[i];
    if (Math.hypot(cur.x - prev.x, cur.y - prev.y) >= MIN_STONE_GAP) continue;
    // 중심선(50) 기준 반사 — 진폭은 그대로라 길이 밖으로 나가지 않는다
    const mirrored = 100 - cur.x;
    // 반사해도 여전히 가까우면(중앙 근처였다는 뜻) 진폭만큼 옆으로 민다
    cur.x =
      Math.hypot(mirrored - prev.x, cur.y - prev.y) >= MIN_STONE_GAP
        ? mirrored
        : prev.x + (prev.x <= 50 ? STONE_AMP * 0.5 : -STONE_AMP * 0.5);
  }
  return out;
}

/**
 * [T4] 결정적 방해물(폭탄) — 화면에 흩어 **떠다니며** 발광석을 가린다(사용자 검수: "움직이며 막기").
 * 위치·이동 방향 모두 결정적(황금각). 만지면 안 되는 것이라 발광석 길과 겹치도록 넓게 흩는다.
 */
function makeDecoy(i: number): Stone {
  const ang = i * 2.399963;
  const x = 50 + 30 * Math.cos(ang);
  const y = 26 + ((i * 37) % 50);
  // 이동 방향도 id로 결정적으로 흩어 서로 다른 궤적
  const vAng = i * 1.7 + 0.8;
  return { id: 100 + i, x, y, vx: Math.cos(vAng) * DECOY_SPEED, vy: Math.sin(vAng) * DECOY_SPEED };
}

export function createEchoState(): EchoState {
  const stones: Stone[] = separateStones(
    Array.from({ length: ECHO_TARGET }, (_, i) => makeStone(i, ECHO_TARGET)),
  );
  const decoys: Stone[] = [];
  for (let i = 0; i < DECOY_COUNT; i++) decoys.push(makeDecoy(i));
  return { t: 0, stones, decoys, lit: 0, combo: 0, misses: 0, justLit: [], justZapped: [], justEcho: [] };
}

/** 다음에 켜야 할 발광석(메아리가 드러내는 것). 다 켰으면 null */
export function nextStone(s: EchoState): Stone | null {
  return s.lit < s.stones.length ? s.stones[s.lit] : null;
}

/** 한 프레임 전진 — [T4] 폭탄(방해물)이 떠다니며 벽에서 튄다. justX 신호를 비운다(렌더 소비 후) */
export function tick(s: EchoState, dtMs: number): EchoState {
  const dt = dtMs / 1000;
  const decoys = s.decoys.map((d) => {
    let { x, y } = d;
    let vx = d.vx ?? 0;
    let vy = d.vy ?? 0;
    x += vx * dt;
    y += vy * dt;
    if (x < DECOY_MARGIN) { x = DECOY_MARGIN; vx = Math.abs(vx); }
    else if (x > 100 - DECOY_MARGIN) { x = 100 - DECOY_MARGIN; vx = -Math.abs(vx); }
    if (y < DECOY_MARGIN) { y = DECOY_MARGIN; vy = Math.abs(vy); }
    else if (y > 100 - DECOY_MARGIN) { y = 100 - DECOY_MARGIN; vy = -Math.abs(vy); }
    return { ...d, x, y, vx, vy };
  });
  return { ...s, t: s.t + dtMs, decoys, justLit: [], justZapped: [], justEcho: [] };
}

/**
 * 화면을 톡 눌렀다.
 * - 다음 발광석(창 안): 켜짐 +1·콤보 +1.
 * - 둔한 바위(창 안, 더 가깝거나 발광석 밖): 마지막 켠 돌 -1(바닥 0)·콤보 0 (스테이크≠벌).
 * - 빈 어둠: 파동만(무벌). 발광석·바위 둘 다 창 안이면 **더 가까운 쪽**이 이기되 동거리는 발광석 승(공정).
 *
 * @param aspect 스테이지 높이/너비(`hitGeometry.ts`). 기본 1 = 옛 정사각 가정.
 *   발광석은 `targetRadius`로 관대하게, **폭탄은 그림 크기 그대로** — 어두워서 안 보이는
 *   위험물의 판정까지 커져 있던 문제를 없앤다(검수 2026-07-25).
 */
export function tapAt(s: EchoState, x: number, y: number, aspect = 1): EchoState {
  const next = nextStone(s);
  const dNext = next ? hitDist(next.x, next.y, x, y, aspect) : Infinity;
  let dDecoy = Infinity;
  let decoy: Stone | null = null;
  for (const d of s.decoys) {
    const dist = hitDist(d.x, d.y, x, y, aspect);
    if (dist < dDecoy) {
      dDecoy = dist;
      decoy = d;
    }
  }

  // 다음 발광석 — 창 안이고 바위보다 가깝거나 같으면 켠다.
  // 첫 성공 전에는 판정을 넉넉히(hitGeometry.graceRadius) — 바위(아래 dDecoy)는 그대로다.
  // ⚠️ "바위보다 가까울 것"은 유지된다 — 넓힌 반경이 바위를 이기는 규칙까지 바꾸지는 않는다.
  if (next && dNext <= graceRadius(HIT_R, s.lit) && dNext <= dDecoy) {
    const combo = Math.min(COMBO_MAX, s.combo + 1);
    return { ...s, lit: s.lit + 1, combo, justLit: [...s.justLit, { x: next.x, y: next.y, combo }] };
  }
  // 둔한 바위 — 마지막 켠 돌이 -1(바닥 0)·콤보 0
  if (decoy && dDecoy <= HIT_R) {
    return {
      ...s,
      lit: Math.max(0, s.lit - 1),
      combo: 0,
      misses: s.misses + 1,
      justZapped: [...s.justZapped, { x: decoy.x, y: decoy.y }],
    };
  }
  // 빈 어둠 — 파동만(페널티 없음)
  return { ...s, justEcho: [...s.justEcho, { x, y }] };
}

export function isCleared(s: EchoState): boolean {
  return s.lit >= ECHO_TARGET;
}

/** 진행도(0~1) — 음악 강도·동굴 밝기용 */
export function progress01(s: EchoState): number {
  return Math.min(1, s.lit / ECHO_TARGET);
}
