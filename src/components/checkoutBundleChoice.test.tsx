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

  /* ── 플래그 ON (프로덕션) — 🪦 ADR-0072 묶음 판매 중단 ──────────────────────
     프로덕션은 `VITE_BUNDLE=on` 이다(약관 이용권 조항·이용권 쓰기가 그 스위치를 본다 — 끄지 않는다).
     그래도 **파는 목록이 단권 하나**라 고르기 보드가 안 뜨고, 단권 한 칸 화면이 깔끔하게 선다. */

  it("🔴 [ADR-0072] 플래그가 켜져 있어도 고르기 보드가 없다 — 한 칸짜리 «고르기»를 그리지 않는다", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    vi.stubEnv("VITE_BUNDLE", "on");
    const dialog = await renderSheet();
    expect(dialog.querySelectorAll('[role="radio"]')).toHaveLength(0);
    expect(dialog.querySelector('[role="radiogroup"]')).toBeNull();
    expect(dialog.textContent).not.toMatch(/3권|5권|싸게|23,700|34,500|7,900|29,700/);
  });

  it("🔴 [ADR-0072] 단권 ₩6,900 — 제목 줄 1회 + 결제 버튼 1회, 옛 값은 없다", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    vi.stubEnv("VITE_BUNDLE", "on");
    const dialog = await renderSheet();
    expect(screen.getByRole("button", { name: /₩6,900 결제하기/ })).toBeTruthy();
    const count = (x: string) => (dialog.textContent ?? "").split(x).length - 1;
    // 보드가 없으므로 제목 줄이 금액을 말하는 유일한 자리다(+ 결제 버튼).
    expect(count("₩6,900")).toBe(2);
    expect(dialog.textContent).not.toMatch(/9,900/);
  });

  it("🔴 [ADR-0072] 플래그 OFF 와 ON 이 같은 화면이다 — 판매 목록이 하나면 스위치가 화면을 바꾸지 않는다", async () => {
    const textWith = async (flag: string) => {
      vi.resetModules();
      vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
      vi.stubEnv("VITE_BUNDLE", flag);
      const dialog = await renderSheet();
      const t = (dialog.textContent ?? "").replace(/radix-:[^:]+:/g, "");
      cleanup();
      return t;
    };
    expect(await textWith("on")).toBe(await textWith("off"));
  });
});
