import type { WordEntry } from "./appendixTypes.ts";
import type { ListenQuestion } from "./appendixQuestions.ts";

/**
 * 지원강도 — **오답이라는 개념이 없다**(스펙 §3.4). 틀리면 벌이 아니라 도움이 세진다.
 *   0 = 처음 · 1 = 소리를 다시, 더 또렷하게 · 2 = 보기 3→2 · 3 = 정답이 살짝 흔들린다
 */
export type SupportLevel = 0 | 1 | 2 | 3;

export function initialSupport(): SupportLevel {
  return 0;
}

export function nextSupport(cur: SupportLevel): SupportLevel {
  return (cur >= 3 ? 3 : cur + 1) as SupportLevel;
}

/**
 * 그 지원 단계에서 보이는 보기.
 *
 * ⚠️ **정답은 어느 단계에서도 사라지지 않는다.** 그게 깨지면 아이가 영영 못 맞힌다.
 * 줄일 때는 정답이 아닌 것을 **뒤에서부터** 하나 뺀다 — 순서를 보존해야 화면이 튀지 않는다.
 */
export function visibleChoices(q: ListenQuestion, support: SupportLevel): WordEntry[] {
  if (support < 2) return q.choices;
  const lastWrong = [...q.choices].reverse().find((c) => c.id !== q.answer.id);
  if (!lastWrong) return q.choices; // 보기가 전부 정답일 수는 없지만, 방어적으로.
  const dropIndex = q.choices.map((c) => c.id).lastIndexOf(lastWrong.id);
  return q.choices.filter((_, i) => i !== dropIndex);
}

/** 3단계에서만 정답 카드가 살짝 흔들린다 — 사실상 반드시 성공(스펙 S5). */
export function shouldNudgeAnswer(support: SupportLevel): boolean {
  return support >= 3;
}
