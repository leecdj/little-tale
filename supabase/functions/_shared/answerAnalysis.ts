/**
 * 사용자 답변의 어미 유형 감지.
 * narrative 변환 지시(서술형 강제, 인과 신호어 권장 등)에 활용.
 */

export type AnswerEndingType =
  | 'imperative'   // 명령형: "가봐", "외워봐", "해봐"
  | 'suggestive'   // 청유형: "하자", "할래"
  | 'questioning'  // 의문형: "할까"
  | 'descriptive'  // 서술형: "이야", "야"
  | 'word'         // 단어형 (어미 없음)
  | 'normal';      // 그 외

export function detectAnswerEndingType(answer: string): AnswerEndingType {
  if (!answer || !answer.trim()) return 'normal';
  // 종결 부호 (!, ., ?, 。) 제거 후 어미 검사 — "갈래!" 같은 케이스도 매치
  const trimmed = answer.trim().replace(/[.!?。]+$/u, "").trim();
  if (!trimmed) return 'normal';

  // 긴 패턴 우선 (해봐 > 봐, 이야 > 야)
  if (/(?:해봐|봐)$/u.test(trimmed)) return 'imperative';
  // 청유형 — ~하자, ~할래, ~갈래, ~올래, ~볼래, ~먹을래, ~ㄹ래 변형 등
  if (/(?:하자|할래|갈래|올래|볼래|놀래|살래|들래|먹을래|해볼래|가볼래|와볼래)$/u.test(trimmed)) return 'suggestive';
  // 의문형 — ~할까, ~볼까, ~갈까 등 ~ㄹ까 변형
  if (/(?:할까|볼까|갈까|올까|먹을까|해볼까|가볼까)$/u.test(trimmed)) return 'questioning';
  if (/(?:이야|야)$/u.test(trimmed)) return 'descriptive';

  // 단어형: 공백 없고 짧음
  if (!/\s/.test(trimmed) && trimmed.length <= 6) return 'word';

  return 'normal';
}
