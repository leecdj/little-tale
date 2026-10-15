/**
 * checkoutSheetReopenKeyComposition.test.tsx — [Fix round 3 — Critical 1·2, 2026-08-31]
 * **부모와 자식 사이의 합성**을 재는 유일한 테스트.
 *
 * ## 왜 이 파일이 필요했나 (= Critical 2의 내용)
 * 이 브랜치에는 `CheckoutSheet`의 재오픈 리셋을 재는 테스트가 이미 둘 있었다:
 *   - `checkoutSheetResetTiming.test.tsx` — 시트를 **key 없이** 마운트하고 `open`만 토글한다.
 *   - `chatPaywallRenderWiring.test.ts` ⑪·⑬ — `key={checkoutRemountKey}`가 **소스에 있는지**만 본다.
 * 둘 다 초록이었는데 합성은 깨져 있었다. 실제 호출부(`PreviewStory`·`StoryStudio`)는
 * `key`와 `open`을 **같은 렌더에서 함께** 바꾸므로 시트가 `open=true`인 채로 새로 마운트되고,
 * 그러면 `useRef(open)` 기반 "이전 open"이 마운트 시점에 이미 true라 열림 본문이 통째로
 * 건너뛰어졌다 — 동의 이력 조회 0회, `requiresConsent`가 fail-closed 초기값 true에 고정,
 * 즉 **이미 동의한 재방문 구매자가 결제 때마다 체크박스를 다시 체크**했다.
 * 한쪽은 key를 안 쓰고 한쪽은 문자열만 봐서, **두 조각이 만나는 자리를 아무도 안 쟀다.**
 *
 * 그래서 이 파일의 규칙은 하나다 — **부모를 진짜로 만들어서 렌더한다.**
 * 아래 `RealParentShape`는 호출부와 같은 순서로 `useReopenKey(open)`를 호출하고 그 값을
 * `key`로 준다. 이 형태를 바꾸면 이 파일이 재는 것이 다시 가짜가 된다.
 *
 * ## 계약 둘
 *  ① **열림 1회 = `hasAgreedToCurrentTerms()` 정확히 1회.** 0회면 재동의 강요(전환 손실 +
 *     결제 경로에 `recordTermsAgreement()` 네트워크 왕복 1회 추가), 2회 이상이면 결제 화면이
 *     뜰 때마다 불필요한 왕복이 는다.
 *  ② **이미 동의한 계정에는 체크박스가 없다.** ①의 결과를 화면에서 확인하는 쪽 —
 *     조회를 부르기만 하고 결과를 안 쓰면 ①만으로는 안 잡힌다.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { useState } from "react";
import { render, screen, cleanup, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CheckoutSheet } from "./CheckoutSheet";
import { useReopenKey } from "@/hooks/useReopenKey";
import { hasAgreedToCurrentTerms } from "@/lib/legalConsent";

vi.mock("@/lib/funnelClient", () => ({ trackFunnel: vi.fn() }));
vi.mock("@/lib/legalConsent", () => ({
  hasAgreedToCurrentTerms: vi.fn(async () => true),
  recordTermsAgreement: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { email: "parent@example.com" },
    isAnonymous: false,
    isLoggedIn: true,
    loading: false,
  }),
}));
/* [2026-10-10] 결제 시트가 이용권 잔량을 센 뒤에 그린다 — 테스트는 «이용권 없음»으로 고정(네트워크 없이). */
vi.mock("@/hooks/useCreditBalance", () => ({ useCreditBalance: () => ({ balance: 0, refresh: () => {} }) }));
/* 이 시트는 「돈 안 내고 열 수 있나」를 **둘** 묻는다 — 이용권과 무료 한 권(ADR-0068). 둘 다
   막아야 테스트가 네트워크로 나가지 않고, 시트 몸통이 한 박자 뒤로 밀리지 않는다
   (`sheetReady` 가 둘을 **같은 한 번**에 기다린다). 여기선 「무료 자격 없음」이 기본 —
   이 파일들이 보는 것은 결제 경로다. */
vi.mock("@/hooks/useFreeBookOffer", () => ({ useFreeBookOffer: () => ({ offer: "unavailable", refresh: () => {} }) }));

afterEach(() => {
  cleanup();
  vi.mocked(hasAgreedToCurrentTerms).mockClear();
  vi.mocked(hasAgreedToCurrentTerms).mockResolvedValue(true);
});

/** 시트를 여닫는 외부 손잡이 — 부모의 setState를 밖으로 내보낸다. */
let setSheetOpen: (v: boolean) => void = () => {};

/**
 * 🔴 **호출부와 같은 모양이어야 한다.** `PreviewStory.tsx`·`StoryStudio.tsx`가 하는 것:
 *   const checkoutRemountKey = useReopenKey(open);
 *   <CheckoutSheet key={checkoutRemountKey} open={open} … />
 * key와 open이 **같은 렌더에서 함께** 바뀌는 것이 이 파일이 재려는 바로 그 성질이다.
 *
 * `adultVerifiedInitially`는 `StoryStudio`(챗 페이월)와 같이 true로 준다 — 동의 체크박스는
 * STEP 2에만 있어서, 어른 확인 화면에 머무르면 계약 ②를 아예 관측할 수 없다.
 */
const RealParentShape = () => {
  const [open, setOpen] = useState(false);
  setSheetOpen = setOpen;
  const checkoutRemountKey = useReopenKey(open);
  return (
    <MemoryRouter>
      <CheckoutSheet
        key={checkoutRemountKey}
        open={open}
        onOpenChange={setOpen}
        resolveStoryId={() => "db-1"}
        storyTitle="테스트 이야기"
        adultVerifiedInitially
        onAlreadyPaid={() => {}}
        onPaid={() => {}}
      />
    </MemoryRouter>
  );
};

/** 시트를 열고 `hasAgreedToCurrentTerms()`의 마이크로태스크까지 흘려보낸다. */
const openSheet = async () => {
  await act(async () => {
    setSheetOpen(true);
  });
};
const closeSheet = async () => {
  await act(async () => {
    setSheetOpen(false);
  });
};

/** STEP 2(결제 시트)에 도달했는지 — 여기가 아니면 체크박스 판정이 무의미하다. */
const payButton = () =>
  screen.queryAllByRole("button").find((b) => /결제하기/.test(b.textContent ?? ""));

describe("[Fix round 3 — Critical] CheckoutSheet × useReopenKey 합성", () => {
  it("실제 부모 모양(key + open 동시 전환)에서 동의 조회가 열림당 정확히 1회 불린다", async () => {
    render(<RealParentShape />);
    expect(vi.mocked(hasAgreedToCurrentTerms)).toHaveBeenCalledTimes(0);

    await openSheet();
    expect(payButton(), "STEP 2(결제 버튼)에 도달하지 못했다 — 아래 판정이 의미가 없다").toBeTruthy();
    expect(
      vi.mocked(hasAgreedToCurrentTerms),
      "동의 이력 조회가 열림 전이에서 불리지 않았다 — key 리마운트가 열림 감지를 무효화하면 " +
        "0회가 되고, requiresConsent가 fail-closed true에 고정돼 이미 동의한 유저도 재동의한다",
    ).toHaveBeenCalledTimes(1);

    // 닫았다 다시 연다 — 새 인스턴스가 서고, 조회는 그 열림에 대해 다시 정확히 1회.
    await closeSheet();
    await openSheet();
    expect(
      vi.mocked(hasAgreedToCurrentTerms),
      "재오픈에서 조회 횟수가 2가 아니다 — 0/1이면 재오픈이 조회를 건너뛴 것이고, " +
        "3 이상이면 한 번 여는 데 왕복이 여러 번 나간 것이다",
    ).toHaveBeenCalledTimes(2);
  });

  it("이미 동의한 계정에는 약관 체크박스가 뜨지 않는다", async () => {
    render(<RealParentShape />);
    await openSheet();
    expect(payButton()).toBeTruthy();
    expect(
      screen.queryByRole("checkbox"),
      "이미 동의한 계정인데 약관 체크박스가 떴다 — merge-base가 일부러 감추던 것이고" +
        "(재동의 강요 = 전환율 손실), 이 상태에서는 결제 경로에 recordTermsAgreement() " +
        "네트워크 왕복이 매번 하나 더 붙는다",
    ).toBeNull();
  });

  it("동의 이력이 없으면 같은 합성에서 체크박스가 뜬다(반대 방향 사각 방지)", async () => {
    vi.mocked(hasAgreedToCurrentTerms).mockResolvedValue(false);
    render(<RealParentShape />);
    await openSheet();
    expect(payButton()).toBeTruthy();
    expect(
      screen.queryByRole("checkbox"),
      "동의 이력이 없는데 체크박스가 없다 — requiresConsent를 무조건 false로 만드는 '수정'은 " +
        "동의 없는 결제를 허용한다(위 두 테스트만으로는 통과해 버린다)",
    ).not.toBeNull();
  });
});
