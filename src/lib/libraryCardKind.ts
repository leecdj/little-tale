/**
 * libraryCardKind.ts — 책 한 권이 책장에서 **정확히 한 종류의 카드**로 보이게 하는 순수 판정.
 *
 * [ADR-0030] 책 생애주기 상태모델의 실행부. 감사(2026-08-02 책장 영속성)의 공통 원인이
 * "상태가 5개 저장소에 흩어져 있는데 공식 판정이 없다"였고, 그 결과 ①미리보기까지 간 책이
 * 어떤 카드로도 안 보였고(재진입 경로 0) ②한 책이 두 탭에 동시에 뜨는 일이 반복됐다.
 *
 * 판정이 if-체인 하나라 **분할(partition)이 구조적으로 보장**된다 — 어떤 입력도 정확히
 * 한 종류를 받는다. 설계검토(2026-08-02)가 "CI 불변식은 소스 문자열 검사(프록시)가 아니라
 * 순수 판정 함수의 분기 전수 테스트로"라고 못박은 것의 구현이다(libraryCardKind.test.ts).
 *
 * ⚠️ 'preview-ready' 판정은 **pages ≥ 1**이다 — "answers 완주"가 아니다. answers는 빈 답변
 * 제거·재시도 축소로 완주를 탐지하지 못하고(설계검토 심각 2), pages 기준이면 카드가 여는
 * `/preview/:id`에 보여줄 것이 항상 존재해 "빈 책 + 결제 버튼" 화면이 구조적으로 불가능하다
 * (심각 3 — PR#812가 세션 경로에서 막은 상태의 route-id 판 재발 방지).
 */

export type LibraryCardKind =
  /** 완성 탭 카드 — 읽기 */
  | "completed"
  /** "결제 완료 · 만드는 중" 슬롯 — 배달 복구 진입로 */
  | "paid-in-progress"
  /** [②-2 신설] "미리보기 준비됨" 카드 — /preview/:id 재진입 */
  | "preview-ready"
  /** 챗 이어하기 카드 */
  | "chat-in-progress";

export interface LibraryCardInput {
  status: string;
  payment_status: string;
  /** stories.pages 배열 길이 — 원본이 배열이 아니면 0으로 정규화(pagesLengthOf) */
  pagesLength: number;
  /**
   * 챗이 **아직 안 끝났음이 증명되는가**(`chatUnfinishedBy`). 모르면 `false`.
   *
   * 🔴 세 값 중 «모르겠다»가 없는 불리언인 이유: 이 판정은 분할이라 셋째 값을 받으면
   *    카드 종류가 늘어난다. 그래서 **증명될 때만 true**로 좁히고, 애매한 자리는
   *    종전 동작(= `paid-in-progress`)을 그대로 둔다.
   */
  chatUnfinished?: boolean;
}

export function libraryCardKind(row: LibraryCardInput): LibraryCardKind {
  if (row.status === "completed") return "completed";
  /**
   * 🔴 **`paid`는 「챗이 끝났다」를 뜻하지 않는다** (2026-10-06 · 편집장 실사고).
   *
   * 이 줄은 원래 `payment_status === "paid"` 하나였다 — 결제가 **챗이 끝난 뒤**(미리보기
   * → 결제 → 전체 책) 일어난다는 옛 모델의 전제다. ADR-0049가 결제를 **챗 중간**으로
   * 옮기면서(무료 Q1~Q3, 첫 유료 질문 Q4) 그 전제가 깨졌는데 이 판정이 못 따라왔다.
   *
   * 실사고: 편집장이 결제하고 Q4에서 나갔다 — `status=in-progress · paid ·
   * current_question=6 · pages=7 · cover=null`. 그래서 ①`paid-in-progress`로 확정되어
   * **이어하기 카드가 영영 안 나오고**(아래 `chat-in-progress`에 도달조차 못 한다)
   * ②그 카드는 `/preview/:id`로만 보내는데 그림이 0장이라 **빈 책**이 열렸다.
   * 결제한 사람이 자기 이야기로 돌아갈 길이 없어진다 — 돈을 받고 길을 끊는 모양이다.
   *
   * ⚠️ **애매한 자리는 건드리지 않았다.** 완성책의 `current_question`은 실측 5/5권이
   *    **10**(= 총 질문 수)인데 「Q10을 푸는 중」도 10이라 그 한 칸은 «끝남»과
   *    «마지막 질문»이 구분되지 않는다. 그래서 `chatUnfinished`는 **q < 총수**로만
   *    참이 되고(증명되는 쪽), q = 총수는 종전대로 `paid-in-progress`다.
   */
  if (row.payment_status === "paid") {
    return row.chatUnfinished ? "chat-in-progress" : "paid-in-progress";
  }
  if (row.pagesLength >= 1) return "preview-ready";
  return "chat-in-progress";
}

/**
 * 「챗이 아직 안 끝났음」이 **증명되는가** — `current_question`이 총 질문 수에 못 미치는가.
 *
 * 🔴 `answers.length`를 쓰지 않는다. 설계검토(2026-08-02 심각 2)가 「answers는 빈 답변
 *    제거·재시도 축소로 완주를 탐지하지 못한다」고 못박았고 그 경고는 지금도 유효하다.
 *    `current_question`은 전진 커서라 그 축소에 영향받지 않는다.
 *
 * 모르는 입력(null·undefined·0·NaN·총수 미상)은 **전부 false** — 「모르겠다」로 카드를
 * 바꾸지 않는다. 바꾸면 조회가 늦은 순간에 카드 종류가 깜빡인다.
 */
export function chatUnfinishedBy(currentQuestion: unknown, totalQuestions: number): boolean {
  if (typeof currentQuestion !== "number" || !Number.isFinite(currentQuestion)) return false;
  if (!Number.isFinite(totalQuestions) || totalQuestions <= 0) return false;
  if (currentQuestion < 1) return false; // 1부터 시작한다(storyPersistence 기본값) — 0·음수는 미상
  return currentQuestion < totalQuestions;
}

/** stories.pages(jsonb)의 안전한 길이 — 배열이 아니거나 손상이면 0 (fail-closed: 챗 카드로). */
export function pagesLengthOf(pages: unknown): number {
  return Array.isArray(pages) ? pages.length : 0;
}
