/**
 * freeBookRetired.test.tsx — 🪦 **무료 한 권 은퇴(ADR-0072)의 행동 계약.** 스위치(`FREE_BOOK_OFFERED`)는 **실제 값(false)** 그대로다.
 *
 * 무엇을 보나: 서버(또는 낡은 캐시·목)가 「자격 있음」을 돌려줘도 **화면은 무료를 말하지 않는다**(두 겹 방어).
 *   · 결제 시트 — 무료 칸 없음 · 비로그인 카카오 버튼이 값을 말한다 · 복귀 자동 결제가 «이미 쓰셨어요»로 멈추지 않는다
 *   · 이용권 칸은 그대로다 — 묶음을 이미 산 부모는 계속 쓴다(묶음 **판매**만 멈췄다)
 *   · 챗 결제벽 — 비로그인 가격 줄 · 로그인 버튼 둘 다 값을 말한다
 *   · 책 버튼 밑 한 줄(`FreeBookLine`) — 미리보기 무료 · 한 권 값
 * 휴면 경로(스위치 ON)는 `freeBookCheckout.test.tsx` 가 따로 잰다.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CheckoutSheet } from "./CheckoutSheet";
import { ChatPaywall } from "./ChatPaywall";
import { FreeBookLine } from "./FreeBookLine";
import {
  DIGITAL_PRICE_LABEL,
  FREE_BOOK_CTA,
  FREE_BOOK_LOGIN_CTA,
  FREE_BOOK_OFFER_LINE,
  FREE_BOOK_UNAVAILABLE_LINE,
  CHAT_PAYWALL_FREE_CTA,
  CHAT_PAYWALL_FREE_PRICE_LINE,
  CHAT_PAYWALL_PRICE_LINE,
  BOOK_PREVIEW_PRICE_LINE,
} from "@/lib/checkoutProduct";
import { FREE_BOOK_OFFERED } from "@/lib/freeBookOffered";

const trackFunnel = vi.fn();
vi.mock("@/lib/funnelClient", () => ({ trackFunnel: (...a: unknown[]) => trackFunnel(...a) }));
vi.mock("@/lib/legalConsent", () => ({
  hasAgreedToCurrentTerms: vi.fn(async () => true),
  recordTermsAgreement: vi.fn(async () => ({ ok: true })),
}));
const auth = vi.hoisted(() => ({ user: { email: "parent@example.com" } as { email: string } | null }));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: auth.user, isAnonymous: false, isLoggedIn: !!auth.user, loading: false }),
}));
let creditBalance: number | "loading" | "unavailable" = 0;
vi.mock("@/hooks/useCreditBalance", () => ({
  useCreditBalance: () => ({ balance: creditBalance, refresh: () => {} }),
}));
/** 🔴 일부러 「자격 있음」을 돌려준다 — 낡은 서버·캐시가 그렇게 말해도 화면이 무료를 말하면 안 된다. */
vi.mock("@/hooks/useFreeBookOffer", () => ({
  useFreeBookOffer: () => ({ offer: { eligible: true, reason: null, storyId: null }, refresh: () => {}, mayHaveAccount: false }),
}));
const claimFreeBook = vi.fn(async () => ({ result: "opened" as const }));
vi.mock("@/lib/freeBook", async (orig) => ({
  ...(await orig<typeof import("@/lib/freeBook")>()),
  claimFreeBook: () => claimFreeBook(),
}));
vi.mock("@/lib/tabPaid", () => ({ markTabPaid: () => {} }));
vi.mock("@/lib/storyPersistence", () => ({
  createPaymentOrder: vi.fn(async () => ({ ok: false, error: "test-stub" })),
  confirmPayment: vi.fn(async () => ({ ok: true })),
  isAlreadyPaidOrder: () => false,
  spendStoryCredit: vi.fn(async () => ({ result: "none" })),
}));

const mountSheet = (extra: Record<string, unknown> = {}) =>
  render(
    <MemoryRouter>
      <CheckoutSheet
        open
        onOpenChange={() => {}}
        resolveStoryId={() => "db-1"}
        adultVerifiedInitially
        onAlreadyPaid={() => {}}
        onPaid={() => {}}
        {...extra}
      />
    </MemoryRouter>,
  );

const bodyText = () => document.body.textContent ?? "";
const noFreePromise = (where: string) => {
  for (const s of [FREE_BOOK_CTA, FREE_BOOK_LOGIN_CTA, FREE_BOOK_OFFER_LINE, CHAT_PAYWALL_FREE_CTA, CHAT_PAYWALL_FREE_PRICE_LINE]) {
    expect(bodyText().includes(s), `${where}: 은퇴한 무료 문구가 떴다 — ${s}`).toBe(false);
  }
  expect(bodyText(), `${where}: 무료 한 권 약속`).not.toMatch(/첫\s?권|끝까지 무료/);
};

beforeEach(() => {
  auth.user = { email: "parent@example.com" };
  creditBalance = 0;
  trackFunnel.mockClear();
  claimFreeBook.mockClear();
});
afterEach(cleanup);

it("전제: 스위치가 꺼져 있다(ADR-0072)", () => {
  expect(FREE_BOOK_OFFERED).toBe(false);
});

describe("결제 시트 — 자격 있음이 와도 무료를 말하지 않는다", () => {
  it("로그인한 부모: 무료 칸 없이 ₩ 결제 버튼만", async () => {
    mountSheet();
    await waitFor(() => expect(screen.getByRole("button", { name: new RegExp(`${DIGITAL_PRICE_LABEL} 결제하기`) })).toBeTruthy());
    noFreePromise("로그인 시트");
  });

  it("비로그인 부모: 카카오 버튼이 값을 말한다(낙관적 무료 약속 없음)", async () => {
    auth.user = null;
    mountSheet({ loginFirst: { onKakao: async () => true, onOtherLogin: () => {} } });
    await waitFor(() => expect(bodyText()).toContain(`카카오로 계속하고 ${DIGITAL_PRICE_LABEL} 결제`));
    noFreePromise("비로그인 시트");
  });

  it("🔴 카카오 복귀 자동 결제: 「이미 쓰셨어요」로 멈추지 않고 결제를 시작한다 — 그 부모가 누른 건 값 버튼이었다", async () => {
    const settled = vi.fn();
    mountSheet({ autoStartProductKey: "single", onAutoStartSettled: settled });
    await waitFor(() => expect(trackFunnel).toHaveBeenCalledWith("payment_started"), { timeout: 4000 });
    expect(screen.queryByText(FREE_BOOK_UNAVAILABLE_LINE), "은퇴했는데 「무료 한 권은 이미 쓰셨어요」를 띄웠다").toBeNull();
    expect(claimFreeBook, "은퇴했는데 무료 발급을 불렀다").not.toHaveBeenCalled();
    expect(trackFunnel).not.toHaveBeenCalledWith("free_book_blocked");
  });

  it("🔴 이용권 칸은 그대로다 — 묶음을 이미 산 부모는 계속 쓴다", async () => {
    creditBalance = 2;
    mountSheet();
    await waitFor(() => expect(screen.getByText(/이용권 2장이 남아 있어요/)).toBeTruthy());
    expect(screen.getByRole("button", { name: /이용권 1장으로 이 책 열기/ })).toBeTruthy();
    noFreePromise("이용권 보유 시트");
  });

  it("측정: 은퇴한 동안 무료 한 권 칸들을 세지 않는다", async () => {
    mountSheet();
    await waitFor(() => expect(screen.getByRole("button", { name: new RegExp(`${DIGITAL_PRICE_LABEL} 결제하기`) })).toBeTruthy());
    expect(trackFunnel).not.toHaveBeenCalledWith("free_book_offered");
    expect(trackFunnel).not.toHaveBeenCalledWith("second_book_paywall");
  });
});

describe("챗 결제벽 — 두 분기 모두 값을 말한다", () => {
  it("비로그인: 가격 줄 = 「동화책 한 권 ₩… · 한 번 결제로 끝」", () => {
    render(<ChatPaywall pieces={[]} onPay={() => {}} onDismiss={() => {}} step="login" onLogin={() => {}} />);
    const p = Array.from(document.body.querySelectorAll("p")).find((el) => el.textContent === CHAT_PAYWALL_PRICE_LINE);
    expect(p, "새 가격 줄이 NBSP 까지 그대로 렌더되지 않았다").toBeTruthy();
    expect(CHAT_PAYWALL_PRICE_LINE).toContain(DIGITAL_PRICE_LABEL);
    noFreePromise("챗 결제벽 비로그인");
  });

  it("로그인: 버튼이 「… · ₩…」 — 자격 있음이 와도 무료 버튼이 아니다", () => {
    render(<ChatPaywall pieces={[]} onPay={() => {}} onDismiss={() => {}} step="gate" />);
    expect(bodyText()).toContain(DIGITAL_PRICE_LABEL);
    noFreePromise("챗 결제벽 로그인");
  });
});

it("책 버튼 밑 한 줄 = 미리보기 무료 · 한 권 값", () => {
  render(<FreeBookLine />);
  expect(bodyText()).toBe(BOOK_PREVIEW_PRICE_LINE);
  expect(BOOK_PREVIEW_PRICE_LINE).toContain(DIGITAL_PRICE_LABEL);
  noFreePromise("FreeBookLine");
});
