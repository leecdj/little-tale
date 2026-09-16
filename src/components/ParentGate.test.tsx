/**
 * 부모 게이트 계약 — 아이가 결제창에 닿지 못하게 하는 유일한 장치.
 * 근거: docs/REFUND-OPS.md:24 (민법 5조 미성년자 계약 취소 — 다투면 진다).
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ParentGate, makeParentGateProblem } from "./ParentGate";

describe("ParentGate", () => {
  // 🔴 렌더 테스트가 늘면서 필요해졌다 — 없으면 인스턴스가 쌓여 `getByLabelText("답")`이
  //    "여러 개 찾았다"로 터진다(실제로 그렇게 빨개졌다).
  afterEach(cleanup);

  /**
   * 🔴 [ADR-0056 · 2026-09-16] 여기 있던 덧셈 계약 둘(「두 자리끼리 더한다」·「받아올림이
   * 반드시 있다」)을 걷고 곱셈구구 계약으로 바꿨다.
   *
   * 바꾼 축은 난이도가 아니라 **인출 방식**이다 — 어른에게 구구단은 «계산»이 아니라
   * 즉답 인출이고, 아이에게는 받아올림 덧셈보다 **한 학기 늦다**(초2-2 vs 초2-1).
   * 그래서 어른은 더 쉽고 아이는 더 어렵다. 경위·기각한 대안은 ADR-0056.
   */
  it("🔴 곱셈구구 6~9단만 낸다 — 1·2·5단은 배우기 전에도 세어서 푼다", () => {
    for (let i = 0; i < 400; i++) {
      const p = makeParentGateProblem();
      expect(p.a).toBeGreaterThanOrEqual(6);
      expect(p.a).toBeLessThanOrEqual(9);
      expect(p.b).toBeGreaterThanOrEqual(6);
      expect(p.b).toBeLessThanOrEqual(9);
      expect(p.a * p.b).toBe(p.answer);
    }
  });

  /**
   * 🔴 **덧셈으로 되돌아가는 것을 막는다** — 특히 「한 숫자를 0으로」(`43 + 30`).
   * 받아올림이 사라져 아이가 자릿수별로 푼다(ADR-0053 D6이 「20+30은 푼다」로 막은 상태).
   * 그리고 «한 숫자가 0으로 끝난다»와 «받아올림이 있다»는 **동시에 성립할 수 없다**.
   * 되돌릴 일이 생기면 ADR-0056 «대안 ①»(합 100 미만 덧셈)으로 간다 — 그때 이 테스트도 함께.
   */
  it("🔴 답이 합이 아니라 곱이다 — 덧셈으로 조용히 되돌아가지 않는다", () => {
    let differed = 0;
    for (let i = 0; i < 400; i++) {
      const p = makeParentGateProblem();
      expect(p.answer).not.toBe(p.a + p.b);
      if (p.a * p.b !== p.a + p.b) differed++;
    }
    expect(differed, "곱과 합이 항상 같다 — 문제 공간이 무너졌다").toBe(400);
  });

  /**
   * 🔴 [브루트포스 차단 · 검수 지적 2026-09-16] **오답이면 문제가 바뀐다.**
   *
   * 재시도 제한이 없으므로 문제가 고정이면 아이가 답만 바꿔 가며 **언젠가 맞는다.**
   * 곱셈구구 6~9단은 문항 16개지만 **서로 다른 곱이 10개뿐**이라 그 구멍이 특히 크다.
   * 처방을 «횟수 제한»이 아니라 «재추첨»으로 고른 이유는 `ParentGate.tsx` 주석에 있다 —
   * 횟수 제한은 오타 한 번에 부모를 가두고, 그러면 결제를 못 한다.
   */
  it("🔴 오답이면 문제가 새로 나온다 — 순차 대입으로 못 뚫는다", () => {
    render(<ParentGate onPass={vi.fn()} />);
    const shown = () => screen.getByText(/×/).textContent ?? "";
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      seen.add(shown());
      fireEvent.change(screen.getByLabelText("답"), { target: { value: "1" } }); // 항상 오답
      fireEvent.click(screen.getByRole("button", { name: "확인" }));
    }
    expect(
      seen.size,
      "40번 틀렸는데 문제가 한 번도 안 바뀌었다 — 답 후보 10개를 순서대로 넣으면 뚫린다",
    ).toBeGreaterThan(1);
  });

  /** 주입된 문제는 고정이어야 한다 — 하네스·검수의 결정론이 그 자리의 계약이다. */
  it("problem을 주입하면 오답이어도 그 문제를 유지한다 (하네스 결정론)", () => {
    render(<ParentGate onPass={vi.fn()} problem={{ a: 7, b: 8, answer: 56 }} />);
    for (let i = 0; i < 5; i++) {
      fireEvent.change(screen.getByLabelText("답"), { target: { value: "1" } });
      fireEvent.click(screen.getByRole("button", { name: "확인" }));
      expect(screen.getByText(/7\s*×\s*8/)).toBeTruthy();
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
