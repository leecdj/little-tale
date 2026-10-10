/**
 * 결제 시트 1·3·5권 선택 (묶음 Task 8 · ADR-0064 · 편집장 확정 A1 세로 카드 3장).
 *
 * 🔴 이 파일이 지키는 것 넷 — 전부 **다크패턴 금지**선 위에 있다:
 *
 *   ⑴ **기본은 1권.** 비싼 쪽을 미리 골라 두지 않는다.
 *   ⑵ **「할인」이라고 쓰지 않는다.** 우리는 «저렴»한 것이지 깎아 주는 게 아니다 —
 *      할인은 「원래 비싼데」를 함의하고, 그러면 정가가 부풀려졌다는 인상을 남긴다.
 *   ⑶ **플래그 OFF면 오늘과 완전히 같다.** 라디오가 아예 없다.
 *   ⑷ **고른 것이 결제 금액이다.** 화면과 청구가 갈리면 그게 가장 비싼 결함이다.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

/* [2026-10-10] 결제 시트는 로그인·이용권 확인이 끝난 뒤 그린다 — 이 파일은 «비로그인 · 이용권 없음»으로 고정(네트워크 없이). */
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, isAnonymous: false, isLoggedIn: false, loading: false }) }));
vi.mock("@/hooks/useCreditBalance", () => ({ useCreditBalance: () => ({ balance: "unavailable", refresh: () => {} }) }));

const sheetProps = {
  open: true as const,
  onOpenChange: () => {},
  resolveStoryId: () => "db-1",
  adultVerifiedInitially: true as const,
  variant: "chatPaywall" as const,
  onAlreadyPaid: () => {},
  onPaid: () => {},
};

const renderSheet = async () => {
  const { CheckoutSheet } = await import("./CheckoutSheet");
  render(
    <MemoryRouter>
      <CheckoutSheet {...sheetProps} />
    </MemoryRouter>,
  );
  return waitFor(() => {
    const el = document.querySelector('[role="dialog"]');
    expect(el).toBeTruthy();
    return el as HTMLElement;
  });
};

describe("결제 시트 — 1·3·5권 선택", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  /* ── 플래그 OFF — 오늘과 같다 ──────────────────────────── */

  it("🔴 플래그 OFF면 선택지가 **아예 없다** — 오늘 화면과 같다", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    /* 🔴 **OFF 를 명시한다.** 「안 켜면 꺼져 있겠지」로 두면 앞 파일이 남긴 env 가 그대로
       새어 들어온다 — `--no-file-parallelism` 으로 전체를 돌렸을 때 실제로 그랬다
       (단독 실행은 7/7 초록인데 전체에서만 이 한 건이 빨갰다). OFF 동작을 재는 테스트는
       OFF 를 **자기가** 세워야 한다. */
    vi.stubEnv("VITE_BUNDLE", "off");
    const dialog = await renderSheet();
    expect(dialog.querySelectorAll('[role="radio"]')).toHaveLength(0);
    expect(dialog.textContent).not.toMatch(/3권|5권|싸게|29,700/);
  });

  /* ── 플래그 ON ─────────────────────────────────────────── */

  it("기본 선택은 1권이다 — 비싼 쪽을 미리 골라 두지 않는다", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    vi.stubEnv("VITE_BUNDLE", "on");
    await renderSheet();
    const checked = (name: RegExp) =>
      screen.getByRole("radio", { name }).getAttribute("aria-checked");
    expect(checked(/1권/)).toBe("true");
    expect(checked(/3권/)).toBe("false");
    // [2026-10-10] 5권은 화면에서 뺐다(1권·3권만).
    expect(screen.queryByRole("radio", { name: /5권/ })).toBeNull();
  });

  it("🔴 취소선 금액은 **단품가 × 권수**다 — 우리가 정한 정가가 아니다", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    vi.stubEnv("VITE_BUNDLE", "on");
    const dialog = await renderSheet();
    // 3권 = 9,900 × 3 = 29,700 — 단품가에서 파생된 수다.
    // 🔴 여기에 상수를 박으면 작대기가 진짜 거짓이 된다(표시광고법 축).
    // ⚠️ `₩`를 빼먹으면 렌더가 맞는데도 빨개진다(실제로 한 번 그랬다).
    expect(dialog.textContent).toMatch(/₩29,700/);
  });

  it("🔴 「할인」이라는 낱말이 화면에 없다", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    vi.stubEnv("VITE_BUNDLE", "on");
    const dialog = await renderSheet();
    expect(dialog.textContent).not.toMatch(/할인/);
    expect(dialog.textContent).toMatch(/싸게/);
  });

  it("선택을 바꾸면 결제 버튼 금액이 따라온다", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    vi.stubEnv("VITE_BUNDLE", "on");
    await renderSheet();
    expect(screen.getByRole("button", { name: /₩9,900 결제하기/ })).toBeTruthy();

    fireEvent.click(screen.getByRole("radio", { name: /3권/ }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /₩23,700 결제하기/ })).toBeTruthy(),
    );

  });

  it("🔴 한 화면에 같은 금액이 두 번 뜨지 않는다 — 제목 줄 금액은 선택 카드가 대신한다", async () => {
    // 실측 2026-10-06: 선택지를 넣자 제목 줄의 ₩9,900 과 「동화책 1권」 카드의 ₩9,900 이
    // 나란히 떴다. 중복은 「무엇의 값인가」를 흐린다 — 묶음이 켜지면 제목 줄은 금액을 안 말한다.
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    vi.stubEnv("VITE_BUNDLE", "on");
    const dialog = await renderSheet();
    const count = (s: string) => (dialog.textContent ?? "").split(s).length - 1;
    // 1권 카드 1회 + 결제 버튼 1회 = 2회. 제목 줄까지 세면 3회가 된다.
    expect(count("₩9,900")).toBe(2);

    fireEvent.click(screen.getByRole("radio", { name: /3권/ }));
    await waitFor(() => {
      const text = dialog.textContent ?? "";
      expect(text).toMatch(/₩23,700 결제하기/);
      // 9,900 은 **단품 칸에만** 남는다 — 작대기 금액은 29,700 이다(5권은 화면에서 뺐다).
      expect(text.split("₩9,900").length - 1).toBe(1);
    });
  });

  /* ── 권당 가격은 **시트에만** ──────────────────────────── */

  it("권당 가격을 보여준다 — 결제 시트는 비교해도 되는 자리다", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    vi.stubEnv("VITE_BUNDLE", "on");
    const dialog = await renderSheet();
    // 23,700 / 3 = 7,900 (5권은 화면에서 뺐다)
    expect(dialog.textContent).toMatch(/7,900/);
  });
});
