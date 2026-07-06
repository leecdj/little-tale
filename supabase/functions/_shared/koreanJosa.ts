/**
 * koreanJosa.ts — 받침 검사 기반 조사 결정론 유틸 (템플릿 렌더 전용).
 * spec: docs/superpowers/specs/2026-07-06-companion-scene-script-redesign-design.md § ③
 */
export type JosaPair = "이/가" | "을/를" | "은/는" | "과/와" | "이랑/랑" | "으로/로" | "아/야";

/** 마지막 글자가 완성형 한글인지. */
export function endsWithHangul(word: string): boolean {
  if (!word) return false;
  const c = word.charCodeAt(word.length - 1);
  return c >= 0xac00 && c <= 0xd7a3;
}

/** 받침 코드(0=없음, 8=ㄹ). 한글 아니면 -1. */
function finalConsonant(word: string): number {
  if (!endsWithHangul(word)) return -1;
  return (word.charCodeAt(word.length - 1) - 0xac00) % 28;
}

/** word에 알맞은 조사를 붙여 반환. 비한글 종결은 앞쪽(받침형) 조사로 폴백. */
export function josa(word: string, pair: JosaPair): string {
  const [withBatchim, without] = pair.split("/");
  const fc = finalConsonant(word);
  if (pair === "으로/로") {
    // ㄹ받침(8)·무받침(0) → '로', 그 외 받침 → '으로'
    return word + (fc === 0 || fc === 8 ? "로" : "으로");
  }
  return word + (fc === 0 ? without : withBatchim);
}
