/**
 * 대화 엔진 강화 — 누적 답변 원문 주입 + 회상/인과/품질 프롬프트 가이드 (순수 로직).
 *
 * design-reviewer 2차 재패스 결론: 아이 답변을 키워드로 추출하면(길이정렬) 조사 붙은 굴절
 * 잡음("지팡이를/날아갔어")이 나온다 → **원문 문장을 그대로 주입**하고 LLM이 엔티티를 직접
 * 이해하게 한다. 출력 포맷·StoryMemory 계약·persistence 무변경. 전부 프롬프트 동적(user)부 →
 * gpt-4o 캐싱(정적 base) 무영향.
 *
 * spec: docs/superpowers/specs/2026-07-02-dialogue-engine-redesign-design.md (v3)
 */

export type DialogueLevel = "sprout" | "strong";
type QA = { question: string; answer: string };

const RECENT_CAP: Record<DialogueLevel, number> = { sprout: 6, strong: 10 };

/**
 * 아이 답변 원문을 최근-캡 목록으로 렌더(추출 X — LLM이 원문을 직접 읽고 엔티티 이해).
 * 질문·힌트 프롬프트 동적부에 주입 → 아이가 만든 요소가 다음 전개·회상에 실제 반영(문제4·5·#14).
 */
export function renderRecentAnswersForPrompt(previousAnswers: QA[], level: DialogueLevel): string {
  if (!Array.isArray(previousAnswers) || previousAnswers.length === 0) return "";
  const cap = RECENT_CAP[level];
  const recent = previousAnswers.slice(-cap);
  const startIdx = Math.max(0, previousAnswers.length - recent.length);
  const lines = recent.map((qa, i) => {
    const ans = String(qa?.answer ?? "").trim();
    return `${startIdx + i + 1}) 아이: "${ans}"`;
  });
  return `[지금까지 아이가 만든 이야기 — 이 요소들을 이어가라]\n${lines.join("\n")}`;
}
