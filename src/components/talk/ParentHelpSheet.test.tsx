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

/**
 * 🔴 **이 테스트가 재는 것이 바뀌었다** (검수 2026-10-01).
 *
 * 종전엔 `onPointerDown` 전파만 봤다. 그런데 `page-flip`은 `distElement`의 `mousedown`/
 * `touchstart`와 `window`의 move/up만 듣는다 — **포인터 이벤트를 아예 듣지 않는다.** 즉 그
 * 단언은 «책장이 넘어가지 않는다»를 재는 자가 아니었고, 실제로 지켜 주는 것은 시트가
 * `document.body` 끝에 **포털**돼 `distElement` 밖에 산다는 사실이다. 그래서 자를 둘로 세운다:
 *   ① 세 쌍(pointer·mouse·touch) 전부 전파를 막는다 — 선례(`WordArtZoom`) 계약
 *   ② **포털 위치**를 단언한다 — 포털이 사라지면(리프 안으로 옮기면) 이 테스트가 빨개진다
 */
test("스크림·시트는 pointer·mouse·touch down 세 쌍 모두 전파를 막는다 — page-flip이 듣는 것은 mousedown/touchstart다", () => {
  const onPointerDown = vi.fn();
  const onMouseDown = vi.fn();
  const onTouchStart = vi.fn();
  render(
    <div onPointerDown={onPointerDown} onMouseDown={onMouseDown} onTouchStart={onTouchStart}>
      <ParentHelpSheet open onClose={() => {}} learn="l" why="w" follow={FOLLOW} picked={null} onPick={() => {}} heroName="토리" />
    </div>,
  );
  for (const id of ["talk-help-sheet", "talk-help-sheet-scrim"]) {
    const el = screen.getByTestId(id);
    fireEvent.pointerDown(el);
    fireEvent.mouseDown(el);
    fireEvent.touchStart(el);
  }
  expect(onPointerDown, "pointerdown이 새어 나갔다").not.toHaveBeenCalled();
  expect(onMouseDown, "mousedown이 새어 나갔다 — page-flip이 이걸로 넘김을 시작한다").not.toHaveBeenCalled();
  expect(onTouchStart, "touchstart가 새어 나갔다 — 폰에서 넘김을 시작하는 이벤트다").not.toHaveBeenCalled();
});

test("시트·스크림은 document.body 직계 자식이다 — 책장(플립북 컨테이너) 안에 있으면 안 된다", () => {
  const { container } = render(
    <div data-testid="flipbook-stand-in">
      <ParentHelpSheet open onClose={() => {}} learn="l" why="w" follow={FOLLOW} picked={null} onPick={() => {}} heroName="토리" />
    </div>,
  );
  for (const id of ["talk-help-sheet", "talk-help-sheet-scrim"]) {
    const el = screen.getByTestId(id);
    expect(el.parentElement, `${id}의 부모가 document.body가 아니다 — 포털이 사라졌다`).toBe(document.body);
    expect(container.contains(el), `${id}가 책장 컨테이너 안에 그려졌다 — page-flip이 mousedown을 먹는다`).toBe(false);
  }
});

test("🔴 [2026-10-09] 열린 모달(랜딩 샘플북 팝업) 안이면 그 모달에 붙는다 — body로 가면 모달 뒤에 깔려 안 눌린다", () => {
  const modal = document.createElement("div");
  modal.setAttribute("role", "dialog");
  modal.setAttribute("data-state", "open");
  document.body.appendChild(modal);
  try {
    const { container } = render(
      <div data-testid="flipbook-stand-in">
        <ParentHelpSheet open onClose={() => {}} learn="l" why="w" follow={FOLLOW} picked={null} onPick={() => {}} heroName="토리" />
      </div>,
    );
    for (const id of ["talk-help-sheet", "talk-help-sheet-scrim"]) {
      const el = screen.getByTestId(id);
      expect(el.parentElement, `${id}가 열린 모달의 직계 자식이 아니다`).toBe(modal);
      expect(container.contains(el), `${id}가 책장 컨테이너 안에 그려졌다`).toBe(false);
    }
  } finally {
    modal.remove();
  }
});

test("role=dialog + aria-modal — 스크린리더가 «지금은 이것만」으로 인지한다", () => {
  render(<Harness />);
  const dialog = screen.getByRole("dialog");
  expect(dialog).toBeTruthy();
  expect(dialog.getAttribute("aria-modal")).toBe("true");
});

test("열면 초점이 닫기 버튼으로 가고, 닫으면 열었던 손잡이로 돌아온다", () => {
  function FocusHarness() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>부모님을 위한 도움말</button>
        <ParentHelpSheet
          open={open} onClose={() => setOpen(false)}
          learn="l" why="w" follow={FOLLOW} picked={null} onPick={() => {}} heroName="토리"
        />
      </>
    );
  }
  render(<FocusHarness />);
  const handle = screen.getByRole("button", { name: "부모님을 위한 도움말" });
  handle.focus();
  fireEvent.click(handle);
  expect(document.activeElement, "열었는데 초점이 닫기 버튼으로 가지 않았다").toBe(
    screen.getByRole("button", { name: "닫기" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "닫기" }));
  expect(document.activeElement, "닫았는데 초점이 손잡이로 돌아오지 않았다").toBe(handle);
});
