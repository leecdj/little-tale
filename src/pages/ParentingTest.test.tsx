/**
 * [2026-10-22 두 리포트 v2 + 견본 3 회신] `/parenting-test` 흐름.
 *
 * 무엇을 잠그나: ⑴제목 «나는 어떤 엄마일까?» + 둘째 줄(첫 화면 문구 회신 양육-B) ⑵열두 장면 끝 → «~편이에요» 카드 + 이미 잘하고 있는 것(펼침)
 * ⑶상위 % 줄·분포 읽기 없음(D5-A) ⑷오늘 밤 이음매 — 기질 리포트에서 넣은 이름을 미리 채우고(D6-A), 1분 주 버튼이 이름·주제를 싣고 `/` 로.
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
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, isAnonymous: false, isLoggedIn: false, loading: false }) }));
vi.mock("@/components/Footer", () => ({ Footer: () => null }));
const invoke = vi.fn(async () => ({ data: { counts: {} }, error: null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: (...a: unknown[]) => invoke(...(a as [])) } } }));

import ParentingTest from "./ParentingTest";
import { PARENTING_QUESTIONS } from "@/lib/parentingTest";

const Where = () => { const l = useLocation(); return <p data-testid="where">{l.pathname + l.search}</p>; };
const mount = () => render(
  <MemoryRouter initialEntries={["/parenting-test"]}>
    <Routes>
      <Route path="/parenting-test" element={<ParentingTest />} />
      <Route path="*" element={<Where />} />
    </Routes>
  </MemoryRouter>,
);

describe("/parenting-test — 엄마 대화 습관 → 오늘 밤 이음매 → 동화", () => {
  beforeEach(() => {
    sessionStorage.clear(); trackFunnel.mockClear(); invoke.mockClear();
    window.scrollTo = (() => {}) as typeof window.scrollTo;
  });
  afterEach(() => { cleanup(); });

  it("열두 장면 → «~편이에요» · 이미 잘하고 있는 것 · 기질에서 넣은 이름이 채워지고 1분 버튼이 싣고 간다", async () => {
    sessionStorage.setItem("creport_name_v1", "서아");
    mount();
    expect(screen.getByRole("heading", { name: "나는 어떤 엄마일까?" })).toBeTruthy();
    expect(screen.getByText("평소 모습 열두 가지만 골라 주세요. 이미 잘하고 있는 것과, 오늘 밤 아이에게 물어볼 질문을 알려 드려요.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "나 알아보기" }));
    for (let i = 0; i < PARENTING_QUESTIONS.length; i++) {
      const q = PARENTING_QUESTIONS[i];
      await waitFor(() => expect(screen.getByText(`${i + 1} / ${PARENTING_QUESTIONS.length}`)).toBeTruthy());
      /* 오른쪽 극만 — 아이가 먼저 · 마음 대화 충분 = 공감 대화형 → 마법 */
      fireEvent.click(screen.getByRole("radio", { name: q.options.find((o) => o.pole === "right")!.label }));
    }
    await waitFor(() => expect(screen.getByRole("heading", { name: "아이 마음을 먼저 헤아리는 편이에요" })).toBeTruthy(), { timeout: 2000 });
    expect(screen.getByLabelText("이미 잘하고 있는 것")).toBeTruthy();
    expect(screen.queryByText(/상위/)).toBeNull();
    expect(invoke).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toMatch(/[«»]/);
    expect((screen.getByPlaceholderText("예: 서아") as HTMLInputElement).value).toBe("서아");
    expect(screen.getByText("서아도 그런 기분이 든 적 있어?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /서아 마법 동화 만들기 · 1분/ }));
    expect(trackFunnel).toHaveBeenCalledWith("ptest_cta_clicked");
    expect(screen.getByTestId("where").textContent).toBe("/");
    expect(JSON.parse(sessionStorage.getItem("quest_handoff_v1") ?? "{}")).toMatchObject({ name: "서아", from: "ptest", theme: "magic", mode: "quick" });
  });
});
