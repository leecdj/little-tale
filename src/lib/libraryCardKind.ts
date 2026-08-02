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
}

export function libraryCardKind(row: LibraryCardInput): LibraryCardKind {
  if (row.status === "completed") return "completed";
  if (row.payment_status === "paid") return "paid-in-progress";
  if (row.pagesLength >= 1) return "preview-ready";
  return "chat-in-progress";
}

/** stories.pages(jsonb)의 안전한 길이 — 배열이 아니거나 손상이면 0 (fail-closed: 챗 카드로). */
export function pagesLengthOf(pages: unknown): number {
  return Array.isArray(pages) ? pages.length : 0;
}
