/**
 * [게임 G9-slide] 미끄럼길 밝히기 — 순수 로직(렌더 없음). 렌더는 `SlideGame.tsx`.
 * 스킬: .claude/skills/game-design
 *
 * ## 감정 5줄 (스킬 — 코드보다 먼저)
 *  ① 감정: 씽~ 빨려 내려가는 짜릿함 + 내가 빛을 켜는 마법
 *  ② 조작: 아래로 쓸기(스와이프) — 손가락↓ = 미끄럼길이 앞으로 켜진다. 조준 없음.
 *  ③ 보상: 쓸 때마다 빛이 좌르륵 + 반짝이 꼬리, 캐릭터가 빛을 타고 씽 내려간다.
 *  ④ 성취: 바닥에 닿는 순간 온 미끄럼길이 무지개로 완성된다.
 *  ⑤ 세상 변화: 깜깜한 탑 → 내 손으로 켠 빛나는 미끄럼길.
 *
 * ## 이전 게임과 무엇이 다른가 (게임마다 달라야 함 — 스킬)
 *  - 조작: **아래로 스와이프해 "앞을 밝힌다"** — leaf의 모으기 쓸기와 달리 방향성 있는 세로 밝히기.
 *  - 카메라·레이아웃: **세로 미끄럼길**(탑 위→아래). 로스터 유일 세로 하강.
 *  - 색감: 깜깜한 마법 탑 → 켜지는 무지개 빛길(dodge 질주·leaf 가을과 정반대).
 *  - 감정: 반응(dodge)이 아니라 **흐름(flow)** — 내가 켠 빛을 타고 계속 내려간다.
 *
 * ## 스테이크 ≠ 벌 (ADR-0015)
 *  앞이 어두우면 캐릭터가 가장자리에서 **기다린다**(콤보 끊김) — 게임오버·진행 초기화 없음.
 *  다시 쓸면 곧바로 이어 내려간다. **바닥엔 항상 도달**한다.
 *
 * 결정성: Math.random·Date.now 없음 — 위치는 t·pos에서만 파생(하네스 재현).
 */

export const SLIDE_LEN = 12; // 바닥까지 세그먼트 수
export const LIGHT_AHEAD = 2; // 한 번 쓸면 앞으로 켜지는 세그먼트(관대 — 정밀 조준 불필요)
export const MAX_AHEAD = 4; // 캐릭터보다 최대 이만큼만 앞서 켤 수 있다 — 미리 다 켜고 관전하는 것을
// 막아 "쓸수록 씽 내려간다"는 지속 결합(손가락↓=캐릭터↓)을 지킨다. 버퍼(4)라 관대함은 유지.
export const DESCEND_PER_SEC = 2.2; // 켜진 길을 타고 내려가는 속도(세그먼트/초)
export const COMBO_MAX = 12;

export type SlideState = {
  t: number; // 누적 ms
  pos: number; // 캐릭터 위치(0..SLIDE_LEN), 실수
  litTo: number; // 미끄럼길이 켜진 지점(세그먼트, 정수)
  combo: number; // 멈춤 없이 연속으로 탄 세그먼트
  sparks: number; // 매끄럽게 지난 세그먼트에서 모은 반짝이(피날레 크기)
  waiting: boolean; // 어두운 가장자리에서 대기 중
  justLit: { seg: number }[]; // 렌더: 이번 프레임 새로 켜진 세그먼트(쓸기)
  justRide: { seg: number; combo: number }[]; // 렌더: 세그먼트를 타고 지남(반짝 수집)
};

export function createSlideState(): SlideState {
  // pos·litTo 모두 0 → pos >= litTo → 첫 프레임은 "쓸어서 시작" 대기 상태
  return { t: 0, pos: 0, litTo: 0, combo: 0, sparks: 0, waiting: true, justLit: [], justRide: [] };
}

/** 아래로 쓸기 — 미끄럼길을 앞으로 켠다(캐릭터 앞 MAX_AHEAD까지만). 콤보는 타는 중(tick)에 쌓인다. */
export function swipeDown(s: SlideState): SlideState {
  if (isCleared(s)) return { ...s, justLit: [], justRide: [] };
  const ceilAhead = Math.floor(s.pos) + MAX_AHEAD; // 캐릭터가 내려와야 더 켤 수 있는 상한
  const litTo = Math.min(SLIDE_LEN, s.litTo + LIGHT_AHEAD, ceilAhead);
  if (litTo <= s.litTo) return { ...s, justLit: [], justRide: [] }; // 이미 상한까지 켜짐(무해 no-op)
  const justLit: { seg: number }[] = [];
  for (let seg = s.litTo + 1; seg <= litTo; seg++) justLit.push({ seg });
  return { ...s, litTo, justLit, justRide: [] };
}

/** 프레임 진행 — 켜진 길을 타고 내려가고, 세그먼트를 지날 때 반짝이·콤보를 쌓는다. */
export function tick(s: SlideState, dtMs: number): SlideState {
  const t = s.t + dtMs;
  if (isCleared(s)) return { ...s, t, justLit: [], justRide: [] };

  if (s.pos < s.litTo) {
    const before = s.pos;
    const pos = Math.min(s.litTo, before + (DESCEND_PER_SEC * dtMs) / 1000);
    // 세그먼트 경계를 넘을 때마다 반짝 수집 + 콤보
    const justRide: { seg: number; combo: number }[] = [];
    let combo = s.combo;
    let sparks = s.sparks;
    for (let seg = Math.floor(before) + 1; seg <= Math.floor(pos); seg++) {
      combo = Math.min(COMBO_MAX, combo + 1);
      sparks += 1;
      justRide.push({ seg, combo });
    }
    return { ...s, t, pos, combo, sparks, waiting: false, justLit: [], justRide };
  }

  // 앞이 어둡다 — 가장자리 대기(콤보 끊김, 벌은 없음)
  const combo = s.waiting ? s.combo : 0;
  return { ...s, t, waiting: true, combo, justLit: [], justRide: [] };
}

export function isCleared(s: SlideState): boolean {
  return s.pos >= SLIDE_LEN;
}

/** 진행도(캐릭터가 얼마나 내려왔나) */
export function progress01(s: SlideState): number {
  return Math.min(1, s.pos / SLIDE_LEN);
}

/** 켜진 길의 비율(빛 게이지 — 얼마나 밝혔나) */
export function litFrac(s: SlideState): number {
  return Math.min(1, s.litTo / SLIDE_LEN);
}

/**
 * 미끄럼길 경로 — 진행(0=탑 위 … 1=바닥)을 화면 좌표(%)로. 결정적 S-커브.
 * 렌더와 계측이 같은 식을 공유한다(신호=판정 일치, spark 렌즈).
 * x는 좌우 %, y는 하단 기준 %(bottom). 아래로 갈수록 좌우 진폭이 완만해진다.
 */
export function slidePathAt(f01: number): { x: number; y: number } {
  const f = Math.max(0, Math.min(1, f01));
  const y = 88 - f * 80; // 위 88% → 아래 8%
  const x = 50 + Math.sin(f * Math.PI * 2.2) * 22 * (1 - f * 0.35);
  return { x, y };
}
