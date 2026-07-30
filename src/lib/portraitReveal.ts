/**
 * [S13 · 감사 C-2] 초상 탄생 리빌 삽입 게이트 — 순수 (node:test 가능).
 *
 * 리빌 메시지는 **조용한 순간**에만 챗에 끼어들 수 있다:
 * - 로딩(다음 턴 fetch) 중 금지 — 인디케이터·시퀀서와 충돌
 * - 버블 시퀀스 진행 중 금지(choicesReady 전) — 삽입되면 lastAiIdx가 이동해
 *   진행 중 reveal 표시가 깨진다(StudioChatLog 분기 계약)
 * - 게임 오버레이 중 금지 — 게임 턴엔 isLoading 인터록이 없고 choicesReady도 true로
 *   남아 있어(타이밍 계약 v3: 게임 중 앱 상태 정지) 이 두 게이트가 못 막는다. 풀스크린
 *   z-50 뒤에서 삽입되면 1회성 리빌이 안 보인 채 소모된다(리뷰 실증).
 * - 마지막 메시지가 티저 오퍼면 금지 — 전환 순간 침범 금지
 * - 세션당 1회(alreadyInserted)
 * 조용한 순간이 끝내 안 오면 리빌은 생략 — fail-open("지연 시 스킵", 감사 처방).
 */
export function canInsertPortraitReveal(opts: {
  hasUrl: boolean;
  alreadyInserted: boolean;
  isLoading: boolean;
  choicesReady: boolean;
  gameActive: boolean;
  lastMessageBlock?: string;
}): boolean {
  return (
    opts.hasUrl &&
    !opts.alreadyInserted &&
    !opts.isLoading &&
    opts.choicesReady &&
    !opts.gameActive &&
    opts.lastMessageBlock !== "preview-offer"
  );
}
