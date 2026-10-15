/**
 * chatPaywallFlow.test.tsx — [Task 8] 챗 페이월 **한 벌 흐름**: 패널 → 부모 게이트 → 결제 시트.
 *
 * ## 왜 이 파일이 필요한가 (수동 시나리오를 대신하는 범위)
 * 브리프의 수동 검증은 `CHAT_PAYWALL_Q3`(Edge env)를 켜고 실기 브라우저로 걷는 것이다.
 * 그 플래그는 **서버**에 있고 로컬에 Docker가 없어(supabase 로컬 스택 불가) 이 환경에서는
 * 켤 수 없다. 대신 그 플래그가 만드는 **관측 가능한 결과**(=클라이언트가 403을 받았을 때의
 * 화면과 그 다음 행동)를 여기서 실제 렌더로 걷는다. 서버 판정 자체는
 * `chatPaywallGate.test.ts`가, 403 배선은 `chatPaywallCallSiteWiring.test.ts`가 이미 잠근다.
 *
 * 여기서 지키는 것:
 *   ③ 부모 게이트 **오답이면 결제 버튼이 DOM에 없다**(숨김이 아니라 부재)
 *   ③' 정답이어야 결제 진입이 열린다 — 그리고 그때 시트는 **어른 확인을 다시 묻지 않는다**
 *      (같은 어른 확인을 연달아 두 번 시키지 않는다)
 *   문구 플래그 ON에서 CTA가 새 모델 문구로 바뀐다(그리고 그것이 유일한 변화다)
 *
 * 🔴 [Task 5, 2026-09-04 — 점화 리허설 F1 반영] ③' 테스트(99번째 줄 부근)는 `vi.stubEnv`
 * 없이 렌더해 **ambient 빌드 env를 그대로 물려받았다** — `.env`에
 * `VITE_CHAT_PAYWALL_Q3=on`이 있는 채로 돌리면(점화 리허설이 실제로 한 상태) `RefundNotice`가
 * ON 문구("단순 변심 환불은 제한돼요")를 그려 OFF 문구를 찾는 `/환불이 제한/`이 빗나가
 * 실패했다. 이 테스트의 진짜 목적은 문구 변형이 아니라 **플로우**(부모 게이트 통과 →
 * 시트가 어른 확인 없이 열림 → 법정 고지 3종이 실제로 서 있음)라 어느 문구 변형이든
 * "환불 제한 고지가 존재한다"만 확인하면 충분하다. 그래서 옵션 1(명시적 스텁)을 택해
 * `VITE_CHAT_PAYWALL_Q3`를 undefined로 고정한다 — 문구 변형 자체(ON/legacy 분기)는 이미
 * 아래 "문구 플래그 ON이면…" 두 테스트가 각자 스텁해서 전담하므로, 여기 ON 짝을 또 만드는
 * 것(옵션 2)은 중복이다.
 */
import { useState } from "react";
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ChatPaywall } from "./ChatPaywall";
import { CheckoutSheet } from "./CheckoutSheet";
import { STORYBOOK_PAGE_COUNT } from "@/lib/storyConstants";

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
vi.mock("@/lib/legalConsent", () => ({
  hasAgreedToCurrentTerms: vi.fn(async () => false),
  recordTermsAgreement: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { email: "parent@example.com" }, isAnonymous: false, isLoggedIn: true, loading: false }),
}));
/* [2026-10-10] 결제 시트가 이용권 잔량을 센 뒤에 그린다 — 테스트는 «이용권 없음»으로 고정(네트워크 없이). */
vi.mock("@/hooks/useCreditBalance", () => ({ useCreditBalance: () => ({ balance: 0, refresh: () => {} }) }));
/* 이 시트는 「돈 안 내고 열 수 있나」를 **둘** 묻는다 — 이용권과 무료 한 권(ADR-0068). 둘 다
   막아야 테스트가 네트워크로 나가지 않고, 시트 몸통이 한 박자 뒤로 밀리지 않는다
   (`sheetReady` 가 둘을 **같은 한 번**에 기다린다). 여기선 「무료 자격 없음」이 기본 —
   이 파일들이 보는 것은 결제 경로다. */
vi.mock("@/hooks/useFreeBookOffer", () => ({ useFreeBookOffer: () => ({ offer: "unavailable", refresh: () => {} }) }));

const PROBLEM = { a: 27, b: 15, answer: 42 };

/** StoryStudio가 마운트하는 것과 **같은 조합**을 세운다(그 화면의 두 줄을 그대로 옮긴 것). */
const StudioPair = () => {
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  return (
    <MemoryRouter>
      <ChatPaywall
        pieces={PIECES}
        onPay={() => setCheckoutOpen(true)}
        onDismiss={() => {}}
      />
      <CheckoutSheet
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        resolveStoryId={() => "db-1"}
        /* 🔴 [2026-09-16] `adultVerifiedInitially`를 **더 이상 안 넘긴다**(=false).
           게이트가 패널에서 시트로 옮겨왔으므로 챗 경로의 어른 확인은 **여기가 유일한 자리**다.
           true로 되돌리면 결제창이 어른 확인 **없이** 열린다 — 그게 이 파일이 막는 것이다. */
        parentGateProblem={PROBLEM}
        /* [점화 Phase 1 Task 2] StoryStudio가 실제로 넘기는 값과 같은 모양이어야 이 파일이
           재는 "한 벌 흐름"이 진짜다 — 빠뜨리면 이 테스트는 존재하지 않는 legacy 문구를 본다. */
        variant="chatPaywall"
        onAlreadyPaid={() => {}}
        onPaid={() => {}}
      />
    </MemoryRouter>
  );
};

beforeEach(() => { vi.unstubAllEnvs(); });
afterEach(cleanup);

describe("[Task 8] 챗 페이월 → 부모 게이트 → 결제 시트", () => {
  /**
   * 🔴 [2026-09-16 편집장 지시 · 결정 6] **순서가 뒤집혔다 — 그러나 방어선은 그대로다.**
   *
   * 옛 흐름: 패널에서 어른 확인 → 풀어야 결제 버튼 → 시트(어른 확인 건너뜀).
   * 새 흐름: 패널에서 **가격·CTA 먼저** → 누르면 시트 → **시트에서 어른 확인**.
   *
   * 즉 어른 확인은 **없어진 것이 아니라 한 칸 뒤로 갔다.** 아래 넷이 그 사실을 잠근다.
   * ⚠️ 시트의 게이트는 **`ParentGate`(곱셈구구 6~9단 · ADR-0056)**이지 `ParentalGate`(2초
   *    꾹 누르기)가 아니다 — ADR-0053 D6이 그 통일을 기각했다(민법 5조 · EU UCPD 부칙 I 28항).
   *    여덟 살에게 2초 누르기는 장벽이 아니다.
   */
  it("🔴 결제하기를 눌러도 어른 확인 없이는 결제 단계에 못 간다 — 게이트가 시트에 선다", async () => {
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", undefined);
    render(<StudioPair />);
    // 패널엔 게이트가 없다 — 가격과 CTA가 먼저다
    expect(screen.queryByLabelText("답")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /받기/ }));
    // 시트가 열렸고, 거기 **부모 게이트**가 서 있다
    await screen.findByRole("dialog");
    expect(screen.getByLabelText("답"), "시트에 부모 게이트가 없다 — 어른 확인이 통째로 사라졌다").toBeTruthy();
    // 아직 결제 단계가 아니다
    expect(screen.queryByRole("button", { name: /결제하기/ })).toBeNull();
  });

  it("🔴 시트의 게이트는 «곱셈구구»다 — 꾹 누르기로 바뀌면 여덟 살이 통과한다", async () => {
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", undefined);
    render(<StudioPair />);
    fireEvent.click(screen.getByRole("button", { name: /받기/ }));
    await screen.findByRole("dialog");
    // 곱셈 게이트의 지문: 답 입력칸 + 「확인」 버튼. 꾹 누르기면 둘 다 없다.
    expect(screen.getByLabelText("답")).toBeTruthy();
    expect(screen.getByRole("button", { name: "확인" })).toBeTruthy();
    /**
     * 🔴 [ADR-0056] **화면에 실제로 «×»가 뜨는지**를 잠근다 — 생성기만 곱셈으로 바꾸고
     * 렌더가 «+»로 남으면 부모가 틀린 답을 넣는다(화면과 채점이 갈린다). 생성기 계약은
     * `ParentGate.test.tsx`가 따로 잰다; 여기는 **보이는 것**이 소관이다.
     */
    expect(screen.getByText(/×/), "게이트가 화면에 곱셈 기호를 안 보여준다").toBeTruthy();
    expect(screen.queryByText(/\d+\s*\+\s*\d+/), "덧셈 기호가 남아 있다 — ADR-0056 이전 형태").toBeNull();
    expect(
      screen.queryByText(/꾹/),
      "시트가 꾹 누르기 게이트로 바뀌었다 — ADR-0053 D6이 기각한 통일이다",
    ).toBeNull();
  });

  it("③ 오답을 여러 번 넣어도 결제 단계로 못 간다", async () => {
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", undefined);
    render(<StudioPair />);
    fireEvent.click(screen.getByRole("button", { name: /받기/ }));
    await screen.findByRole("dialog");
    for (const wrong of ["1", "40", "43", "420"]) {
      fireEvent.change(screen.getByLabelText("답"), { target: { value: wrong } });
      fireEvent.click(screen.getByRole("button", { name: "확인" }));
    }
    expect(screen.getByText("답이 맞지 않아요.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /결제하기/ })).toBeNull();
  });

  it("③' 정답이면 시트가 결제 단계로 넘어간다", async () => {
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", undefined);
    render(<StudioPair />);
    fireEvent.click(screen.getByRole("button", { name: /받기/ }));
    await screen.findByRole("dialog");
    fireEvent.change(screen.getByLabelText("답"), { target: { value: String(PROBLEM.answer) } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    expect(await screen.findByRole("button", { name: /결제하기/ })).toBeTruthy();
  });

  /**
   * 🔴 [재무장 — 옛 `chatPaywallGateRearm.test.tsx`의 계약이 여기로 옮겨왔다]
   *
   * 옛 결함: 「부모가 덧셈을 풀고 → 시트가 열리고 → 부모가 취소」하면 `ChatPaywall`의
   * `passed`가 true로 남아 결제 버튼이 노출된 채 서 있었다 — 다음에 만지는 사람은 대개 아이다.
   * 지금은 `passed` 자체가 없고(패널은 늘 CTA를 보인다), 방어선은 **시트가 열릴 때마다
   * 어른 확인을 처음부터 받는 것**이다. 그 성질이 살아 있는지 여기서 잰다.
   */
  it("🔴 시트를 취소하고 다시 열면 어른 확인을 **처음부터** 다시 받는다", async () => {
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", undefined);
    render(<StudioPair />);
    fireEvent.click(screen.getByRole("button", { name: /받기/ }));
    await screen.findByRole("dialog");
    fireEvent.change(screen.getByLabelText("답"), { target: { value: String(PROBLEM.answer) } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    await screen.findByRole("button", { name: /결제하기/ });

    fireEvent.click(screen.getByRole("button", { name: "취소" }));
    fireEvent.click(screen.getByRole("button", { name: /받기/ }));
    await screen.findByRole("dialog");

    expect(
      screen.getByLabelText("답"),
      "취소하고 다시 열었는데 어른 확인이 안 선다 — 아이가 ₩9,900 결제 단계에 원탭으로 닿는다",
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /결제하기/ })).toBeNull();
  });

  it("문구 플래그 ON이면 CTA만 새 모델 문구로 바뀐다 (패널 본문은 그대로)", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    const [{ ChatPaywall: OnPaywall }, { CHAT_PAYWALL_CTA_ACTION }] = await Promise.all([
      import("./ChatPaywall"),
      import("@/lib/paywallCopy"),
    ]);
    expect(CHAT_PAYWALL_CTA_ACTION).toBe("끝까지 만들고 책 받기");
    render(
      <MemoryRouter>
        <OnPaywall pieces={PIECES} onPay={() => {}} onDismiss={() => {}} />
      </MemoryRouter>,
    );
    // [2026-09-16] 어른 확인이 시트로 옮겨가 CTA가 **첫 화면부터** 보인다 — 풀 것이 없다.
    expect(screen.getByRole("button", { name: /끝까지 만들고 책 받기/ })).toBeTruthy();
    // 즉시 인도를 암시하는 옛 문구가 CTA에 남아 있으면 안 된다.
    expect(screen.queryByRole("button", { name: /^전체 동화책 받기/ })).toBeNull();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  /**
   * [점화 Phase 1 Task 2, 2026-09-04] 결제 시트 제목·설명도 CTA와 같은 화면별 분기를 탄다.
   * `variant="chatPaywall"`(StoryStudio가 실제로 넘기는 값) + 플래그 ON일 때만 새 문구다.
   */
  it("문구 플래그 ON이면 챗 페이월 결제 시트의 제목·설명도 새 모델 문구로 바뀐다", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    const { CheckoutSheet: OnCheckoutSheet } = await import("./CheckoutSheet");
    render(
      <MemoryRouter>
        <OnCheckoutSheet
          open
          onOpenChange={() => {}}
          resolveStoryId={() => "db-1"}
          adultVerifiedInitially
          variant="chatPaywall"
          onAlreadyPaid={() => {}}
          onPaid={() => {}}
        />
      </MemoryRouter>,
    );
    const dialog = await waitFor(() => {
      const el = document.querySelector('[role="dialog"]');
      expect(el).toBeTruthy();
      return el!;
    });
    expect(dialog.textContent).toMatch(/남은 이야기와 동화책 받기/);
    /* 레거시 "전체 공개" 첫 줄이 아니라 **챗 페이월 첫 줄**이 떠야 한다는 것이 이 세 줄의 요점이다.
       문구 자체는 편집장 확정 2026-10-06 「안 B — 명사만」으로 갈렸다
       (종전: "본문 N페이지 + 삽화 N장 — 이야기를 마치면 전부"). 그래서 옛 문구가 다시 뜨면
       그것도 회귀다 — 아래 not.toMatch 가 그 방향을 잠근다.
       🔴 숫자는 상수에서 뽑는다. 10을 여기 박으면 책 분량이 바뀌는 날 이 테스트만 옛 수를 지킨다.
       `\\s*`로 재는 이유: 항목 안쪽 공백은 NBSP다(`checkoutProduct.ts`의 `NB` 주석) —
       일반 공백으로 재면 NBSP가 안 걸려 무음 실패한다. JS `\\s`는 NBSP를 포함한다. */
    const firstLine = new RegExp(
      `동화책\\s*${STORYBOOK_PAGE_COUNT}쪽,\\s*그림\\s*${STORYBOOK_PAGE_COUNT}장`,
    );
    expect(dialog.textContent).toMatch(firstLine);
    expect(dialog.textContent).not.toMatch(/, 전체 공개/);
    expect(dialog.textContent).not.toMatch(/이야기를 마치면 전부/);
    // [2026-09-04 코디네이터 지시] 서비스 제공기간 문구도 같은 축으로 갈린다 — 챗 페이월은
    // "남은 이야기가 모두 열려요"(책이 아직 없다는 사실을 반영).
    expect(dialog.textContent).toMatch(/남은 이야기가 모두 열려요/);
    expect(dialog.textContent).not.toMatch(/전체 동화책이 열려요/);
    // [Fix round 1, 2026-09-04 검수 지적] RefundNotice도 같은 화면·같은 렌더에서 함께
    // 확인한다 — 이 세 문구(제목·배달기간·환불고지)가 "같은 시트, 같은 순간"에 전부
    // 새 모델이어야 한다는 것이 이 통합 렌더 테스트의 요점이다.
    expect(dialog.textContent).toMatch(/단순 변심 환불은 제한/);
    expect(dialog.textContent).not.toMatch(/환불이 제한/);
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  /**
   * [편집장 확정 2026-10-06 「안 B — 명사만」] 값 목록의 **구조** 불변식.
   *
   * 왜 DOM 이 아니라 배열을 재나: 결제 시트 전체 textContent 에는 서비스 제공기간 줄의
   * 대시("결제 즉시 — 결제와 동시에…")가 들어 있어, 화면 전체에서 「대시 0」을 재면
   * 그 줄에 걸려 영원히 실패한다. 재야 하는 범위는 **값 목록 네 줄**이라 배열로 잰다.
   *
   * 여기서 잠그는 것 넷 — 편집장이 목업 셋을 보고 고른 그 모양 그대로다:
   *   ⑴ 대시(—) 0개      — 한 줄이 「무엇 — 왜 좋은지」 두 가지를 말하던 구조를 깼다
   *   ⑵ 「링크 하나로…」 없음 — 받는 «물건»이 아니라 할 수 있는 «행동»이라 뺐다
   *                          (🔴 공유 **기능**은 그대로 산다 — 목록에서만 뺀 것)
   *   ⑶ 설명절 없음        — 「교육 부록」·「이 책 전용」·「아이가 들려주는 이야기」
   *   ⑷ 네 줄             — 다섯째 줄이 다시 늘면 그게 회귀다
   *
   * ⚠️ `VITE_BOOK_TALK`도 함께 ON으로 둔다. 바로 위 렌더 테스트는 그 플래그를 안 켜서
   *    부록이 「낱말놀이 4쪽」 한 줄로 나오는데, **라이브는 켜져 있어** 「낱말놀이 2쪽,
   *    대화 카드 2쪽」이다. 라이브에서 실제로 보이는 쪽을 재지 않으면 의미가 없다.
   */
  it("[안 B] 챗 페이월 값 목록: 대시 0 · 링크줄 없음 · 설명절 없음 · 네 줄", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    vi.stubEnv("VITE_BOOK_TALK", "on");
    const mod = await import("@/lib/checkoutProduct");
    const stack = mod.CHECKOUT_VALUE_STACK_CHAT_PAYWALL;

    expect(stack).toHaveLength(4);
    const joined = stack.join(" / ");

    expect(joined).not.toMatch(/—/);
    expect(joined).not.toMatch(/링크/);
    for (const clause of ["교육 부록", "이 책 전용", "아이가 들려주는 이야기"]) {
      expect(joined).not.toContain(clause);
    }

    /* 부록 줄은 book-talk ON 모양이어야 한다. 숫자는 상수에서 — 여기 박으면 분량이 바뀌는 날
       이 테스트만 옛 수를 지킨다. 안쪽 공백은 NBSP라 `\\s*`로 잰다. */
    /* [2026-10-09 편집장] ON 뒤장 = 대화 카드 2장뿐 — 낱말놀이 절이 빠진다. */
    const { TALK_SLOTS } = await import("@/lib/storyConstants");
    expect(joined).toMatch(new RegExp(`대화\\s*카드\\s*${TALK_SLOTS}쪽`));
    expect(joined).not.toMatch(/낱말놀이/);

    /* 🔴 **레거시(PreviewStory)만** 이 판정의 대상이 아니다 — 플래그 OFF 롤백 경로가
       byte-identical 이어야 하므로(`checkoutCopySplit.test.ts` 머리 주석) 같은 ON 환경에서도
       레거시 배열은 옛 모양 그대로다. 이게 깨지면 롤백 경로가 조용히 함께 바뀐 것이다.
       ⚠️ **랜딩은 2026-10-07에 이쪽으로 넘어왔다** — 같은 네 줄이고 ON에서 문자열까지 같다
          (`landingValueStack.test.tsx`). 이 줄을 랜딩에도 적용된다고 읽지 말 것. */
    expect(mod.CHECKOUT_VALUE_STACK.join(" / ")).toMatch(/링크 하나로/);
    /* [2026-10-09] ON 뒤장에서 낱말놀이가 빠져 «교육 부록 …» 줄이 사라졌다 — 레거시의 «설명절 있는 꼴»은
       남은 대화 카드 줄의 설명절(«— 아이가 들려주는 이야기»)로 잰다. */
    expect(mod.CHECKOUT_VALUE_STACK.join(" / ")).toMatch(/아이가 들려주는 이야기/);

    vi.unstubAllEnvs();
    vi.resetModules();
  });

  /**
   * 위 테스트의 대조군 — 같은 플래그 ON 환경에서도 `variant="legacy"`(=PreviewStory)는
   * 오늘 문구를 유지해야 한다. 이게 깨지면 결제 즉시 완성본을 주는 화면이 "남은 이야기"를
   * 말하는 모순이 라이브에 뜬다.
   */
  it("문구 플래그 ON이어도 레거시 결제 시트(variant=\"legacy\")는 오늘 문구 그대로다", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    const { CheckoutSheet: OnCheckoutSheet } = await import("./CheckoutSheet");
    render(
      <MemoryRouter>
        <OnCheckoutSheet
          open
          onOpenChange={() => {}}
          resolveStoryId={() => "db-1"}
          adultVerifiedInitially
          variant="legacy"
          onAlreadyPaid={() => {}}
          onPaid={() => {}}
        />
      </MemoryRouter>,
    );
    const dialog = await waitFor(() => {
      const el = document.querySelector('[role="dialog"]');
      expect(el).toBeTruthy();
      return el!;
    });
    expect(dialog.textContent).toMatch(/전체 동화책 받기/);
    expect(dialog.textContent).toMatch(/, 전체 공개/);
    expect(dialog.textContent).not.toMatch(/남은 이야기와 동화책 받기/);
    /**
     * 🔴 [2026-09-04 코디네이터 지시 — 배달기간 누출 수정] **이 assert가 핵심이다.**
     * 이 시트는 `PreviewStory`(레거시)에서 열리는 화면이라 결제 시점에 책이 이미 완성돼
     * 있다 — 플래그가 켜져도 "남은 이야기가 모두 열려요"는 거짓이다("남은 이야기"가
     * 존재하지 않는다). 종전엔 이 자리가 플래그 전역 상수를 그대로 써서, 플래그 ON이면
     * 이 화면에도 챗 페이월 문장이 샜다(`SERVICE_DELIVERY_PERIOD_DETAIL_LEGACY` 도입으로
     * 수정) — 켜는 순서 문서(그룹 4 행 14)가 "프런트 먼저 켜도 안전하다"고 말하는 전제가
     * 바로 이 화면 분기이므로, 이 assert가 깨지면 그 전제 전체가 무너진다.
     */
    expect(dialog.textContent).toMatch(/전체 동화책이 열려요/);
    expect(dialog.textContent).not.toMatch(/남은 이야기가 모두 열려요/);
    /**
     * 🔴 [Fix round 1, 2026-09-04 검수 지적 — CRITICAL] **RefundNotice가 겪은 것과 같은
     * 결함, 한 줄 아래.** 이 assert가 이번 라운드의 핵심이다 — TermsConsent.tsx의
     * RefundNotice는 종전 플래그 하나로만 갈려서, 이 레거시(variant="legacy") 시트에서도
     * 플래그가 켜지면 "결제 즉시 다음 이야기가 열리므로 단순 변심 환불은 제한돼요"가
     * 떴다. 이 화면엔 "다음 이야기"가 없다(책이 이미 완성돼 있다) — 이 문단은 전상법
     * 17조 6항 요건 ①·②를 담당하는 법정 고지라, 결제 버튼 바로 옆에서 시험 사용을
     * 잘못 설명하는 것이 이 결함이 놓일 수 있는 가장 비싼 자리다. RefundNotice에
     * variant를 준 뒤에는 이 assert가 통과한다.
     */
    expect(dialog.textContent).toMatch(/환불이 제한/);
    expect(dialog.textContent).not.toMatch(/단순 변심 환불은 제한/);
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  /**
   * 🔴 [Fix round 2, 2026-09-04 코디네이터 지시] **STEP 1.5의 유일한 관측 가능 지점.**
   *
   * `CheckoutSheet.tsx:372` 언저리(STEP 1.5 · 어른 확인 화면)도 title·description을
   * `variant`로 분기하도록 고쳤는데, 그 커밋 이후에도 이 분기를 지키는 테스트가 하나도
   * 없었다 — 오늘 `StoryStudio`가 `adultVerifiedInitially`를 항상 true로 줘서 챗
   * 페이월이 STEP 1.5를 그릴 일이 없기 때문에(위 다른 테스트들은 전부
   * `adultVerifiedInitially` 시드로 STEP 2만 본다), 그 분기 자체를 렌더한 테스트가
   * 하나도 없었다. 그 branch를 레거시 리터럴로 되돌려도 vitest 412 · node 5451이 전부
   * 그대로 통과한다 — "고쳤지만 완전히 무방비"였다. 여기서 **STEP 1.5를 직접** 그린다
   * (`adultVerifiedInitially`를 생략 = 기본값 false, 어른 확인 전).
   *
   * sr-only description(`DIALOG_DESCRIPTION_CHAT_PAYWALL`)도 함께 잠근다 — 화면엔 안
   * 보이는 스크린리더 전용 문장이라 육안 검수로는 절대 못 잡는 자리다.
   */
  it(`[Fix round 2] STEP 1.5(어른 확인 전)도 variant="chatPaywall"이면 새 모델 제목·sr-only 설명을 쓴다`, async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    const { CheckoutSheet: OnCheckoutSheet } = await import("./CheckoutSheet");
    render(
      <MemoryRouter>
        <OnCheckoutSheet
          open
          onOpenChange={() => {}}
          resolveStoryId={() => "db-1"}
          variant="chatPaywall"
          onAlreadyPaid={() => {}}
          onPaid={() => {}}
        />
      </MemoryRouter>,
    );
    const dialog = await waitFor(() => {
      const el = document.querySelector('[role="dialog"]');
      expect(el).toBeTruthy();
      return el!;
    });
    // 어른 확인 전이라 STEP 1.5여야 한다 — ParentalGate가 보이고 결제하기 버튼은 없다.
    expect(dialog.textContent).not.toMatch(/결제하기/);
    expect(dialog.textContent).toMatch(/남은 이야기와 동화책 받기/);
    expect(dialog.textContent).not.toMatch(/^전체 동화책 받기/);
    // sr-only description — 화면엔 안 보여도 DOM 텍스트로는 존재한다(스크린리더가 읽는 문장).
    expect(dialog.textContent).toMatch(/남은 이야기를 이어서 만들고, 완성된 동화책을 내 책장에 저장합니다/);
    expect(dialog.textContent).not.toMatch(/^전체 \d+페이지 삽화를 완성해/);
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  /**
   * 위 테스트의 대조군 — 같은 STEP 1.5, variant="legacy"(PreviewStory 실제 값)는 플래그가
   * 켜져도 오늘 문구(제목·sr-only 설명 둘 다) 그대로여야 한다.
   */
  it(`[Fix round 2] STEP 1.5, variant="legacy"는 플래그 ON이어도 오늘 문구 그대로다`, async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    const { CheckoutSheet: OnCheckoutSheet } = await import("./CheckoutSheet");
    render(
      <MemoryRouter>
        <OnCheckoutSheet
          open
          onOpenChange={() => {}}
          resolveStoryId={() => "db-1"}
          variant="legacy"
          onAlreadyPaid={() => {}}
          onPaid={() => {}}
        />
      </MemoryRouter>,
    );
    const dialog = await waitFor(() => {
      const el = document.querySelector('[role="dialog"]');
      expect(el).toBeTruthy();
      return el!;
    });
    expect(dialog.textContent).toMatch(/전체 동화책 받기/);
    expect(dialog.textContent).not.toMatch(/남은 이야기와 동화책 받기/);
    expect(dialog.textContent).toMatch(/전체 \d+페이지 삽화를 완성해 내 책장에 저장합니다/);
    expect(dialog.textContent).not.toMatch(/남은 이야기를 이어서 만들고/);
    vi.unstubAllEnvs();
    vi.resetModules();
  });
});
