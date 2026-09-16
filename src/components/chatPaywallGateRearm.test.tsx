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

/**
 * 조각 극장에 물릴 «아이가 고른 카드» 픽스처.
 * 실제 Q3 시점과 같은 3장 — `theaterPiecesFromMessages`가 내는 모양 그대로다.
 */
const PIECES = [
  { id: "adventure.start.1.a", label: "신발 끈 꽉 묶고 출발!" },
  { id: "adventure.explore.2.a", label: "살금살금 다가가자!" },
  { id: "adventure.goal.3.a", label: "반짝이는 보물을 찾자!" },
];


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
        pieces={PIECES}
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

/**
 * [점화 Phase 1 Task 5 — 2026-09-04] **시트를 못 연 실패도 재무장해야 한다.**
 *
 * 위 describe가 잠그는 것은 "시트가 **열렸다가** 취소된" 경로뿐이다. `StoryStudio`의
 * `openChatCheckout`에는 시트가 **한 번도 열리지 않는** 실패 경로가 **셋** 있다
 * (`gate === "wait"` · `canOpenChatCheckout` 실패·초상 업로드 실패 · 저장 throw) — 이때
 * `checkoutOpen`은 계속 false이므로 `chatPaywallGateKey`(=`useReopenKey(!checkoutOpen)`)는
 * false→true 전이 자체를 못 만들어 오르지 않는다. `ChatPaywall`이 리마운트되지 않으니
 * `passed`가 true로 방치되고, 페이월 화면은 그대로 남는다 — 다음에 화면을 만지는 사람
 * (대개 아이)이 덧셈 없이 결제 버튼에 원탭으로 닿는다.
 * [Fix round 1, 2026-09-04 검수 지적] `gate === "wait"`(예: 부모가 버튼을 누른 순간
 * 토큰 갱신으로 `authLoading`이 튀는 창)는 조용히 return만 하고 아무 토스트도 없어 가장
 * 눈에 안 띄는 경로다 — 아래 하네스는 세 경로 전부를 "onPay가 시트를 안 열고 tick만
 * 올린다"는 같은 관측 가능한 모양으로 다룬다(원인이 아니라 결과가 같으므로 하나의
 * 하네스로 셋 다 대표한다).
 *
 * 고침은 `StoryStudio`가 이 실패 경로에서 `chatPaywallGateFailTick`을 올리고, 그 값을
 * `chatPaywallGateKey`와 합성한 문자열을 `key`로 쓰는 것이다(`StoryStudio.tsx`의
 * `chatPaywallGateFailTick` 선언부 주석). 여기서는 그 합성 모양을 **진짜로 만들어**
 * (`checkoutSheetReopenKeyComposition.test.tsx`와 같은 규율 — 부모를 진짜로 만든다) 재현한다.
 * 소스가 실제로 이 모양인지는 `chatPaywallRenderWiring.test.ts` ⑥·⑩·⑭·⑯가 따로 잠근다.
 */
describe("[점화 Phase 1 Task 5] 시트를 못 연 실패도 부모 게이트를 재무장한다", () => {
  /**
   * `StoryStudio`의 `openChatCheckout` 실패 분기와 같은 모양:
   *   const chatPaywallGateKey = useReopenKey(!checkoutOpen);
   *   const [chatPaywallGateFailTick, setChatPaywallGateFailTick] = useState(0);
   *   <ChatPaywall key={`${chatPaywallGateKey}:${chatPaywallGateFailTick}`} onPay={...} ... />
   * `onPay`는 **시트를 열지 않고** 실패 tick만 올린다 — `gate === "wait"`·`canOpenChatCheckout` 실패·
   * 네트워크 예외, 세 경로 다 이 모양이다(전부 `setCheckoutOpen`을 안 부른다).
   * `withFailTick=false`는 고치기 전 상태(대조군)를 재현한다.
   */
  const FailPathShape = ({ withFailTick }: { withFailTick: boolean }) => {
    const [checkoutOpen] = useState(false); // 이 실패 경로에서는 끝까지 false다 — 핵심 전제.
    const chatPaywallGateKey = useReopenKey(!checkoutOpen);
    const [chatPaywallGateFailTick, setChatPaywallGateFailTick] = useState(0);
    return (
      <ChatPaywall
        pieces={PIECES}
        key={withFailTick ? `${chatPaywallGateKey}:${chatPaywallGateFailTick}` : chatPaywallGateKey}
        onPay={() => setChatPaywallGateFailTick((t) => t + 1)}
        onDismiss={() => {}}
        problem={PROBLEM}
      />
    );
  };

  it("시트가 안 열린 채 실패해도 부모 게이트가 다시 선다 — 아이가 원탭으로 결제 버튼에 닿지 못한다", () => {
    render(<FailPathShape withFailTick />);
    expect(gateVisible(), "처음엔 부모 게이트가 서 있어야 한다").toBe(true);

    fireEvent.change(screen.getByLabelText("답"), { target: { value: String(PROBLEM.answer) } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    expect(payVisible(), "게이트 통과 후 결제 버튼이 떠야 한다").toBe(true);

    // 결제 버튼을 누른다 — 시트는 안 열리고(checkoutOpen이 계속 false) 실패 tick만 오른다.
    const pay = screen.getAllByRole("button").find((b) => /₩|결제/.test(b.textContent ?? ""))!;
    fireEvent.click(pay);

    expect(
      payVisible(),
      "시트를 못 연 채 실패했는데 결제 버튼이 그대로 남아 있다 — 다음에 화면을 만지는 " +
        "아이가 덧셈 없이 ₩9,900 결제 버튼에 원탭으로 닿는다",
    ).toBe(false);
    expect(gateVisible(), "실패 후 부모 게이트(덧셈)가 다시 서지 않았다").toBe(true);
  });

  it("[대조군] 실패 tick이 key에 없으면 시트를 못 연 실패 뒤에도 결제 버튼이 남는다", () => {
    render(<FailPathShape withFailTick={false} />);
    fireEvent.change(screen.getByLabelText("답"), { target: { value: String(PROBLEM.answer) } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    expect(payVisible()).toBe(true);

    const pay = screen.getAllByRole("button").find((b) => /₩|결제/.test(b.textContent ?? ""))!;
    fireEvent.click(pay);

    // chatPaywallGateKey 혼자로는 이 경로가 재무장되지 않는다 — checkoutOpen이 한 번도
    // true가 된 적이 없어 그 key의 소스(useReopenKey(!checkoutOpen))가 안 움직인다.
    expect(payVisible()).toBe(true);
    expect(gateVisible()).toBe(false);
  });
});
