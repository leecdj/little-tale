/**
 * chatPaywallGateRearm.test.tsx — [Fix round 3 — Important 3, 2026-08-31]
 * **부모 게이트는 1회용이 아니다.**
 *
 * ## 이 파일이 재는 사고
 * `ChatPaywall`의 `passed`는 컴포넌트 안의 state이고 한 번 true가 되면 돌아오지 않는다.
 * `chatPaywallOpen`은 결제 성공 말고는 꺼지지 않으므로, **부모가 덧셈을 풀고 → 결제 시트가
 * 열리고 → 부모가 취소**하면 페이월은 ₩9,900 결제 버튼을 드러낸 채 화면에 남는다.
 * 그다음 화면을 만지는 사람은 대개 아이다 — 한 번 탭하면 결제 시트다.
 * merge-base의 `PreviewStory`는 시트를 **열 때마다** `adultVerified`를 리셋해 이걸 막았고
 * (감사 P0-3), 챗 경로에는 그 대응물이 없었다.
 *
 * ## 왜 합성으로 재는가
 * 고침은 `ChatPaywall` 안이 아니라 **부모의 key**에 있다(`StoryStudio`의 `chatPaywallGateKey`).
 * `ChatPaywall` 단독 렌더로는 영원히 관측되지 않는 성질이라, 여기서도
 * `checkoutSheetReopenKeyComposition.test.tsx`와 같은 규율을 쓴다 — **부모를 진짜로 만든다.**
 * 소스가 실제로 이 모양인지는 `chatPaywallRenderWiring.test.ts` ⑭가 따로 잠근다.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ChatPaywall } from "./ChatPaywall";
import { useReopenKey } from "@/hooks/useReopenKey";

vi.mock("@/lib/funnelClient", () => ({ trackFunnel: vi.fn() }));

afterEach(cleanup);

const PROBLEM = { a: 27, b: 15, answer: 42 };

/**
 * 🔴 `StoryStudio`와 같은 모양. 그 화면이 하는 것:
 *   const chatPaywallGateKey = useReopenKey(!checkoutOpen);
 *   {chatPaywallOpen && <ChatPaywall key={chatPaywallGateKey} onPay={openChatCheckout} … />}
 * `withRearmKey=false`는 **고치기 전 상태**를 재현한다 — 이 파일이 실제로 결함을 잡는지
 * (뮤테이션) 확인하는 대조군이자, 나중에 key를 떼면 무엇이 돌아오는지의 기록이다.
 */
const StudioShape = ({ withRearmKey }: { withRearmKey: boolean }) => {
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const chatPaywallGateKey = useReopenKey(!checkoutOpen);
  return (
    <>
      <ChatPaywall
        key={withRearmKey ? chatPaywallGateKey : undefined}
        onPay={() => setCheckoutOpen(true)}
        onDismiss={() => {}}
        problem={PROBLEM}
      />
      {/* 결제 시트 자리 — 이 테스트에 필요한 것은 "열렸다/닫혔다"와 취소 버튼뿐이다. */}
      {checkoutOpen && (
        <button type="button" data-testid="sheet-cancel" onClick={() => setCheckoutOpen(false)}>
          시트 취소
        </button>
      )}
    </>
  );
};

const gateVisible = () => screen.queryByRole("button", { name: "확인" }) !== null;
const payVisible = () =>
  screen.queryAllByRole("button").some((b) => /₩|결제/.test(b.textContent ?? ""));

/** 덧셈을 풀어 결제 버튼을 드러내고, 그 버튼을 눌러 시트를 연다. */
const passGateAndOpenSheet = () => {
  fireEvent.change(screen.getByLabelText("답"), { target: { value: String(PROBLEM.answer) } });
  fireEvent.click(screen.getByRole("button", { name: "확인" }));
  expect(payVisible(), "게이트 통과 후 결제 버튼이 떠야 한다").toBe(true);
  const pay = screen.getAllByRole("button").find((b) => /₩|결제/.test(b.textContent ?? ""))!;
  fireEvent.click(pay);
  expect(screen.getByTestId("sheet-cancel")).toBeTruthy();
};

describe("[Fix round 3 — Important] 부모 게이트 재무장", () => {
  it("결제 시트를 취소하면 부모 게이트가 다시 선다 — 아이가 결제 버튼에 원탭으로 닿지 못한다", () => {
    render(<StudioShape withRearmKey />);
    expect(gateVisible(), "처음엔 부모 게이트가 서 있어야 한다").toBe(true);

    passGateAndOpenSheet();
    fireEvent.click(screen.getByTestId("sheet-cancel"));

    expect(
      payVisible(),
      "시트를 취소했는데 결제 버튼이 그대로 남아 있다 — 다음에 화면을 만지는 아이가 " +
        "₩9,900 결제 시트에 원탭으로 닿는다(감사 P0-3 · MON-P0-001이 막으려는 바로 그 경로)",
    ).toBe(false);
    expect(gateVisible(), "취소 후 부모 게이트(덧셈)가 다시 서지 않았다").toBe(true);
  });

  it("시트가 **열리는** 동안에는 리마운트되지 않는다 — 결제 뒤에서 게이트가 흔들리면 안 된다", () => {
    render(<StudioShape withRearmKey />);
    passGateAndOpenSheet();
    // 시트가 열려 있는 동안 페이월은 통과 상태 그대로여야 한다(리마운트 = passed 소실).
    expect(payVisible(), "시트가 열린 순간 페이월이 게이트 화면으로 되돌아갔다").toBe(true);
    expect(gateVisible()).toBe(false);
  });

  it("[대조군] 재무장 key가 없으면 취소 뒤에도 결제 버튼이 남는다 — 이 파일이 실제로 그 결함을 잡는다", () => {
    render(<StudioShape withRearmKey={false} />);
    passGateAndOpenSheet();
    fireEvent.click(screen.getByTestId("sheet-cancel"));
    expect(payVisible()).toBe(true);
    expect(gateVisible()).toBe(false);
  });
});
