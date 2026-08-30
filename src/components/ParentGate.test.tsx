/**
 * 부모 게이트 계약 — 아이가 결제창에 닿지 못하게 하는 유일한 장치.
 * 근거: docs/REFUND-OPS.md:24 (민법 5조 미성년자 계약 취소 — 다투면 진다).
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ParentGate, makeParentGateProblem } from "./ParentGate";

describe("ParentGate", () => {
  it("두 자리끼리 더한다 — 한 자리면 아이가 푼다", () => {
    for (let i = 0; i < 200; i++) {
      const p = makeParentGateProblem();
      expect(p.a).toBeGreaterThanOrEqual(10);
      expect(p.b).toBeGreaterThanOrEqual(10);
      expect(p.a + p.b).toBe(p.answer);
    }
  });

  it("받아올림이 반드시 있다 — 없으면 자릿수 덧셈으로 풀린다", () => {
    for (let i = 0; i < 200; i++) {
      const p = makeParentGateProblem();
      expect((p.a % 10) + (p.b % 10)).toBeGreaterThanOrEqual(10);
    }
  });

  it("정답을 넣어야 onPass가 불린다", () => {
    const onPass = vi.fn();
    render(<ParentGate onPass={onPass} problem={{ a: 27, b: 15, answer: 42 }} />);
    fireEvent.change(screen.getByLabelText("답"), { target: { value: "41" } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    expect(onPass).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("답"), { target: { value: "42" } });
    fireEvent.click(screen.getByRole("button", { name: "확인" }));
    expect(onPass).toHaveBeenCalledTimes(1);
  });

  it("어른에게 말한다 — 아이에게 지시하지 않는다", () => {
    render(<ParentGate onPass={() => {}} problem={{ a: 27, b: 15, answer: 42 }} />);
    const text = document.body.textContent ?? "";
    expect(text).toMatch(/보호자|부모/);
    expect(text).not.toMatch(/엄마|아빠를 불러/);
  });
});
