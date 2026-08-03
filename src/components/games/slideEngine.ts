/**
 * [게임 G9-slide] 미끄럼틀 — 순수 로직(렌더 없음). 렌더는 `SlideGame.tsx`.
 * 스킬: .claude/skills/game-design
 *
 * ## 감정 5줄 (재설계 2026-07-24 — "칠하고 구경하기"→"밀어 타기". 사용자 실플레이 판정)
 *  ① 감정: 씽~ 점점 빨라지는 짜릿함 (내가 만든 가속)
 *  ② 조작: 아래로 리듬 맞춰 밀기 — 밀 때마다 속도가 확 붙는다
 *  ③ 보상: 밀 때마다 속도 UP + 바람·반짝 꼬리 폭발, 화면 전체가 빨라진다
 *  ④ 성취: 최고 속도로 바닥에 쿵! 별·물보라 폭발 (빠를수록 크게)
 *  ⑤ 변화: 밋밋한 활강 → 내가 가속을 만들어 씽 내려가는 진짜 미끄럼틀
 *
 * ## 왜 재설계했나 (근본 원인)
 *  이전 버전은 등속(constant 2.2 seg/s)이라 미끄럼틀의 본질인 **가속(중력)**이 0이었다 —
 *  컨베이어 벨트지 미끄럼틀이 아니었다. 아이의 스와이프가 "밝히기"라 미끄러지는 느낌과 분리돼
 *  "칠하고 구경"이 됐다. 이제 스와이프 = 슬라이드의 **동력(밀기)**, 속도가 감정·챌린지·성취를 만든다.
 *
 * ## Core Loop
 *  - **중력 baseline**: 아무것도 안 해도 아래로 갈수록 저절로 가속(최소 입력 아이도 씽~ 확보).
 *  - **스와이프 = 밀기(부스트)**: 밀 때마다 속도가 붙는다(그네 pumping). 리듬 있게 밀수록 최고 속도.
 *  - **부스트 링(기대감)**: 슬라이드 위 빛 링을 지날 때 맞춰 밀면 큰 가속. 관대 판정 — 놓쳐도 무벌.
 *  - **공기저항**: 안 밀면 서서히 terminal 속도로(멈추진 않음·바닥엔 항상 도착 — 스테이크≠벌 ADR-0015).
 *  - **도착**: landSpeed(착지 속도)에 비례해 렌더가 착지 폭발을 키운다.
 *
 * 결정성: Math.random·Date.now 없음 — 링 위치는 상수, 물리는 t·speed에서만 파생(하네스 재현).
 */

export const SLIDE_LEN = 40; // 바닥까지 세그먼트 수(가속을 느낄 만큼 길게)
export const MIN_SPEED = 1.4; // 최소 속도(바닥 — 절대 멈추지 않는다)
export const MAX_SPEED = 8; // 최고 속도 상한
export const GRAVITY = 0.9; // 기본 기울기(세그먼트/초^2)
export const DRAG = 0.72; // 공기저항(1/초) — 안 밀면 속도가 빠지므로 "계속 밀어야" 빠르다
export const SWIPE_BOOST = 1.7; // 한 번 밀 때 붙는 속도 — 여러 번 밀어야 빨라진다(가속을 느낀다)
export const RING_BOOST = 3.0; // 부스트 링을 맞춰 밀면 붙는 큰 속도
/**
 * 링에서 이만큼 안쪽이면 "맞춤"(세그먼트) — 관대(4~8세 타이밍).
 *
 * ⚠️ **좁히면 안 된다.** 연타 자동 만점을 수치로 막으려면 0.44 미만이어야 하는데(판정창 < 쿨다운 110ms),
 *    그 값은 4~8세에게 가혹하고 무벌 원칙(ADR-0015)과 충돌한다. 실측으로 확인한 균형:
 *      GRACE 0.8 → 보통 속도 플레이가 3/10 (다른 게임은 전부 16/16으로 끝나는데 slide만 3/10 = 아이에겐 실패)
 *      GRACE 1.5 → 느긋 5/10 · 보통 이상 10/10  ← 채택
 *    링은 **변별 장치가 아니라 수집 목표**다(GAM-P0-004 결정 ①). 변별은 속도·연출이 맡는다.
 */
export const RING_GRACE = 1.5;

/**
 * [GAM-P0-002] 유휴 보조 — **안 밀면 슬라이드가 저절로 가팔라진다.**
 *
 * ## 왜 필요했나
 * 재설계로 속도만 5.7배(1.4→8) 올리고 트랙 길이는 등속 시절 16을 그대로 뒀더니
 * **잘할수록 게임이 짧아졌다** — 신나서 연타하면 2.28초, 손을 안 대면 9.04초로 4배 차이.
 * 몰입에 대한 보상이 "세상이 빨리 사라짐"이었다(게임 감사 2026-08-02).
 *
 * ## 왜 트랙만 늘리면 안 되나 (반증 완료)
 * 물리만 만지면 "빠른 아이는 짧고 느린 아이는 길다"가 그대로다. 트랙을 늘리고 감속만
 * 키운 3안(LEN 48·56·40)을 스윕했더니 연타는 6~8초로 좋아지는데 **주저하는 아이가
 * 30~42초 갇혔다.** 4~8세에겐 그게 더 나쁘다 — 기각.
 *
 * ## 그래서 중력을 상수가 아니라 함수로
 * 안 민 시간이 길수록 기울기가 커진다. 미는 아이는 자기 속도로 가고,
 * **안 미는 아이는 세상이 밀어준다** — passive 최고속이 2.8 → 6.9로 올라
 * 손을 안 대는 4세도 "씽~"을 느낀다. 벌이 아니라 보조라 무벌 원칙(ADR-0015)과 맞는다.
 */
export const GRAVITY_MAX = 5.0; // 유휴가 길 때 도달하는 최대 기울기
export const IDLE_RAMP = 1.6; // 안 민 시간 1초당 중력 증가분

/**
 * 부스트 링 위치 — 결정적. 지날 때 맞춰 밀면 큰 가속.
 *
 * ⚠️ **개수는 화면이 정한다.** 경로는 화면 높이의 80%(≈675px @844)를 쓰고 통로 폭은 ≈62px다.
 *    실캡처로 확인한 값(2026-08-02):
 *      12개 → 간격 6px, 완전히 겹친다
 *      10개 + 지름 46px → 간격 15px에 링이 통로 폭을 거의 채워, "통과하는 관문"이 아니라
 *                         **징검다리 돌**로 읽힌다(실캡처 판정)
 *      8개 + 지름 34px → 간격 ≈41px. 관문으로 읽히고 통로에 여백이 남는다  ← 채택
 *    늘리고 싶으면 지름부터 줄이고 **반드시 캡처로 확인**하라. 숫자만 보고 늘리면 또 막힌다.
 */
export const RING_SEGS = [4.4, 8.9, 13.3, 17.8, 22.2, 26.7, 31.1, 35.6] as const;

/**
 * [GAM-P0-004] 아이가 셀 수 있는 목표 — "불 켠 링 N개".
 *
 * 로스터 8종 중 **slide만 목표 상수가 없었다**(sparkle·catch·echo·leaf 16 / dodge·rhythm 9 / lure 8).
 * 클리어가 "바닥 도착"뿐이라 아이가 셀 수 있는 성취가 0이었다 — "밋밋함"의 절반이 이것이다.
 *
 * ⚠️ **게이트가 아니라 수집이다.** 링을 다 못 켜도 바닥에는 항상 도착한다(무벌).
 *    다 켜야 통과하게 만들면 못 켜는 아이가 갇힌다.
 */
export const SLIDE_TARGET = RING_SEGS.length;

/** 출발 자동 유예(ms) — 아이가 안 밀어도 이 시간 뒤엔 저절로 출발(접근성). 첫 밀기가 있으면 즉시 출발. */
export const LAUNCH_GRACE = 2200;

export type SlideRing = { seg: number; hit: boolean };

export type SlideState = {
  t: number; // 누적 ms
  launched: boolean; // 출발했나 — 그 전엔 탑에서 대기(기대감·드롭). 첫 밀기 or LAUNCH_GRACE로 출발
  pos: number; // 캐릭터 위치(0..SLIDE_LEN), 실수
  idle: number; // 마지막 밀기 이후 흐른 초 — 길수록 중력이 커진다(GRAVITY_MAX까지)
  speed: number; // 현재 속도(세그먼트/초)
  maxSpeed: number; // 최고 속도(별점·리플레이)
  rings: SlideRing[]; // 부스트 링(맞추면 hit)
  ringsHit: number; // 맞춘 링 수
  landed: boolean; // 바닥 도착
  landSpeed: number; // 착지 순간 속도(렌더 착지 폭발 크기)
  justBoost: { seg: number; big: boolean }[]; // 렌더: 이번에 민 이벤트(big=링 명중)
  justRing: { seg: number }[]; // 렌더: 이번에 명중한 링(터짐 연출)
};

export function createSlideState(): SlideState {
  return {
    t: 0,
    launched: false,
    pos: 0,
    idle: 0,
    speed: 0, // 출발 전엔 정지(탑에서 대기)
    maxSpeed: 0,
    rings: RING_SEGS.map((seg) => ({ seg, hit: false })),
    ringsHit: 0,
    landed: false,
    landSpeed: 0,
    justBoost: [],
    justRing: [],
  };
}

const clampSpeed = (v: number) => Math.max(MIN_SPEED, Math.min(MAX_SPEED, v));

/** 아래로 밀기(스와이프) — 속도를 붙인다. 근처 부스트 링을 맞추면 큰 가속. */
export function boost(s: SlideState): SlideState {
  if (s.landed) return { ...s, justBoost: [], justRing: [] };
  // 가장 가까운 미명중 링이 grace 안이면 명중
  let ringIdx = -1;
  let best = RING_GRACE;
  for (let i = 0; i < s.rings.length; i++) {
    const r = s.rings[i];
    if (r.hit) continue;
    const d = Math.abs(r.seg - s.pos);
    if (d <= best) {
      best = d;
      ringIdx = i;
    }
  }
  const big = ringIdx >= 0;
  const speed = clampSpeed(s.speed + (big ? RING_BOOST : SWIPE_BOOST));
  const rings = big ? s.rings.map((r, i) => (i === ringIdx ? { ...r, hit: true } : r)) : s.rings;
  return {
    ...s,
    launched: true, // 첫 밀기가 출발시킨다(드롭)
    idle: 0, // 밀었으니 유휴 보조는 처음부터 다시 쌓인다
    speed,
    maxSpeed: Math.max(s.maxSpeed, speed),
    rings,
    ringsHit: big ? s.ringsHit + 1 : s.ringsHit,
    justBoost: [{ seg: Math.floor(s.pos), big }],
    justRing: big ? [{ seg: Math.round(s.rings[ringIdx].seg) }] : [],
  };
}

/** 프레임 진행 — 중력 가속 + 공기저항, 위치 적분, 바닥 도착 판정. */
export function tick(s: SlideState, dtMs: number): SlideState {
  const t = s.t + dtMs;
  if (s.landed) return { ...s, t, justBoost: [], justRing: [] };
  // 출발 전 — 탑에서 대기(기대감). LAUNCH_GRACE 지나면 저절로 출발(접근성)
  if (!s.launched) {
    if (t < LAUNCH_GRACE) return { ...s, t, justBoost: [], justRing: [] };
    return { ...s, t, launched: true, speed: MIN_SPEED, maxSpeed: Math.max(s.maxSpeed, MIN_SPEED), justBoost: [], justRing: [] };
  }
  const dts = dtMs / 1000;
  // 안 민 시간이 길수록 슬라이드가 가팔라진다 — 주저하는 아이가 갇히지 않게(GAM-P0-002).
  const idle = s.idle + dts;
  const gravity = Math.min(GRAVITY_MAX, GRAVITY + idle * IDLE_RAMP);
  // 중력으로 가속, 공기저항으로 상한(terminal). 안 밀어도 아래로 갈수록 빨라진다.
  let speed = s.speed + gravity * dts - DRAG * s.speed * dts;
  speed = clampSpeed(speed);
  let pos = s.pos + speed * dts;
  let landed = false;
  let landSpeed = s.landSpeed;
  if (pos >= SLIDE_LEN) {
    pos = SLIDE_LEN;
    landed = true;
    landSpeed = speed;
  }
  return { ...s, t, idle, pos, speed, maxSpeed: Math.max(s.maxSpeed, speed), landed, landSpeed, justBoost: [], justRing: [] };
}

export function isCleared(s: SlideState): boolean {
  return s.landed || s.pos >= SLIDE_LEN;
}

/** 진행도(캐릭터가 얼마나 내려왔나) — 무지개는 이 지점까지 만개(탄 만큼 물든다) */
export function progress01(s: SlideState): number {
  return Math.min(1, s.pos / SLIDE_LEN);
}

/** 속도 0~1(연출 강도·게이지용) */
export function speed01(s: SlideState): number {
  return Math.max(0, Math.min(1, (s.speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED)));
}

/** 최종 별점(리플레이 목표) — 최고 속도 + 링 명중. 0~1 */
export function score01(s: SlideState): number {
  const spd = (s.maxSpeed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
  const rings = s.rings.length ? s.ringsHit / s.rings.length : 0;
  return Math.max(0, Math.min(1, spd * 0.7 + rings * 0.3));
}

/**
 * 미끄럼틀 경로 — 진행(0=탑 위 … 1=바닥)을 화면 좌표(%)로. 결정적 S-커브.
 * 렌더와 계측이 같은 식을 공유한다. x는 좌우 %, y는 하단 기준 %(bottom).
 */
export function slidePathAt(f01: number): { x: number; y: number } {
  const f = Math.max(0, Math.min(1, f01));
  const y = 88 - f * 80; // 위 88% → 아래 8%
  // 🔴 [2026-08-04] 곡선 밀도는 **트랙 길이를 따라간다.** 카메라 도입으로 세계가 9화면으로
  //    펴지면서 2.2π(전 구간 1.1주기)가 한 화면 안에서는 거의 직선이 됐다 — 미끄럼틀이
  //    직선 활강로로 보였다(실캡처). 주기를 올려 **한 화면에 곡선 하나**가 들어오게 한다.
  //    진폭은 그대로라 통로가 화면 밖으로 나가지 않는다(x 28~72, 밴드 반폭 8 → 20~80).
  //    🔴 9π → 5π (어지러움 판정 2026-08-04): 하강하며 좌우로 4.5번 흔들리는 것은
  //    횡방향 진동이라 멀미를 키운다. 2.5주기면 "곡선 미끄럼틀"로는 읽히고 흔들림은 절반이다.
  const x = 50 + Math.sin(f * Math.PI * 5) * 22 * (1 - f * 0.35);
  return { x, y };
}
