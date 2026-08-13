/**
 * [게임 G8-leaf] 낙엽 모으기 — 순수 로직. React 없음.
 * 스킬: .claude/skills/game-design (감정=쓸어 모으는 소복소복 뿌듯+풍덩 신남 / 조작=쓸기(스와이프) /
 *   보상=낙엽 더미 출렁+바스락+오색 잎 / 성취=풍덩 / 세상변화=흩어진 낙엽→낙엽 산→풍덩 축제).
 * 슬롯: nature.2·nature.3 Q5 — 대사 "낙엽 침대에 풍덩 / 낙엽을 훌훌 흩날려 / 잎을 하늘로 날려".
 *
 * ## 리서치 검증(2026-07-23, general-purpose 리서치)
 * "톡 모으기"는 6종 전부 탭이라 미분화 + 정적 관찰 트랩(스킬 Q2 관찰 폐기 교훈). 판정 → **쓸기(sweep)**:
 * 로스터 유일 비-탭 제스처 · 동적(낙엽 살랑+바람 돌풍) · 캐논 정합(nature.3 "바람에 흩어졌지만 끝까지
 * 모아 왕관"). 관대 반경·부분완료라 정밀 드래그 아님.
 *
 * ## 이전 게임과 무엇이 다른가
 * - 조작: **쓸기(스와이프)** — 손가락 지나간 반경의 낙엽이 중앙 더미로 딸려온다(로스터 첫 비-탭).
 *   catch(탭·수직 상승·escape 포획)와 벡터·조작·감정(반응 vs 명상 축조) 전부 다름.
 * - 색: 따뜻한 가을(catch 밝은 소풍 초록과 정반대).
 *
 * ## 스테이크≠벌 (ADR-0015, nature 젠틀 — 1 메커닉 3역)
 * - 쓸기 = 더미 채움 +. **주기적 바람 돌풍** = 더미 가장자리 잎 일부가 흩날려 게이지 소폭 -(바닥 0)·
 *   콤보 0. 이 돌풍이 스테이크 + 살아있는 세상 + 카드B "훌훌 흩날려"를 동시에 충족. 게임오버·초기화·
 *   시간압박 없음(재차 쓸면 회복).
 *
 * ## 결정성
 * Math.random/Date.now 없음. 낙엽 위치·속도·바람 돌풍 시점은 id·t 기반 결정적.
 */
import { graceRadius, hitDist2 } from "./hitGeometry.ts";

/** 더미에 모아야 할 낙엽 수(채움 게이지). 라이브 실측 후 24→16(4~8세 완주감·돌풍 상쇄) */
export const LEAF_TARGET = 16;

/** 필드에 동시에 떠다니는 낙엽 수 */
export const ON_FIELD = 12;

/** 쓸기 반경(화면 폭 %) — 관대하게(리서치: 정밀 조준 0·부분완료). 스프라이트보다 크게 */
export const SWEEP_R = 15;

/** 콤보 상한 */
export const COMBO_MAX = 16;

/** 바람 돌풍 주기(ms) — 이 간격마다 더미 가장자리 잎이 흩날린다. 실측 후 5.2→8s(젠틀 스테이크) */
const GUST_PERIOD_MS = 8000;
/** 돌풍 1회에 흩날리는 게이지(바닥 0). 실측 후 2→1(그라인드 방지, 리서치: 얕은 스테이크) */
const GUST_SCATTER = 1;

/** 낙엽 표류 속도(%/s) — 느긋하게 살랑(정적 금지) */
const DRIFT = 4;
/** 살랑 진폭·각속도 */
const SWAY_AMP = 5;
const SWAY_W = 1.3;

export type Leaf = {
  id: number;
  /** 화면 %, 좌하단 기준 */
  x: number;
  baseX: number;
  y: number;
  baseY: number;
  phase: number;
  /** 종류(오색 — 렌더 스킨) */
  kind: number;
};

export type LeafState = {
  t: number;
  leaves: Leaf[];
  /** 더미에 모은 낙엽 수(진행) */
  gathered: number;
  combo: number;
  /** 돌풍 맞은 횟수 */
  gusts: number;
  nextId: number;
  /** 마지막으로 처리한 돌풍 인덱스(결정적 스케줄) */
  lastGustIdx: number;
  /** 이번에 쓸어 모은 낙엽들 — 렌더가 더미로 딸려가는 연출로 소비 */
  justGathered: { x: number; y: number; kind: number; combo: number }[];
  /** 이번 프레임 돌풍 — 렌더가 더미 흩날림 연출로 소비 */
  justGust: { at: number }[];
};

/** 결정적 낙엽 — id로 위치·종류·살랑 위상을 흩는다 */
function makeLeaf(id: number): Leaf {
  const baseX = 10 + ((id * 27) % 80); // 10~90%
  const baseY = 30 + ((id * 41) % 55); // 30~85%(필드 상·중단에 흩어짐)
  return { id, x: baseX, baseX, y: baseY, baseY, phase: (id * 1.7) % (Math.PI * 2), kind: id % 4 };
}

export function createLeafState(): LeafState {
  const leaves: Leaf[] = [];
  for (let i = 1; i <= ON_FIELD; i++) leaves.push(makeLeaf(i));
  return { t: 0, leaves, gathered: 0, combo: 0, gusts: 0, nextId: ON_FIELD + 1, lastGustIdx: 0, justGathered: [], justGust: [] };
}

/**
 * 한 프레임 전진 — 낙엽이 느긋하게 살랑. 주기적 바람 돌풍이 더미 가장자리를 흩날린다(게이지 -).
 * 필드가 비면 새 낙엽을 낸다(끝판까지 항상 쓸 게 있게).
 */
export function tick(s: LeafState, dtMs: number): LeafState {
  const dt = dtMs / 1000;
  const t = s.t + dtMs;
  let gathered = s.gathered;
  let combo = s.combo;
  let gusts = s.gusts;
  let lastGustIdx = s.lastGustIdx;
  const justGust: { at: number }[] = [];

  // 바람 돌풍(결정적) — GUST_PERIOD 경계를 넘을 때 1회. 클리어 전, 모은 게 있을 때만.
  const gustIdx = Math.floor(t / GUST_PERIOD_MS);
  if (gustIdx > lastGustIdx) {
    lastGustIdx = gustIdx;
    if (gathered > 0 && gathered < LEAF_TARGET) {
      gathered = Math.max(0, gathered - GUST_SCATTER);
      combo = 0;
      gusts += 1;
      justGust.push({ at: t });
    }
  }

  // 낙엽 살랑(정지 금지 — 정적 트랩 회피)
  const leaves: Leaf[] = s.leaves.map((lf) => {
    const phase = lf.phase + SWAY_W * dt;
    const x = Math.max(4, Math.min(96, lf.baseX + Math.sin(phase) * SWAY_AMP));
    const y = Math.max(20, Math.min(90, lf.baseY + Math.cos(phase * 0.8) * SWAY_AMP * 0.6 + Math.sin(t / 1600 + lf.id) * DRIFT * dt));
    return { ...lf, x, y, phase };
  });

  // 필드 보충 — 아직 모을 게 남았으면 ON_FIELD 유지
  let nextId = s.nextId;
  const remaining = LEAF_TARGET - gathered;
  while (leaves.length < Math.min(ON_FIELD, remaining) && remaining > 0) {
    leaves.push(makeLeaf(nextId));
    nextId += 1;
  }

  return { ...s, t, leaves, gathered, combo, gusts, nextId, lastGustIdx, justGathered: [], justGust };
}

/**
 * 손가락이 지나간 자리를 쓸었다 — 반경(SWEEP_R) 안의 낙엽이 더미로 딸려온다.
 * 빈 자리 쓸기는 아무 일 없음(무벌).
 * 렌더가 pointermove마다(스로틀) 호출해 스윕 궤적을 만든다.
 *
 * ## 한 장씩 (사용자 판정 2026-07-26)
 * 옛 동작은 **반경 안 전부**를 한 번에 딸려오게 했다. 그래서 16장짜리 게임이 7번 쓸면
 * 끝났다 — 실측 4.3초로 전 게임 중 두 번째로 짧았고, "낙엽을 모았다"가 아니라
 * "한 번 훑으니 사라졌다"에 가까웠다. 사용자 판정: "leaf 한번 쓸면 한 장씩만 딸려오고".
 *
 * 지금은 **가장 가까운 한 장**만 고른다. 스윕 제스처 하나가 pointermove를 여러 번 부르므로
 * 손가락을 계속 끌면 잎이 **한 장씩 차례로** 딸려온다 — 쓸어 담는 감촉은 살고,
 * 한 접점이 한 장이라 "내가 이만큼 모았다"가 정직하게 쌓인다(유능감 · RITEC).
 * SWEEP_R은 그대로 관대하다 — 정밀 조준을 요구하지 않는다.
 *
 * @param aspect 스테이지 높이/너비(`hitGeometry.ts`). 기본 1 = 옛 정사각 가정.
 *   위험물 없는 게임이라 반경 전체에 여유 배수(쓸기는 관대해야 부분완료가 산다).
 */
export function sweepAt(s: LeafState, x: number, y: number, aspect = 1): LeafState {
  if (s.gathered >= LEAF_TARGET) return s;
  // 반경 안에서 **가장 가까운 한 장**만 고른다(아래 주석 §한 장씩).
  // 첫 성공 전에는 넉넉히 — 쓸기는 탭보다 배우기 어려워 첫 한 장이 특히 중요하다(graceRadius).
  const r = graceRadius(SWEEP_R, s.gathered);
  const r2 = r * r;
  let picked: Leaf | null = null;
  let bestD = Infinity;
  for (const lf of s.leaves) {
    const d = hitDist2(lf.x, lf.y, x, y, aspect);
    if (d <= r2 && d < bestD) {
      bestD = d;
      picked = lf;
    }
  }
  if (!picked) return s; // 빈 자리 — 페널티 없음

  const taken = picked;
  const combo = Math.min(COMBO_MAX, s.combo + 1);
  return {
    ...s,
    leaves: s.leaves.filter((lf) => lf.id !== taken.id),
    gathered: s.gathered + 1,
    combo,
    justGathered: [...s.justGathered, { x: taken.x, y: taken.y, kind: taken.kind, combo }],
  };
}

export function isCleared(s: LeafState): boolean {
  return s.gathered >= LEAF_TARGET;
}

/** 진행도(0~1) — 채움 게이지·음악 강도·더미 크기용 */
export function progress01(s: LeafState): number {
  return Math.min(1, s.gathered / LEAF_TARGET);
}
