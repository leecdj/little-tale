/**
 * checkoutSheetResetTiming.test.tsx — [Fix round 1 — Important 1] "재오픈 리셋이 페인트
 * 전에 끝난다"는 실제 React 커밋 순서로 증명한다.
 *
 * ## 왜 render/fireEvent(testing-library)로는 증명이 안 되는가
 * RTL의 `render`·`fireEvent`는 내부적으로 `act()`로 감싸는데, `act()`는 **passive effect도
 * 강제로 플러시하고서야 반환한다** — 그래서 `useEffect`와 `useLayoutEffect`의 차이(페인트
 * 전 동기 실행 vs 페인트 후 비동기 실행)가 RTL 안에서는 관측되지 않는다(둘 다 render() 호출이
 * 끝나기 전에 이미 반영돼 있다). 이 파일은 그래서 RTL을 쓰지 않는다.
 *
 * ## 증명 방법 — flushSync
 * `react-dom`의 `flushSync`는 그 콜백이 만든 렌더·커밋·**layout effect**까지 동기로 끝내고서야
 * 반환한다(layout effect가 또 state를 바꾸면 그 재렌더까지 같은 호출 안에서 처리한다) — 이것이
 * "페인트 전"의 실제 계약이다. 반면 passive effect(`useEffect`)는 이 시점에 **아직 스케줄만
 * 되고 실행되지 않는다** — 그래서 `flushSync` 직후 DOM을 보면 둘의 차이가 그대로 드러난다.
 *
 * `ParentalGate`는 rAF 기반 꾹 누르기라 결정론적으로 몰기 번거로워, "어른확인을 이미 통과한
 * 상태"를 만드는 수단으로만 목(mock)한다 — ParentalGate 자체의 동작은 `ParentalGate.test.tsx`
 * 소관이고, 여기서 보는 건 오직 CheckoutSheet의 재오픈 리셋 타이밍이다.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { CheckoutSheet } from "./CheckoutSheet";

vi.mock("@/lib/funnelClient", () => ({ trackFunnel: vi.fn() }));
vi.mock("@/lib/legalConsent", () => ({
  // 항상 true — 이 테스트는 동의 체크박스 유무가 아니라 STEP 1.5 ↔ STEP 2 전환만 본다.
  hasAgreedToCurrentTerms: vi.fn(async () => true),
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
// ParentalGate의 rAF 꾹 누르기를 즉시-확인 버튼으로 대체 — "어른확인을 통과했다"는 사실만
// 필요하고, 그 확인 과정 자체의 타이밍은 이 파일의 관심사가 아니다.
vi.mock("@/components/ParentalGate", () => ({
  ParentalGate: ({ onVerified }: { onVerified: () => void }) => (
    <button type="button" data-testid="mock-pass" onClick={onVerified}>
      통과
    </button>
  ),
}));

let container: HTMLDivElement | null = null;
let root: Root | null = null;

afterEach(() => {
  if (root) flushSync(() => root!.unmount());
  if (container) container.remove();
  container = null;
  root = null;
});

// 🔴 Radix `Dialog`는 Portal로 내용을 `document.body` 아래(= `container` 바깥)에 그린다 —
// 조회는 `document.body` 전체를 봐야 한다.
/** STEP 2(결제 시트) 표식 — "결제하기" 버튼. STEP 1.5에는 이 텍스트가 없다. */
const hasStep2PayButton = () =>
  Array.from(document.body.querySelectorAll("button")).some((b) => /결제하기/.test(b.textContent ?? ""));
/** STEP 1.5(어른 확인) 표식 — mock ParentalGate 버튼. */
const hasStep15Gate = () => !!document.body.querySelector('[data-testid="mock-pass"]');

describe("[Fix round 1 — Important 1] CheckoutSheet 재오픈 리셋 타이밍", () => {
  it("useLayoutEffect: 재오픈을 커밋하는 flushSync가 반환한 시점에 이미 STEP 1.5로 되돌아가 있다", () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    let setOpenExternal: (v: boolean) => void = () => {};
    const Harness = () => {
      const [open, setOpen] = useState(false);
      setOpenExternal = setOpen;
      return (
        <MemoryRouter>
          <CheckoutSheet
            open={open}
            onOpenChange={setOpen}
            resolveStoryId={() => "db-1"}
            adultVerifiedInitially={false}
            onAlreadyPaid={() => {}}
            onPaid={() => {}}
          />
        </MemoryRouter>
      );
    };

    flushSync(() => { root!.render(<Harness />); }); // 마운트(닫힘) — 이 시점 타이밍은 무관
    flushSync(() => { setOpenExternal(true); }); // 최초 오픈 — STEP 1.5로 뜬다
    expect(hasStep15Gate(), "최초 오픈은 STEP 1.5(어른확인)여야 한다").toBe(true);
    expect(hasStep2PayButton(), "최초 오픈에 결제 버튼이 보이면 안 된다").toBe(false);

    // 어른확인 통과 → STEP 2. mock 버튼 클릭도 React 이벤트라 flushSync로 감싸 동기 커밋시킨다.
    const passBtn = document.body.querySelector('[data-testid="mock-pass"]') as HTMLButtonElement;
    flushSync(() => { passBtn.click(); });
    expect(hasStep2PayButton(), "어른확인 통과 후 STEP 2(결제 버튼)가 떠야 한다").toBe(true);

    // 닫는다 — CheckoutSheet 자신은 언마운트되지 않는다(부모가 open prop만 내린다).
    // adultVerified state는 이 컴포넌트 인스턴스 안에 그대로 산다 — 버그의 전제.
    flushSync(() => { setOpenExternal(false); });

    // 🔴 재오픈 — 바로 이 순간이 검수자가 지목한 "한 프레임"이다. useLayoutEffect라면
    // 이 flushSync가 돌아온 시점에 이미 리셋된 STEP 1.5여야 한다(중간값을 관찰할 기회가
    // 브라우저에게 없다 — 페인트는 이 동기 블록이 다 끝난 뒤에야 일어난다).
    flushSync(() => { setOpenExternal(true); });

    expect(
      hasStep2PayButton(),
      "flushSync 직후에도 STEP 2(결제 버튼)가 남아 있다 — useLayoutEffect가 아니라면 " +
        "이 순간 브라우저가 그 프레임을 페인트할 수 있다(감사 P0-3 위반)",
    ).toBe(false);
    expect(
      hasStep15Gate(),
      "flushSync 직후 STEP 1.5(어른확인)로 돌아와 있어야 한다 — 리셋이 아직 안 됐다면 " +
        "useLayoutEffect가 useEffect로 되돌아간 것이다",
    ).toBe(true);
  });
});
