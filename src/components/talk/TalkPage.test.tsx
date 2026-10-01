import { test, expect, vi, afterEach } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { TalkPage } from "./TalkPage";
import { MAGIC_TALK } from "@/content/talk/magic";

// ⚠️ vitest.config.ts는 globals:false — RTL 자동 cleanup(afterEach 전역 의존)이 등록되지
// 않는다(ParentGate.test.tsx와 같은 관례). 명시하지 않으면 한 파일 안 여러 render()가
// DOM에 쌓여 뒤 테스트의 getByRole이 "여러 개 찾음"으로 죽는다.
afterEach(cleanup);

const item = MAGIC_TALK[0].items[1];
const base = { item, heroName: "토리", position: 4, total: 4, roomy: true, narrow: false, tts: { storyId: "s1", childName: "토리" }, variant: "desk" as const };

test("말풍선 둘 — ①서술 ②질문. 책 대사는 “ ” + 대사 색", () => {
  render(<TalkPage {...base} />);
  expect(screen.getByTestId("talk-say").textContent).toContain("토리 가슴이 쿵쾅쿵쾅 뛰었어.");
  expect(screen.getByTestId("talk-ask").textContent).toContain("언제 그래?");
});
test("도움말은 접혀 있고, 펼치면 두 행 + 칩 3 — 질문 노드는 같은 노드", () => {
  render(<TalkPage {...base} />);
  const ask = screen.getByTestId("talk-ask");
  expect(screen.queryByTestId("talk-help-body")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /부모님을 위한 도움말/ }));
  expect(screen.getByTestId("talk-help-body")).toBeTruthy();
  expect(screen.getAllByRole("button", { pressed: false }).length).toBeGreaterThanOrEqual(3);
  fireEvent.click(screen.getByRole("button", { name: "모른다고 하면" }));
  expect(screen.getByTestId("talk-follow").textContent).toContain("처음 가는 곳에 갈 때는 어때?");
  expect(screen.getByTestId("talk-follow").getAttribute("aria-live")).toBe("polite");
  expect(screen.getByTestId("talk-ask").isSameNode(ask)).toBe(true);
});

// 같은 파일 끝 — useAppendixAudio를 모킹
const play = vi.fn();
vi.mock("@/hooks/useAppendixAudio", () => ({ useAppendixAudio: () => ({ play }) }));
test("읽어줄게 = ①+② 한 번, scoped:true (이름 실린 문장은 전역 q9/ 금지 — P0-4)", () => {
  render(<TalkPage {...base} />);
  fireEvent.click(screen.getByRole("button", { name: /읽어줄게/ }));
  expect(play).toHaveBeenCalledTimes(1);
  expect(play.mock.calls[0][1]).toEqual({ scoped: true });
  expect(String(play.mock.calls[0][0])).toContain("언제 그래?");
});
