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
 *      (같은 덧셈을 연달아 두 번 시키지 않는다)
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

const PROBLEM = { a: 27, b: 15, answer: 42 };

/** StoryStudio가 마운트하는 것과 **같은 조합**을 세운다(그 화면의 두 줄을 그대로 옮긴 것). */
const StudioPair = () => {
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  return (
    <MemoryRouter>
      <ChatPaywall
        pieces={PIECES}
        problem={PROBLEM}
        onPay={() => setCheckoutOpen(true)}
        onDismiss={() => {}}
      />
      <CheckoutSheet
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        resolveStoryId={() => "db-1"}
        adultVerifiedInitially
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
  it("③ 오답이면 결제 버튼이 **DOM에 없다** — 그리고 오답 문구가 뜬다", () => {
    const { container } = render(<StudioPair />);
    fireEvent.change(screen.getByLabelText("답"), { target: { value: "41" } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    expect(screen.getByText("답이 맞지 않아요.")).toBeTruthy();
    // 숨김이 아니라 부재 — CSS로 가리는 회귀를 잡으려면 innerHTML을 봐야 한다.
    expect(container.innerHTML).not.toMatch(/받기/);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it("③ 오답을 여러 번 넣어도 결제로 못 간다", () => {
    const { container } = render(<StudioPair />);
    for (const wrong of ["1", "40", "43", "420"]) {
      fireEvent.change(screen.getByLabelText("답"), { target: { value: wrong } });
      fireEvent.click(screen.getByRole("button", { name: "확인" }));
    }
    expect(container.innerHTML).not.toMatch(/받기/);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it("③' 정답이면 결제 버튼이 뜨고, 누르면 시트가 **어른 확인 없이** 결제 단계로 열린다", async () => {
    // [Task 5] 이 테스트는 문구 변형이 아니라 플로우를 잰다 — ambient env에 기대지 않고
    // 명시적으로 끈다(파일 상단 주석 참조). ON 문구 자체는 아래 두 테스트가 전담한다.
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", undefined);
    render(<StudioPair />);
    fireEvent.change(screen.getByLabelText("답"), { target: { value: String(PROBLEM.answer) } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));

    fireEvent.click(screen.getByRole("button", { name: /받기/ }));
    const dialog = await waitFor(() => {
      const el = document.querySelector('[role="dialog"]');
      expect(el).toBeTruthy();
      return el!;
    });
    // 어른 확인(STEP 1.5)을 또 묻지 않는다 — 방금 패널에서 받았다.
    expect(dialog.textContent).not.toMatch(/보호자 확인이 필요해요/);
    // 결제 단계의 필수 고지가 전부 서 있다(심사 요건 — 시트가 한 벌이라는 것의 실증).
    expect(dialog.textContent).toMatch(/서비스 제공기간/);
    expect(dialog.textContent).toMatch(/환불이 제한/);
    expect(dialog.textContent).toMatch(/결제하기/);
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
        <OnPaywall pieces={PIECES} problem={PROBLEM} onPay={() => {}} onDismiss={() => {}} />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("답"), { target: { value: String(PROBLEM.answer) } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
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
    // 레거시 "전체 공개" 첫 줄이 아니라 챗 페이월 첫 줄("이야기를 마치면 전부")이 떠야 한다.
    expect(dialog.textContent).toMatch(/이야기를 마치면 전부/);
    expect(dialog.textContent).not.toMatch(/, 전체 공개/);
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
