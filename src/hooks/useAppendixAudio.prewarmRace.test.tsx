import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

/**
 * 🔴 [검수 적발 2026-10-07] **미리 굽기가 진짜 탭을 삼키면 안 된다.**
 *
 * `prewarm` 은 `play(..., warmOnly)` 를 **순차로** 돌리는데, 그 사이 아이는 **언제든 탭할 수
 * 있다**(카드를 disabled 로 막지 않는다 — 그게 이 활동의 설계다). 두 호출이 같은 `seqRef`
 * 세대를 쓰면:
 *
 *     탭이 seq=N 을 쥐고 응답을 기다림
 *       → 미리 굽기 다음 항목이 ++seqRef → N+1
 *       → 탭의 응답 도착 시 `seq !== seqRef.current` → **소리가 조용히 버려진다**
 *
 * 고치려던 증상(「안 눌린 줄 알고 또 누른다」)을 **더 나쁜 형태**(아예 안 남)로 되살리는 자리였다.
 * 그래서 미리 굽기는 **세대를 올리지 않는다** — 이 테스트가 그 계약을 잡는다.
 */
const audioPlay = vi.fn(() => Promise.resolve());

vi.mock('@/lib/audioUnlock', () => ({
  claimBlessedAudio: () => ({ play: audioPlay, pause: () => {}, set src(_v: string) {}, get src() { return ''; } }),
  isAudioUnlocked: () => true,
}));
vi.mock('@/lib/appendix/appendixBus', () => ({ setAppendixVoicePlaying: () => {} }));
vi.mock('@/lib/ttsCircuit', () => ({
  acquireTtsAttempt: () => ({ allowed: true, token: 0 }),
  recordTtsFailure: () => {}, recordTtsSuccess: () => {},
}));

import { useAppendixAudio } from './useAppendixAudio';

describe('부록 미리 굽기 — 진짜 탭을 삼키지 않는다', () => {
  beforeEach(() => {
    audioPlay.mockClear();
    /** 느린 응답 — 탭의 fetch 가 «진행 중»인 사이에 미리 굽기가 끼어들게 한다. */
    vi.stubGlobal('fetch', vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 20));
      return { ok: true, status: 200, json: async () => ({ audioUrl: 'blob:x' }) } as unknown as Response;
    }));
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  test('🔴 미리 굽기가 도는 사이에 탭해도 그 소리가 **난다**', async () => {
    const { result } = renderHook(() => useAppendixAudio(true));
    await act(async () => {
      // 미리 굽기를 띄워 두고(await 하지 않는다 = 진행 중), 그 사이에 진짜 탭.
      void result.current.prewarm(['가', '나', '다', '라']);
      await new Promise((r) => setTimeout(r, 5));
      await result.current.play('누른 낱말');
      await new Promise((r) => setTimeout(r, 120));
    });
    expect(audioPlay, '미리 굽기가 세대를 올려 탭의 소리가 버려졌다').toHaveBeenCalled();
  });

  test('미리 굽기 자체는 소리를 내지 않는다 — 데우기만 한다', async () => {
    const { result } = renderHook(() => useAppendixAudio(true));
    await act(async () => {
      await result.current.prewarm(['가', '나']);
      await new Promise((r) => setTimeout(r, 60));
    });
    expect(audioPlay, '미리 굽기가 소리를 냈다 — 아이가 안 누른 소리가 울린다').not.toHaveBeenCalled();
  });
});
