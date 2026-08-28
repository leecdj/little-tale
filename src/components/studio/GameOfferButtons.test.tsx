import { test, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/react";
import { GameOfferButtons } from "./GameOfferButtons";

afterEach(cleanup);

test("[ADR-0042] 버튼 두 개 — 게임하기·건너뛰기, 라벨은 정확히 이 말", () => {
  render(<GameOfferButtons decided={false} onPlay={() => {}} onSkip={() => {}} />);
  expect(screen.getByRole("button", { name: "게임하기" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "건너뛰기" })).toBeTruthy();
});

test("[ADR-0042] 탭은 핸들러를 한 번 부른다", () => {
  const onPlay = vi.fn();
  const onSkip = vi.fn();
  render(<GameOfferButtons decided={false} onPlay={onPlay} onSkip={onSkip} />);
  fireEvent.click(screen.getByRole("button", { name: "게임하기" }));
  expect(onPlay).toHaveBeenCalledTimes(1);
  expect(onSkip).toHaveBeenCalledTimes(0);
});

test("[ADR-0042] 결정 뒤에는 둘 다 잠긴다 — 더블탭이 게임과 Q6를 동시에 열지 못한다", () => {
  const onPlay = vi.fn();
  render(<GameOfferButtons decided onPlay={onPlay} onSkip={() => {}} />);
  const play = screen.getByRole("button", { name: "게임하기" }) as HTMLButtonElement;
  const skip = screen.getByRole("button", { name: "건너뛰기" }) as HTMLButtonElement;
  expect(play.disabled).toBe(true);
  expect(skip.disabled).toBe(true);
  fireEvent.click(play);
  expect(onPlay).toHaveBeenCalledTimes(0);
});

test("[ADR-0042] 아바타 폭만큼 들여쓴다 — 버튼이 말풍선 왼쪽 모서리에 정렬(재시도 버튼과 같은 규약)", () => {
  const { container } = render(<GameOfferButtons decided={false} onPlay={() => {}} onSkip={() => {}} />);
  const spacer = container.querySelector("[aria-hidden]") as HTMLElement;
  expect(spacer).toBeTruthy();
  expect(spacer.style.width).toBe("48px");
});
