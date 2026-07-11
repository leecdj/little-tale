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

/** 캐시용 결정론 해시(FNV-1a 32bit → 8자 16진). 충돌 허용 수준(캐시 키 용도). */
export function hashTextForCache(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** 질문 음성 캐시 경로 — story-tts/q2/{textHash}.mp3.
 * 글로벌(스토리 무관): Sprout 저작 결정론 텍스트는 유저 간 동일 → 교차 유저 캐시 공유.
 * q2 = Typecast child 음성 버전 (구 q-{hash} = Google 음성과 분리 — 혼입 방지). */
export function questionCacheKey(textHash: string): string {
  return `q2/${textHash}.mp3`;
}
