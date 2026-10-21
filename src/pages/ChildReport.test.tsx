/**
 * [2026-10-21 · ADR-0071] `/child-report` 흐름 — 인트로 → 열두 장면 → **리포트 전체(무료)** → 아이와 동화 만들기.
 *
 * 무엇을 잠그나: ⑴결제벽이 없다 — 열두 장면 끝이면 리포트 본문(오늘 밤·두 축)이 바로 보인다
 * ⑵「아이와 동화 만들기」가 `creport_cta_clicked` 를 쏘고 `/?lp=k` 로 간다 ⑶같은 탭에서 다시 열면 세션의 답으로 리포트를
 * **다시 묻지 않고** 연다(이때 `creport_done` 을 또 쏘지 않는다) ⑷퍼널 셋 + 유형이 쏘인다. supabase 는 목.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

const trackFunnel = vi.fn();
vi.mock("@/lib/funnelClient", () => ({
  trackFunnel: (...a: unknown[]) => trackFunnel(...a),
  captureFunnelSource: () => {},
}));
vi.mock("@/hooks/useNightChrome", () => ({ useNightChrome: () => {} }));
vi.mock("@/components/Footer", () => ({ Footer: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: async () => ({ data: { counts: { explorer: 40, pioneer: 20, artist: 30, observer: 10 }, total: 100 }, error: null }) } },
}));

import ChildReport from "./ChildReport";
import { CHILD_QUESTIONS, CREPORT_ANSWERS_KEY } from "@/lib/childReport";

const Where = () => { const l = useLocation(); return <p data-testid="where">{l.pathname + l.search}</p>; };
const mount = (path = "/child-report") => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/child-report" element={<ChildReport />} />
      <Route path="*" element={<Where />} />
    </Routes>
  </MemoryRouter>,
);

const answerAll = () => {
  for (const q of CHILD_QUESTIONS) {
    const radios = screen.getAllByRole("radio", { name: q.options[0].label });
    fireEvent.click(radios[0]);
  }
};

describe("/child-report — 무료 리포트 → 동화", () => {
  beforeEach(() => {
    sessionStorage.clear(); trackFunnel.mockClear();
    /* jsdom 에 없는 것만 채운다(`vitestSetup.ts` 원칙) — 단계가 바뀔 때 맨 위로 올리는 호출. */
    window.scrollTo = (() => {}) as typeof window.scrollTo;
  });
  afterEach(() => { cleanup(); });

  it("인트로 → 열두 장면 → 리포트가 바로 열린다(결제벽 없음) · 퍼널 셋 + 유형 · 동화 CTA 는 /?lp=k", async () => {
    mount();
    expect(trackFunnel).toHaveBeenCalledWith("creport_view");
    expect(screen.queryByText(/9,900/)).toBeNull();
    fireEvent.change(screen.getByPlaceholderText("예: 서아"), { target: { value: "민준" } });
    fireEvent.click(screen.getByRole("button", { name: "2분 만에 알아보기" }));
    answerAll();
    expect(trackFunnel).toHaveBeenCalledWith("creport_started");
    /* 마지막 장면을 고르면 450ms 뒤 리포트 — 실제 타이머로 기다린다(가짜 타이머는 waitFor 와 엇갈린다). */
    await waitFor(() => expect(screen.getByText("오늘 밤 한 가지")).toBeTruthy(), { timeout: 2000 });
    expect(screen.getByText(/^민준이는 /)).toBeTruthy();
    expect(sessionStorage.getItem("creport_name_v1")).toBe("민준");
    expect(trackFunnel.mock.calls.filter(([s]) => s === "creport_done")).toHaveLength(1);
    expect(trackFunnel.mock.calls.some(([s]) => String(s).startsWith("creport_type_"))).toBe(true);
    expect(trackFunnel).not.toHaveBeenCalledWith("creport_paywall");
    await waitFor(() => expect(screen.getByText(/같은 유형이/)).toBeTruthy());

    fireEvent.click(screen.getByRole("button", { name: /아이와 동화 만들기/ }));
    expect(trackFunnel).toHaveBeenCalledWith("creport_cta_clicked");
    expect(screen.getByTestId("where").textContent).toBe("/?lp=k");
  });

  it("같은 탭에서 다시 열면 세션의 답으로 리포트를 바로 연다 — 열두 장면을 다시 묻지 않고, 끝 단계를 또 세지 않는다", async () => {
    const answers: Record<string, 1 | 5> = {};
    for (const q of CHILD_QUESTIONS) answers[q.id] = 5;
    sessionStorage.setItem(CREPORT_ANSWERS_KEY, JSON.stringify(answers));
    mount();
    await waitFor(() => expect(screen.getByText("오늘 밤 한 가지")).toBeTruthy());
    expect(screen.queryByRole("button", { name: "2분 만에 알아보기" })).toBeNull();
    expect(screen.getByText(/^우리 아이는 /)).toBeTruthy();
    expect(trackFunnel).not.toHaveBeenCalledWith("creport_done");
  });

  it("엄마 유형도 알아보기 → /parenting-test", async () => {
    const answers: Record<string, 1 | 5> = {};
    for (const q of CHILD_QUESTIONS) answers[q.id] = 1;
    sessionStorage.setItem(CREPORT_ANSWERS_KEY, JSON.stringify(answers));
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "엄마 유형도 알아보기" }));
    expect(screen.getByTestId("where").textContent).toBe("/parenting-test");
  });

  it("답이 없으면 인트로다 — 빈 리포트를 그리지 않는다", () => {
    mount("/child-report?paid=1");
    expect(screen.getByRole("button", { name: "2분 만에 알아보기" })).toBeTruthy();
  });
});
