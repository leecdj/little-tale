/**
 * TermsConsent.RefundNotice — [Q3 페이월 Fix round 1 · Finding 2] OFF 문구 동결 핀.
 *
 * 왜 필요한가: 결제대행사 가맹 심사가 지금 라이브 사이트를 대상으로 진행 중이다. 플래그가
 * 미설정(OFF)인 동안 이 문구가 조용히 바뀌면 심사 중인 화면이 검증 없이 달라진다.
 * 이 세션이 손으로 한 번 대조한 것(임시 파일, 이미 삭제됨)은 `npm test`에 남지 않으므로
 * 여기 리터럴로 얼려 회귀를 CI가 잡게 한다.
 *
 * 🔓 얼림 해제 조건: `VITE_CHAT_PAYWALL_Q3`를 켜는 커밋 — 그 커밋에서 라이브 문구 자체가
 * ON 버전으로 바뀌므로, 그때 이 테스트가 무엇을 고정할지(OFF 유지 여부)도 함께 재검토한다.
 */
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { RefundNotice } from "./TermsConsent";

describe("RefundNotice — OFF 문구 동결", () => {
  it("플래그 미설정(OFF) 시 오늘 라이브 문구와 바이트 단위로 같다", () => {
    const { container } = render(<RefundNotice />);
    expect(container.textContent).toBe(
      "책이 잘못 만들어지면 전액 환불해 드려요. 결제하면 전체가 바로 열려 그 외에는 환불이 제한되니, 무료 미리보기로 먼저 확인해 주세요.",
    );
  });
});
