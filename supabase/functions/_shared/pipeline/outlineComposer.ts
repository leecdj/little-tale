/**
 * outlineComposer.ts
 * ─────────
 * 15페이지 5막 분포의 단일 소스 (pageMap15 접기로 파생, CHAT_PHASE_INFO 동기).
 *
 * [2026-07-30 감사 F1] Sprint 2.2의 enrichOutline20/validateOutline20 및 분배 헬퍼
 * (distributeMustIncludes·emotionToTension·getVisualMood·distributeVisualMetaphors)는
 * 소비부 0건(프런트·타 함수·테스트 전부)으로 삭제됨. "mustInclude 60% 미만 fail"은
 * 아무것도 막지 않는 프록시였다. 실게이트는 beatEnricher.checkEnrichSanity(임계 0.6)가 담당.
 */

import type { WriterLevel, ChatPhase } from "../types.ts";
import { PAGE_15_FROM_20 } from "../pageMap15.ts";

// ─── 페이지 분포 (Sprint 1.1 CHAT_PHASE_INFO 동기) ───

// [감사 P0 2026-08-06] 15장 전환에서 이 표만 20장으로 남아, 새 쪽 번호에 옛 구간을 그대로
// 대입했다 — 절정(새 p11=옛 p16)이 C막으로, 작별(새 p15=옛 p20)이 D막으로 태깅돼 LLM 폴백
// 프롬프트가 모순 지시를 받았다. 콘텐츠 리매핑과 **같은 접기**(pageMap15)로 파생한다.
const LEGACY_PHASE_SPAN: ReadonlyArray<[ChatPhase, number, number]> = [
  ["A", 1, 3], ["B", 4, 7], ["C", 8, 13], ["D", 14, 17], ["E", 18, 19], ["F", 20, 20],
];

export function getPageDistribution(_level: WriterLevel): Record<ChatPhase, number[]> {
  // 15장 분배 (sprout/strong 동일) — 결과: A 1-3 · B 4-6 · C 7-10 · D 11-12 · E 13-14 · F 15
  const dist: Record<ChatPhase, number[]> = { A: [], B: [], C: [], D: [], E: [], F: [] };
  PAGE_15_FROM_20.forEach((legacy, i) => {
    const phase = LEGACY_PHASE_SPAN.find(([, a, b]) => legacy >= a && legacy <= b)?.[0] ?? "F";
    dist[phase].push(i + 1);
  });
  return dist;
}
