/**
 * 질문 TTS 폴백 발화 판정 — 순수 함수 (StoryStudio 폴백 effect의 두뇌)
 * 핵심 불변식: 버블 시퀀서가 낭독한(sayBubbles 보유) 메시지는 폴백이 절대 재발화하지 않는다
 * (2026-07-12 버그: 티저 삽입 시 sayBubbles 비워지며 가드 해제 → 이전 질문 재낭독).
 */
export interface FallbackCandidate {
  text?: string;
  sayBubbles?: string[];
}

export function fallbackSpeechText(opts: {
  readAloud: boolean;
  companionOn: boolean;
  sayBubblesActive: boolean; // sayBubbles.length > 0 (버블 시퀀서 진행/대기 중)
  lastMessage: FallbackCandidate | null | undefined;
  lastSpoken: string;
}): string | null {
  const { readAloud, companionOn, sayBubblesActive, lastMessage, lastSpoken } = opts;
  if (!readAloud) return null;
  if (companionOn && sayBubblesActive) return null; // 버블 시퀀서가 담당 중
  const text = lastMessage?.text?.trim();
  if (!text || text === lastSpoken) return null;
  if (companionOn && lastMessage?.sayBubbles?.length) return null; // 버블로 이미 낭독된 메시지 — 재발화 금지
  return text;
}
