/**
 * previewEntry.ts — `/preview/:id`에 **어디서 들어왔는가**를 나르는 라우터 state 계약.
 *
 * ## 왜 필요한가
 * 완독 카드의 주 CTA는 "내 책장에서 보기"다. 그런데 `/preview/:id`는 두 경로가 공유한다:
 *   ① 결제 성공 복귀(PaymentSuccess → replace) — 책장으로 가는 길을 **알려줘야 한다**
 *   ② 책장에서 책을 눌러 열기(MyLibrary) — 이미 책장에서 왔으므로 그 버튼은 **제자리걸음**이다
 * routeStoryId만으로는 둘이 구분되지 않는다(둘 다 실제 UUID). 그래서 진입 지점이
 * 명시적으로 표식을 남긴다 — 추측이 아니라 사실로 판정하기 위해서다.
 *
 * ## 계약
 * - producer: `MyLibrary`의 `/preview/:id` 이동 **전부**. 새 진입점을 추가하면 여기도 붙인다.
 * - consumer: `PreviewStory` (완독 카드의 책장 CTA 노출 판정).
 * - 미지정(=undefined)은 **"책장 아님"** 으로 읽는다 — 모르면 버튼을 보여주는 쪽이 안전하다
 *   (결제 직후 사람이 자기 책을 못 찾는 것이 더 큰 손해).
 * - React Router는 이 state를 history.entry에 실으므로 새로고침(F5)에도 유지된다.
 */

export type PreviewEntrySource = "library";

export interface PreviewEntryState {
  from: PreviewEntrySource;
}

/** MyLibrary → /preview/:id 이동에 그대로 넘기는 state 리터럴. */
export const FROM_LIBRARY: PreviewEntryState = { from: "library" };

/**
 * 이 화면이 **책장에서** 열렸는가. `useLocation().state`를 그대로 넘긴다.
 * 알 수 없는 모양(구버전 히스토리 엔트리·직접 URL 입력·null)은 전부 false.
 */
export function cameFromLibrary(state: unknown): boolean {
  return (
    typeof state === "object" &&
    state !== null &&
    (state as { from?: unknown }).from === "library"
  );
}
