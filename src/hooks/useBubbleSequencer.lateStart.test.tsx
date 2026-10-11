import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, cleanup } from "@testing-library/react";

/**
 * 🔴 **재생 시작이 바닥(2.5초)을 넘어도 소리를 버리지 않는다** (2026-10-11 · 챗 무음 재발).
 *
 * 종전엔 주소가 제때 와도 `play()` 가 `FIRST_BUBBLE_SYNC_GRACE_MS` 안에 시작 안 하면 그 구간을
 * 글로 넘기고 소리를 **영구히** 버렸다. 10/07 늦은 합류는 «주소가 늦은» 갈래에만 걸려 이 갈래를
 * 못 덮었다. 이 파일은 «시작이 늦은» 갈래도 같은 규칙(`shouldLateJoin`)으로 합류하는지 잠근다.
 *
 * 합류 조건은 그대로다 — **실측 오프셋이 있을 때만**. 없으면 종전대로 접는다
 * (그 계약은 `useBubbleSequencer.stageTap.test.tsx` 「늦게 합류하지 않는다」가 잠근다).
 */

vi.mock("@/lib/chatTurnFlag", () => ({ isChatTurnTtsEnabled: () => true }));
vi.mock("@/lib/livingStageFlag", () => ({ isLivingStageEnabled: () => true }));
vi.mock("@/lib/ttsCircuit", () => ({
  acquireTtsAttempt: () => true,
  isTtsCircuitOpen: () => false,
  recordTtsFailure: () => {},
  recordTtsSuccess: () => {},
}));

/** 엘리먼트마다 `play()` 의 운명을 테스트가 정한다 — 늦은 합류는 **새 엘리먼트**를 빌린다. */
const els: FakeAudio[] = [];
vi.mock("@/lib/audioUnlock", () => ({
  isAudioUnlocked: () => true,
  acquireBlessedAudio: () => {
    const el = new FakeAudio();
    els.push(el);
    return el as unknown as HTMLAudioElement;
  },
}));

/** 씨딩분(실측 오프셋)으로 캐시 히트 — 주소 대기 상한을 테스트에서 지운다. */
const OFFSETS = [0, 1.2, 2.6];
vi.mock("@/lib/turnAudioCache", () => ({
  peekTurnAudio: () => ({ audioUrl: "blob:fake", offsets: OFFSETS }),
  requestTurnAudio: () => Promise.resolve({ audioUrl: "blob:fake", offsets: OFFSETS }),
  isTurnAudioInFlight: () => false,
}));

import { useBubbleSequencer } from "./useBubbleSequencer";
import { FIRST_BUBBLE_SYNC_GRACE_MS } from "@/lib/bubbleScheduler";

class FakeAudio {
  src = "";
  currentTime = 0;
  duration = 4;
  paused = true;
  ontimeupdate: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  playCalls = 0;
  pauseCalls = 0;
  /** 첫 `play()` 를 테스트가 나중에 해소한다 — 폰에서 파일 받기가 늦는 그 모양. */
  release: (() => void) | null = null;
  play(): Promise<void> {
    this.playCalls += 1;
    this.paused = false;
    return new Promise<void>((resolve) => { this.release = resolve; });
  }
  pause() { this.pauseCalls += 1; this.paused = true; }
  addEventListener() {}
}

const BUBBLES = ["첫 줄이야", "둘째 줄이야", "어떻게 할까?"];
const revealedCount = (onReveal: ReturnType<typeof vi.fn>) =>
  onReveal.mock.calls.reduce((m, [n]) => Math.max(m, Number(n)), 0);

function mount() {
  const onReveal = vi.fn();
  const onAllDone = vi.fn();
  const hook = renderHook(() =>
    useBubbleSequencer({ storyId: "s1", enabled: true, childName: undefined, onReveal, onAllDone }),
  );
  return { hook, onReveal };
}

beforeEach(() => { els.length = 0; vi.useFakeTimers(); });
afterEach(() => { vi.runOnlyPendingTimers(); vi.useRealTimers(); cleanup(); vi.clearAllMocks(); });

describe("🔴 늦게 시작한 소리도 안 열린 첫 줄부터 다시 붙는다", () => {
  test("바닥 뒤에 play() 가 해소되면 새 재생이 그 줄의 경계에서 시작한다", async () => {
    const { hook, onReveal } = mount();
    await act(async () => { hook.result.current.playBubbles(BUBBLES); });
    await act(async () => { await Promise.resolve(); });
    expect(els).toHaveLength(1);

    // 바닥이 터진다 — 글이 첫 줄을 연다(아이는 기다리지 않는다)
    await act(async () => { vi.advanceTimersByTime(FIRST_BUBBLE_SYNC_GRACE_MS + 10); });
    const shown = revealedCount(onReveal);
    expect(shown).toBeGreaterThanOrEqual(1);
    expect(shown).toBeLessThan(BUBBLES.length);

    // 이제야 소리가 시작된다 — 종전엔 여기서 멈추고 끝이었다(그 구간 무음)
    await act(async () => { els[0].release?.(); await Promise.resolve(); await Promise.resolve(); });

    expect(els[0].pauseCalls).toBeGreaterThanOrEqual(1); // 늦은 첫 재생은 접는다
    expect(els).toHaveLength(2); // 합류는 새로 빌린 엘리먼트로
    expect(els[1].playCalls).toBe(1);
    // 아직 안 열린 첫 줄(= shown 번째, 0-based)의 시작으로 되감는다 — 글을 앞지르지 않는다
    expect(els[1].currentTime).toBe(OFFSETS[shown]);
  });

  test("합류는 구간당 한 번 — 합류도 늦으면 글로 완주하고 또 합류하지 않는다", async () => {
    const { hook, onReveal } = mount();
    await act(async () => { hook.result.current.playBubbles(BUBBLES); });
    await act(async () => { await Promise.resolve(); });
    await act(async () => { vi.advanceTimersByTime(FIRST_BUBBLE_SYNC_GRACE_MS + 10); });
    await act(async () => { els[0].release?.(); await Promise.resolve(); await Promise.resolve(); });
    expect(els).toHaveLength(2);

    // 합류한 재생도 바닥을 넘긴다
    await act(async () => { vi.advanceTimersByTime(FIRST_BUBBLE_SYNC_GRACE_MS + 10); });
    await act(async () => { els[1].release?.(); await Promise.resolve(); await Promise.resolve(); });
    expect(els).toHaveLength(2); // 세 번째 엘리먼트는 없다

    // 글은 끝까지 간다 — 아이는 갇히지 않는다
    await act(async () => { vi.advanceTimersByTime(20_000); });
    expect(revealedCount(onReveal)).toBe(BUBBLES.length);
  });
});
