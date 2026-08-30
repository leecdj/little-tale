/**
 * Q3 페이월의 **화자 계약**. PaywallGate.tsx:96-106을 이식한다.
 * MON-P0-001로 뜯어낸 구조를 되돌리지 않는다: 아바타·말풍선 라운딩이 있으면
 * 문구가 무엇이든 아이 눈엔 캐릭터의 말이다.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ChatPaywall } from "./ChatPaywall";

// globals: false(vite.config.ts) — testing-library가 테스트 간 자동 unmount를 하지 않는다.
// 없으면 이 파일처럼 render()를 여러 번 호출할 때 이전 렌더의 DOM(중복 id·중복 role)이
// 남아 뒤 테스트가 엉뚱하게 실패하거나 통과한다(PaywallGate.test.tsx와 동일 관례).
afterEach(cleanup);

const setup = (over = {}) =>
  render(<ChatPaywall onPay={vi.fn()} onDismiss={vi.fn()} {...over} />);

describe("ChatPaywall", () => {
  it("부모 게이트를 통과하기 전에는 결제 버튼이 없다", () => {
    setup();
    expect(screen.queryByRole("button", { name: /결제|받기/ })).toBeNull();
    expect(screen.getByLabelText("답")).toBeTruthy();
  });

  it("게이트를 통과하면 결제 버튼이 나타난다", () => {
    const onPay = vi.fn();
    const { container } = render(
      <ChatPaywall onPay={onPay} onDismiss={vi.fn()} problem={{ a: 27, b: 15, answer: 42 }} />,
    );
    fireEvent.change(screen.getByLabelText("답"), { target: { value: "42" } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    const pay = screen.getByRole("button", { name: /받기/ });
    fireEvent.click(pay);
    expect(onPay).toHaveBeenCalledTimes(1);
    expect(container).toBeTruthy();
  });

  it("말풍선 라운딩을 쓰지 않는다 — 꼬리가 붙으면 캐릭터의 말이 된다", () => {
    const { container } = setup();
    expect(container.innerHTML).not.toMatch(/rounded-\[18px/);
  });

  it("아이 이름으로 부르지 않는다", () => {
    setup();
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/작가님/);
  });
});
