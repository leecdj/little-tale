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

/** 이어 밝힐 발광석 수(진행 칸) */
export const ECHO_TARGET = 8;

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
};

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
 * 결정적 발광석 길 — 아래(입구)에서 위(출구)로 지그재그로 오른다.
 * 사인파로 좌우로 굽어 "길"처럼 읽힌다(Math.random 없음).
 */
function makeStone(i: number, n: number): Stone {
  const x = 50 + 30 * Math.sin(i * 1.15 + 0.4);
  const y = 16 + (i * 64) / Math.max(1, n - 1); // 16 → 80 (bottom-based)
  return { id: i + 1, x, y };
}

/** 결정적 둔한 바위 — 길에서 벗어난 자리에 황금각으로 흩는다 */
function makeDecoy(i: number): Stone {
  const ang = i * 2.399963;
  const x = 50 + 34 * Math.cos(ang);
  const y = 24 + ((i * 37) % 52);
  return { id: 100 + i, x, y };
}

export function createEchoState(): EchoState {
  const stones: Stone[] = [];
  for (let i = 0; i < ECHO_TARGET; i++) stones.push(makeStone(i, ECHO_TARGET));
  const decoys: Stone[] = [];
  for (let i = 0; i < DECOY_COUNT; i++) decoys.push(makeDecoy(i));
  return { t: 0, stones, decoys, lit: 0, combo: 0, misses: 0, justLit: [], justZapped: [], justEcho: [] };
}

/** 다음에 켜야 할 발광석(메아리가 드러내는 것). 다 켰으면 null */
export function nextStone(s: EchoState): Stone | null {
  return s.lit < s.stones.length ? s.stones[s.lit] : null;
}

/** 한 프레임 전진 — 이번 프레임의 justX 신호를 비운다(렌더가 소비 후) */
export function tick(s: EchoState, dtMs: number): EchoState {
  return { ...s, t: s.t + dtMs, justLit: [], justZapped: [], justEcho: [] };
}

/**
 * 화면을 톡 눌렀다.
 * - 다음 발광석(창 안): 켜짐 +1·콤보 +1.
 * - 둔한 바위(창 안, 더 가깝거나 발광석 밖): 마지막 켠 돌 -1(바닥 0)·콤보 0 (스테이크≠벌).
 * - 빈 어둠: 파동만(무벌). 발광석·바위 둘 다 창 안이면 **더 가까운 쪽**이 이기되 동거리는 발광석 승(공정).
 */
export function tapAt(s: EchoState, x: number, y: number): EchoState {
  const next = nextStone(s);
  const dNext = next ? Math.hypot(next.x - x, next.y - y) : Infinity;
  let dDecoy = Infinity;
  let decoy: Stone | null = null;
  for (const d of s.decoys) {
    const dist = Math.hypot(d.x - x, d.y - y);
    if (dist < dDecoy) {
      dDecoy = dist;
      decoy = d;
    }
  }

  // 다음 발광석 — 창 안이고 바위보다 가깝거나 같으면 켠다
  if (next && dNext <= HIT_R && dNext <= dDecoy) {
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
