/**
 * companionAnswers.ts — "책이 되는 답변 배열"의 단일 소스.
 *
 * [ADR-0019 / 설계검토 v2 위험 1-A] 저작 파이프라인(buildAuthoredBookOutputs)은 답변을
 * **턴 인덱스**로 읽으므로 배열이 1칸만 어긋나도 다른 책이 나온다. 그래서
 *   ① chat-summary-titles에 보내는 배열(요약·strip 전 원본 생성)
 *   ② stories.answers에 저장하는 배열(결제 시 서버 재유도 입력)
 * 은 반드시 **같은 함수의 결과**여야 한다. 과거엔 ①만 filter를 타고 ②는 안 타서,
 * 빈 답이 섞이면 결제 후 재유도가 조용히 다른 책을 만들 수 있었다.
 * 이 함수 밖에서 필터/가공을 추가하지 말 것 — 추가하는 순간 재유도 계약이 깨진다
 * (서버 무료구간 체크섬이 잡아 LLM 폴백으로 내려가지만, 저작본 품질을 잃는다).
 */
export interface AnswerLike {
  question: string;
  answer: string;
  source?: "hint" | "free";
  optionId?: string;
}

/** 요약·DB 저장·재유도가 공유하는 정규화 — 빈 답 제거(그 외 변형 금지). */
export function bookAnswers<T extends AnswerLike>(pending: ReadonlyArray<T>): T[] {
  return (pending ?? []).filter((qa) => qa.answer.trim());
}
