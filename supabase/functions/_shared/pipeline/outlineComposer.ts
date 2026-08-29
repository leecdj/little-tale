/**
 * outlineComposer.ts
 * ─────────
 * 쪽별 5막 분포의 단일 소스 (접기표로 파생, CHAT_PHASE_INFO 동기).
 * [10장 전환 Phase 2] 15장·10장 **두 벌**을 장수로 고른다 — 상수가 15인 동안 10장 벌은 안 읽힌다.
 *
 * [2026-07-30 감사 F1] Sprint 2.2의 enrichOutline20/validateOutline20 및 분배 헬퍼
 * (distributeMustIncludes·emotionToTension·getVisualMood·distributeVisualMetaphors)는
 * 소비부 0건(프런트·타 함수·테스트 전부)으로 삭제됨. "mustInclude 60% 미만 fail"은
 * 아무것도 막지 않는 프록시였다. 실게이트는 beatEnricher.checkEnrichSanity(임계 0.6)가 담당.
 */

import type { WriterLevel, ChatPhase } from "../types.ts";
import { PAGE_15_FROM_20 } from "../pageMap15.ts";
import { PAGE_10_FROM_20, PAGE_COUNT_10 } from "../pageMap10.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";

// ─── 페이지 분포 (Sprint 1.1 CHAT_PHASE_INFO 동기) ───

// [감사 P0 2026-08-06] 15장 전환에서 이 표만 20장으로 남아, 새 쪽 번호에 옛 구간을 그대로
// 대입했다 — 절정(새 p11=옛 p16)이 C막으로, 작별(새 p15=옛 p20)이 D막으로 태깅돼 LLM 폴백
// 프롬프트가 모순 지시를 받았다. 콘텐츠 리매핑과 **같은 접기**(pageMap15)로 파생한다.
const LEGACY_PHASE_SPAN: ReadonlyArray<[ChatPhase, number, number]> = [
  ["A", 1, 3], ["B", 4, 7], ["C", 8, 13], ["D", 14, 17], ["E", 18, 19], ["F", 20, 20],
];

/** 장수별 접기표 — 두 벌 병존(ADR-0047 Phase 2). 상수가 15인 동안 10장 벌은 안 읽힌다. */
const FOLD_FROM_20: Record<number, readonly number[]> = {
  15: PAGE_15_FROM_20,
  [PAGE_COUNT_10]: PAGE_10_FROM_20,
};

/**
 * **접기가 못 고치는 자리 — 병합된 마지막 쪽.**
 *
 * 10장에서 옛 12(축하)·13(회수)·14(되짚기)·15(작별)가 새 p10 «보상+마무리» 하나로 접혔다.
 * 그런데 접기표는 그 쪽의 출처로 «축하»(옛 20장 17 = D막)를 가리키므로, 기계적으로 접으면
 * **p10이 D(절정 대역)로 태깅되고 Act 5(해결·마무리)가 통째로 사라진다** — 배치 ③에서 고친
 * `visualMood` 사고(«resolution이 한 번도 안 나왔다»)와 정확히 같은 모양이다.
 * 마지막 쪽은 **F(마무리)** 로 손으로 못 박는다. 나머지 9쪽은 접기가 그대로 맞다(실측).
 */
const MERGED_TAIL_PHASE: Record<number, Record<number, ChatPhase>> = {
  [PAGE_COUNT_10]: { [PAGE_COUNT_10]: "F" },
};

export function getPageDistribution(
  _level: WriterLevel,
  count: number = STORYBOOK_PAGE_COUNT,
): Record<ChatPhase, number[]> {
  // 15장 분배 (sprout/strong 동일) — 결과: A 1-3 · B 4-6 · C 7-10 · D 11-12 · E 13-14 · F 15
  // 10장 분배 — 결과: A 1-2 · B 3-4 · C 5-8 · D 9 · E 없음 · F 10
  //   (E는 비지만 `ACT_BY_PHASE`가 E·F를 둘 다 Act 5로 보내므로 5막은 전부 살아 있다.)
  // 🔴 여기서 «?? PAGE_15_FROM_20»으로 조용히 떨어뜨리면 안 된다 — 등록 안 된 장수가
  //    15장 분포를 받아 **틀린 채로 통과**한다. 형제 함수 `assignPageRoles`가 앵커표에 없는
  //    장수를 throw로 세우는 것과 같은 규율이다(ADR-0047 Phase 1이 봉인한 무음 패턴).
  const fold = FOLD_FROM_20[count];
  if (!fold) {
    throw new Error(
      `getPageDistribution: ${count}장 접기표가 FOLD_FROM_20에 없다 — 장수를 바꿨으면 ` +
      `접기표와 «병합된 마지막 쪽» 처리를 함께 등록하라(ADR-0047).`,
    );
  }
  const override = MERGED_TAIL_PHASE[count] ?? {};
  const dist: Record<ChatPhase, number[]> = { A: [], B: [], C: [], D: [], E: [], F: [] };
  fold.forEach((legacy, i) => {
    const page = i + 1;
    const phase = override[page]
      ?? LEGACY_PHASE_SPAN.find(([, a, b]) => legacy >= a && legacy <= b)?.[0]
      ?? "F";
    dist[phase].push(page);
  });
  return dist;
}
