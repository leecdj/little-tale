/**
 * koreanJosa.ts — 받침 검사 기반 조사 결정론 유틸 (템플릿 렌더 전용).
 * spec: docs/superpowers/specs/2026-07-06-companion-scene-script-redesign-design.md § ③
 */
export type JosaPair =
  | "이/가" | "을/를" | "은/는" | "과/와" | "이랑/랑" | "으로/로" | "아/야"
  | "이네/네" | "이야/야"
  | "이가/가" // 인명 전용 주격 — 받침 이름은 접미 '이' 포함("민준이가"/"하나가")
  | "이는/는"; // 인명 전용 주제격 — 동일 접미 규칙("민준이는"/"하나는")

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

// ── [완전저작 spec 2026-07-07 §③] 어미 변환 — 저작 qFrag/result 폴백 렌더 전용 ──

/** "-기"/"-자" 종결 행동구 → "-ㄹ까" 청유 의문("빠져나오기"→"빠져나올까"). 비해당 → null. */
export function endingToLkka(phrase: string): string | null {
  const t = phrase.trim();
  if (!/[기자]$/.test(t) || t.length < 2) return null;
  const stem = t.slice(0, -1);
  const last = stem.charCodeAt(stem.length - 1);
  if (last < 0xac00 || last > 0xd7a3) return null;
  const fc = (last - 0xac00) % 28;
  if (fc === 0) return stem.slice(0, -1) + String.fromCharCode(last + 8) + "까"; // +ㄹ받침(8)
  if (fc === 8) return stem + "까";
  return stem + "을까";
}

/** "-기" 종결 행동구 → "-니까" 인과절("함께 가기"→"함께 가니까"). 비해당 → null. */
export function kiToNikka(phrase: string): string | null {
  const t = phrase.trim();
  if (!/기$/.test(t) || t.length < 2) return null;
  return t.slice(0, -1) + "니까";
}
