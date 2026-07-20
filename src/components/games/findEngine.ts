/**
 * [게임 G5] 살펴보기(찾기) — 순수 로직. React 없음.
 * 스펙: docs/superpowers/specs/2026-07-20-game-8-roster.md §7 (G5 → Q2 낌새)
 *
 * ## 왜 이 게임인가
 * Q2(낌새) 대사는 24조합 중 22개가 "먼저 뭘 살펴볼까 / 어디부터 가 볼까"다(리서치 §7.1).
 * 대사 "네잎클로버가 보였다 숨었어"처럼 **목표물이 잠깐씩 얼굴을 내밀고**, 아이는 그걸
 * 관찰해 탭한다. pop·dodge와 달리 **위협도 실패도 없는 관찰 게임** — 액션이 Q5에만
 * 고이게 하는 핵심 조각(사용자 통찰).
 *
 * ## 규칙
 * - 은신처(spot) 여러 개. 목표물이 한 은신처에서 잠깐 보였다(peek) 숨는다.
 * - 보일 때 탭하면 찾는다. 안 보일 때 탭은 무효(페널티 없음 — 4~8세 좌절 방지).
 * - `FIND_TARGET`개 다 찾으면 클리어. 진행할수록 더 짧게 보이고 더 많이 나온다.
 *
 * ## 결정성
 * `Math.random` 없음(테스트 가능 + resume 안전). 목표물의 다음 은신처·타이밍은
 * id 기반 결정적 순열. pop의 방울이 그랬듯.
 */

/** 찾아야 할 목표물 수. pop(12)보다 적다 — 찾기는 더 신중하고 느리다 */
export const FIND_TARGET = 8;

/** 은신처 개수. 화면에 흩어진 탭 지점 */
export const SPOT_COUNT = 6;

/** 목표물이 보이는 시간(ms) — 난이도에 따라 줄어든다 */
export const PEEK_MS_EASY = 1500;
export const PEEK_MS_HARD = 900;

/** 숨어 있는 시간(ms) — 다음에 다른 은신처에서 다시 나온다 */
export const HIDE_MS_EASY = 700;
export const HIDE_MS_HARD = 450;

/** 콤보 상한 — 연속으로 찾은 수. 이펙트·소리 피치를 여기까지 키운다 */
export const FIND_COMBO_MAX = 8;

/**
 * 한 목표물의 상태.
 * - `spot`: 지금 있는 은신처 인덱스
 * - `visibleUntil`: 이 시각까지 보인다. t >= 이 값이면 숨는다
 * - `hiddenUntil`: 숨은 뒤 이 시각까지 안 나온다. t >= 이 값이면 새 은신처에서 peek
 * - `found`: 찾았으면 true(더 안 나온다)
 */
export type Target = {
  id: number;
  spot: number;
  visibleUntil: number;
  hiddenUntil: number;
  found: boolean;
};

export type FindState = {
  t: number;
  targets: Target[];
  /** 찾은 수 */
  found: number;
  /** 연속으로 찾은 수. 헛탭(빈 곳)이나 놓침으로 끊긴다 */
  combo: number;
  nextId: number;
};

/** 진행도에 따른 난이도 — 보이는 시간이 줄고 동시 등장 수가 는다 */
export function difficultyAt(found: number) {
  const f = Math.min(1, found / FIND_TARGET);
  const peekMs = Math.round(PEEK_MS_EASY + (PEEK_MS_HARD - PEEK_MS_EASY) * f);
  const hideMs = Math.round(HIDE_MS_EASY + (HIDE_MS_HARD - HIDE_MS_EASY) * f);
  // 동시에 보이는 목표물 수: 1 → 2 → 3
  const onScreen = f < 0.33 ? 1 : f < 0.66 ? 2 : 3;
  return { peekMs, hideMs, onScreen };
}

/**
 * 목표물의 다음 은신처 — id·순번 기반 결정적 순열.
 * 같은 자리에 안 나오게 현재 spot과 다른 곳을 고른다.
 */
function nextSpot(id: number, seq: number, current: number): number {
  // SPOT_COUNT와 서로소인 보폭으로 순회 → 모든 은신처를 고르게 방문
  const step = 1 + ((id * 2 + 1) % (SPOT_COUNT - 1));
  let s = (current + step + seq) % SPOT_COUNT;
  if (s === current) s = (s + 1) % SPOT_COUNT;
  return s;
}

export function createFindState(): FindState {
  // 첫 목표물 하나를 곧바로 보이게 시작한다(빈 화면 방지)
  const first: Target = {
    id: 1,
    spot: 0,
    visibleUntil: PEEK_MS_EASY,
    hiddenUntil: 0,
    found: false,
  };
  return { t: 0, targets: [first], found: 0, combo: 0, nextId: 2 };
}

/** 지금 이 은신처에 보이는(peek 중인) 목표물이 있으면 그 id, 없으면 null */
export function visibleTargetAtSpot(s: FindState, spot: number): number | null {
  for (const tg of s.targets) {
    if (!tg.found && tg.spot === spot && s.t < tg.visibleUntil && s.t >= tg.hiddenUntil) {
      return tg.id;
    }
  }
  return null;
}

/** 지금 보이는(peek 중) 목표물 수 */
function visibleCount(s: FindState): number {
  let n = 0;
  for (const tg of s.targets) {
    if (!tg.found && s.t < tg.visibleUntil && s.t >= tg.hiddenUntil) n += 1;
  }
  return n;
}

/**
 * 은신처를 탭한다.
 * - 그 자리에 목표물이 보이면 찾는다(found++, combo++).
 * - 빈 곳을 탭하면 콤보가 끊긴다(페널티는 없지만 "아무 데나 연타"를 막는다).
 */
export function tapSpot(s: FindState, spot: number): FindState {
  const id = visibleTargetAtSpot(s, spot);
  if (id === null) {
    // 헛탭 — 페널티 없음, 콤보만 끊는다
    return s.combo === 0 ? s : { ...s, combo: 0 };
  }
  const targets = s.targets.map((tg) => (tg.id === id ? { ...tg, found: true } : tg));
  return {
    ...s,
    targets,
    found: s.found + 1,
    combo: Math.min(FIND_COMBO_MAX, s.combo + 1),
  };
}

/**
 * 한 프레임 전진.
 * - 보이던 목표물이 시간이 지나면 숨는다(놓침 → 콤보 끊김).
 * - 숨은 목표물은 hiddenUntil이 지나면 새 은신처에서 다시 peek.
 * - 동시 등장 수가 난이도보다 적으면 새 목표물을 낸다.
 */
export function tick(s: FindState, dtMs: number): FindState {
  const t = s.t + dtMs;
  const { peekMs, hideMs, onScreen } = difficultyAt(s.found);

  let combo = s.combo;
  let nextId = s.nextId;
  const targets: Target[] = [];

  for (const tg of s.targets) {
    if (tg.found) {
      targets.push(tg);
      continue;
    }
    // 보이던 게 방금 숨었나(놓침)
    const wasVisible = s.t < tg.visibleUntil && s.t >= tg.hiddenUntil;
    const nowHidden = t >= tg.visibleUntil;
    if (wasVisible && nowHidden) {
      combo = 0; // 놓치면 콤보 끊김
    }
    // 숨어 있다가 다시 나올 때가 됐나
    if (t >= tg.hiddenUntil && t >= tg.visibleUntil) {
      // 재등장: 새 은신처 + 새 타이밍
      const spot = nextSpot(tg.id, tg.spot, tg.spot);
      targets.push({
        ...tg,
        spot,
        hiddenUntil: t,
        visibleUntil: t + peekMs,
      });
    } else {
      targets.push(tg);
    }
  }

  // 동시 등장 수 채우기 — 안 찾은 목표물이 부족하면 새로 낸다
  const alive = targets.filter((tg) => !tg.found).length;
  if (alive < onScreen && s.found + alive < FIND_TARGET) {
    const spot = nextSpot(nextId, nextId, -1);
    targets.push({
      id: nextId,
      spot,
      hiddenUntil: t,
      visibleUntil: t + peekMs,
      found: false,
    });
    nextId += 1;
  }

  return { ...s, t, targets, combo, nextId };
}

export function isCleared(s: FindState): boolean {
  return s.found >= FIND_TARGET;
}
