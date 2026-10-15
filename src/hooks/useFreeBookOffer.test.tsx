/**
 * useFreeBookOffer.test.tsx — **기다림이 끝나는가**. (2026-10-15 검수 [경고 · 머지 전])
 *
 * 랜딩은 `mayHaveAccount` 동안 가격 절의 약속을 감춘다. 그래서 이 훅이 기다림을 못 끝내면
 * **가격 절이 영구히 빈 칸**이다 — 첫 페인트 깜박임을 고치며 새로 생긴 실패 경로다.
 * 여기서 보는 것은 그 두 경로뿐이다: ⑴ 상한이 실제로 푼다 ⑵ 탭 복귀가 화면을 다시 비우지 않는다.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const auth = { user: null as { id: string; is_anonymous?: boolean } | null, isAnonymous: false, loading: true };
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));

const fetchMock = vi.fn();
vi.mock("@/lib/freeBook", async (orig) => ({
  ...(await orig<typeof import("@/lib/freeBook")>()),
  fetchFreeBookOffer: () => fetchMock(),
}));

import { useFreeBookOffer, FREE_BOOK_PENDING_CAP_MS } from "./useFreeBookOffer";

beforeEach(() => {
  vi.useFakeTimers();
  auth.user = null; auth.isAnonymous = false; auth.loading = true;
  fetchMock.mockReset();
});
afterEach(() => vi.useRealTimers());

describe("기다림에는 상한이 있다", () => {
  it("세션 확인이 안 끝나도 상한을 넘기면 기다리기를 그만둔다", () => {
    const { result } = renderHook(() => useFreeBookOffer());
    expect(result.current.mayHaveAccount).toBe(true);   // 모르는 동안 = 약속하지 않는다
    act(() => { vi.advanceTimersByTime(FREE_BOOK_PENDING_CAP_MS + 1); });
    /* 🔴 여기가 false 가 안 되면 가격 절이 **영구히 빈 칸**이다(비로그인 포함). */
    expect(result.current.mayHaveAccount).toBe(false);
  });

  it("자격 조회가 영영 안 와도 마찬가지다", () => {
    auth.loading = false; auth.user = { id: "u1" };
    fetchMock.mockReturnValue(new Promise(() => {}));   // 영영 안 온다
    const { result } = renderHook(() => useFreeBookOffer());
    expect(result.current.mayHaveAccount).toBe(true);
    act(() => { vi.advanceTimersByTime(FREE_BOOK_PENDING_CAP_MS + 1); });
    expect(result.current.mayHaveAccount).toBe(false);
  });
});

describe("탭 복귀가 화면을 다시 비우지 않는다", () => {
  it("탭 복귀(같은 계정의 새 user 객체)는 **다시 조회하지도 않는다**", async () => {
    auth.loading = false; auth.user = { id: "u1" };
    const used = { eligible: false, reason: "already_granted", storyId: null };
    fetchMock.mockResolvedValue(used);
    const { result, rerender } = renderHook(() => useFreeBookOffer());
    await act(async () => { await vi.runOnlyPendingTimersAsync(); });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    /* supabase-js 는 탭이 다시 보일 때마다 **새 user 객체**를 준다. effect 가 `user` 객체에
       걸려 있으면 그때마다 다시 돌아 가격 절이 빈다 — id 에 걸어서 **아예 안 돈다**. */
    auth.user = { id: "u1" };          // 같은 id, 다른 객체
    rerender();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current.offer).toEqual(used);
  });

  it("refresh() 로 다시 조회하는 동안에도 이전 답을 쥐고 있는다", async () => {
    auth.loading = false; auth.user = { id: "u1" };
    const used = { eligible: false, reason: "already_granted", storyId: null };
    fetchMock.mockResolvedValue(used);
    const { result, rerender } = renderHook(() => useFreeBookOffer());
    await act(async () => { await vi.runOnlyPendingTimersAsync(); });
    expect(result.current.offer).toEqual(used);

    /* `refresh()` 는 결제 시트가 무료를 쓴 뒤 부른다. 그 왕복 동안 화면이 비면 안 된다 —
       답이 올 때까지 이전 값을 유지한다. */
    let resolveNext: (v: unknown) => void = () => {};
    fetchMock.mockReturnValue(new Promise((r) => { resolveNext = r; }));
    act(() => { result.current.refresh(); });
    expect(result.current.offer).toEqual(used);   // 🔴 'loading' 이면 가격 절이 다시 빈다
    await act(async () => { resolveNext(used); await vi.runOnlyPendingTimersAsync(); });
    expect(result.current.offer).toEqual(used);
  });

  it("계정이 **바뀌면** 이전 답을 쥐지 않는다 — 남의 자격을 보이면 안 된다", async () => {
    auth.loading = false; auth.user = { id: "u1" };
    fetchMock.mockResolvedValue({ eligible: false, reason: "already_granted", storyId: null });
    const { result, rerender } = renderHook(() => useFreeBookOffer());
    await act(async () => { await vi.runOnlyPendingTimersAsync(); });

    let resolveNext: (v: unknown) => void = () => {};
    fetchMock.mockReturnValue(new Promise((r) => { resolveNext = r; }));
    auth.user = { id: "u2" };
    rerender();
    /* 🔴 답이 오기 **전**에 u1 의 자격을 쥐고 있으면 안 된다. */
    expect(result.current.offer).toBe("loading");
    const fresh = { eligible: true, reason: null, storyId: null };
    await act(async () => { resolveNext(fresh); await vi.runOnlyPendingTimersAsync(); });
    expect(result.current.offer).toEqual(fresh);
  });
});
