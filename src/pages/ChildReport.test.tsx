/**
 * [2026-10-20 · ADR-0070] `/child-report` 흐름 — 인트로 → 열두 장면 → **결제벽** → (결제 뒤) 리포트.
 *
 * 무엇을 잠그나: ⑴결제 전에는 리포트 본문(오늘 밤·두 축)이 **안 보인다**(돈 받기 전에 다 주면 스모크가 재는 것이 없다)
 * ⑵결제벽은 유형 이름은 보여 준다(미리보기 약속) ⑶승인 뒤 `?paid=1` 로 돌아오면 세션의 답으로 리포트를 **다시 묻지 않고** 연다
 * ⑷퍼널 넷 + 유형이 쏘인다. 결제 시트·supabase 는 목 — 이 파일은 페이지의 단계 전환만 본다.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const trackFunnel = vi.fn();
vi.mock("@/lib/funnelClient", () => ({
  trackFunnel: (...a: unknown[]) => trackFunnel(...a),
  captureFunnelSource: () => {},
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, isAnonymous: false, loading: false }) }));
vi.mock("@/hooks/useNightChrome", () => ({ useNightChrome: () => {} }));
vi.mock("@/components/Footer", () => ({ Footer: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: async () => ({ data: { counts: { explorer: 40, pioneer: 20, artist: 30, observer: 10 }, total: 100 }, error: null }) } },
}));
/* 결제 시트 목 — variant 와 onPaid 만 본다. 실물은 `freeBookCheckout.test.tsx` 등이 본다. */
const sheetProps: Record<string, unknown>[] = [];
vi.mock("@/components/CheckoutSheet", () => ({
  CheckoutSheet: (p: Record<string, unknown>) => {
    sheetProps.push(p);
    return p.open ? <button type="button" onClick={() => (p.onPaid as (h: string) => void)("paid")}>MOCK-PAY {String(p.variant)}</button> : null;
  },
}));

import ChildReport from "./ChildReport";
import { CHILD_QUESTIONS, CREPORT_ANSWERS_KEY } from "@/lib/childReport";

const mount = (path = "/child-report") => render(
  <MemoryRouter initialEntries={[path]}><ChildReport /></MemoryRouter>,
);

const answerAll = () => {
  for (const q of CHILD_QUESTIONS) {
    const radios = screen.getAllByRole("radio", { name: q.options[0].label });
    fireEvent.click(radios[0]);
  }
};

describe("/child-report — 결제벽 앞뒤", () => {
  beforeEach(() => {
    sessionStorage.clear(); trackFunnel.mockClear(); sheetProps.length = 0;
    /* jsdom 에 없는 것만 채운다(`vitestSetup.ts` 원칙) — 단계가 바뀔 때 맨 위로 올리는 호출. */
    window.scrollTo = (() => {}) as typeof window.scrollTo;
  });
  afterEach(() => { cleanup(); });

  it("인트로 → 열두 장면 → 결제벽: 유형 이름은 보이고 리포트 본문은 안 보인다 · 퍼널 넷이 쏘인다", async () => {
    mount();
    expect(trackFunnel).toHaveBeenCalledWith("creport_view");
    fireEvent.change(screen.getByPlaceholderText("예: 서아"), { target: { value: "민준" } });
    fireEvent.click(screen.getByRole("button", { name: "2분 만에 알아보기" }));
    answerAll();
    expect(trackFunnel).toHaveBeenCalledWith("creport_started");
    /* 마지막 장면을 고르면 450ms 뒤 결제벽 — 실제 타이머로 기다린다(가짜 타이머는 waitFor 와 엇갈린다). */
    await waitFor(() => expect(screen.getByRole("button", { name: /9,900원에 전부 열기/ })).toBeTruthy(), { timeout: 2000 });
    expect(screen.getByText(/^민준이는 /)).toBeTruthy();
    expect(sessionStorage.getItem("creport_name_v1")).toBe("민준");
    expect(screen.queryByText("오늘 밤 한 가지")).toBeNull();
    expect(trackFunnel).toHaveBeenCalledWith("creport_done");
    expect(trackFunnel.mock.calls.some(([s]) => String(s).startsWith("creport_type_"))).toBe(true);
    expect(trackFunnel).not.toHaveBeenCalledWith("creport_paywall");

    fireEvent.click(screen.getByRole("button", { name: /9,900원에 전부 열기/ }));
    expect(trackFunnel).toHaveBeenCalledWith("creport_paywall");
    expect(sessionStorage.getItem("creport_pay_return_v1")).toBe("1");
    const open = sheetProps.filter((p) => p.open);
    expect(open.length).toBeGreaterThan(0);
    expect(open[0].variant).toBe("report");
    expect(open[0].loginFirst).toBeTruthy();

    /* mock 결제 — 리포트가 열리고 본문이 보인다. */
    fireEvent.click(screen.getByText(/MOCK-PAY report/));
    await waitFor(() => expect(screen.getByText("오늘 밤 한 가지")).toBeTruthy());
    expect(sessionStorage.getItem("creport_unlocked_v1")).toBe("1");
  });

  it("?paid=1 로 돌아오면 세션의 답으로 리포트를 바로 연다 — 열두 장면을 다시 묻지 않는다", async () => {
    const answers: Record<string, 1 | 5> = {};
    for (const q of CHILD_QUESTIONS) answers[q.id] = 5;
    sessionStorage.setItem(CREPORT_ANSWERS_KEY, JSON.stringify(answers));
    mount("/child-report?paid=1");
    await waitFor(() => expect(screen.getByText("오늘 밤 한 가지")).toBeTruthy());
    expect(screen.queryByRole("button", { name: "2분 만에 알아보기" })).toBeNull();
    expect(screen.getByText(/^우리 아이는 /)).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/같은 유형이/)).toBeTruthy());
  });

  it("답이 없는데 ?paid=1 이면 인트로다 — 빈 리포트를 그리지 않는다", () => {
    mount("/child-report?paid=1");
    expect(screen.getByRole("button", { name: "2분 만에 알아보기" })).toBeTruthy();
  });
});
