/**
 * Q3 페이월의 **화자 계약**. PaywallGate.tsx:96-106을 이식한다.
 * MON-P0-001로 뜯어낸 구조를 되돌리지 않는다: 아바타·말풍선 라운딩이 있으면
 * 문구가 무엇이든 아이 눈엔 캐릭터의 말이다.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ChatPaywall } from "./ChatPaywall";
import { trackFunnel } from "@/lib/funnelClient";

// funnelClient는 supabase 클라이언트를 거쳐 실제 네트워크를 친다(voidfire-and-forget) —
// 이 파일은 "어떤 스테이지가 불렸는가"만 보면 되므로 모듈 전체를 목(mock)한다.
vi.mock("@/lib/funnelClient", () => ({ trackFunnel: vi.fn() }));

// globals: false(vite.config.ts) — testing-library가 테스트 간 자동 unmount를 하지 않는다.
// 없으면 이 파일처럼 render()를 여러 번 호출할 때 이전 렌더의 DOM(중복 id·중복 role)이
// 남아 뒤 테스트가 엉뚱하게 실패하거나 통과한다(PaywallGate.test.tsx와 동일 관례).
afterEach(() => {
  cleanup();
  vi.mocked(trackFunnel).mockClear();
});

const setup = (over = {}) =>
  render(<ChatPaywall onPay={vi.fn()} onDismiss={vi.fn()} {...over} />);

/**
 * 말풍선 꼬리 판정 — 특정 리터럴(`rounded-[18px_...]`) 하나가 아니라 "그 모양"을 잡는다.
 * Tailwind 임의값 `rounded-[TL_TR_BR_BL]`은 CSS border-radius 4-value 문법을 그대로 옮긴 것이라,
 * 네 코너 값이 서로 다르면(비대칭) 그게 곧 말풍선 꼬리 모양이다 — 숫자가 18이든 20이든 5든 4든
 * 상관없다. 대칭(rounded-2xl류 키워드, 혹은 rounded-[12px]처럼 단일 값)은 통과시킨다.
 */
function hasAsymmetricBracketRadius(html: string): boolean {
  for (const m of html.matchAll(/rounded-\[([^\]]+)\]/g)) {
    const corners = m[1].split(/[_\s]+/).filter(Boolean);
    if (corners.length > 1 && new Set(corners).size > 1) return true;
  }
  return false;
}

describe("ChatPaywall", () => {
  it("부모 게이트를 통과하기 전에는 결제 버튼이 DOM에 없다 — 숨김이 아니라 부재", () => {
    // queryByRole은 접근성 트리 기준이라 display:none·hidden 속성으로 "숨긴" 버튼도
    // 이미 배제한다 — "마운트 안 함"과 "숨김"을 구분하지 못한다. 실제 DOM 노드 자체가
    // 없는지는 innerHTML 텍스트 검색으로 확인해야, CSS로 숨기는 회귀를 잡아낸다.
    const { container } = setup();
    expect(container.innerHTML).not.toMatch(/받기/);
    expect(Array.from(container.querySelectorAll("button"))).toHaveLength(2); // 확인 · 나중에 할게요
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

  it("[Fix round 1] 부모 게이트 통과 시 chat_paywall_gate_passed를 보낸다", () => {
    render(
      <ChatPaywall onPay={vi.fn()} onDismiss={vi.fn()} problem={{ a: 27, b: 15, answer: 42 }} />,
    );
    expect(trackFunnel).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("답"), { target: { value: "42" } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    expect(trackFunnel).toHaveBeenCalledTimes(1);
    expect(trackFunnel).toHaveBeenCalledWith("chat_paywall_gate_passed");
  });

  it("말풍선 라운딩을 쓰지 않는다 — 리터럴이 아니라 비대칭 코너 모양 자체를 잡는다", () => {
    const { container } = setup();
    expect(container.innerHTML).not.toMatch(/rounded-\[18px/);
    expect(hasAsymmetricBracketRadius(container.innerHTML)).toBe(false);
  });

  it("초상은 완전한 원(rounded-full)이 아니다 — 그게 이 레포의 아바타 신호다", () => {
    // AvatarPortrait.tsx가 원형 크롬으로 "AI 얼굴"을 표시한다(챗 아바타 공용 크롬).
    // 페이월 초상이 같은 rounded-full을 쓰면 문구와 무관하게 "캐릭터가 말을 건다"는
    // 신호로 읽힌다(MON-P0-001이 뜯어낸 바로 그 신호).
    const { container } = render(
      <ChatPaywall
        portraitUrl="https://example.com/hero.png"
        onPay={vi.fn()}
        onDismiss={vi.fn()}
      />,
    );
    const img = container.querySelector("img");
    expect(img).toBeTruthy();
    expect(img?.className ?? "").not.toMatch(/rounded-full/);
  });

  it("아이 이름으로 부르지 않는다", () => {
    setup();
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/작가님/);
  });

  it("나중에 할게요를 누르면 onDismiss가 불린다", () => {
    const onDismiss = vi.fn();
    render(<ChatPaywall onPay={vi.fn()} onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole("button", { name: "나중에 할게요" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("[Fix round 1] 나중에 할게요를 누르면 chat_paywall_dismissed도 보낸다", () => {
    const onDismiss = vi.fn();
    render(<ChatPaywall onPay={vi.fn()} onDismiss={onDismiss} />);
    expect(trackFunnel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "나중에 할게요" }));
    expect(trackFunnel).toHaveBeenCalledTimes(1);
    expect(trackFunnel).toHaveBeenCalledWith("chat_paywall_dismissed");
    // 계측이 onDismiss 자체를 대체하면 안 된다 — 둘 다 불려야 한다(계측 실패해도 흐름은 진행).
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
