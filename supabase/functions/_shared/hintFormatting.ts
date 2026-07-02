// 힌트 버튼 길이 정리 — 순수 로직(테스트 가능). story-hints에서 사용.
//
// 배경: 기존 clipHint가 `t.slice(0, max)`로 **공백 포함** 글자수를 하드 컷 →
// "작은 요정이 춤췄어"(공백포함 10) → "작은 요정이 춤췄"로 어미 직전 절단 = 깨진 한글.
// 수정: 가독 길이는 **공백 제외 글자수** 기준 + 초과 시 **어절(공백) 경계에서만** 자른다(단어 중간 절단 금지).

/** 새싹은 짧은 버튼, 튼튼은 조금 여유 (공백 제외 글자수 기준) */
export const MAX_HINT_LEN = { sprout: 9, strong: 13 } as const;

/** 공백 제외 글자수 — 버튼 가독 길이의 기준 */
export function visibleLen(s: string): number {
  return s.replace(/\s/g, "").length;
}

/**
 * 힌트를 버튼 길이에 맞춘다. 절대 단어(어절) 중간을 자르지 않는다.
 * - 공백 제외 길이가 max 이하면 그대로.
 * - 초과하면 어절을 앞에서부터 누적하다 max를 넘기 직전까지만(완결 어절들).
 * - 첫 어절조차 max 초과면(드묾) 그 어절을 통째로 반환(깨짐 방지 우선).
 */
export function clipHint(s: string, isSprout: boolean, capOverride?: number): string {
  const max = capOverride ?? (isSprout ? MAX_HINT_LEN.sprout : MAX_HINT_LEN.strong);
  const t = s.trim();
  if (visibleLen(t) <= max) return t;

  const words = t.split(/\s+/).filter(Boolean);
  let acc = "";
  for (const w of words) {
    const cand = acc ? `${acc} ${w}` : w;
    if (visibleLen(cand) > max) break;
    acc = cand;
  }
  return (acc || words[0] || t).trim();
}
