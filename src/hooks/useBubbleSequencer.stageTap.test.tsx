import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, cleanup } from "@testing-library/react";

/**
 * 🔴 **아이가 갇히지 않는다** — 「…과 톡 버튼만 뜬다」의 가드 (2026-10-06).
 *
 * 이 파일은 `useBubbleSequencer.ts:235` 주석이 **이름으로 가리키면서 실재하지 않던** 가드다
 * (`find`로 확인 — 0건). 「`tapRef` 대입이 빠지면 아이가 영영 갇힌다 — 그 가드가
 * `useBubbleSequencer.stageTap.test.ts`」라고 적혀 있었는데 그 파일이 없었다.
 * **없는 가드를 믿고 두 번 바꿨다**(원테이크 도입 · 경계 대기 도입).
 *
 * 재는 것은 하나다: **소리가 어떻게 되든 글과 출구는 살아 있는가.**
 *
 * ⚠️ 왜 브라우저가 아니라 여기인가 — 이 결함은 **헤드리스로 재현이 안 된다.**
 *    같은 파일이 그 사실을 적어 뒀다(「헤드리스에 오디오 엘리먼트가 아예 안 뜬다 —
 *    글 전용 경로로 떨어진다」). 실기기에서만 나는 결함은 **엘리먼트를 손으로 흉내내야**
 *    결정론으로 잠긴다. 그래서 `play()` 를 «영영 보류»로 만든다 — iOS 가 실제로 그런다.
 */

/* ── 라이브와 같은 조건으로 고정한다 (프로덕션 번들 실측 2026-10-06) ───────────────── */
vi.mock("@/lib/chatTurnFlag", () => ({ isChatTurnTtsEnabled: () => true }));   // CHAT_TTS_TURN:"1"
vi.mock("@/lib/livingStageFlag", () => ({ isLivingStageEnabled: () => true })); // LIVING_STAGE:"on"
vi.mock("@/lib/ttsCircuit", () => ({
  acquireTtsAttempt: () => true,
  recordTtsFailure: () => {},
  recordTtsSuccess: () => {},
}));

/** 축복 엘리먼트를 우리가 쥔다 — `play()` 의 운명을 테스트가 정한다. */
let fakeEl: FakeAudio;
vi.mock("@/lib/audioUnlock", () => ({
  isAudioUnlocked: () => true,
  acquireBlessedAudio: () => fakeEl as unknown as HTMLAudioElement,
}));

/** 캐시 히트로 둔다 — 상한(`turnAudioWaitCapMs`) 레이스를 테스트에서 지운다. */
vi.mock("@/lib/turnAudioCache", () => ({
  peekTurnAudio: () => ({ audioUrl: "blob:fake", offsets: null }),
  requestTurnAudio: () => Promise.resolve({ audioUrl: "blob:fake", offsets: null }),
  isTurnAudioInFlight: () => false,
}));

import { useBubbleSequencer } from "./useBubbleSequencer";
import { FIRST_BUBBLE_SYNC_GRACE_MS } from "@/lib/bubbleScheduler";

/**
 * 최소 오디오 엘리먼트. `playMode` 가 이 테스트의 유일한 변수다.
 * - "hang"   = 프로미스가 **영영 해소되지 않는다**(iOS 실제 동작 — 이 결함의 자리)
 * - "reject" = 재생 거부(이미 `.catch` 가 받던 경로 — 회귀 확인용)
 */
class FakeAudio {
  src = "";
  currentTime = 0;
  duration = NaN; // 재생이 시작되지 않았으므로 길이를 모른다 — 오프셋 추정도 불가
  paused = true;
  ontimeupdate: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  playCalls = 0;
  pauseCalls = 0;
  constructor(private playMode: "hang" | "reject") {}
  play(): Promise<void> {
    this.playCalls += 1;
    this.paused = false;
    if (this.playMode === "reject") return Promise.reject(new Error("NotAllowedError"));
    return new Promise<void>(() => { /* 영영 보류 */ });
  }
  pause() { this.pauseCalls += 1; this.paused = true; }
}

function mount() {
  const onReveal = vi.fn();
  const onAllDone = vi.fn();
  const hook = renderHook(() =>
    useBubbleSequencer({ storyId: "s1", enabled: true, childName: undefined, onReveal, onAllDone }),
  );
  return { hook, onReveal, onAllDone };
}

/** 지금까지 공개된 줄 수 = onReveal 이 받은 최댓값(누적 count 계약). */
const revealedCount = (onReveal: ReturnType<typeof vi.fn>) =>
  onReveal.mock.calls.reduce((m, [n]) => Math.max(m, Number(n)), 0);

const BUBBLES = ["첫 줄이야", "둘째 줄이야", "어떻게 할까?"];

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.runOnlyPendingTimers(); vi.useRealTimers(); cleanup(); vi.clearAllMocks(); });

describe("🔴 소리가 시작되지 않아도 아이는 갇히지 않는다", () => {
  test("play() 가 영영 보류여도 글이 열린다 — 「…」에 갇히지 않는다", async () => {
    fakeEl = new FakeAudio("hang");
    const { hook, onReveal } = mount();

    await act(async () => { hook.result.current.playBubbles(BUBBLES); });
    await act(async () => { await Promise.resolve(); }); // 캐시 히트 해소

    // 재생은 «시도»됐다 — 즉 오디오 경로를 탔다(글 전용 경로로 샌 것이 아니다)
    expect(fakeEl.playCalls).toBe(1);

    // 🔴 바닥이 터지기 전: 종전 동작과 같다(소리와 같이 시작하려고 기다린다)
    expect(revealedCount(onReveal)).toBe(0);

    await act(async () => { vi.advanceTimersByTime(FIRST_BUBBLE_SYNC_GRACE_MS + 10); });

    // 🔴 바닥 뒤: 첫 줄이 **반드시** 열려 있다. 이게 이 가드의 전부다.
    expect(revealedCount(onReveal)).toBeGreaterThanOrEqual(1);
  });

  test("play() 가 영영 보류일 때 «톡»이 살아 있다 — 눌러도 아무 일 없던 것", async () => {
    fakeEl = new FakeAudio("hang");
    const { hook, onReveal } = mount();

    await act(async () => { hook.result.current.playBubbles(BUBBLES); });
    await act(async () => { await Promise.resolve(); });
    expect(revealedCount(onReveal)).toBe(0);

    // 바닥을 기다리지 않고 **아이가 먼저 누른다**
    await act(async () => { hook.result.current.skipCurrent(); });

    expect(revealedCount(onReveal)).toBeGreaterThanOrEqual(1);
  });

  test("보류 뒤 글로 내려갔으면 소리는 «늦게 합류하지 않는다» — 줄 건너뜀 방지", async () => {
    fakeEl = new FakeAudio("hang");
    const { hook } = mount();

    await act(async () => { hook.result.current.playBubbles(BUBBLES); });
    await act(async () => { await Promise.resolve(); });
    await act(async () => { vi.advanceTimersByTime(FIRST_BUBBLE_SYNC_GRACE_MS + 10); });

    // 글 경로로 내려가면서 엘리먼트를 멈춘다 — 뒤늦게 울려 체인을 둘로 만들지 않는다
    expect(fakeEl.pauseCalls).toBeGreaterThanOrEqual(1);
  });

  test("[회귀] 재생 «거부»도 그대로 글로 완주한다 — 기존 `.catch` 경로를 안 깼다", async () => {
    fakeEl = new FakeAudio("reject");
    const { hook, onReveal } = mount();

    await act(async () => { hook.result.current.playBubbles(BUBBLES); });
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });

    // 거부는 바닥을 기다리지 않는다 — 즉시 글로 내려간다
    expect(revealedCount(onReveal)).toBeGreaterThanOrEqual(1);
  });

  /*
   * 🔴 **계약이 뒤집혔다** (편집장 지시 2026-10-06, 같은 날 저녁) — 줄은 **저절로** 이어진다.
   * 이 테스트는 아침에 「탭이 연다」를 못박았는데, 저녁에 탭 관문 자체를 없앴다.
   * 뜻은 그대로 둔다: **아이가 갇히지 않는다.** 다만 「무엇이 여는가」가 탭 → 타이머로 바뀌었다.
   */
  test('[무대 계약] 소리가 없어도 줄이 «저절로» 끝까지 열린다 — 아이가 멈춰 서지 않는다', async () => {
    fakeEl = new FakeAudio("hang");
    const { hook, onReveal } = mount();

    await act(async () => { hook.result.current.playBubbles(BUBBLES); });
    await act(async () => { await Promise.resolve(); });
    await act(async () => { vi.advanceTimersByTime(FIRST_BUBBLE_SYNC_GRACE_MS + 10); });
    expect(revealedCount(onReveal)).toBeGreaterThanOrEqual(1);

    // 🔴 기다리면 **저절로** 끝까지 간다 — 종전엔 여기서 멈춰 탭을 기다렸다
    await act(async () => { vi.advanceTimersByTime(20_000); });
    expect(revealedCount(onReveal), '줄이 저절로 안 이어진다').toBe(BUBBLES.length);
  });
});
