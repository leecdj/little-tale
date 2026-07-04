/**
 * hintSanitizer.ts — pure helpers (no Deno/runtime imports).
 * Strips the protagonist's name from hints (immersion) and guarantees
 * the two returned hints are distinct and non-empty.
 */

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const JOSA = "이가|가|이는|는|은|이|를|을|에게|한테|와|과|이랑|랑|도|만|의";

export function stripCharacterName(hint: string, name?: string): string {
  const n = (name ?? "").trim();
  if (!n) return hint;
  // 이름+선택 조사 뒤에 한글 음절이 오지 않을 때만 제거(단어 내부 이름 미제거).
  // 예: "꿈꾸는 별이야"의 "별이"는 뒤가 "야"(한글)라 미제거 → "꿈꾸는 야" 방지.
  const pattern = new RegExp(`${escapeRegExp(n)}(${JOSA})?(?![가-힣])`, "g");
  return hint.replace(pattern, "").replace(/\s{2,}/g, " ").trim();
}

const DISTINCT_FALLBACKS = ["다른 길로 가볼래", "잠깐 멈춰서 살펴봐"];

export function sanitizeHints(hints: string[], name?: string): string[] {
  const stripped = hints.map((h) => stripCharacterName(h, name));
  const result: string[] = [];
  for (let i = 0; i < 2; i++) {
    let h = (stripped[i] ?? "").trim();
    if (!h || result.includes(h)) {
      // pick the first fallback not already used
      h = DISTINCT_FALLBACKS.find((f) => !result.includes(f)) ?? DISTINCT_FALLBACKS[i % 2];
    }
    result.push(h);
  }
  return result;
}
