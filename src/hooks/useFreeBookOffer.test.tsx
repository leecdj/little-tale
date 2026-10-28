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

/**
 * 🪦 [2026-10-26 · ADR-0072] 무료 한 권 스위치는 **꺼져 있다**. 아래 대부분은 **휴면 경로**(스위치 ON)를 잰다 —
 * 다시 켤 때 기다림·탭 복귀 규율이 그대로 살아 있어야 한다. 꺼짐(실제) 계약은 맨 아래 describe 가 잰다.
 */
const sw = vi.hoisted(() => ({ offered: true }));
vi.mock("@/lib/freeBookOffered", async (orig) => {
  const real = await orig<typeof import("@/lib/freeBookOffered")>();
  return { ...real, get FREE_BOOK_OFFERED() { return sw.offered; } };
});

import { useFreeBookOffer, FREE_BOOK_PENDING_CAP_MS } from "./useFreeBookOffer";
import { FREE_BOOK_RETIRED_OFFER } from "@/lib/freeBookOffered";

/**
 * 🔴 [2026-10-16] **기다림의 전제가 바뀌었다.** CTA 깜빡임을 고치며 `mayHaveAccount` 는
 * 「저장된 진짜 계정 세션이 있나」(`storedAccountHint`)를 먼저 본다 — 없으면 **기다리지 않는다**
 * (비로그인 방문자가 pending 을 거치는 것이 깜빡임의 원인이었다).
 * 그래서 **상한을 재려면 세션이 저장돼 있어야 한다.** 이 파일이 지키는 것(상한이 기다림을
 * 끝낸다)은 그대로이고, 전제만 실제 경로에 맞춘다.
 */
const SUPA_KEY = `sb-${new URL(String(import.meta.env.VITE_SUPABASE_URL)).hostname.split(".")[0]}-auth-token`;
const seedRealSession = () =>
  localStorage.setItem(SUPA_KEY, JSON.stringify({ user: { id: "u1", is_anonymous: false } }));

beforeEach(() => {
  sw.offered = true;
  vi.useFakeTimers();
  auth.user = null; auth.isAnonymous = false; auth.loading = true;
  fetchMock.mockReset();
  localStorage.clear();
  seedRealSession();
});
afterEach(() => { vi.useRealTimers(); localStorage.clear(); });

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

describe("🔴 저장된 세션이 없으면 **기다리지 않는다** — 깜빡임의 원인", () => {
  it("비로그인(저장된 세션 없음)은 세션 확인 중에도 약속을 미루지 않는다", () => {
    localStorage.clear();                 // 로그인한 적 없는 브라우저
    const { result } = renderHook(() => useFreeBookOffer());
    /* 🔴 여기가 true 로 돌아가면 CTA 가 중립 얼굴로 먼저 그려졌다가 갈아 끼워진다 —
       편집장이 「계속 왔다갔다」라고 보고한 바로 그 화면이다. */
    expect(result.current.mayHaveAccount).toBe(false);
  });

  it("익명 세션도 계정이 아니다 — 돌아온 손님도 기다리지 않는다", () => {
    localStorage.setItem(SUPA_KEY, JSON.stringify({ user: { id: "anon", is_anonymous: true } }));
    const { result } = renderHook(() => useFreeBookOffer());
    expect(result.current.mayHaveAccount).toBe(false);
  });

  it("🔴 마운트 뒤에 **진짜 로그인**이 들어오면 힌트가 아니라 세션이 이긴다", () => {
    /* 메일 확인·재설정 링크는 Site URL(= 랜딩)로 되돌아온다 — 마운트 시점엔 저장소가 비어
       있고 코드 교환이 끝난 **뒤에** 세션이 생긴다. 그때도 힌트의 false 를 믿으면
       조회가 끝날 때까지 로그인한 부모에게 「첫 권은 끝까지 무료」가 뜬다(10-15 T5 가 고친 거짓).
       다른 탭 로그인(`storage` 이벤트)도 같은 길이다. */
    localStorage.clear();
    const { result, rerender } = renderHook(() => useFreeBookOffer());
    expect(result.current.mayHaveAccount).toBe(false);   // 아직은 비로그인 — 기다리지 않는다

    auth.loading = false; auth.user = { id: "u-late", is_anonymous: false };
    fetchMock.mockReturnValue(new Promise(() => {}));    // 조회는 아직 안 왔다
    rerender();
    expect(result.current.mayHaveAccount).toBe(true);
  });

  it("저장 형식을 못 읽으면 **종전대로 기다린다** — 모르면 약속하지 않는다", () => {
    localStorage.setItem(SUPA_KEY, "{}");  // 모양이 바뀌었다
    const { result } = renderHook(() => useFreeBookOffer());
    expect(result.current.mayHaveAccount).toBe(true);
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

describe("🪦 [ADR-0072] 스위치가 꺼져 있으면 — 묻지 않고, 기다리지 않고, 「자격 없음(retired)」이다", () => {
  for (const [label, setup] of [
    ["로그인한 진짜 계정", () => { auth.loading = false; auth.user = { id: "u1" }; }],
    ["세션 확인 중", () => { auth.loading = true; }],
    ["비로그인", () => { auth.loading = false; auth.user = null; localStorage.clear(); }],
  ] as const) {
    it(label, async () => {
      sw.offered = false;
      setup();
      fetchMock.mockResolvedValue({ eligible: true, reason: null, storyId: null }); // 서버가 무엇이라 해도
      const { result } = renderHook(() => useFreeBookOffer());
      /* 첫 렌더부터 답이 와 있다 — 「loading」 깜빡임도 없다. */
      expect(result.current.offer).toEqual(FREE_BOOK_RETIRED_OFFER);
      expect(result.current.mayHaveAccount).toBe(false);
      await act(async () => { await vi.runOnlyPendingTimersAsync(); });
      expect(fetchMock, "은퇴했는데 자격 조회를 보낸다").not.toHaveBeenCalled();
      expect(result.current.offer).toEqual(FREE_BOOK_RETIRED_OFFER);
    });
  }
});
