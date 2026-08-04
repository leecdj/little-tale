/**
 * koreanJosa.ts — 받침 검사 기반 조사 결정론 유틸 (템플릿 렌더 전용).
 * spec: docs/superpowers/specs/2026-07-06-companion-scene-script-redesign-design.md § ③
 */
export type JosaPair =
  | "이/가" | "을/를" | "은/는" | "과/와" | "이랑/랑" | "으로/로" | "아/야"
  | "이네/네" | "이야/야"
  | "이도/도" // 인명 전용 보조사 — 받침 이름은 접미 '이' 포함("주은이도"/"하나도")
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

/** ㄷ·ㅅ·ㅂ 불규칙 어간 — 모음 어미(-으니까·-을까) 앞에서 어간이 바뀐다("걷"→"걸으").
 *  일반 규칙만으로는 "걷으니까·걷을까" 비문이 난다. 동형이의 규칙동사(이불을 걷다 등)와
 *  구분할 수 없으므로, 팔레트 value에 실제 쓰이는 동사만 등재한다(전수 감사 2026-07-23). */
const IRREGULAR_VOWEL_STEM: Record<string, string> = {
  걷: "걸으", // ㄷ불규칙: 걸으니까·걸을까
  듣: "들으",
  짓: "지으", // ㅅ불규칙
  굽: "구우", // ㅂ불규칙(쿠키 굽기)
  줍: "주우",
};

/** 어간 끝이 불규칙이면 모음 어미용 어간으로 교체해 반환, 아니면 null. */
function vowelStem(stem: string): string | null {
  const rep = IRREGULAR_VOWEL_STEM[stem[stem.length - 1]];
  return rep ? stem.slice(0, -1) + rep : null;
}

/** "-기"/"-자" 종결 행동구 → "-ㄹ까" 청유 의문("빠져나오기"→"빠져나올까"). 비해당 → null. */
export function endingToLkka(phrase: string): string | null {
  const t = phrase.trim();
  if (!/[기자]$/.test(t) || t.length < 2) return null;
  const stem = vowelStem(t.slice(0, -1)) ?? t.slice(0, -1);
  const last = stem.charCodeAt(stem.length - 1);
  if (last < 0xac00 || last > 0xd7a3) return null;
  const fc = (last - 0xac00) % 28;
  if (fc === 0) return stem.slice(0, -1) + String.fromCharCode(last + 8) + "까"; // +ㄹ받침(8) — 가기→갈까·걷기→걸을까
  if (fc === 8) return stem + "까";
  return stem + "을까";
}

/** "-기" 종결 행동구 → "-니까" 인과절("함께 가기"→"가니까"·"손 흔들기"→"흔드니까"·"꽉 잡기"→"잡으니까"). 비해당 → null. */
export function kiToNikka(phrase: string): string | null {
  const t = phrase.trim();
  if (!/기$/.test(t) || t.length < 2) return null;
  const raw = t.slice(0, -1);
  const irr = vowelStem(raw);
  if (irr) return irr + "니까"; // 걷기→걸으니까
  const last = raw.charCodeAt(raw.length - 1);
  if (last < 0xac00 || last > 0xd7a3) return raw + "니까";
  const jong = (last - 0xac00) % 28;
  if (jong === 0) return raw + "니까"; // 가기→가니까
  if (jong === 8) return raw.slice(0, -1) + String.fromCharCode(last - 8) + "니까"; // ㄹ탈락: 흔들기→흔드니까
  return raw + "으니까"; // 잡기→잡으니까
}
