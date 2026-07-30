/**
 * [S13 · 감사 C-2] 초상 탄생 리빌 삽입 게이트 — 순수 (node:test 가능).
 *
 * 리빌 메시지는 **조용한 순간**에만 챗에 끼어들 수 있다:
 * - 로딩(다음 턴 fetch) 중 금지 — 인디케이터·시퀀서와 충돌
 * - 버블 시퀀스 진행 중 금지(choicesReady 전) — 삽입되면 lastAiIdx가 이동해
 *   진행 중 reveal 표시가 깨진다(StudioChatLog 분기 계약)
 * - 마지막 메시지가 티저 오퍼면 금지 — 전환 순간 침범 금지
 * - 세션당 1회(alreadyInserted)
 * 조용한 순간이 끝내 안 오면 리빌은 생략 — fail-open("지연 시 스킵", 감사 처방).
 */
export function canInsertPortraitReveal(opts: {
  hasUrl: boolean;
  alreadyInserted: boolean;
  isLoading: boolean;
  choicesReady: boolean;
  lastMessageBlock?: string;
}): boolean {
  return (
    opts.hasUrl &&
    !opts.alreadyInserted &&
    !opts.isLoading &&
    opts.choicesReady &&
    opts.lastMessageBlock !== "preview-offer"
  );
}
