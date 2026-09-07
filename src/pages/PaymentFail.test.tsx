import { test, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CHAT_PAY_RETURN_KEY } from "@/lib/chatPayReturn";

/**
 * [보너스 2 · 2026-09-05] 결제 취소 착지가 **어디로 보내는지**를 실렌더로 증명한다.
 *
 * 형제 파일 `paymentFailChatReturnWiring.test.ts`가 소스 모양을 잠근다면, 여기는 그 배선이
 * 실제로 **다른 화면으로 보내는지**를 본다 — 소스 스캔이 통과하면서 목적지는 그대로인 형태가
 * 이 변경에서 가장 위험한 회귀다(검수 지적 2026-09-05: "실렌더 증명이 없다").
 *
 * 잠그는 계약 셋:
 *  ① 챗에서 온 취소는 **만들던 이야기**로 돌아간다(빈 책 미리보기가 아니라)
 *  ② 표식이 이 탭의 결제 대상과 다르면 **종전 착지 그대로**(오배송 금지)
 *  ③ 표식이 없으면 화면이 한 글자도 안 바뀐다
 */

const navigate = vi.fn();
const getSavedStories = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useNavigate: () => navigate };
});
vi.mock("@/lib/storyStorage", () => ({ getSavedStories: () => getSavedStories() }));
vi.mock("@/lib/funnelClient", () => ({ trackFunnel: vi.fn() }));

import PaymentFail from "./PaymentFail";

const SAVED = {
  id: "local-1",
  storyTitle: "숲속 산책길",
  storyTheme: "adventure",
  storyLanguage: "ko",
  customCharacter: { name: "토토" },
  character: null,
};

beforeEach(() => {
  navigate.mockReset();
  getSavedStories.mockReset().mockReturnValue([SAVED]);
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

const draw = () => render(<MemoryRouter><PaymentFail /></MemoryRouter>);

test("🔴 챗에서 온 취소는 «이야기로 돌아가기» — 만들던 이야기를 실어 보낸다", () => {
  sessionStorage.setItem(CHAT_PAY_RETURN_KEY, JSON.stringify({ savedId: "local-1", dbStoryId: "row-a" }));
  sessionStorage.setItem("dbStoryId", "row-a"); // 결제창을 열기 직전 CheckoutSheet가 적는 값
  draw();

  fireEvent.click(screen.getByRole("button", { name: "이야기로 돌아가기" }));

  expect(navigate).toHaveBeenCalledWith(
    "/story-studio/new",
    expect.objectContaining({
      replace: true,
      state: expect.objectContaining({ resumeStory: SAVED, title: "숲속 산책길" }),
    }),
  );
  // 표식은 이 순간에만 소진된다 — 마운트에서 지우면 재결제 성공 착지가 표식을 잃는다.
  expect(sessionStorage.getItem(CHAT_PAY_RETURN_KEY)).toBe(null);
});

test("🔴 표식이 이 탭의 결제 대상과 다르면 챗으로 끌고 가지 않는다 (오배송)", () => {
  // 챗에서 페이월을 봤다가 물러난 뒤, 같은 탭에서 **다른 책**을 결제하다 취소한 경우.
  sessionStorage.setItem(CHAT_PAY_RETURN_KEY, JSON.stringify({ savedId: "local-1", dbStoryId: "row-a" }));
  sessionStorage.setItem("dbStoryId", "row-b");
  draw();

  fireEvent.click(screen.getByRole("button", { name: "내 책으로 돌아가기" }));
  expect(navigate).toHaveBeenCalledWith("/preview/row-b", { replace: true });
});

test("🔴 표식이 없으면 착지가 한 글자도 안 바뀐다", () => {
  sessionStorage.setItem("dbStoryId", "row-a");
  draw();

  expect(screen.queryByRole("button", { name: "이야기로 돌아가기" })).toBe(null);
  fireEvent.click(screen.getByRole("button", { name: "내 책으로 돌아가기" }));
  expect(navigate).toHaveBeenCalledWith("/preview/row-a", { replace: true });
});

test("🔴 표식은 맞는데 저장분이 사라졌으면 챗으로 보내지 않는다 (fail-closed)", () => {
  // 보내면 빈 스튜디오가 열린다 — 이야기가 사라진 것처럼 보이는 쪽이 더 나쁘다.
  getSavedStories.mockReturnValue([]);
  sessionStorage.setItem(CHAT_PAY_RETURN_KEY, JSON.stringify({ savedId: "local-1", dbStoryId: "row-a" }));
  sessionStorage.setItem("dbStoryId", "row-a");
  draw();

  expect(screen.queryByRole("button", { name: "이야기로 돌아가기" })).toBe(null);
  expect(screen.getByRole("button", { name: "내 책으로 돌아가기" })).toBeTruthy();
});

test("🔴 챗에서 왔으면 «책»이라고 부르지 않는다 — 그 부모에게 책은 아직 없다", () => {
  sessionStorage.setItem(CHAT_PAY_RETURN_KEY, JSON.stringify({ savedId: "local-1" }));
  draw();
  expect(screen.getByText(/만들던 이야기는 그대로 있으니/)).toBeTruthy();
});
