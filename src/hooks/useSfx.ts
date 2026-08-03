/**
 * [게임화 1단계] SFX 재생 훅 — 스펙 §3.2
 * 탭 시점 재생(제스처 내)이라 별도 언락 불필요. 실패는 전부 무음 통과.
 */
import { useCallback, useState } from "react";
import {
  pickSfxSrc,
  playbackRateForCue,
  vibrateForCue,
  volumeForCue,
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
      // 큐별 볼륨 — 정책은 sfxCore.SFX_VOLUME이 원본(등장음만 낮다, 편집장 판정 2026-08-03)
      audio.volume = volumeForCue(cue);
      // card-select 피치 변주 재개(사용자 확정 2026-07-14) — 샘플은 단일 유지, 정책은 sfxCore.playbackRateForCue.
      audio.playbackRate = playbackRateForCue(cue);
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
