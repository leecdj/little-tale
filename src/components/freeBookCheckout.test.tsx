/**
 * freeBookCheckout.test.tsx — 결제 시트의 **무료 분기가 실제로 그려지고 동작하는지**. (ADR-0068)
 *
 * `freeBookCheckoutWiring.test.ts` 는 소스 **모양**을 쥔다(그 파일이 없으면 분기가 조용히
 * 뒤집힌다). 여기서 보는 것은 **행동**이다 — 모양이 맞아도 화면에 안 뜨거나, 눌러도 안 열리거나,
 * 402 를 먹고도 무료 칸이 남아 있을 수 있다. 둘 다 필요하다.
 *
 * 목(mock)은 `checkoutSheetResetTiming.test.tsx` 와 같은 벌을 쓴다 — 이 파일이 보는 것은
 * 어른 확인·동의·네트워크가 아니라 무료 분기 하나다.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CheckoutSheet } from "./CheckoutSheet";
import { PRIMARY } from "@/components/ui/button";
import {
  DIGITAL_PRICE_LABEL,
  FREE_BOOK_CTA,
  FREE_BOOK_OFFER_LINE,
  FREE_BOOK_UNAVAILABLE_LINE,
} from "@/lib/checkoutProduct";

/**
 * 🔴 **결제 진입의 관측점.** `handlePayment` 가 동의·어른확인을 통과한 직후, **await 보다 먼저**
 *    부른다(`CheckoutSheet.tsx:500`). 그래서 Toss 키 유무·mock 지연과 무관하게 즉시 관측된다.
 *
 * ⚠️ 초판은 `createPaymentOrder` 를 관측점으로 썼다 — **실패할 수 없는 단정이었다.** 그 함수는
 *    `if (tossClientKey)` 안에 있고(`CheckoutSheet.tsx:514`) 이 환경엔 `VITE_TOSS_CLIENT_KEY` 가
 *    없다(`.env`·`vitest.config.ts`·CI 전부). 가드를 지워도 호출되지 않으므로 `.not` 이 늘 참이다.
 *    미끼가 빨개진 것은 단정 때문이 아니라 **mock 결제가 1.5초를 기다리는 동안(`payments.ts:146`)
 *    `waitFor` 의 1초 기본 타임아웃이 먼저 터진** 우연이었다(검수 지적 — 실측으로 확인됐다).
 *    그 지연이 줄거나 `waitFor` 가 늘면 세 케이스가 조용히 초록이 된다.
 */
/**
 * 🪦 [2026-10-26 · ADR-0072] 무료 한 권은 은퇴했다(`FREE_BOOK_OFFERED === false`). 이 파일은 **휴면 경로**를 잰다 —
 * 스위치를 다시 켜는 날 무료 분기가 그대로 동작해야 한다. 그래서 스위치를 **켠 채로** 띄운다.
 * 꺼짐(실제) 계약 = `freeBookRetired.test.tsx`.
 */
vi.mock("@/lib/freeBookOffered", async (orig) => ({
  ...(await orig<typeof import("@/lib/freeBookOffered")>()),
  FREE_BOOK_OFFERED: true,
}));

const trackFunnel = vi.fn();
vi.mock("@/lib/funnelClient", () => ({ trackFunnel: (...a: unknown[]) => trackFunnel(...a) }));

/** 결제 진입이 시작되지 않았다 — 세 케이스가 공통으로 보는 것. */
const expectNoPaymentStart = (why: string) =>
  expect(trackFunnel, why).not.toHaveBeenCalledWith("payment_started");
vi.mock("@/lib/legalConsent", () => ({
  hasAgreedToCurrentTerms: vi.fn(async () => true),
  recordTermsAgreement: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { email: "parent@example.com" }, isAnonymous: false, isLoggedIn: true, loading: false }),
}));
vi.mock("@/components/ParentalGate", () => ({
  ParentalGate: ({ onVerified }: { onVerified: () => void }) => (
    <button type="button" data-testid="mock-pass" onClick={onVerified}>통과</button>
  ),
}));

/** 이용권 잔량 — 테스트마다 갈아끼운다(무료 칸이 이용권에 양보하는지 보려면 필요하다). */
let creditBalance: number | "loading" | "unavailable" = 0;
vi.mock("@/hooks/useCreditBalance", () => ({
  useCreditBalance: () => ({ balance: creditBalance, refresh: () => {} }),
}));

/** 무료 자격 — 서버 판정 자리. `'unavailable'` 은 「모른다」(비로그인·조회 실패)다. */
let freeOffer: unknown = "unavailable";
const refreshFree = vi.fn(() => { freeOffer = { eligible: false, reason: "already_granted", storyId: "db-1" }; });
vi.mock("@/hooks/useFreeBookOffer", () => ({
  useFreeBookOffer: () => ({ offer: freeOffer, refresh: refreshFree }),
}));

type ClaimResult = { result: "opened" | "already" | "used" | "error" };
const claimFreeBook = vi.fn<(storyId: string) => Promise<ClaimResult>>(async () => ({ result: "opened" }));
vi.mock("@/lib/freeBook", () => ({ claimFreeBook: (id: string) => claimFreeBook(id) }));

const markTabPaid = vi.fn();
vi.mock("@/lib/tabPaid", () => ({ markTabPaid: () => markTabPaid() }));

/* 네트워크 격리용 — 이 파일은 결제 서버 호출을 **관측하지 않는다**(위 `trackFunnel` 주석). */
vi.mock("@/lib/storyPersistence", () => ({
  createPaymentOrder: vi.fn(async () => ({ ok: false, error: "test-stub" })),
  confirmPayment: vi.fn(async () => ({ ok: true })),
  isAlreadyPaidOrder: () => false,
  spendStoryCredit: vi.fn(async () => ({ result: "none" })),
}));

const eligible = { eligible: true, reason: null, storyId: null };

const mount = (
  onPaid: () => void = () => {},
  extra: Partial<{ autoStartProductKey: "single"; onAutoStartSettled: () => void }> = {},
) =>
  render(
    <MemoryRouter>
      <CheckoutSheet
        open
        onOpenChange={() => {}}
        resolveStoryId={() => "db-1"}
        adultVerifiedInitially
        onAlreadyPaid={() => {}}
        onPaid={onPaid}
        {...extra}
      />
    </MemoryRouter>,
  );

/** 결제 버튼의 `variant` — 「주 버튼」은 `hero` 다. 클래스로 보는 게 아니라 **같지 않음**만 본다. */
const payButton = () =>
  Array.from(document.body.querySelectorAll("button")).find((b) => /결제하기/.test(b.textContent ?? ""));

beforeEach(() => {
  creditBalance = 0;
  freeOffer = "unavailable";
  claimFreeBook.mockClear();
  claimFreeBook.mockResolvedValue({ result: "opened" });
  markTabPaid.mockClear();
  refreshFree.mockClear();
  trackFunnel.mockClear();
});
afterEach(cleanup);

describe("결제 시트 · 무료 한 권 (ADR-0068)", () => {
  it("자격이 있으면 무료 칸과 안내 한 줄이 뜬다 — 가격 숫자는 문구가 아니라 상수에서 온다", async () => {
    freeOffer = eligible;
    mount();
    await waitFor(() => expect(screen.getByText(FREE_BOOK_CTA)).toBeTruthy());
    /* ⚠️ `getByText(문자열)` 로는 못 찾는다 — 이 문구의 「다음 책부터 ₩9,900」 구간이 **NBSP** 로
       묶여 있고(금액만 다음 줄에 혼자 남는 것을 막는다), RTL 기본 노멀라이저가 공백을 접으면서
       NBSP 를 일반 공백으로 바꾼다. 실측으로 여기서 한 번 틀렸다. `textContent` 를 그대로 본다 —
       **NBSP 가 DOM 에 살아 있는지까지 함께 확인**하는 셈이라 이쪽이 더 센 단정이다. */
    expect(
      Array.from(document.body.querySelectorAll("p")).some((el) => el.textContent === FREE_BOOK_OFFER_LINE),
      "안내 한 줄이 NBSP 까지 그대로 렌더되지 않았다",
    ).toBe(true);
    /* 🔴 가격 라벨이 안내 줄 안에 **들어 있어야** 한다 — 「다음 책부터」만 남고 금액이 빠지면
       부모가 다음 책 값을 모르는 채 무료를 받는다(그 상태로 떠나면 재구매를 판정할 수 없다). */
    expect(FREE_BOOK_OFFER_LINE).toContain(DIGITAL_PRICE_LABEL);
  });

  it("🔴 무료 칸이 떠 있으면 결제 버튼이 주 버튼(hero)을 양보한다 — 공짜로 열 수 있는 부모를 끌어당기지 않는다", async () => {
    freeOffer = eligible;
    mount();
    await waitFor(() => expect(screen.getByText(FREE_BOOK_CTA)).toBeTruthy());
    const pay = payButton();
    expect(pay, "결제 버튼이 없다").toBeTruthy();
    const freeBtn = screen.getByText(FREE_BOOK_CTA).closest("button");
    /* 🔴 **`className` 전체를 비교하면 안 된다** — 무료 버튼엔 `mt-2.5` 가 더 붙어 있어 두 문자열은
       `variant` 와 무관하게 **항상** 다르다. 초판이 그렇게 비교해서 결제 버튼을 `hero` 로
       되돌려도 초록이었다(검수 지적). `variant` 가 실제로 심는 클래스를 본다. */
    const heroMark = PRIMARY.split(" ")[0]; // "bg-gradient-to-r" — hero 전용
    expect(freeBtn?.className, "무료 버튼이 주 버튼(hero)이 아니다").toContain(heroMark);
    expect(pay?.className, "결제 버튼이 여전히 주 버튼이다 — 공짜로 열 수 있는 부모를 끌어당긴다").not.toContain(heroMark);
  });

  it("무료로 보기를 누르면 열리고, 이용권 경로와 같은 후속을 탄다(탭 플래그 · onPaid)", async () => {
    freeOffer = eligible;
    const onPaid = vi.fn();
    mount(onPaid);
    await waitFor(() => expect(screen.getByText(FREE_BOOK_CTA)).toBeTruthy());
    fireEvent.click(screen.getByText(FREE_BOOK_CTA));
    await waitFor(() => expect(onPaid).toHaveBeenCalledTimes(1));
    expect(claimFreeBook).toHaveBeenCalledWith("db-1");
    expect(markTabPaid).toHaveBeenCalledTimes(1);
    /* 🔴 **무료라고 말해야 한다.** 세 경로가 `onPaid` 하나를 공유하므로, 안 말하면 받는 화면이
       무료로 열린 책에 「결제 완료!」를 띄운다 — 돈을 안 낸 부모에게 거짓말이다(A5). */
    expect(onPaid, "무료로 열렸는데 결제로 알렸다").toHaveBeenCalledWith("free");
  });

  it("🔴 402(이미 썼다)면 무료로 열지 않고 그 이유를 말한다 — 「다시 시도」가 아니다", async () => {
    freeOffer = eligible;
    claimFreeBook.mockResolvedValue({ result: "used" });
    const onPaid = vi.fn();
    mount(onPaid);
    await waitFor(() => expect(screen.getByText(FREE_BOOK_CTA)).toBeTruthy());
    fireEvent.click(screen.getByText(FREE_BOOK_CTA));
    await waitFor(() => expect(screen.getByText(FREE_BOOK_UNAVAILABLE_LINE)).toBeTruthy());
    expect(onPaid, "열리지 않았는데 열렸다고 알렸다").not.toHaveBeenCalled();
    expect(markTabPaid, "열리지 않았는데 결제 플래그를 세웠다").not.toHaveBeenCalled();
    expect(refreshFree, "자격을 다시 세지 않는다 — 쓸 수 없는 무료 칸이 화면에 남는다").toHaveBeenCalled();
  });

  it("🔴 이용권이 있는 부모에게는 무료 칸을 보이지 않는다 — 「왜 내가 냈나」", async () => {
    freeOffer = eligible;
    creditBalance = 2;
    mount();
    await waitFor(() => expect(screen.getByText(/이용권 2장이 남아 있어요/)).toBeTruthy());
    expect(screen.queryByText(FREE_BOOK_CTA), "이미 낸 부모에게 무료 칸이 떴다").toBeNull();
  });

  /**
   * 🔴 **가장 비싼 자리** — 카카오 복귀 자동 결제. 여기 온 부모가 누른 버튼은
   *    `FREE_BOOK_LOGIN_CTA`(「…끝까지 무료로 보기」)다. 그래서 **세 상태 전부** 결제창을
   *    열지 않아야 한다. 초판은 `freeEligible` 만 보고 나머지 둘에서 열었다(검수 FAIL).
   *
   * 소스 정규식(`freeBookCheckoutWiring.test.ts`)은 가드의 **존재**만 본다 — 가드가
   * `handlePayment` 뒤로 밀려도, deps 에서 `freeOffer` 가 빠져도 초록이다. 그래서 행동으로 쥔다.
   */
  describe("🔴 카카오 복귀 자동 결제 — 무료를 약속한 버튼으로 들어왔다", () => {
    const autoStart = { autoStartProductKey: "single" as const };
    /* 🔴 **`waitFor` 기본 1초를 쓰면 안 된다.** 가드를 지우면 mock 결제가 1.5초를 기다리고
       (`payments.ts:146`) `onAutoStartSettled` 가 늦게 불려 **타임아웃으로** 빨개진다 — 그러면
       빨개지는 근거가 단정이 아니라 우연이 되고, 그 지연이 줄면 조용히 초록이 된다(검수 지적,
       실측 확인됨). 넉넉히 기다려 `settled` 는 반드시 오게 하고, **판정은 단정이 하게** 한다. */
    const settledOpts = { timeout: 4000 } as const;

    it("⑴ 받을 수 있다 → 결제창을 열지 않고 멈춘다 (발급도 묻지 않고 하지 않는다)", async () => {
      freeOffer = eligible;
      const settled = vi.fn();
      mount(() => {}, { ...autoStart, onAutoStartSettled: settled });
      await waitFor(() => expect(settled).toHaveBeenCalled(), settledOpts);
      expectNoPaymentStart("무료 자격이 있는데 결제를 시작했다");
      expect(claimFreeBook, "묻지 않고 무료 권한을 태웠다").not.toHaveBeenCalled();
      /* 🔴 **멈춘 이유까지 본다.** 초판은 「멈췄다 + 무료 칸이 있다」만 봤는데, `freeEligible`
         가드를 지우면 흐름이 아래 `typeof freeOffer === "object"` 로 떨어져 **받을 수 있는 부모에게
         「이미 쓰셨어요」를 띄우면서** 멈춘다 — 그래도 초판 단정은 전부 통과했다(미끼로 확인). */
      expect(
        screen.queryByText(FREE_BOOK_UNAVAILABLE_LINE),
        "받을 수 있는 부모에게 「이미 쓰셨어요」를 띄웠다",
      ).toBeNull();
      expect(screen.getByText(FREE_BOOK_CTA), "무료 칸이 안 뜬다 — 누를 자리가 없다").toBeTruthy();
    });

    it("⑵ 모른다(정식 계정 · 조회 실패) → 결제창을 열지 않는다 — 장애 한 번에 돈을 받지 않는다", async () => {
      freeOffer = "unavailable";
      const settled = vi.fn();
      mount(() => {}, { ...autoStart, onAutoStartSettled: settled });
      await waitFor(() => expect(settled).toHaveBeenCalled(), settledOpts);
      expectNoPaymentStart("자격을 모르는 채 결제를 시작했다 — 무료 권한이 있는 부모에게 돈을 받는 길이다");
    });

    it("⑶ 못 받는다 → 결제창을 열지 않고 **이유를 말한다** — 약속을 말 없이 거두지 않는다", async () => {
      freeOffer = { eligible: false, reason: "already_granted", storyId: "db-old" };
      const settled = vi.fn();
      mount(() => {}, { ...autoStart, onAutoStartSettled: settled });
      await waitFor(() => expect(screen.getByText(FREE_BOOK_UNAVAILABLE_LINE)).toBeTruthy(), settledOpts);
      expect(settled).toHaveBeenCalled();
      expectNoPaymentStart("「무료」를 누른 부모가 이유도 모른 채 결제창을 본다");
    });
  });

  it("자격을 모르거나(조회 실패) 없으면 오늘과 같다 — 결제 버튼만", async () => {
    for (const offer of ["unavailable", { eligible: false, reason: "has_paid_book", storyId: null }]) {
      freeOffer = offer;
      const { unmount } = mount();
      await waitFor(() => expect(payButton()).toBeTruthy());
      expect(screen.queryByText(FREE_BOOK_CTA), `모름/자격없음에 무료 칸이 떴다: ${JSON.stringify(offer)}`).toBeNull();
      unmount();
    }
  });
});
