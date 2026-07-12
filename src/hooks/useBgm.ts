/**
 * [게임화 2단계] 앰비언트 BGM — 스펙 §4 가드레일 4개 구현체
 * ①앰비언트 전용(에셋 큐레이션이 담보) ②TTS 훅 무수정 — ducked는 파생 상태로 주입
 * ③페이드(bgmVolumeForQuestion)+부모 음소거 연동 ④테마 6루프. BGM 없이도 경험 성립(전 실패 무해).
 */
import { useEffect, useRef } from "react";
import { bgmSrc, targetBgmVolume, stepToward } from "@/lib/bgmCore";

interface UseBgmOptions {
  enabled: boolean; // 무대 모드에서만
  theme?: string;
  question: number;
  ducked: boolean;
  muted: boolean;
}

export function useBgm({ enabled, theme, question, ducked, muted }: UseBgmOptions): void {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const targetRef = useRef(0);

  targetRef.current = enabled ? targetBgmVolume(question, ducked, muted) : 0;

  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    const audio = new Audio(bgmSrc(theme));
    audio.loop = true;
    audio.volume = 0;
    audioRef.current = audio;

    // autoplay 거부 — 다음 사용자 제스처에서 1회 재시도 (unmount 후 stale play 방지: disposed 가드)
    const retry = () => {
      if (!disposed) void audio.play().catch(() => {});
    };
    const tryPlay = () =>
      audio.play().catch(() => {
        document.addEventListener("pointerdown", retry, { once: true });
      });
    void tryPlay();

    const fade = window.setInterval(() => {
      if (disposed) return;
      try {
        audio.volume = stepToward(audio.volume, targetRef.current, 0.02);
      } catch { /* BGM은 가산점 */ }
    }, 200);

    return () => {
      disposed = true;
      window.clearInterval(fade);
      document.removeEventListener("pointerdown", retry); // once:true 미발화 케이스 방어
      audio.pause();
      audio.src = "";
      audioRef.current = null;
    };
    // 테마·enabled 변경 시에만 오디오 재생성 — 볼륨 요인은 targetRef로 반영
  }, [enabled, theme]);
}
