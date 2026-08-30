/**
 * useReopenKey.test.tsx — [Fix round 2 — "also fix"] 재오픈에서만 key가 바뀌고,
 * 닫히는 전이·열린 채 리렌더에서는 바뀌지 않는다는 계약.
 */
import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useReopenKey } from "./useReopenKey";

describe("useReopenKey", () => {
  it("초기값은 0이다(닫힌 채 마운트되든 열린 채 마운트되든)", () => {
    expect(renderHook(() => useReopenKey(false)).result.current).toBe(0);
    expect(renderHook(() => useReopenKey(true)).result.current).toBe(0);
  });

  it("닫힘→열림 전이에서만 증가한다", () => {
    const { result, rerender } = renderHook(({ open }) => useReopenKey(open), {
      initialProps: { open: false },
    });
    expect(result.current).toBe(0);
    act(() => rerender({ open: true })); // 열림 — 1로
    expect(result.current).toBe(1);
    act(() => rerender({ open: true })); // 열린 채 리렌더 — 그대로
    expect(result.current).toBe(1);
    act(() => rerender({ open: false })); // 닫힘 — 그대로(여기서 리마운트되면 닫힘 애니메이션이 잘린다)
    expect(result.current).toBe(1);
    act(() => rerender({ open: true })); // 다시 열림 — 2로
    expect(result.current).toBe(2);
  });

  it("연속으로 여러 번 열려도(닫힘 없이) 한 번만 증가한다", () => {
    const { result, rerender } = renderHook(({ open }) => useReopenKey(open), {
      initialProps: { open: true },
    });
    expect(result.current).toBe(0); // 처음부터 열려 마운트 — 리마운트할 "이전 인스턴스"가 없다
    act(() => rerender({ open: true }));
    act(() => rerender({ open: true }));
    expect(result.current).toBe(0);
  });
});
