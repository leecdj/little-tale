/**
 * 질문 TTS 폴백 발화 판정 — 순수 함수 (StoryStudio 폴백 effect의 두뇌)
 * 핵심 불변식: 버블 시퀀서가 낭독한(sayBubbles 보유) 메시지는 폴백이 절대 재발화하지 않는다
 * (2026-07-12 버그: 티저 삽입 시 sayBubbles 비워지며 가드 해제 → 이전 질문 재낭독).
 *
 * 리빌 편지(block: "character-reveal")는 **낭독한다** — 편집장 재확정 2026-08-07(티저 시절)
 * → ADR-0045에서 그대로 승계. 문구가 아이를 부르고("작가님의 동화 주인공을 만나봐!") 그 다음에
 * 편지가 온다 — 이 낭독이 곧 **초대**라서, 없으면 자동으로 열리는 편지가 다시 "호출되지 않은
 * 등장"이 된다(2026-07-31에 자동 삽입을 폐기했던 바로 그 이유).
 * 전제는 연출 길이 + 공개가 낭독 끝을 기다린다는 것이다(waitForIdle, 상한
 * REVEAL_NARRATION_EXTRA_CAP_MS). ⚠️ **연출 숫자는 여기 적지 않는다** —
 * `revealLetterTiming.ts`가 단일 소스다. 여기 복제해 뒀던 "문구 2초·글로우 4초, 총 6.5초"는
 * 2026-08-30에 값이 바뀌자 그대로 거짓이 됐다(검수 지적). 상한에 걸린 stall의 꼬리만
 * finishRevealCard의 questionAudio.stop()이 자른다(다음 질문 버블과 두 목소리 금지).
 * ⚠️ 리빌은 여전히 lastSpeechCandidate의 **탐색 종료점**이다 — 순회에서 빼면 그 앞
 * 질문이 후보로 올라와 2026-07-12 "이전 질문 재낭독" 버그 경로가 다시 열린다.
 */
export interface FallbackCandidate {
  text?: string;
  sayBubbles?: string[];
  block?: string;
}

/**
 * 폴백 발화 후보 — 마지막 AI 메시지 중 fallbackSpeechText가 판정할 대상.
 * 비-block(질문) 또는 character-reveal에서 순회를 멈춘다. 리빌에서 멈추는 이유는 발화하려고가
 * 아니라 **그 앞 질문이 후보로 올라오지 못하게 막으려고**이기도 하다.
 * 그 외 block(재시도 안내 등)은 건너뛰고 계속 탐색 — 그 뒤의 질문은 lastSpoken
 * dedup이 재발화를 막는다 (getLastStoryQuestionMessage와 같은 순회 규칙 + 리빌만 추가).
 */
export function lastSpeechCandidate<T extends { isAI: boolean; block?: string }>(
  messages: readonly T[],
): T | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (!m.isAI) continue;
    // 게임 제안(game-offer)도 종료점이다 — sayBubbles를 가지므로 게이트가 무음 판정하고(불변식),
    // 그 앞 질문이 후보로 올라오지 못하게 막는다(ADR-0042).
    if (!m.block || m.block === "character-reveal" || m.block === "game-offer") return m;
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
  // 리빌 편지는 낭독한다(사유는 파일 머리 주석 — 이 낭독이 곧 초대다).
  // ⚠️ sayBubblesActive 게이트보다 먼저 통과시켜야 한다: 편지 삽입 시점엔 직전 턴의
  // sayBubbles 배열이 남아 있는데(낭독 자체는 선택지가 열리기 전에 끝났다) 폴백 effect는
  // messages 변경 시에만 돌므로, 아래 게이트에 걸리면 배열이 비워져도 재시도가 없어
  // 편지가 영영 무음이 된다.
  if (lastMessage?.block === "character-reveal") return text;
  // 그 외 block 메시지(재시도 안내 등)는 폴백 발화 대상 아님.
  if (lastMessage?.block) return null;
  if (companionOn && sayBubblesActive) return null; // 버블 시퀀서가 담당 중
  return text;
}
