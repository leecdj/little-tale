/**
 * [게임화 1단계] 글리프 컨페티 — 기본 사각 조각 대신 별·하트·이야기조각이 터진다 (lane 판정 2026-07-12)
 * shapeFromPath는 Path2D 의존 — 미지원(구형 브라우저/테스트 환경) try/catch → undefined = 기본 shape 폴백.
 * 모듈 레벨 1회 캐시 (호출마다 Path2D 생성 방지).
 */
import confetti from "canvas-confetti";
import { GLYPH_PATHS } from "./gameGlyphs";

let cached: confetti.Shape[] | null | undefined;

export function glyphConfettiShapes(): confetti.Shape[] | undefined {
  if (cached !== undefined) return cached ?? undefined;
  try {
    cached = Object.values(GLYPH_PATHS).map((path) => confetti.shapeFromPath({ path }));
  } catch {
    cached = null; // 미지원 → 기본 shape
  }
  return cached ?? undefined;
}
