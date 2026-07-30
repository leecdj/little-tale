/**
 * 질문 TTS 폴백 발화 판정 — 순수 함수 (StoryStudio 폴백 effect의 두뇌)
 * 핵심 불변식: 버블 시퀀서가 낭독한(sayBubbles 보유) 메시지는 폴백이 절대 재발화하지 않는다
 * (2026-07-12 버그: 티저 삽입 시 sayBubbles 비워지며 가드 해제 → 이전 질문 재낭독).
 *
 * [S16 · 감사 D-2] 티저 오퍼(block: "preview-offer")도 발화 대상 — 무료→유료 퍼널의
 * 첫 결정 순간이 비독해 아동에게 무음이었다. 오퍼는 버블 시퀀서가 다루지 않으므로
 * 전역 sayBubbles(직전 턴 잔존)와 무관하게 발화한다. 그 외 block(재시도 안내 등)은
 * 기존대로 발화 대상 아님.
 */
export interface FallbackCandidate {
  text?: string;
  sayBubbles?: string[];
  block?: string;
}

/**
 * 폴백 발화 후보 — 마지막 AI 메시지 중 "발화 자격"이 있는 것.
 * 비-block(질문) 또는 preview-offer만 후보. 그 외 block(재시도 안내·초상 리빌 등)은
 * 건너뛰고 계속 탐색 — 그 뒤의 질문은 lastSpoken dedup이 재발화를 막는다
 * (getLastStoryQuestionMessage와 같은 순회 규칙 + 오퍼만 추가).
 */
export function lastSpeechCandidate<T extends { isAI: boolean; block?: string }>(
  messages: readonly T[],
): T | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (!m.isAI) continue;
    if (!m.block || m.block === "preview-offer") return m;
  }
  return null;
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
  const text = lastMessage?.text?.trim();
  if (!text || text === lastSpoken) return null;
  // 불변식 — 버블로 이미 낭독된 메시지는 block 여부와 무관하게 재발화 금지
  if (companionOn && lastMessage?.sayBubbles?.length) return null;
  // [S16] 티저 오퍼 — 시퀀서 비관할 block. 직전 턴 sayBubbles 잔존(sayBubblesActive)과
  // 무관하게 발화한다(그 잔존이 2026-07-12 가드의 보호 대상이고, 오퍼는 그 가드에
  // 억울하게 막혀 있던 발화 누락 피해자다 — 감사 D-2).
  if (lastMessage?.block === "preview-offer") return text;
  // 그 외 block(재시도 안내 등)은 폴백 발화 대상 아님
  if (lastMessage?.block) return null;
  if (companionOn && sayBubblesActive) return null; // 버블 시퀀서가 담당 중
  return text;
}
