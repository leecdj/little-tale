/**
 * companionGameState.ts — companion 파생 상태 + mustInclude 주입.
 * spec: docs/superpowers/specs/2026-07-05-companion-choice-pixar-design.md § ③ D6 D10
 * 소비처: legacy resume 폴백(deriveGameState — Task 13 KEPT) · chat-summary-titles mustInclude 주입(Task 7) · deriveGameStateV2.
 *
 * 설계 원칙:
 *   D6 — goal/helper는 src='goal'/'helper' 비트의 q번호로 resolve (배열 위치 하드코딩 X).
 *   D10 — mustInclude = [background, goal, helper, item1, item2], 각 ≥2자 stem 보장, 중복 없음.
 */

import { BEATS_SPROUT } from "./companionBeats.ts";
import {
  paletteFor,
  challengeSetForBeat,
  GOAL_HINT,
  optionById,
  goalIndexFromId,
  challengeSetV2For,
  episodeFor,
  paletteV2For,
} from "./companionPalette.ts";
import type { AuthoredOption, AuthoredSolution } from "./companionPalette.ts";

// ── 타입 ─────────────────────────────────────────────────────────────────────

/** companion 대화 진행 중 파생되는 게임 상태. 저장 X — 순수 파생. */
export type GameState = {
  /** 이 테마의 첫 배경 (결정론). */
  background: string;
  /** Q goal-beat 답변 (아이가 선택한 quest). 해당 비트 미답변 시 undefined. */
  goal?: string;
  /** Q helper-beat 답변 (조력자). 해당 비트 미답변 시 undefined. */
  helper?: string;
  /** challenge 비트 중 이미 답변된 것들의 0-based 배열 인덱스. */
  facedChallenges: number[];
  /** 가장 최근 답변 텍스트. 답변이 없으면 undefined. */
  lastChoice?: string;
};

// ── 내부 헬퍼 ────────────────────────────────────────────────────────────────

/**
 * goalAnswer 텍스트를 GOAL_HINT[theme] 목록에서 매칭해 인덱스를 반환한다.
 * 매칭 실패(goal 미선택 / 자유입력) 시 0 반환 (challengeSet 시드 안전 폴백).
 */
function resolveGoalIndex(goalAnswer: string | undefined, theme: string): number {
  if (!goalAnswer) return 0;
  const hint = (GOAL_HINT as Record<string, string>)[theme] ?? GOAL_HINT.adventure;
  const parts = hint.split("·").map((s) => s.trim());
  const idx = parts.findIndex((p) => p === goalAnswer.trim());
  return idx >= 0 ? idx : 0;
}

// ── 공개 API ──────────────────────────────────────────────────────────────────

/**
 * previousAnswers(Q1..QN 순 배열)와 theme에서 GameState를 순수 파생한다.
 *
 * - 비트 q번호를 BEATS_SPROUT에서 조회해 goal·helper·challenge를 식별(D6).
 * - previousAnswers[N-1] = Q-N의 답 (0-based index).
 * - 부분 답변(진행 중) 안전 — 비트 q가 아직 없으면 undefined.
 */
export function deriveGameState(
  previousAnswers: Array<{ question: string; answer: string }>,
  theme: string,
  /** [변주시드] 0-3 — 새 세션의 시작 배경 로테이션 (재플레이 변주). 미전달 = 0 (기존 동작). */
  variationSeed = 0,
): GameState {
  const palette = paletteFor(theme);
  // 시작 배경: ① Q1 질문 텍스트에서 역파생(대화가 진실의 원천 — resume에서 시드가 소실돼도
  //   배경이 중간에 바뀌지 않음) ② 없으면 시드 로테이션.
  const q1Question = String(previousAnswers[0]?.question ?? "");
  const detected = palette.backgrounds.find((b) => q1Question.includes(b));
  const n = palette.backgrounds.length;
  const seedIdx = ((Math.trunc(variationSeed) % n) + n) % n;
  const background = detected ?? palette.backgrounds[seedIdx];

  let goal: string | undefined;
  let helper: string | undefined;
  const facedChallenges: number[] = [];
  const lastChoice =
    previousAnswers.length > 0
      ? previousAnswers[previousAnswers.length - 1].answer
      : undefined;

  for (let i = 0; i < previousAnswers.length; i++) {
    const qNum = i + 1; // 1-based
    const beat = BEATS_SPROUT[i]; // BEATS_SPROUT[q-1]
    if (!beat) continue; // q > 10: 스케줄 범위 밖 — 무시

    const answer = previousAnswers[i].answer;

    if (beat.src === "goal") {
      goal = answer;
    } else if (beat.src === "helper") {
      helper = answer;
    } else if (beat.src === "challenge") {
      facedChallenges.push(i); // 0-based 배열 인덱스
    }

    void qNum; // 명시적 사용 (lint silence)
  }

  return { background, goal, helper, facedChallenges, lastChoice };
}

// ── D10 내부 헬퍼 ─────────────────────────────────────────────────────────────

/**
 * beatEnricher.ts와 동일한 coreStems 로직.
 * 공백 분리 → 조사 제거 → 길이 ≥2 토큰만 반환.
 */
function coreStems(phrase: string): string[] {
  return String(phrase ?? "")
    .split(/\s+/)
    .map((t) =>
      t.replace(/(이야|야|를|을|과|와|가|이|은|는|에게|에|도|해줘|줘)+$/u, ""),
    )
    .filter((t) => t.length >= 2);
}

/**
 * D10 — chat-summary-titles에 주입할 mustInclude 명사 목록을 반환한다.
 *
 * 반환 형식: [background, goal, helper, 위기1 앵커, 위기2 앵커] (최대 5개)
 * - 위기 앵커 = 아이가 준비된 해결책(소품)을 골랐으면 팔레트 item,
 *   **대안(②)을 골랐으면 아이의 대안 텍스트 자체** — 대화에 등장하지 않은 소품이
 *   책에 강제 주입되는 어긋남 방지 ("내가 답한 것이 책이 된다").
 *   대안에 ≥2자 stem이 없으면 item 폴백 (D10 계약 유지).
 * - 각 항목은 coreStems ≥2자 토큰 ≥1개 확보 (D10 계약 — 호출자 신뢰 X, 함수 내부 강제).
 * - 중복 제거 후 반환.
 * - goal/helper 미확정 시 해당 슬롯 제외 (부분 게임 OK).
 */
export function deriveInjectedMustInclude(
  previousAnswers: Array<{ question: string; answer: string }>,
  theme: string,
  /** [변주시드] 완주 시점엔 Q1 역파생이 배경을 결정하므로 보통 불필요 — 시그니처 일관용. */
  variationSeed = 0,
): string[] {
  const state = deriveGameState(previousAnswers, theme, variationSeed);
  const goalIndex = resolveGoalIndex(state.goal, theme);

  // 위기 비트별 앵커: solution 원문 일치 또는 item stem 재사용 → item, 그 외 대안 → 대안 텍스트.
  const challengeAnchor = (which: 0 | 1): string => {
    const set = challengeSetForBeat(theme, goalIndex, which);
    const ansIdx = state.facedChallenges[which];
    const answer =
      ansIdx !== undefined ? String(previousAnswers[ansIdx]?.answer ?? "").trim() : "";
    if (!answer) return set.item; // 위기 미도달(부분 게임) — 기존 동작 유지
    const answerStems = coreStems(answer);
    // item 재사용 판정은 원문 substring — coreStems는 '로/으로' 등 일부 조사를 안 벗겨
    // "밧줄로"가 stem "밧줄"과 불일치하는 함정이 있음 (stem 동등성만 쓰면 miss).
    const usesItem =
      answer === set.solution.trim() ||
      coreStems(set.item).some((s) => answer.includes(s));
    if (usesItem) return set.item;
    return answerStems.length >= 1 ? answer : set.item; // stem 없으면 안전 폴백
  };

  const item1 = challengeAnchor(0);
  const item2 = challengeAnchor(1);

  const candidates: string[] = [state.background];
  if (state.goal !== undefined) candidates.push(state.goal);
  if (state.helper !== undefined) candidates.push(state.helper);
  candidates.push(item1, item2);

  // D10: ≥2자 stem이 없는 후보 제거 (1자 입력 방어)
  const valid = candidates.filter((c) => c !== undefined && coreStems(c).length >= 1);

  // 중복 제거 (순서 유지)
  const seen = new Set<string>();
  const result: string[] = [];
  for (const c of valid) {
    if (!seen.has(c)) {
      seen.add(c);
      result.push(c);
    }
  }

  return result;
}

// ── [장면 대본 재설계] V2 — optionId 기반 resolve. spec 2026-07-06 § ④ ──

export type QaPair = { question: string; answer: string; optionId?: string };
export type GameStateV2 = GameState & {
  goalId?: string; helperId?: string; solutionIds: string[];
  /** [완전저작 §④] 직전 답의 optionId — 저작 result 조회용 (형식 무관, 존재하면). */
  lastOptionId?: string;
};

export function deriveGameStateV2(previousAnswers: QaPair[], theme: string, variationSeed = 0): GameStateV2 {
  // 레거시 파생을 바닥으로 깔고(배경 역파생·텍스트 매칭 폴백 포함) id가 있으면 덮어쓴다.
  const base = deriveGameState(previousAnswers, theme, variationSeed);
  let goalId: string | undefined, helperId: string | undefined;
  let goal = base.goal, helper = base.helper;
  const solutionIds: string[] = [];
  for (let i = 0; i < previousAnswers.length; i++) {
    // 크로스-테마/불량 id 무시 — 레거시 파생 결과 유지 (D10 테마 일관성).
    const id = String(previousAnswers[i]?.optionId ?? "");
    if (!id || !id.startsWith(theme + ".")) continue;
    if (/\.goal\.\d$/.test(id)) {
      goalId = id;
      goal = (optionById(id) as AuthoredOption | undefined)?.label ?? previousAnswers[i].answer;
    } else if (/\.helper\.\d$/.test(id)) {
      helperId = id;
      helper = (optionById(id) as AuthoredOption | undefined)?.label ?? previousAnswers[i].answer;
    } else if (/\.cs\d+\.s\d$/.test(id)) {
      // [동료 커플링 fix 2026-07-13] 예전엔 `s[01]`만 인식했다 — 동료별 위기세트가 s2/s3(각 동료의
      //   두 번째 방법)를 쓰므로 그 카드를 고르면 solutionId가 조용히 버려져 **아이의 Q7 선택이 책에서
      //   무시**되고(폴백=동료의 첫 방법) mustInclude 아이템도 빠졌다. 한 자리 s\d 전체를 받는다.
      if (solutionIds.length < 2) solutionIds.push(id);
    }
  }
  const lastOptionId =
    String(previousAnswers[previousAnswers.length - 1]?.optionId ?? "") || undefined;
  return { ...base, goal, helper, goalId, helperId, solutionIds, lastOptionId };
}

/** V2 mustInclude — 팔레트 ID 직조회(휴리스틱 제거). optionId 없는 레거시는 기존 함수로 위임. */
export function deriveInjectedMustIncludeV2(previousAnswers: QaPair[], theme: string, variationSeed = 0): string[] {
  const hasIds = previousAnswers.some((a) => a?.optionId);
  if (!hasIds) return deriveInjectedMustInclude(previousAnswers, theme, variationSeed);
  const s = deriveGameStateV2(previousAnswers, theme, variationSeed);
  const items = s.solutionIds
    .map((id) => (optionById(id) as AuthoredSolution | undefined)?.item)
    .filter((x): x is string => Boolean(x));
  // [골든템플릿 v2] 새 템플릿(obstaclePlay 존재)은 위기 1개 — solutionIds 아이템만, 2개 보충 안 함.
  const seedV2 = paletteV2For(theme).backgrounds.indexOf(s.background);
  if (episodeFor(theme, seedV2 >= 0 ? seedV2 : 0)?.obstaclePlay) {
    const cands = [s.background, s.goal, s.helper, ...items].filter((x): x is string => Boolean(x));
    const seenV2 = new Set<string>();
    return cands.filter((c) => (seenV2.has(c) ? false : (seenV2.add(c), true)));
  }
  // 위기 미도달분은 결정론 페어링으로 보충(부분 게임 OK — 기존 동작 계승)
  // goal 인덱스: id 우선, 없으면 레거시 텍스트 매칭(resolveGoalIndex)으로 — 자유입력 goal 세션의 위기 페어링 정합.
  const gi = s.goalId ? goalIndexFromId(s.goalId) ?? 0 : resolveGoalIndex(s.goal, theme);
  // 앵커 보충: 이미 확보한 item과 중복되지 않는 후보를 결정론 순서로 채워 항상 서로 다른 위기 앵커 2개 확보.
  const candidatePool = [
    challengeSetV2For(theme, gi, 0).solutions[0].item,
    challengeSetV2For(theme, gi, 1).solutions[0].item,
    challengeSetV2For(theme, gi, 0).solutions[1].item,
    challengeSetV2For(theme, gi, 1).solutions[1].item,
  ];
  for (const c of candidatePool) {
    if (items.length >= 2) break;
    if (!items.includes(c)) items.push(c);
  }
  const candidates = [s.background, s.goal, s.helper, ...items].filter((x): x is string => Boolean(x));
  const seen = new Set<string>();
  return candidates.filter((c) => (seen.has(c) ? false : (seen.add(c), true)));
}
