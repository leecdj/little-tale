/**
 * [게임화 2단계] 앰비언트 BGM — 스펙 §4 가드레일 4개 구현체
 * ①앰비언트 전용(에셋 큐레이션이 담보) ②TTS 훅 무수정 — ducked는 파생 상태로 주입
 * ③상시 일관 볼륨+음소거 연동 ④테마 6루프. BGM 없이도 경험 성립(전 실패 무해).
 *
 * ## 루프 이음매 (2026-07-23) — "끊기는 기분" 제거
 * 예전엔 `new Audio()`+`audio.loop=true`로 하드 루프했다. mp3는 브라우저에서 gapless로
 * 안 돌고(인코더 패딩 ~23ms 갭), 게다가 에셋에 구워진 afade in/out 0.3s(LICENSE.md 규격)가
 * 겹치질 않고 순차로 재생돼 매 루프마다 **무음까지 떨어지는 ~0.6s 볼륨 딥**이 생겼다.
 * → 이제 mp3를 AudioBuffer로 디코드해 **0.3s 크로스페이드 오버랩**으로 재생한다:
 *   끝 0.3s(페이드아웃)를 다음 재생의 시작 0.3s(페이드인)에 겹쳐 선형 페이드 합이 상수가 되고
 *   (딥 제거), 샘플 정확 재생이라 패딩 갭도 없다. 오버랩·간격 계산은 bgmCore(순수).
 *   룩어헤드 스케줄러 패턴은 gameMusic.ts와 동일(WebAudio 표준).
 *
 * ## 볼륨/오토플레이
 * 볼륨 제어는 Web Audio GainNode 경유 — iOS Safari는 <audio>.volume 세터를 무시하지만
 * (하드웨어 볼륨만 따름) GainNode.gain은 존중한다(2026-07-18). iOS는 제스처 전까지 컨텍스트가
 * suspended라 소리가 안 나므로 pointerdown마다 resume을 재시도한다. AudioContext 미지원
 * (구형 브라우저)일 때만 예전 MediaElement 하드루프로 폴백한다(갭 잔존하나 재생은 됨).
 */
import { useEffect, useRef } from "react";
import { getSharedAudioContext, pokeAudioKeeper } from "@/lib/audioUnlock";
import {
  bgmSrc,
  targetBgmVolume,
  stepToward,
  BGM_LOOP_CROSSFADE_S,
  loopStep,
  fadeStepFor,
  FADE_TICK_MS,
  needsAudioResume,
  resyncNextStart,
  isScheduleStalled,
} from "@/lib/bgmCore";
import { trackFunnel } from "@/lib/funnelClient";

interface UseBgmOptions {
  /** 오디오 그래프 생존 여부 — 무대 모드에서만 마운트/디코드한다 */
  active: boolean;
  /**
   * 들리는 상태냐 — false면 **볼륨만 0으로 페이드**하고 그래프는 살려 둔다.
   * 게임 여정 브리지(ADR-0016): 예전엔 게임 진입 시 enabled=false로 effect가 통째로
   * 해체돼 재생 중 노드가 즉사했다(하드컷). 이제 게임 동안 gain만 0으로 내려가
   * 끊김이 페이드가 되고, 복귀 시 재fetch/재디코드 없이 바로 페이드인한다.
   * (게임 ~60초 동안 gain 0으로 도는 소스 비용은 루프 버퍼 ≤3노드 — 무시 가능.)
   */
  audible: boolean;
  theme?: string;
  ducked: boolean;
  muted: boolean;
  isMobile?: boolean; // 모바일 스피커가 더 크게 들려 기본 볼륨을 낮춤(2026-07-14)
  /**
   * 게임 진입처럼 **즉시 물러나야** 하는 전환. 켜지면 페이드 계수가 커져
   * 뜸(500ms) 안에 0에 닿는다 — 챗 테마곡과 게임 BGM이 겹치지 않게(스펙 §2.5).
   */
  fastFade?: boolean;
  /**
   * 화면별 볼륨 배율. 기본 1 = 챗(무대). 뷰어는 `BGM_READING_SCALE`(≈−5dB) —
   * 20분을 그 아래에서 읽는 화면이라 같은 값이면 소음이 된다(bgmCore 주석 참조).
   */
  volumeScale?: number;
}

/** 앞으로 이만큼(초) 안에 시작할 재생을 미리 예약한다 — 112초+ 루프엔 넉넉(에셋 최단 112.5s) */
const LOOKAHEAD_S = 1.0;
/** 스케줄러 호출 주기(ms) */
const SCHED_TICK_MS = 250;

export function useBgm({
  active,
  audible,
  theme,
  ducked,
  muted,
  isMobile = false,
  fastFade = false,
  volumeScale = 1,
}: UseBgmOptions): void {
  const targetRef = useRef(0);
  // fastFade는 effect 의존성에 넣지 않는다 — active/theme 변경 시에만 오디오를
  // 재생성하는 구조를 지키기 위해 ref로 반영하고, 인터벌 콜백이 매 틱 최신값을 읽는다.
  const fastFadeRef = useRef(false);
  fastFadeRef.current = fastFade;

  targetRef.current = active && audible ? targetBgmVolume(ducked, muted, isMobile, volumeScale) : 0;

  useEffect(() => {
    if (!active) return;
    let disposed = false;
    const src = bgmSrc(theme);

    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    // ── 폴백: AudioContext 미지원 구형 브라우저 — 예전처럼 MediaElement 하드루프.
    // 루프 이음매 갭은 남지만 BGM은 가산점이라 재생만 되면 된다.
    if (!AC) {
      const audio = new Audio(src);
      audio.loop = true;
      audio.volume = 0;
      const attemptEl = () => {
        if (disposed) return;
        audio.play().catch(() => {
          document.addEventListener("pointerdown", retryEl, { once: true });
        });
      };
      const retryEl = () => attemptEl();
      void attemptEl();
      const fadeEl = window.setInterval(() => {
        if (disposed) return;
        audio.volume = stepToward(audio.volume, targetRef.current, fadeStepFor(fastFadeRef.current));
        if (targetRef.current <= 0) {
          if (!audio.paused) audio.pause();
        } else if (audio.paused) {
          attemptEl();
        }
      }, FADE_TICK_MS);
      return () => {
        disposed = true;
        window.clearInterval(fadeEl);
        document.removeEventListener("pointerdown", retryEl);
        audio.pause();
        audio.src = "";
      };
    }

    // ── 기본 경로: Web Audio 크로스페이드 루프.
    // [T2 진입 오디오] 시작 탭 제스처 안에서 언락된 **공유 컨텍스트**를 우선 재사용 —
    // 마운트 시(제스처 밖) 새로 만들면 iOS가 suspended로 묶어 스튜디오 안 첫 탭까지
    // 무음이었다(진입~Q1 무음의 원인 ①). 공유가 없으면 종전대로 자체 생성(own).
    let ctx: AudioContext;
    let master: GainNode;
    let ownCtx = false;
    try {
      const shared = getSharedAudioContext();
      if (shared && shared.state !== "closed") {
        ctx = shared;
      } else {
        ctx = new AC();
        ownCtx = true;
      }
      master = ctx.createGain();
      master.gain.value = 0; // 페이드 인은 아래 fade 인터벌이 담당
      master.connect(ctx.destination);
    } catch {
      return; // 컨텍스트 생성 실패 — BGM 없이 진행(무해)
    }
    const audioCtx = ctx;

    let buffer: AudioBuffer | null = null;
    let nextStart = 0; // 다음 재생을 시작할 컨텍스트 시각(초)
    const live = new Set<AudioBufferSourceNode>();

    /**
     * "BGM이 실제로 죽었다가 복구 경로를 탔다"를 **한 세션에 한 번** 보고한다.
     *
     * 왜 계측을 붙이나: 같은 증상(모바일에서 노래만 안 들림)이 2026-07-30에 한 번 "해소"로
     * 선언됐다가 돌아왔다(커밋 `772aa9ae`). 귀로만 판정하면 3회차가 온다. 이 카운터가 0에
     * 수렴하는지가 이번 수정의 **검증 가능한 성공기준**이고, 남아 있다면 남은 경로가 있다는 뜻이다.
     * 세션 1회 상한·실패 무시는 `trackFunnel`이 이미 보장한다.
     */
    const reportSilence = () => {
      // ⚠️ 두 가드가 없으면 이 지표가 죽는다. ①`nextStart === 0` = 아직 한 번도 재생을 예약하지
      //    않았다 = **첫 제스처 전의 정상 suspended**(결함 아님). ②`target <= 0` = 지금은 들릴
      //    이유가 없다(음소거·게임 중). 둘을 빼면 거의 모든 세션이 1을 올려 신호가 사라진다.
      if (nextStart === 0 || targetRef.current <= 0) return;
      try { trackFunnel("bgm_silence_recovered"); } catch { /* 계측은 본 흐름을 죽이지 않는다 */ }
    };

    // 룩어헤드 스케줄러: 앞으로 LOOKAHEAD_S 안에 시작할 재생을 하나씩 예약.
    // 각 재생은 트랙을 통째로 틀고, (길이 − 오버랩)마다 다음 재생이 시작돼 끝/시작이 0.3s 겹친다.
    const scheduleTick = () => {
      if (disposed || !buffer) return;
      const stepS = loopStep(buffer.duration, BGM_LOOP_CROSSFADE_S);
      // 타이머가 얼어 있던 동안(백그라운드·화면잠금) 예약이 밀렸으면 지금 기준으로 다시 잡는다.
      // 접지 않으면 과거 시각 N개가 한꺼번에 예약돼 같은 곡이 N겹으로 울린다(bgmCore 주석).
      if (isScheduleStalled(nextStart, audioCtx.currentTime)) {
        reportSilence();
        nextStart = resyncNextStart(nextStart, audioCtx.currentTime);
      }
      while (nextStart < audioCtx.currentTime + LOOKAHEAD_S) {
        const node = audioCtx.createBufferSource();
        node.buffer = buffer;
        node.connect(master);
        node.onended = () => {
          try {
            node.disconnect();
          } catch {
            /* 이미 정리됨 */
          }
          live.delete(node);
        };
        try {
          node.start(nextStart);
          live.add(node);
        } catch {
          /* start 실패(예: 컨텍스트 닫힘) — BGM은 가산점 */
        }
        nextStart += stepS;
      }
    };

    // iOS/autoplay: 컨텍스트가 running이 아니면 소리가 안 난다 → 즉시 + 제스처마다 resume 재시도.
    // ⚠️ 종전엔 `=== "suspended"`만 봤다 — Safari 전용 `"interrupted"`(낭독 HTMLAudio와 세션을
    //    주고받을 때 여기로 간다)가 통째로 새어 나가 복구가 영영 시도되지 않았다(bgmCore 주석).
    const tryResume = () => {
      if (disposed) return;
      if (needsAudioResume(audioCtx.state)) {
        reportSilence();
        void audioCtx.resume().catch(() => {});
      }
    };
    tryResume();
    document.addEventListener("pointerdown", tryResume);

    // 상태 전이를 **즉시** 받는다 — 200ms 페이드 틱의 폴링보다 빠르고, 폴링이 얼어 있는
    // 구간(백그라운드)에서도 복귀 순간에 한 번은 확실히 불린다.
    const onStateChange = () => {
      if (disposed) return;
      if (targetRef.current > 0) tryResume();
    };
    audioCtx.addEventListener("statechange", onStateChange);

    // 화면 복귀 — 얼어 있던 두 인터벌이 다시 돌기를 기다리지 않고 그 자리에서 되살린다.
    // 키퍼(=세션을 미디어 모드에 붙드는 무음 루프)도 여기서 함께 확인한다.
    const onVisible = () => {
      if (disposed || document.visibilityState !== "visible") return;
      pokeAudioKeeper();
      tryResume();
      scheduleTick();
    };
    document.addEventListener("visibilitychange", onVisible);

    // mp3 → AudioBuffer 디코드(1회). 디코드 후 첫 재생 예약.
    void fetch(src)
      .then((r) => r.arrayBuffer())
      .then((ab) => audioCtx.decodeAudioData(ab))
      .then((buf) => {
        if (disposed) return;
        buffer = buf;
        nextStart = audioCtx.currentTime + 0.1; // 살짝 앞에서 시작
        scheduleTick();
      })
      .catch(() => {
        /* fetch/decode 실패 — BGM 없이 진행(무해) */
      });

    const sched = window.setInterval(scheduleTick, SCHED_TICK_MS);

    // 볼륨 페이드 + 자가 치유(suspended면 재개). 음소거(target 0)는 gain 0으로 충분 —
    // MediaElement와 달리 버퍼는 이미 디코드돼 있어 재생 중 디코딩 배터리 비용이 없다(pause 불필요).
    const fade = window.setInterval(() => {
      if (disposed) return;
      try {
        master.gain.value = stepToward(master.gain.value, targetRef.current, fadeStepFor(fastFadeRef.current));
        if (targetRef.current > 0) {
          // 세션 키퍼 생존 확인 — 얘가 죽으면 iOS가 오디오 세션을 강등해 **WebAudio만** 무음이
          // 된다(낭독은 HTMLAudio라 계속 들린다). 새 타이머 없이 이 틱에 얹는다(audioUnlock 주석).
          pokeAudioKeeper();
          if (needsAudioResume(audioCtx.state)) {
            reportSilence();
            void audioCtx.resume().catch(() => {});
          }
        }
      } catch {
        /* BGM은 가산점 */
      }
    }, FADE_TICK_MS);

    return () => {
      disposed = true;
      window.clearInterval(sched);
      window.clearInterval(fade);
      document.removeEventListener("pointerdown", tryResume);
      document.removeEventListener("visibilitychange", onVisible);
      // ⚠️ 공유 컨텍스트는 앱 수명이라 리스너를 떼지 않으면 마운트마다 쌓인다(누수).
      try { audioCtx.removeEventListener("statechange", onStateChange); } catch { /* 이미 정리됨 */ }
      for (const node of live) {
        try {
          node.stop();
          node.disconnect();
        } catch {
          /* 이미 끝남 */
        }
      }
      live.clear();
      try { master.disconnect(); } catch { /* 이미 정리됨 */ }
      // 공유 컨텍스트는 앱 수명(언락 자산) — 닫으면 다음 마운트·TTS까지 죽는다. 자체 생성분만 닫는다.
      if (ownCtx) void audioCtx.close().catch(() => {});
    };
    // 테마·active 변경 시에만 오디오 재생성 — 볼륨 요인(audible 포함)은 targetRef로 반영
  }, [active, theme]);
}
