/**
 * 질문 TTS 폴백 발화 판정 — 순수 함수 (StoryStudio 폴백 effect의 두뇌)
 * 핵심 불변식: 버블 시퀀서가 낭독한(sayBubbles 보유) 메시지는 폴백이 절대 재발화하지 않는다
 * (2026-07-12 버그: 티저 삽입 시 sayBubbles 비워지며 가드 해제 → 이전 질문 재낭독).
 *
 * 티저 오퍼(block: "preview-offer")는 **낭독한다** — 편집장 재확정 2026-08-07.
 * 이력: S16(감사 D-2)이 켰다 → 2026-08-04 철회(낭독이 그림 등장 순간과 겹쳐 몰입을 깨뜨림)
 * → 2026-08-07 재개. 재개의 전제가 연출 연장이다(previewLetterTiming 3차: 문구 2초·글로우
 * 4초, 총 6.5초) + 그림 공개가 낭독 끝을 기다린다(waitForIdle, 상한
 * OFFER_NARRATION_EXTRA_CAP_MS). 상한에 걸린 stall의 꼬리만 finishPreviewCard의
 * questionAudio.stop()이 자른다(티저 산문 낭독과 두 목소리 금지).
 * ⚠️ 오퍼는 여전히 lastSpeechCandidate의 **탐색 종료점**이다 — 오퍼를 순회에서 빼면 그 앞
 * 질문이 후보로 올라와 2026-07-12 "이전 질문 재낭독" 버그 경로가 다시 열린다.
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
    // 게임 제안(game-offer)도 종료점이다 — sayBubbles를 가지므로 게이트가 무음 판정하고(불변식),
    // 그 앞 질문이 후보로 올라오지 못하게 막는다(ADR-0042).
    if (!m.block || m.block === "preview-offer" || m.block === "game-offer") return m;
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
  // 티저 오퍼는 낭독한다(2026-08-07 편집장 재확정 — 사유는 파일 머리 주석).
  // ⚠️ sayBubblesActive 게이트보다 먼저 통과시켜야 한다: 오퍼 삽입 시점엔 직전 턴의
  // sayBubbles 배열이 남아 있는데(낭독 자체는 선택지가 열리기 전에 끝났다) 폴백 effect는
  // messages 변경 시에만 돌므로, 아래 게이트에 걸리면 배열이 비워져도 재시도가 없어
  // 오퍼가 영영 무음이 된다.
  if (lastMessage?.block === "preview-offer") return text;
  // 그 외 block 메시지(재시도 안내·초상 리빌 등)는 폴백 발화 대상 아님.
  if (lastMessage?.block) return null;
  if (companionOn && sayBubblesActive) return null; // 버블 시퀀서가 담당 중
  return text;
}
