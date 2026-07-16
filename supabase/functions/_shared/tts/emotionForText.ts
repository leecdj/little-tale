/**
 * emotionForText — 버블 문장 → Typecast 감정 프리셋 자동 매핑 (순수, node:test)
 *
 * 버블 = 문장 단위 합성이라 프리셋 하나가 사실상 "상황별 억양"이 된다 (2026-07-11 결정).
 * 결정론 규칙: 같은 문장은 항상 같은 감정 → 캐시(q5/{hash}) 일관.
 * 문구를 나중에 수정해도 합성 시점에 재분류되므로 유지보수 불필요.
 *
 * 우선순위: sad > whisper > 물음표(toneup) > 기본(happy).
 *   ("왜 울어? …훌쩍…" 처럼 겹치면 위로하는 sad가 물음표보다 우선)
 * angry·tonedown 미사용 — 4-6세 동화에 화난 톤 부적절, 해당 장면 저작에 없음.
 */

const SAD = /훌쩍|울음|눈물|낑낑|흑흑|시무룩|슬퍼|슬픈/;
const WHISPER = /살금살금|속닥|쉿|조용히|몰래/;
/** 끝 물음표 — 닫는 따옴표류가 뒤따라도 인정 */
const ENDS_QUESTION = /[?？]\s*["”’』」]?\s*$/;

export function emotionForText(text: string): string {
  const t = text.trim();
  if (SAD.test(t)) return "sad";
  if (WHISPER.test(t)) return "whisper";
  if (ENDS_QUESTION.test(t)) return "toneup";
  return "happy";
}

// ── 합성 정책 v2 (2026-07-16 3방식 청음 확정: 현행 preset vs 강도 vs smart) ──
// 판정: smart(앞뒤 문맥 자동 연기)가 전반 우세, 단 whisper 신호 문장은 smart가 속삭임을
// 못 삶아 preset whisper + 강도가 확연히 우위 → 하이브리드.

export const WHISPER_INTENSITY = 1.3;

export type SynthPlan =
  | { mode: "preset"; emotion: string; intensity?: number }
  | { mode: "smart"; previousText?: string; nextText?: string };

/** 버블 → 합성 계획. 결정론(같은 입력=같은 계획) — 캐시 해시가 이 모드를 따른다.
 * whisper 신호 = preset whisper+강도 · 그 외 문맥 있으면 smart · 문맥 없으면 기존 preset 매핑. */
export function synthPlanForBubble(
  text: string,
  previousText?: string,
  nextText?: string,
): SynthPlan {
  const emotion = emotionForText(text);
  if (emotion === "whisper") return { mode: "preset", emotion, intensity: WHISPER_INTENSITY };
  const prev = previousText?.trim() || undefined;
  const next = nextText?.trim() || undefined;
  if (prev || next) return { mode: "smart", previousText: prev, nextText: next };
  return { mode: "preset", emotion };
}
