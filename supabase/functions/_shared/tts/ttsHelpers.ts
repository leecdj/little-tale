import type { Persona } from "./personas.ts";

/** 캐시 경로 — story-tts/{storyId}/{page|preview}-{persona}.mp3 */
export function ttsCacheKey(
  storyId: string,
  pageNumber: number | "preview",
  persona: Persona,
): string {
  const seg = pageNumber === "preview" ? "preview" : String(pageNumber);
  return `${storyId}/${seg}-${persona}.mp3`;
}

/** TTS 입력 정제 — 마크다운 강조·잉여공백 제거(본문·문장부호·의성어 가운뎃점 보존) */
export function normalizeTextForTts(text: string): string {
  return text
    .replace(/[*_`#>]/g, "")          // 마크다운 기호
    .replace(/[ \t]+/g, " ")           // 중복 공백
    .replace(/\s+([,.!?])/g, "$1")     // 부호 앞 공백
    .trim();
}
