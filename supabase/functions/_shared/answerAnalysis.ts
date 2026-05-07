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
  const trimmed = answer.trim();

  // 긴 패턴 우선 (해봐 > 봐, 이야 > 야)
  if (/(?:해봐|봐)$/u.test(trimmed)) return 'imperative';
  if (/(?:하자|할래)$/u.test(trimmed)) return 'suggestive';
  if (/할까$/u.test(trimmed)) return 'questioning';
  if (/(?:이야|야)$/u.test(trimmed)) return 'descriptive';

  // 단어형: 공백 없고 짧음
  if (!/\s/.test(trimmed) && trimmed.length <= 6) return 'word';

  return 'normal';
}
