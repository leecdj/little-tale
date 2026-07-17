/**
 * [게임화 2단계] 앰비언트 BGM — 스펙 §4 가드레일 4개 구현체
 * ①앰비언트 전용(에셋 큐레이션이 담보) ②TTS 훅 무수정 — ducked는 파생 상태로 주입
 * ③상시 일관 볼륨+음소거 연동 ④테마 6루프. BGM 없이도 경험 성립(전 실패 무해).
 *
 * 볼륨 제어는 Web Audio GainNode 경유 — iOS Safari는 <audio>.volume 세터를 무시하지만
 * (하드웨어 볼륨만 따름) GainNode.gain은 존중한다(2026-07-18). AudioContext 미지원/실패 시
 * audio.volume 폴백. 페이드·덕킹·음소거 계산은 bgmCore(순수) 그대로 재사용.
 */
import { useEffect, useRef } from "react";
import { bgmSrc, targetBgmVolume, stepToward } from "@/lib/bgmCore";

interface UseBgmOptions {
  enabled: boolean; // 무대 모드에서만
  theme?: string;
  ducked: boolean;
  muted: boolean;
  isMobile?: boolean; // 모바일 스피커가 더 크게 들려 기본 볼륨을 낮춤(2026-07-14)
}

export function useBgm({ enabled, theme, ducked, muted, isMobile = false }: UseBgmOptions): void {
  const targetRef = useRef(0);

  targetRef.current = enabled ? targetBgmVolume(ducked, muted, isMobile) : 0;

  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    const audio = new Audio(bgmSrc(theme));
    audio.loop = true;

    // Web Audio 경로 구성 — 실패 시 gain=null 로 audio.volume 폴백.
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    let ctx: AudioContext | null = null;
    let gain: GainNode | null = null;
    if (AC) {
      try {
        ctx = new AC();
        gain = ctx.createGain();
        gain.gain.value = 0;
        // MediaElementSource 연결 후 오디오 출력은 그래프로만 나감 — gain 이 볼륨을 지배.
        ctx.createMediaElementSource(audio).connect(gain).connect(ctx.destination);
      } catch {
        ctx = null;
        gain = null;
      }
    }
    if (!gain) audio.volume = 0; // 폴백: 예전처럼 audio.volume 으로 페이드(데스크톱/안드로이드는 유효)

    const getVol = () => (gain ? gain.gain.value : audio.volume);
    const setVol = (v: number) => {
      if (gain) gain.gain.value = v;
      else audio.volume = v;
    };

    // autoplay 거부 — 다음 사용자 제스처에서 1회 재시도. AudioContext 도 제스처 전엔 suspended.
    const start = () => {
      if (disposed) return;
      if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => {});
      void audio.play().catch(() => {});
    };
    const retry = () => start();
    const tryPlay = () => {
      if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => {});
      audio.play().catch(() => {
        document.addEventListener("pointerdown", retry, { once: true });
      });
    };
    void tryPlay();

    const fade = window.setInterval(() => {
      if (disposed) return;
      try {
        setVol(stepToward(getVol(), targetRef.current, 0.02));
        // 음소거(target 0) 시 재생 중단으로 리소스 절약(gain=0 로도 무음이지만 pause 가 디코딩·배터리에
        // 유리). 해제 시 재생·컨텍스트 재개.
        if (targetRef.current <= 0) {
          if (!audio.paused) audio.pause();
        } else if (audio.paused) {
          start();
        }
      } catch { /* BGM은 가산점 */ }
    }, 200);

    return () => {
      disposed = true;
      window.clearInterval(fade);
      document.removeEventListener("pointerdown", retry); // once:true 미발화 케이스 방어
      audio.pause();
      audio.src = "";
      if (ctx) void ctx.close().catch(() => {});
    };
    // 테마·enabled 변경 시에만 오디오 재생성 — 볼륨 요인은 targetRef로 반영
  }, [enabled, theme]);
}
