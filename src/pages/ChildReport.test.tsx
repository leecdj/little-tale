/**
 * [2026-10-21 · ADR-0071 · 벤치마크 회신 E2-A·E3-A·E5-B] `/child-report` 흐름.
 *
 * 무엇을 잠그나: ⑴한 화면 한 장면(n/12 · «서아는 이럴 때 어떻게 하나요?») ⑵열두 장면 끝 → 결과(이름 두 단어 + 키워드 여섯)
 * ⑶[2026-10-22 D4-A] 잠금 없음 — 로그인 없이 «오늘 밤, 동화 읽고 물어보세요»가 보이고 카카오 버튼·잠금 단계가 없다
 * ⑷[D2-A] 주 버튼 = 1분(«서아 마법 동화 만들기 · 1분»), 15분은 링크 — 둘 다 주제·이름·방법을 실은 표식을 세우고 `/` 로 간다
 * ⑸같은 탭에서 다시 열면 장면을 다시 묻지 않고 끝 단계를 또 세지 않는다.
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

describe("/child-report — 무료 리포트 → 오늘 밤 이음매 → 동화", () => {
  beforeEach(() => {
    sessionStorage.clear(); trackFunnel.mockClear(); startKakao.mockClear(); loggedIn = false;
    window.scrollTo = (() => {}) as typeof window.scrollTo;
  });
  afterEach(() => { cleanup(); });

  it("한 화면 한 장면 → 결과(이름 두 단어 · 키워드 여섯) · 잠금 없이 오늘 밤 이음매가 보인다", async () => {
    mount();
    expect(trackFunnel).toHaveBeenCalledWith("creport_view");
    expect(screen.getByRole("heading", { name: "우리 아이는 어떤 아이일까?" })).toBeTruthy();
    expect(screen.getByText("평소 모습 열두 가지만 골라 주세요. 우리 아이 기질 유형과, 지금 딱 맞는 동화 한 권을 알려 드려요.")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("예: 서아"), { target: { value: "민준" } });
    fireEvent.click(screen.getByRole("button", { name: "우리 아이 알아보기" }));
    for (let i = 0; i < CHILD_QUESTIONS.length; i++) {
      const q = CHILD_QUESTIONS[i];
      await waitFor(() => expect(screen.getByText(`${i + 1} / ${CHILD_QUESTIONS.length}`)).toBeTruthy());
      expect(screen.getByText("민준이는 이럴 때 어떻게 하나요?")).toBeTruthy();
      expect(screen.getAllByRole("radiogroup")).toHaveLength(1);
      fireEvent.click(screen.getByRole("radio", { name: q.options[0].label }));
    }
    await waitFor(() => expect(screen.getByLabelText("키워드")).toBeTruthy(), { timeout: 2000 });
    expect(screen.getByText(/^민준이는 \S+ \S+$/)).toBeTruthy();
    expect(trackFunnel.mock.calls.filter(([s]) => s === "creport_done")).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "그래서 민준이에게 이 동화를 추천해요" })).toBeTruthy();
    /* [2026-10-26 본문 개편] 어떤 형 → 이런 아이 → 가르치기 → 키우기 → 키울 마음 → 추천 동화 · 막대 없음 · 다른 유형 셋 · 엄마 테스트 연결 · 공유 */
    for (const h of ["이런 아이예요", "이렇게 도와주세요", "지금 키워 줄 마음"]) expect(screen.getByRole("heading", { name: h })).toBeTruthy();
    expect(screen.queryByText(/지켜본 뒤에 \d+%/)).toBeNull();
    expect(screen.getByLabelText("다른 유형도 있어요").querySelectorAll("li")).toHaveLength(3);
    expect(screen.getByText("그렇다면, 나는 어떤 엄마일까?")).toBeTruthy();
    expect(screen.getByLabelText("다른 엄마에게도 알려 주기")).toBeTruthy();
    /* [2026-10-26 추천 칸 회신] 꼬리표 없이 «왜 이 동화일까요» 셋 → «오늘 밤, 다 읽고 물어보세요» 질문 둘. */
    expect(screen.getByRole("heading", { name: "왜 이 동화일까요" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "오늘 밤, 다 읽고 물어보세요" })).toBeTruthy();
    expect(screen.getByLabelText("다 읽고 물어볼 질문").querySelectorAll("li")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "카카오로 계속하기" })).toBeNull();
    for (const s of ["creport_gate_shown", "creport_login_clicked", "creport_unlocked"]) expect(trackFunnel).not.toHaveBeenCalledWith(s);
    expect(screen.queryByText(/같은 유형/)).toBeNull();
    expect(document.body.textContent).not.toMatch(/[«»]/);
  });

  it("주 버튼은 1분 — 이름·주제를 싣고 / 로 · 질문에 이름이 들어간다 · 끝 단계를 또 세지 않는다", async () => {
    sessionStorage.setItem("creport_name_v1", "서아");
    seed(1); /* 지켜보고 · 담아 두는 쪽 = 깊은 관찰가 → 마법 이야기 */
    mount();
    expect(await screen.findByText("동화에서 서아는 친구 마음을 어떻게 알았을까?")).toBeTruthy();
    expect(screen.getByText("서아도 속으로만 생각한 거, 하나만 알려 줄래?")).toBeTruthy();
    expect(trackFunnel).not.toHaveBeenCalledWith("creport_done");
    fireEvent.click(screen.getByRole("button", { name: /서아 마법 동화 만들기 · 1분/ }));
    expect(trackFunnel).toHaveBeenCalledWith("creport_cta_quick");
    expect(screen.getByTestId("where").textContent).toBe("/");
    expect(JSON.parse(sessionStorage.getItem("quest_handoff_v1") ?? "{}")).toMatchObject({ name: "서아", from: "creport", theme: "magic", mode: "quick" });
  });

  it("15분은 링크 — creport_cta_clicked · 방법 together · 이름이 없으면 주인공/너로 읽힌다", async () => {
    seed(5);
    mount();
    expect(await screen.findByText("동화에서 주인공은 친구랑 나눌 때 기분이 어땠을까?")).toBeTruthy();
    expect(screen.getByText("너도 기다리기 힘들었던 적 있어?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "아이가 직접 만들기 · 15분" }));
    expect(trackFunnel).toHaveBeenCalledWith("creport_cta_clicked");
    expect(JSON.parse(sessionStorage.getItem("quest_handoff_v1") ?? "{}")).toMatchObject({ mode: "together", theme: "friendship" });
  });

  it("나 알아보기(엄마) → /parenting-test · 답이 없으면 인트로", async () => {
    seed(1); mount();
    fireEvent.click(await screen.findByRole("button", { name: "나는 어떤 엄마일까? 알아보기" }));
    expect(screen.getByTestId("where").textContent).toBe("/parenting-test");
    cleanup(); sessionStorage.clear(); mount();
    expect(screen.getByRole("button", { name: "우리 아이 알아보기" })).toBeTruthy();
  });
});
