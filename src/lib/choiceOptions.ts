/**
 * choiceOptions.ts — 선택지 정규화 순수 헬퍼 (Task 8 D2)
 *
 * 백엔드 응답에서 오는 hints를 {display, value}[] 형태로 정규화한다.
 * - 레거시 string[]  : display === value (story-hints/OFF 경로)
 * - D1 {display,value}[]: passthrough (companion-native 경로)
 * - 불량/부족 항목  : isBadChoiceValue 필터 → 2개 미달이면 DEFAULT_CHOICE_OPTIONS 폴백
 */

/** [장면 대본] id: 팔레트 optionId(예: "adventure.goal.0") — 있으면 답 저장 시 previousAnswers로 round-trip. */
export type ChoiceOption = { display: string; value: string; id?: string };

/** story-hints(OFF/Strong) 폴백 + companion 초기 폴백 */
export const DEFAULT_CHOICE_OPTIONS: [ChoiceOption, ChoiceOption] = [
  { display: "앞으로 가볼래!", value: "앞으로 가볼래!" },
  { display: "여기서 잠깐 볼래!", value: "여기서 잠깐 볼래!" },
];

/**
 * 불량 value 판정 — isBadHintChoiceString과 동일 기준.
 * (value/string 모두에 적용)
 */
export function isBadChoiceValue(s: string): boolean {
  const u = String(s ?? "").trim();
  if (!u) return true;
  if (/^```/.test(u)) return true;
  if (/^\s*json\s*$/i.test(u)) return true;
  if (/^\[/.test(u)) return true;
  return false;
}

/**
 * toChoiceOptions — 다양한 백엔드 shapes를 {display,value}[] 로 정규화.
 *
 * 지원 입력:
 *  - string[]              → { display: s, value: s }[] (레거시/story-hints, id 없음)
 *  - {display,value,id?}[] → passthrough (D1 companion-native. id 있으면 그대로 보존 — Task 12 optionId round-trip)
 *  - 그 외 (null/undefined/비배열) → DEFAULT_CHOICE_OPTIONS 폴백
 *
 * 보장:
 *  - 결과는 항상 정확히 2개 (유효 항목 < 2 → DEFAULT 폴백)
 *  - value에 isBadChoiceValue 필터 적용
 *  - 유효 항목 >= 3 → 첫 2개만 반환
 */
export function toChoiceOptions(hints: unknown): [ChoiceOption, ChoiceOption] {
  if (!Array.isArray(hints) || hints.length === 0) {
    return [...DEFAULT_CHOICE_OPTIONS];
  }

  const normalized: ChoiceOption[] = [];
  for (const h of hints) {
    if (typeof h === "string") {
      // 레거시 string[] 경로
      if (!isBadChoiceValue(h)) {
        normalized.push({ display: h, value: h });
      }
    } else if (
      h !== null &&
      typeof h === "object" &&
      typeof (h as Record<string, unknown>).display === "string" &&
      typeof (h as Record<string, unknown>).value === "string"
    ) {
      // D1 {display,value,id?} 경로 — value 기준으로 필터, id는 string일 때만 보존
      const raw = h as Record<string, unknown>;
      const item: ChoiceOption = { display: raw.display as string, value: raw.value as string };
      if (typeof raw.id === "string" && raw.id.trim()) item.id = raw.id;
      if (!isBadChoiceValue(item.value)) {
        normalized.push(item);
      }
    }
  }

  if (normalized.length < 2) {
    return [...DEFAULT_CHOICE_OPTIONS];
  }

  return [normalized[0], normalized[1]];
}
