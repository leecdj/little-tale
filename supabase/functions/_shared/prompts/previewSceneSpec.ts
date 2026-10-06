/**
 * previewSceneSpec.ts — 채팅 티저 미리보기 전용 SceneSpec 게이트.
 * spec: docs/superpowers/specs/2026-07-22-preview-teaser-timing-and-scenespec-design.md §2
 *
 * 본편의 SceneSpec은 결정론 저작(buildSceneSpecForPage)이지만 티저는 LLM(gpt-4o)이
 * 산출한다 — 그래서 wire-boundary 검증(isValidSceneSpec) 위에 티저 전용 불변식을 한 겹 더 얹는다.
 *
 * **hero 단독 cast만 통과하는 이유**: Q1~Q4 시점엔 조연이 미확정이고 참조초상도 미첨부다.
 * cast에 비-hero가 실리면 buildSceneBlock이 참조 순번 없는 "side character" 줄을 방출하고,
 * 모델은 그 외형을 지어낸다(동료 종 오류 재발 경로 — 첨부 없는 인물은 근거가 없다).
 * 부분 수리(비-hero 멤버만 삭제)는 action이 그 인물을 서술할 수 있어 장면과 어긋난다 —
 * all-or-nothing 기각이 안전하다(기각 시 호출측이 산문 sceneDescription 폴백 = 현행 동일).
 *
 * version은 LLM의 주장이 아니라 우리 wire 포맷 마커이므로 여기서 강제 스탬프한다.
 * 길이 클램프는 두지 않는다 — 산출 함수(generate-preview-pages)의 max_completion_tokens가
 * 전체 출력을 이미 유계로 만든다.
 */
import { isValidSceneSpec, type SceneSpec } from "./companionSceneSpec.ts";

export function normalizePreviewSceneSpec(input: unknown): SceneSpec | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const candidate = { ...(input as Record<string, unknown>), version: 1 };
  if (!isValidSceneSpec(candidate)) return null;
  const spec = candidate as unknown as SceneSpec;
  if (spec.cast.length !== 1 || spec.cast[0].ref !== "hero") return null;
  return spec;
}
