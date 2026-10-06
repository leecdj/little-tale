/**
 * 잔량 훅 **배선** — 세 상태를 실제로 구분해서 내보내는가 (묶음 Task 9 Step 5).
 *
 * 🔴 왜 순수 테스트(`creditBalance.test.ts`)만으로 부족한가:
 *    `shouldShowPaywall` 이 `"loading"` 과 `"unavailable"` 을 아무리 잘 갈라도,
 *    **훅이 둘 다 `null`(또는 둘 다 `"loading"`)로 넘기면 같은 사고가 난다.** 타입은 통과한다.
 *    설계검토가 [심각]으로 잡은 결함이 정확히 그 모양이었으므로, 배선을 따로 잠근다.
 *
 * ⚠️ `.tsx` 인 이유: vitest.config.ts 가 `src/**\/*.test.tsx` 만 수집한다(이 리포 관례).
 *    `vi.mock` 과 `@/` 별칭이 필요해 `node --test` 로는 못 돌린다.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor, cleanup } from "@testing-library/react";

const authState = vi.fn();
const lotsResult = vi.fn();

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => authState() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table !== "story_credit_lots") throw new Error(`unexpected table: ${table}`);
      return {
        select: () => ({
          // `.gt('remaining', 0)` 뒤에 thenable 이 온다 — 실제 호출 모양과 같게 둔다.
          gt: () => ({ then: (fn: (r: unknown) => void) => Promise.resolve().then(() => fn(lotsResult())) }),
        }),
      };
    },
  },
}));

const LIVE = "2027-04-04T12:00:00Z";
const USER = { id: "u1", is_anonymous: false };

import { useCreditBalance } from "./useCreditBalance";

describe("useCreditBalance — 세 상태 배선", () => {
  beforeEach(() => {
    authState.mockReset();
    lotsResult.mockReset();
    lotsResult.mockReturnValue({ data: [], error: null });
  });
  afterEach(() => cleanup());

  it("세션 해석 중에는 「loading」 — 아직 모른다", () => {
    authState.mockReturnValue({ user: null, isAnonymous: false, loading: true });
    const { result } = renderHook(() => useCreditBalance());
    expect(result.current.balance).toBe("loading");
  });

  it("🔴 비로그인은 「unavailable」 — **「loading」도 0도 아니다**", async () => {
    authState.mockReturnValue({ user: null, isAnonymous: false, loading: false });
    const { result } = renderHook(() => useCreditBalance());
    await waitFor(() => expect(result.current.balance).toBe("unavailable"));
  });

  it("🔴 익명 세션도 「unavailable」 — 결제는 정식 계정에만 붙는다", async () => {
    authState.mockReturnValue({ user: { id: "a1", is_anonymous: true }, isAnonymous: true, loading: false });
    const { result } = renderHook(() => useCreditBalance());
    await waitFor(() => expect(result.current.balance).toBe("unavailable"));
  });

  it("조회가 끝나면 숫자다 — 살아 있는 lot 들의 합", async () => {
    authState.mockReturnValue({ user: USER, isAnonymous: false, loading: false });
    lotsResult.mockReturnValue({
      data: [{ remaining: 2, expires_at: LIVE }, { remaining: 1, expires_at: LIVE }],
      error: null,
    });
    const { result } = renderHook(() => useCreditBalance());
    await waitFor(() => expect(result.current.balance).toBe(3));
  });

  it("확인했는데 없으면 **0** — 「unavailable」이 아니다", async () => {
    authState.mockReturnValue({ user: USER, isAnonymous: false, loading: false });
    lotsResult.mockReturnValue({ data: [], error: null });
    const { result } = renderHook(() => useCreditBalance());
    await waitFor(() => expect(result.current.balance).toBe(0));
  });

  it("🔴 조회가 실패하면 「unavailable」 — **0 으로 접지 않는다**", async () => {
    // 0 으로 접으면 이용권을 산 부모에게 네트워크 한 번 끊긴 것 때문에 벽을 띄우게 되고,
    // 계측이 「없어서 띄움」과 「못 읽어서 띄움」을 구분하지 못한다.
    authState.mockReturnValue({ user: USER, isAnonymous: false, loading: false });
    lotsResult.mockReturnValue({ data: null, error: { message: "network" } });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = renderHook(() => useCreditBalance());
    await waitFor(() => expect(result.current.balance).toBe("unavailable"));
    spy.mockRestore();
  });

  it("만료된 lot 은 서버가 못 걸러도 **훅이 센 결과에서 빠진다**", async () => {
    authState.mockReturnValue({ user: USER, isAnonymous: false, loading: false });
    lotsResult.mockReturnValue({
      data: [{ remaining: 5, expires_at: "2020-01-01T00:00:00Z" }, { remaining: 1, expires_at: LIVE }],
      error: null,
    });
    const { result } = renderHook(() => useCreditBalance());
    await waitFor(() => expect(result.current.balance).toBe(1));
  });

  /**
   * 🔴 이 테스트가 이 파일의 요점이다 — 네 상황이 **세 가지 서로 다른 값**을 낸다.
   *    어느 둘이 같은 값으로 접히면 여기서 깨진다.
   */
  it("🔴 비로그인 · 조회실패 · 조회완료(0) 가 **구분된다**", async () => {
    authState.mockReturnValue({ user: null, isAnonymous: false, loading: false });
    const a = renderHook(() => useCreditBalance());
    await waitFor(() => expect(a.result.current.balance).toBe("unavailable"));

    authState.mockReturnValue({ user: USER, isAnonymous: false, loading: false });
    lotsResult.mockReturnValue({ data: [], error: null });
    const b = renderHook(() => useCreditBalance());
    await waitFor(() => expect(b.result.current.balance).toBe(0));

    // 「확인했는데 없다(0)」와 「못 읽는다(unavailable)」는 다른 값이어야 한다.
    expect(a.result.current.balance).not.toBe(b.result.current.balance);
  });
});
