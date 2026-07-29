/**
 * outlineComposer.ts
 * ─────────
 * 20페이지 5막 분포의 단일 소스 (CHAT_PHASE_INFO 동기).
 *
 * [2026-07-30 감사 F1] Sprint 2.2의 enrichOutline20/validateOutline20 및 분배 헬퍼
 * (distributeMustIncludes·emotionToTension·getVisualMood·distributeVisualMetaphors)는
 * 소비부 0건(프런트·타 함수·테스트 전부)으로 삭제됨. "mustInclude 60% 미만 fail"은
 * 아무것도 막지 않는 프록시였다. 실게이트는 beatEnricher.checkEnrichSanity(임계 0.6)가 담당.
 */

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
