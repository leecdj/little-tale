/** [2026-10-22 계기판 회신 B] «두 테스트» 탭 — 두 깔때기에 «랜딩 도착» 칸이 있고, 못 받으면 그 칸만 안내한다. */
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { TestsPanel } from "./TestsPanel";

describe("TestsPanel", () => {
  afterEach(() => cleanup());
  it("두 테스트 깔때기 · 랜딩 도착 칸 · 출처 표", () => {
    render(<TestsPanel rows={[
      { source: "creport", stage: "creport_view", total: 10 }, { source: "creport", stage: "creport_done", total: 6 },
      { source: "creport", stage: "creport_cta_quick", total: 3 }, { source: "creport", stage: "creport_landed", total: 2 },
      { source: "ptest", stage: "ptest_view", total: 4 },
    ]} />);
    expect(screen.getByLabelText("기질 리포트 (아이)")).toBeTruthy();
    expect(screen.getByLabelText("양육 테스트 (엄마)")).toBeTruthy();
    expect(screen.getAllByText("랜딩 도착").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByLabelText("기질 리포트 (아이)").textContent).toContain("동화 버튼: 50%"); /* 결과 본 사람 중 동화 버튼 3/6 */
  });
  it("숫자를 못 받으면 안내 한 줄", () => {
    render(<TestsPanel rows={null} />);
    expect(screen.getByText(/불러오지 못했어요/)).toBeTruthy();
  });
});
