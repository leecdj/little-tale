/**
 * newStorySession.ts — 새 이야기를 시작할 때 지워야 하는 "이야기 1권 범위" 세션 키.
 *
 * 배경(2026-07-26 프로덕션 준비도 감사 P0-5):
 *   `hasPaid`는 sessionStorage에 `'true'`로 기록되지만 **지우는 코드가 없었다.**
 *   sessionStorage는 탭 수명 동안 유지되므로(모바일에선 며칠) 1권을 결제한 뒤
 *   같은 탭에서 2권째를 만들면:
 *     ① Q4 미리보기 티저(전환 후크)가 `!hasPaid` 게이트에 걸려 통째로 스킵
 *     ② PreviewStory에서 20장 본문이 전부 잠금 해제로 렌더 + 결제 CTA 미표시
 *   즉 **두 번째 책이 공짜로 나간다.**
 *
 * ⚠️ 왜 "제목 확정 시점"이 아니라 "새 이야기 시작 시점"인가:
 *   `StoryStudio`가 `useState(() => sessionStorage.getItem('hasPaid') === 'true')`로
 *   **마운트 시 1회** 읽는다. 제목 확정(Q10 이후)에 지우면 그 전에 Q4 티저가 이미 스킵된 뒤다.
 *   따라서 반드시 **StoryStudio가 마운트되기 전**(navigate 직전)에 지워야 한다.
 *
 * 진입점이 둘(HomePage·MyLibrary)이라 각 자리에 복붙하면 세 번째가 생길 때 빠진다 →
 * 한 함수로 모으고 테스트로 키 목록을 못박는다.
 */

/**
 * 이야기 1권 범위의 세션 키 — 새 이야기 시작 시 반드시 제거.
 * 여기 키를 추가할 때는 `newStorySession.test.ts`의 목록도 함께 갱신된다(테스트가 강제).
 */
export const PER_STORY_SESSION_KEYS = [
  /** 결제 여부 — 지우지 않으면 다음 책이 무료로 열린다(P0-5) */
  "hasPaid",
  /** 티저 표지 URL — 지우지 않으면 다음 책 표지에 이전 책 그림이 뜬다 */
  "previewCoverImageUrl",
  /**
   * TTS 캐시 네임스페이스(q1VoicePrefetch → StoryStudio 인계, 보안 8단계 P0-4).
   * 지우지 않으면 새 이야기가 **이전 세션의 버킷**을 물려받아, 이름 든 음성이
   * 엉뚱한 스코프에 쌓이고 스토리 삭제로 회수되지 않는다.
   * (값은 q1VoicePrefetch가 매 시작 시 덮어쓰지만, 프리페치 조기 return 분기에서는 안 덮인다.)
   */
  "ttsSessionId",
  /**
   * [②-0] 직전 책의 DB row id. 지우지 않으면 새 이야기의 결제·복원 경로가
   * (제목 확정이 덮어쓰기 전까지) **이전 책의 id**를 읽는 창이 남는다 —
   * hasPaid와 한 쌍으로 움직이는 값이라 함께 지워야 쌍의 정합이 유지된다.
   */
  "dbStoryId",
] as const;

/** sessionStorage 유사 객체(테스트 주입용) — removeItem만 쓴다. */
export interface RemovableStorage {
  removeItem(key: string): void;
}

/**
 * 새 이야기 시작 직전에 호출. 이전 책의 잔여 세션 상태를 제거한다.
 * 실패해도 throw하지 않는다 — 정리 실패가 이야기 시작을 막으면 안 된다
 * (Private Browsing·quota 상황에서 storage 접근이 던질 수 있다).
 */
export function clearPerStorySession(storage: RemovableStorage | undefined | null): void {
  if (!storage) return;
  for (const key of PER_STORY_SESSION_KEYS) {
    try {
      storage.removeItem(key);
    } catch {
      /* 정리성 작업 — 실패는 무해하게 통과 */
    }
  }
}
