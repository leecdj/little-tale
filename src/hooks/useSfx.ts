/**
 * [게임화 1단계] SFX 재생 훅 — 스펙 §3.2
 * 탭 시점 재생(제스처 내)이라 별도 언락 불필요. 실패는 전부 무음 통과.
 */
import { useCallback, useState } from "react";
import {
  pickSfxSrc,
  pickPlaybackRate,
  vibrateForCue,
  readSfxMuted,
  writeSfxMuted,
  type SfxCue,
} from "@/lib/sfxCore";

export function useSfx() {
  const [muted, setMuted] = useState(() => readSfxMuted(localStorage));

  const play = useCallback((cue: SfxCue) => {
    vibrateForCue(cue, navigator); // 햅틱은 음소거와 독립 (무음 환경에서도 타격감)
    if (readSfxMuted(localStorage)) return;
    try {
      const audio = new Audio(pickSfxSrc(cue));
      audio.volume = 0.55;
      // card-select는 단일음 고정(사용자 확정 2026-07-12) — 피치 변주 없이 매번 동일하게 재생.
      audio.playbackRate = cue === "card-select" ? 1 : pickPlaybackRate();
      void audio.play().catch(() => {});
    } catch {
      /* 소리는 가산점 — 실패해도 시각 리액션만으로 경험 성립 */
    }
  }, []);

  const toggleMuted = useCallback(() => {
    setMuted((m) => {
      writeSfxMuted(localStorage, !m);
      return !m;
    });
  }, []);

  return { play, muted, toggleMuted };
}
