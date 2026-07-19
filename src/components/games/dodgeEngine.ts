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
 *   friendship.0  시소 밑으로 기어가자   / 시소 타고 폴짝 넘자
 *   adventure.0   폴짝 뛰어나오자        / 데굴데굴 굴러 나오자
 *   magic.3       푹신 점프로 건너자      / 데굴데굴 굴러가자
 * 터뜨리기에서 반증됐던 "카드 = 조작" 모델이 여기서는 성립한다.
 */

/** 통과해야 할 장애물 수. 터뜨리기(POP_TARGET)와 맞춰 진행 표시를 공유한다 */
export const DODGE_TARGET = 12;

/** 주인공이 서 있는 x 위치(화면 폭 %). 제자리 — 여기서 안 움직인다 */
export const HERO_X = 22;

/** 히트박스 반폭(%) — 주인공과 장애물이 겹쳤다고 볼 거리 */
export const HIT_HALF_W = 7;

/** 점프해서 이 높이를 넘으면 낮은 장애물을 통과한다(바닥 기준 화면 높이 %) */
export const JUMP_CLEAR_Y = 11;

/** 점프 초기 속도(%/s) */
export const JUMP_V0 = 96;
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
export const DUCK_GAP = 9;

/**
 * 주인공 렌더 치수 — **엔진에 두는 이유**: `DUCK_GAP`이 이 값들과의 관계로만 의미가 있고,
 * 그 관계가 깨지면 "화면이 거짓말한다"(서 있는데 통과할 것처럼 보이는데 규칙은 피격).
 * 실제로 두 번 깨졌다(2026-07-19). 그래서 상수를 한곳에 모으고 테스트로 고정한다.
 */
export const HERO_W_PCT = 17;
/** 캐릭터 아트 종횡비(가로:세로 ≈ 3:4) — 컷아웃 결과에 따라 소폭 달라진다 */
export const HERO_ASPECT_H_OVER_W = 4 / 3;
/** 숙일 때 세로 배율 */
export const DUCK_SCALE_Y = 0.55;

/** 숙이기 지속(ms). 누르면 이 시간 동안 낮아진다 */
export const DUCK_MS = 620;

/** 부딪힌 뒤 무적(ms) — 한 장애물에 연속으로 맞지 않게 */
export const HIT_COOLDOWN_MS = 700;

/**
 * 부딪혀도 **진행이 줄지 않는다**. 4~8세에게 되돌아가기는 좌절이다.
 * 대신 그 장애물을 못 넘은 것으로 치고(통과 카운트 없음) 다시 온다.
 * ⚠️ 터뜨리기의 폭탄(-3)과 다른 정책인 이유: 거기선 "누르면 안 되는 것을 눌렀다"라
 *    아이 잘못이 명확하지만, 여기선 타이밍이라 억울함이 크다.
 */
export const HIT_PENALTY = 0;

export type ObstacleKind = "low" | "high";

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
  nextSpawnX: number;
  nextId: number;
  /** 배경 스크롤 누적(%) — 렌더가 parallax에 쓴다 */
  scroll: number;
};

export function createDodgeState(): DodgeState {
  return {
    t: 0,
    obstacles: [],
    cleared: 0,
    hits: 0,
    y: 0,
    vy: 0,
    duckUntil: -1,
    invulnUntil: -1,
    nextSpawnX: 105,
    nextId: 1,
    scroll: 0,
  };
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
  if (isAirborne(s)) return s;
  return { ...s, y: 0.02, vy: JUMP_V0, duckUntil: -1 };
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
  const dt = dtMs / 1000;
  const { speed, gap } = difficultyAt(s.cleared);
  const t = s.t + dtMs;

  // --- 주인공 수직 운동(비대칭 중력 + 정점 체공) ---
  let y = s.y;
  let vy = s.vy;
  if (y > 0 || vy > 0) {
    const g = vy > 0 ? GRAV_UP : GRAV_DOWN;
    const apex = Math.abs(vy) < APEX_V ? 0.5 : 1; // 정점 근처만 반중력
    vy -= g * apex * dt;
    y += vy * dt;
    if (y <= 0) {
      y = 0;
      vy = 0;
    }
  }

  // --- 장애물 이동 + 통과/충돌 판정 ---
  let cleared = s.cleared;
  let hits = s.hits;
  let invulnUntil = s.invulnUntil;
  const next: Obstacle[] = [];
  const mid = { t, y, duckUntil: s.duckUntil } as DodgeState;

  for (const o of s.obstacles) {
    const x = o.x - speed * dt;
    let resolved = o.resolved;
    if (!resolved && Math.abs(x - HERO_X) <= HIT_HALF_W) {
      // 히어로 밴드 안 — 이번 프레임에 판정한다
      if (avoids(mid, o.kind)) {
        resolved = true;
        cleared += 1;
      } else if (t >= invulnUntil) {
        resolved = true;
        hits += 1;
        invulnUntil = t + HIT_COOLDOWN_MS;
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
    const kind: ObstacleKind = Math.floor((nextId - 1) / 2) % 2 === 0 ? "low" : "high";
    next.push({ id: nextId, x: 105, kind, resolved: false });
    nextId += 1;
    nextSpawnX = 105 + gap;
  }

  return {
    ...s,
    t,
    y,
    vy,
    obstacles: next,
    cleared,
    hits,
    invulnUntil,
    nextSpawnX,
    nextId,
    scroll: s.scroll + speed * dt,
  };
}

export function isCleared(s: DodgeState): boolean {
  return s.cleared >= DODGE_TARGET;
}
