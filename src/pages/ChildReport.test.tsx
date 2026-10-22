/**
 * [2026-10-21 · ADR-0071 · 벤치마크 회신 E2-A·E3-A·E5-B] `/child-report` 흐름.
 *
 * 무엇을 잠그나: ⑴한 화면 한 장면(n/12 · «서아는 이럴 때 어떻게 하나요?») ⑵열두 장면 끝 → 결과(이름 두 단어 + 키워드 여섯 +
 * «이런 아이예요») ⑶비로그인은 장 둘째부터 카카오 1탭 잠금 ⑷로그인이면 «이럴 땐 이렇게» + «지금 키워 주면 좋은 것» + 책 버튼 둘 —
 * 15분은 주제·이름·방법을 실은 표식을 세우고 `/` 로 간다 ⑸같은 탭에서 다시 열면 장면을 다시 묻지 않고 끝 단계를 또 세지 않는다.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

const trackFunnel = vi.fn();
vi.mock("@/lib/funnelClient", () => ({
  trackFunnel: (...a: unknown[]) => trackFunnel(...a),
  captureFunnelSource: () => {},
}));
let loggedIn = false;
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: loggedIn ? { id: "u" } : null, isAnonymous: false, isLoggedIn: loggedIn, loading: false }) }));
const startKakao = vi.fn(async () => true);
vi.mock("@/lib/quickPayLogin", () => ({ startKakaoForQuickPay: (...a: unknown[]) => startKakao(...(a as [])) }));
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
const seed = (v: 1 | 5) => { const a: Record<string, 1 | 5> = {}; for (const q of CHILD_QUESTIONS) a[q.id] = v; sessionStorage.setItem(CREPORT_ANSWERS_KEY, JSON.stringify(a)); };

describe("/child-report — 무료 리포트 → 카카오 잠금 → 동화", () => {
  beforeEach(() => {
    sessionStorage.clear(); trackFunnel.mockClear(); startKakao.mockClear(); loggedIn = false;
    window.scrollTo = (() => {}) as typeof window.scrollTo;
  });
  afterEach(() => { cleanup(); });

  it("한 화면 한 장면 → 결과(이름 두 단어 · 키워드 여섯) · 비로그인은 카카오 잠금", async () => {
    mount();
    expect(trackFunnel).toHaveBeenCalledWith("creport_view");
    expect(screen.getByRole("heading", { name: "우리 아이에게 지금 필요한 건 뭘까요?" })).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("예: 서아"), { target: { value: "민준" } });
    fireEvent.click(screen.getByRole("button", { name: "2분 만에 알아보기" }));
    for (let i = 0; i < CHILD_QUESTIONS.length; i++) {
      const q = CHILD_QUESTIONS[i];
      await waitFor(() => expect(screen.getByText(`${i + 1} / ${CHILD_QUESTIONS.length}`)).toBeTruthy());
      expect(screen.getByText("민준이는 이럴 때 어떻게 하나요?")).toBeTruthy();
      expect(screen.getAllByRole("radiogroup")).toHaveLength(1);
      fireEvent.click(screen.getByRole("radio", { name: q.options[0].label }));
    }
    await waitFor(() => expect(screen.getByLabelText("키워드")).toBeTruthy(), { timeout: 2000 });
    expect(screen.getAllByRole("listitem").length).toBeGreaterThan(0);
    expect(screen.getByText(/^민준이는 \S+ \S+$/)).toBeTruthy();
    expect(trackFunnel.mock.calls.filter(([s]) => s === "creport_done")).toHaveLength(1);
    expect(screen.getByText("이런 아이예요")).toBeTruthy();
    expect(screen.queryByText("이럴 땐 이렇게 말해 주세요")).toBeNull();
    expect(trackFunnel).toHaveBeenCalledWith("creport_gate_shown");
    fireEvent.click(screen.getByRole("button", { name: "카카오로 계속하기" }));
    expect(trackFunnel).toHaveBeenCalledWith("creport_login_clicked");
    await waitFor(() => expect(startKakao).toHaveBeenCalledWith("/child-report?saved=1"));
    expect(screen.queryByText(/0명이 참여/)).toBeNull();
  });

  it("로그인이면 전부 열림 · 15분 버튼은 주제·이름·방법을 싣고 / 로 · 끝 단계를 또 세지 않는다", async () => {
    loggedIn = true;
    sessionStorage.setItem("creport_name_v1", "서아");
    seed(1); /* 지켜보고 · 담아 두는 쪽 = 깊은 관찰가 → 마법 이야기 */
    mount("/child-report?saved=1");
    await waitFor(() => expect(screen.getByText("이럴 땐 이렇게 말해 주세요")).toBeTruthy());
    expect(trackFunnel).not.toHaveBeenCalledWith("creport_done");
    expect(trackFunnel).toHaveBeenCalledWith("creport_unlocked");
    expect(screen.getByText(/참여한 아이 100명 중 같은 유형/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /서아와 직접 만들기 · 15분/ }));
    expect(trackFunnel).toHaveBeenCalledWith("creport_cta_clicked");
    expect(screen.getByTestId("where").textContent).toBe("/");
    expect(JSON.parse(sessionStorage.getItem("quest_handoff_v1") ?? "{}")).toMatchObject({ name: "서아", from: "creport", theme: "magic", mode: "together" });
  });

  it("1분 맛보기는 보조 버튼 — creport_cta_quick · 방법 quick", async () => {
    loggedIn = true; seed(5);
    mount();
    fireEvent.click(await screen.findByRole("button", { name: /1분 만에 만들어 보기/ }));
    expect(trackFunnel).toHaveBeenCalledWith("creport_cta_quick");
    expect(JSON.parse(sessionStorage.getItem("quest_handoff_v1") ?? "{}")).toMatchObject({ mode: "quick", theme: "friendship" });
  });

  it("엄마 유형도 알아보기 → /parenting-test · 답이 없으면 인트로", async () => {
    seed(1); mount();
    fireEvent.click(await screen.findByRole("button", { name: "엄마·아빠 유형도 알아보기" }));
    expect(screen.getByTestId("where").textContent).toBe("/parenting-test");
    cleanup(); sessionStorage.clear(); mount();
    expect(screen.getByRole("button", { name: "2분 만에 알아보기" })).toBeTruthy();
  });
});
