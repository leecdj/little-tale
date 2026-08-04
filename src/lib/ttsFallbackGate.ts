/**
 * 질문 TTS 폴백 발화 판정 — 순수 함수 (StoryStudio 폴백 effect의 두뇌)
 * 핵심 불변식: 버블 시퀀서가 낭독한(sayBubbles 보유) 메시지는 폴백이 절대 재발화하지 않는다
 * (2026-07-12 버그: 티저 삽입 시 sayBubbles 비워지며 가드 해제 → 이전 질문 재낭독).
 *
 * 티저 오퍼(block: "preview-offer")는 **무음**이다 — 편집장 확정 2026-08-04. S16(감사 D-2)이
 * "비독해 아동에게 첫 결정 순간이 무음"이라는 근거로 낭독을 켰지만, 실제 소리를 들어보니
 * 개인화 카피("용기있는 다람쥐랑 함께 떠나기 전에, … 그림 한 장으로 볼까?")를 읽어주는 것이
 * 그림이 나타나는 순간의 몰입을 깨뜨렸다. 카피는 화면에 그대로 남고 낭독만 뺀다.
 * ⚠️ 오퍼는 여전히 lastSpeechCandidate의 **탐색 종료점**이다(발화 후보에서 빠지는 게 아니라
 * 후보로 잡힌 뒤 여기서 null이 된다) — 오퍼를 순회에서 빼면 그 앞 질문이 후보로 올라와
 * 2026-07-12 "이전 질문 재낭독" 버그 경로가 다시 열린다.
 */
export interface FallbackCandidate {
  text?: string;
  sayBubbles?: string[];
  block?: string;
}

/**
 * 폴백 발화 후보 — 마지막 AI 메시지 중 fallbackSpeechText가 판정할 대상.
 * 비-block(질문) 또는 preview-offer에서 순회를 멈춘다. 오퍼에서 멈추는 이유는 발화하려고가
 * 아니라 **그 앞 질문이 후보로 올라오지 못하게 막으려고**다(오퍼는 게이트에서 무음 판정).
 * 그 외 block(재시도 안내·초상 리빌 등)은 건너뛰고 계속 탐색 — 그 뒤의 질문은 lastSpoken
 * dedup이 재발화를 막는다 (getLastStoryQuestionMessage와 같은 순회 규칙 + 오퍼만 추가).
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
  // block 붙은 메시지(티저 오퍼·재시도 안내·초상 리빌)는 폴백 발화 대상 아님.
  // 오퍼가 여기 걸려 무음이 되는 것이 의도다(2026-08-04 편집장 확정) — 앞 질문 재낭독을
  // 막는 벽 역할은 유지되고 소리만 사라진다.
  if (lastMessage?.block) return null;
  if (companionOn && sayBubblesActive) return null; // 버블 시퀀서가 담당 중
  return text;
}
