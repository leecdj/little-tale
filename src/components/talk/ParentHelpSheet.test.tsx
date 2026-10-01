import { useState } from "react";
import { test, expect, vi, afterEach } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { ParentHelpSheet } from "./ParentHelpSheet";
import type { TalkFollow } from "@/lib/talk/talkTypes";

// ⚠️ vitest.config.ts는 globals:false — TalkPage.test.tsx와 같은 이유로 명시한다.
afterEach(cleanup);

const FOLLOW: readonly [TalkFollow, TalkFollow, TalkFollow] = [
  { when: "바로 대답하면", say: "그때 누가 옆에 와 주면 좋겠어?" },
  { when: "모른다고 하면", say: "처음 가는 곳에 갈 때는 어때?" },
  { when: "다른 얘기를 하면", say: "그 얘기도 좋아. 그때 가슴은 어땠어?" },
];

/** 실제 쓰임(TalkPage)처럼 open·picked는 부모가 들고 있다 — 시트는 상태를 복제하지 않는다. */
function Harness({ initOpen = true }: { initOpen?: boolean }) {
  const [open, setOpen] = useState(initOpen);
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <ParentHelpSheet
      open={open}
      onClose={() => setOpen(false)}
      learn="마법 손으로 하고 싶은 일이 곧 아이가 지금 가장 바라는 것입니다."
      why="첫 질문은 아이가 신나서 답하는 것으로 시작합니다."
      follow={FOLLOW}
      picked={picked}
      onPick={setPicked}
      heroName="토리"
    />
  );
}

test("open:false — 포털 내용 자체가 없다(자동 열림 0과 같은 계약)", () => {
  render(<Harness initOpen={false} />);
  expect(screen.queryByTestId("talk-help-sheet")).toBeNull();
  expect(screen.queryByTestId("talk-help-sheet-scrim")).toBeNull();
});

test("open:true — 알 수 있는 것·묻는 이유 문구 + 칩 3 그대로 뜬다", () => {
  render(<Harness />);
  const sheet = screen.getByTestId("talk-help-sheet");
  expect(sheet.textContent).toContain("마법 손으로 하고 싶은 일이 곧 아이가 지금 가장 바라는 것입니다.");
  expect(sheet.textContent).toContain("첫 질문은 아이가 신나서 답하는 것으로 시작합니다.");
  expect(screen.getByRole("button", { name: "바로 대답하면" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "모른다고 하면" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "다른 얘기를 하면" })).toBeTruthy();
});

test("칩을 고르면 onPick + 이어가는 말이 뜬다", () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "모른다고 하면" }));
  expect(screen.getByTestId("talk-follow").textContent).toContain("처음 가는 곳에 갈 때는 어때?");
  expect(screen.getByRole("button", { name: "모른다고 하면" }).getAttribute("aria-pressed")).toBe("true");
});

test("배경(스크림) 탭 → onClose · 닫기 버튼 → onClose", () => {
  const onClose = vi.fn();
  render(
    <ParentHelpSheet open onClose={onClose} learn="l" why="w" follow={FOLLOW} picked={null} onPick={() => {}} heroName="토리" />,
  );
  fireEvent.click(screen.getByTestId("talk-help-sheet-scrim"));
  expect(onClose).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "닫기" }));
  expect(onClose).toHaveBeenCalledTimes(2);
});

test("스크림·시트 pointerdown은 전파되지 않는다 — react-pageflip이 못 먹는다(WordArtZoom 선례)", () => {
  const outer = vi.fn();
  render(
    <div onPointerDown={outer}>
      <ParentHelpSheet open onClose={() => {}} learn="l" why="w" follow={FOLLOW} picked={null} onPick={() => {}} heroName="토리" />
    </div>,
  );
  fireEvent.pointerDown(screen.getByTestId("talk-help-sheet"));
  expect(outer).not.toHaveBeenCalled();
  fireEvent.pointerDown(screen.getByTestId("talk-help-sheet-scrim"));
  expect(outer).not.toHaveBeenCalled();
});

test("role=dialog — 스크린리더가 오버레이로 인지한다", () => {
  render(<Harness />);
  expect(screen.getByRole("dialog")).toBeTruthy();
});
