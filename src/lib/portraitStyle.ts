import { MAX_STYLES } from "./characterCarousel.ts";

/** 0..MAX_STYLES-1 랜덤 스타일 인덱스. rand=0..1 주입(테스트용). */
export function pickRandomStyleIdx(rand: number): number {
  const n = Math.floor(rand * MAX_STYLES);
  return Math.max(0, Math.min(MAX_STYLES - 1, n));
}
