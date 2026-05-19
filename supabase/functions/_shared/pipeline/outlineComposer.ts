/**
 * outlineComposer.ts
 * ─────────
 * StoryAnalysis + 5막 → outline20 변환 + 검증
 *
 * 영감:
 *   - re:feel diary_prompts.py: 감정 + 메타데이터 → 시각 구성
 *
 * 흐름:
 *   1. StoryAnalysis 받음 (Sprint 2.1 결과)
 *   2. mustInclude 5개 → 5막 페이지 분배 가이드
 *   3. visualMetaphors → 페이지별 mood 추천
 *   4. emotion → tensionLevel 계산
 *   5. outline20 검증 (LLM 출력 후처리)
 */

import type { StoryAnalysis, PageContext, Emotion } from "../pipelineTypes.ts";
import type { WriterLevel, ChatPhase } from "../types.ts";

// ─── 페이지 분포 (Sprint 1.1 CHAT_PHASE_INFO 동기) ───

export function getPageDistribution(_level: WriterLevel): Record<ChatPhase, number[]> {
  // 20 페이지 분배 (sprout/strong 동일 — 본편 글은 항상 20p)
  // outline20 페이지 분배는 5막 기반 (사용자 답변 10/15와 별개)
  return {
    A: [1, 2, 3],
    B: [4, 5, 6, 7],
    C: [8, 9, 10, 11, 12, 13],
    D: [14, 15, 16, 17],
    E: [18, 19],
    F: [20],
  };
}

// ─── mustInclude 분배 ─────────────────

/**
 * mustInclude 5개 디테일을 5막 페이지에 분배
 * Act 1: setup 페이지 (Phase A, pp.1-3)
 * Act 2: rising 페이지 (Phase B, pp.4-7)
 * Act 3: complication 페이지 (Phase C, pp.8-13)
 * Act 4: climax 페이지 (Phase D, pp.14-17)
 * Act 5: resolution + coda (Phase E+F, pp.18-20)
 */
export function distributeMustIncludes(
  mustInclude: string[],
): Array<{ act: 1 | 2 | 3 | 4 | 5; pages: number[]; detail: string }> {
  if (mustInclude.length === 0) return [];

  const distribution: Array<{ act: 1 | 2 | 3 | 4 | 5; pages: number[]; detail: string }> = [
    { act: 1, pages: [1, 2, 3], detail: mustInclude[0] || '' },
    { act: 2, pages: [4, 5, 6, 7], detail: mustInclude[1] || '' },
    { act: 3, pages: [8, 9, 10, 11, 12, 13], detail: mustInclude[2] || '' },
    { act: 4, pages: [14, 15, 16, 17], detail: mustInclude[3] || '' },
    { act: 5, pages: [18, 19, 20], detail: mustInclude[4] || '' },
  ];

  return distribution.filter(d => d.detail.length > 0);
}

// ─── emotion → tensionLevel ─────────

/**
 * 감정 → tension level (1-10) 매핑
 * 4-quadrant 분류 활용
 */
export function emotionToTension(
  emotion: Emotion,
  arousal: 'high' | 'low',
  phase: ChatPhase,
): number {
  const baseTension: Record<ChatPhase, number> = {
    A: 2,
    B: 4,
    C: 6,
    D: 9,
    E: 4,
    F: 2,
  };

  const emotionWeight: Record<Emotion, number> = {
    calm: -2,
    happy: 0,
    curious: 0,
    thoughtful: -1,
    hopeful: 1,
    excited: 2,
    surprised: 2,
    determined: 3,
    fearful: 3,
    sad: 1,
    angry: 3,
    relieved: -2,
  };

  let tension = baseTension[phase] + emotionWeight[emotion];

  if (arousal === 'high') tension += 1;
  else tension -= 1;

  return Math.max(1, Math.min(10, tension));
}

// ─── visualMood 매핑 ────────────────

/**
 * Phase + tensionLevel → visualMood
 */
export function getVisualMood(
  phase: ChatPhase,
  tensionLevel: number,
): 'setup' | 'rising' | 'climax' | 'resolution' {
  if (phase === 'A') return 'setup';
  if (phase === 'F' || phase === 'E') return 'resolution';
  if (phase === 'D' || tensionLevel >= 8) return 'climax';
  return 'rising';
}

// ─── visualMetaphor → 페이지 매핑 ────

/**
 * visualMetaphors 배열을 페이지에 분배
 * 페이지 수 / metaphor 수로 균등 분배
 */
export function distributeVisualMetaphors(
  metaphors: string[],
): Map<number, string[]> {
  const map = new Map<number, string[]>();
  if (metaphors.length === 0) return map;

  const totalPages = 20;
  const interval = Math.max(1, Math.floor(totalPages / metaphors.length));

  metaphors.forEach((metaphor, idx) => {
    const pageNumber = 1 + idx * interval;
    if (pageNumber <= totalPages) {
      const existing = map.get(pageNumber) || [];
      map.set(pageNumber, [...existing, metaphor]);
    }
  });

  return map;
}

// ─── outline20 검증 ─────────────────

/**
 * LLM이 생성한 outline20이 5막 구조와 mustInclude를 충족하는지 검증
 */
export function validateOutline20(
  outline20: Array<{ page: number; phase: ChatPhase; beat: string; emotion?: string }>,
  analysis: StoryAnalysis,
): {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  mustIncludeCoverage: number;
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (outline20.length !== 20) {
    errors.push(`Expected 20 pages, got ${outline20.length}`);
  }

  const phaseDistribution = getPageDistribution('strong');
  for (const [phase, pages] of Object.entries(phaseDistribution)) {
    const pagesInPhase = outline20.filter(p => p.phase === phase);
    if (pagesInPhase.length !== pages.length) {
      warnings.push(`Phase ${phase}: expected ${pages.length} pages, got ${pagesInPhase.length}`);
    }
  }

  let coveredCount = 0;
  for (const detail of analysis.mustInclude) {
    const detailLower = detail.toLowerCase();
    const found = outline20.some(p => p.beat.toLowerCase().includes(detailLower));
    if (found) coveredCount++;
    else warnings.push(`mustInclude not covered: "${detail}"`);
  }

  const mustIncludeCoverage = analysis.mustInclude.length > 0
    ? coveredCount / analysis.mustInclude.length
    : 1;

  if (mustIncludeCoverage < 0.6) {
    errors.push(`mustInclude coverage too low: ${(mustIncludeCoverage * 100).toFixed(0)}%`);
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    mustIncludeCoverage,
  };
}

// ─── outline20 enrichment ───────────

/**
 * LLM 생성 outline20에 PageContext의 풍부한 필드 추가
 * (tensionLevel, visualMood, visualMetaphor 자동 계산)
 */
export function enrichOutline20(
  outline20: Array<{
    page: number;
    phase: ChatPhase;
    beat: string;
    emotion?: string;
    storyAct?: number;
    tensionLevel?: number;
    visualMood?: string;
    nextPageHook?: boolean;
  }>,
  analysis: StoryAnalysis,
): Array<PageContext> {
  const presentCharacters = analysis.protagonists;

  return outline20.map(page => {
    const emotion = (page.emotion || 'curious') as Emotion;
    const tensionLevel = page.tensionLevel ?? emotionToTension(
      emotion,
      analysis.primaryArousal,
      page.phase,
    );
    const visualMood = (page.visualMood || getVisualMood(page.phase, tensionLevel)) as PageContext['visualMood'];

    let storyAct: 1 | 2 | 3 | 4 | 5 = 1;
    if (page.phase === 'A') storyAct = 1;
    else if (page.phase === 'B') storyAct = 2;
    else if (page.phase === 'C') storyAct = 3;
    else if (page.phase === 'D') storyAct = 4;
    else storyAct = 5;

    return {
      pageNumber: page.page,
      phase: page.phase,
      storyAct,
      tensionLevel,
      visualMood,
      beat: page.beat,
      emotion,
      nextPageHook: page.nextPageHook ?? (page.page % 2 === 0),
      presentCharacters,
      sideCharacterIds: [],
    };
  });
}
