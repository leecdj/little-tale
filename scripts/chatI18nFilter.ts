/**
 * chatI18nFilter.ts — 저작 JSON의 한 줄을 **구울 것인가** 판정한다.
 *
 * 생성기 본문에 있던 로직을 순수 함수로 뽑았다. 이유: 이 판정이 조용히 틀리면
 * **«확신에 찬 오역»**(옛 영어가 새 한국어에 재부착)이 나가는데, 스크립트 안에만 있으면
 * 회귀를 못 잡는다(reviewer 2026-08-31).
 */

/** 저작 한 줄. 구형(문자열)도 받는다. */
export type AuthoredEntry = { ko?: string; en?: string; [lang: string]: unknown } | string;

export type FilterVerdict =
  | { kind: "alive"; text: string }
  /** 번역이 비어 있다 — 아직 안 옮김. 한국어로 폴백한다(정상). */
  | { kind: "empty" }
  /** 팔레트에 없는 키 — 저작이 죽어 있다. */
  | { kind: "orphan" }
  /** 저작이 본 한국어와 지금 한국어가 다르다 — 버린다(다시 옮겨야 한다). */
  | { kind: "stale"; was: string; now: string };

/**
 * @param live 지금 팔레트의 «키 → 한국어 원문»
 */
export function classifyEntry(
  key: string,
  raw: AuthoredEntry,
  lang: string,
  live: Map<string, string>,
): FilterVerdict {
  const entry = typeof raw === "string" ? { en: raw } : raw;
  const picked = typeof entry[lang] === "string" ? (entry[lang] as string) : entry.en;
  if (typeof picked !== "string" || !picked.trim()) return { kind: "empty" };

  const now = live.get(key);
  if (now === undefined) return { kind: "orphan" };
  // `ko`를 안 적은 구형 저작은 대조하지 않는다(막을 방법이 없다 — 새 저작은 항상 적는다).
  if (typeof entry.ko === "string" && entry.ko !== now) return { kind: "stale", was: entry.ko, now };
  return { kind: "alive", text: picked.trim() };
}
