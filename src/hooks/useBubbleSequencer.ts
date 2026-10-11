import { useCallback, useEffect, useRef } from "react";
import { acquireBlessedAudio, isAudioUnlocked } from "@/lib/audioUnlock";
import {
  createBubbleGate,
  decideBubbleMode,
  remainingMinDisplayMs,
  textOnlyDisplayMs,
  REVEAL_AUDIO_WAIT_CAP_MS,
  BUBBLE_FALLBACK_TIMER_MS,
  BUBBLE_SAFETY_CAP_MS,
  isContinuationValid,
  shouldEagerRevealFirstBubble,
  FIRST_BUBBLE_SYNC_GRACE_MS,
  wantsLateAudioCatchUp,
  advanceGapMs,
  CHAT_PLAYBACK_RATE,
  estimateTurnOffsets,
  boundaryStartOffset,
  nextBoundaryAfter,
  revealedCountAt,
  turnAudioWaitCapMs,
  shouldLateJoin,
} from "@/lib/bubbleScheduler";
import { isTurnAudioInFlight, peekTurnAudio, requestTurnAudio } from "@/lib/turnAudioCache";
import { isChatTurnTtsEnabled } from "@/lib/chatTurnFlag";
import { isLivingStageEnabled } from "@/lib/livingStageFlag";
import { waitsForTap } from "@/lib/bubbleAdvance";
import { acquireTtsAttempt, isTtsCircuitOpen, recordTtsFailure, recordTtsSuccess } from "@/lib/ttsCircuit";

/**
 * 🔴 **이 세션에서 소리가 왜 안 났는가**를 남긴다 (2026-10-11 · 챗 무음 재발).
 *
 * 무음은 8/28 이후 다섯 번 고쳤는데 매번 «어느 갈래였나»를 편집장 실기기 증언으로만 갈랐다.
 * 갈래마다 고치는 곳이 다르다:
 *   voice_silent_fetch   — 주소가 상한(8초) 안에 안 왔다(콜드 합성·느린 왕복·서버 실패)
 *   voice_silent_start   — 주소는 왔는데 재생 시작이 바닥(2.5초)을 넘었거나 거부됐다
 *   voice_silent_circuit — 차단기가 열려 요청 자체를 안 냈다
 *   voice_silent_unlock  — 제스처 언락 없이 들어왔다(로그인 왕복·새로고침)
 *   voice_turn_played    — 분모: 소리가 한 번이라도 난 세션
 * 세션당 단계별 1회(funnelClient 가드)라 «무음을 겪은 세션 비율»로 읽는다.
 */
type VoiceStage =
  | "voice_turn_played"
  | "voice_silent_fetch"
  | "voice_silent_start"
  | "voice_silent_circuit"
  | "voice_silent_unlock";
function reportVoice(stage: VoiceStage): void {
  /* 지연 import — funnelClient 는 supabase 클라이언트를 끌고 와, 정적 import 면 이 훅을 쓰는
     모든 테스트가 env 없이 모듈 로드에서 죽는다. 계측은 본 흐름을 죽이지 않는다. */
  void import("@/lib/funnelClient").then((m) => m.trackFunnel(stage)).catch(() => {});
}

/**
 * useBubbleSequencer — companion sayBubbles 순차 재생 + reveal 훅
 *
 * 사용법:
 *   const { playBubbles, stop, revealedCount } = useBubbleSequencer({ storyId, enabled, childName, onAllDone });
 *
 *   playBubbles(["문장1","문장2","질문"]) 호출 시:
 *   1. generate-tts 순차 prefetch — 버블 i 재생(또는 텍스트 노출) 시작 시 버블 i+1 합성 시작.
 *      (동시 다발 합성 burst가 Typecast 무료계정 이상행동 감지를 유발 — 2026-07-11 403 인시던트.
 *       연속 실패 시 ttsCircuit이 세션 내 추가 시도를 차단.)
 *   2. 버블 i: 오디오 준비(≤4s) 대기 → play() 성공과 동시에 reveal → onended 시 다음 버블
 *      - 오디오 꺼짐/미언락/실패/상한 초과 → 텍스트만 reveal + 1.5s 페이스로 진행 (체인 안 멈춤)
 *   3. 마지막 버블 완료 → onAllDone() (choice 카드 pop 트리거)
 *
 * companion OFF / sayBubbles 없는 턴에는 이 훅을 호출하지 않는다.
 * (StoryStudio가 sayBubbles.length > 0일 때만 playBubbles 호출)
 */

/**
 * 챗 낭독 감속 적용 — **재생 직전에** 부른다(src 교체 후에도 rate는 유지되지만,
 * 대여 시 audioUnlock이 1로 리셋하므로 매번 다시 걸어야 한다).
 *
 * 🔴 음높이 보존을 명시한다. 기본값은 true지만 UA 편차가 있고(Safari는 오래
 *    `webkitPreservesPitch`였다), false로 재생되면 배속이 아니라 **목소리 자체가 낮아져
 *    다른 사람이 된다** — 캐릭터 일관성이 깨지는 쪽이 빠른 것보다 나쁘다.
 *    지원하지 않는 브라우저는 등속으로 떨어질 뿐 소리는 난다(무음 회귀 없음).
 */
function applyChatPlaybackRate(el: HTMLAudioElement): void {
  const target = el as HTMLAudioElement & { preservesPitch?: boolean; webkitPreservesPitch?: boolean };
  try {
    target.preservesPitch = true;
    if (target.webkitPreservesPitch !== undefined) target.webkitPreservesPitch = true;
    el.playbackRate = CHAT_PLAYBACK_RATE;
  } catch { /* 미지원 — 등속 재생 */ }
}

/**
 * 챗 낭독 턴 원테이크 모드 (ADR-0041).
 *
 * 🔴 **플래그로 가른다** — 기본 OFF다. 켜면 Gemini 원테이크(턴 1콜, 오디오 1개)로,
 *    끄면 종전 Typecast 버블별 경로로 돈다. 두 전략이 코드에서 완전히 분리돼 있어
 *    되돌리기가 플래그 한 칸이다(ADR-0041 «되돌리기» 절).
 *    판정은 `chatTurnFlag`에 한 곳으로 모았다 — 선굽기도 같은 답을 봐야 한다(그 주석 참조).
 */
const TURN_MODE = isChatTurnTtsEnabled();

/**
 * [살아 있는 무대] **다음 줄은 아이가 연다** — 판정은 `bubbleAdvance.waitsForTap`.
 *
 * 🔴 무대가 꺼져 있으면 이 값이 false 라 아래 분기가 **하나도 타지 않는다**(절대룰 #6).
 *    모듈 로드 시 한 번만 읽는 것은 `TURN_MODE` 와 같은 규칙이다 — Vite 가 빌드 때
 *    상수로 박으므로 세션 중에 바뀌지 않는다.
 */
const STAGE_TAP_MODE = isLivingStageEnabled();

/** 턴 오디오 응답 — offsets는 씨딩된 턴에만 있다(콜드 경로는 null이 정상). */
interface TurnAudio {
  audioUrl: string;
  offsets: number[] | null;
}

interface UseBubbleSequencerProps {
  storyId: string;
  /** [보안 8단계 P0-4] 서버가 캐시 네임스페이스를 고르는 데만 쓴다 — 이름 든 문장은 전역 q9/ 금지. */
  childName?: string;
  enabled: boolean;        // readAloud 설정
  onAllDone: () => void;   // 마지막 버블 완료 → choice 카드 pop
  onReveal: (count: number) => void; // 버블 i reveal 시 호출 (count = 드러난 개수)
}

interface UseBubbleSequencer {
  /**
   * @param splitAt [Q1 무음] 음성 take 경계 — **서버가 내려준** `turnSplit`(이름 든 앞머리 버블 수).
   *   생략/0이면 종전대로 턴 통짜 한 take. 클라가 세지 않는 이유는 `runTurn` 주석 참조.
   */
  playBubbles: (bubbles: string[], splitAt?: number) => void;
  stop: () => void;
  /**
   * [감사 P1 A-1] 아이의 "다음" 요청 — 현재 버블을 즉시 완료 처리한다.
   * 재생 중 오디오는 멈추고, 마지막 버블이면 onAllDone(선택지 개방)까지 앞당긴다.
   * 진행 중인 시퀀스가 없으면 무해한 no-op. 연타는 게이트 idempotency가 흡수한다.
   */
  skipCurrent: () => void;
}

export function useBubbleSequencer({
  storyId,
  enabled,
  childName,
  onAllDone,
  onReveal,
}: UseBubbleSequencerProps): UseBubbleSequencer {
  // seq 토큰: 새 턴 도착 / stop() 시 증가 → stale prefetch/timer 무시
  const seqRef = useRef(0);
  const audioRefs = useRef<HTMLAudioElement[]>([]);
  const timerRefs = useRef<ReturnType<typeof setTimeout>[]>([]);
  /**
   * 현재 재생 중인 버블의 게이트에 "userTapped"를 넣는 통로.
   * 버블이 바뀔 때마다 교체되고, 시퀀스가 끝나거나 정리되면 null(=탭 무시).
   */
  const tapRef = useRef<(() => void) | null>(null);

  /**
   * 현재 시퀀스의 모든 오디오 + 타이머 정리.
   * stop() 또는 새 playBubbles() 시작 시 호출.
   */
  const cleanup = useCallback(() => {
    seqRef.current++;
    tapRef.current = null; // 죽은 시퀀스의 게이트를 탭이 깨우지 않게
    for (const a of audioRefs.current) {
      try { a.pause(); } catch { /* ignore */ }
    }
    audioRefs.current = [];
    for (const t of timerRefs.current) {
      clearTimeout(t);
    }
    timerRefs.current = [];
  }, []);

  // 언마운트 시 타이머 + 오디오 정리 (stale setState 방지)
  useEffect(() => {
    return () => { cleanup(); };
  }, [cleanup]);

  const stop = useCallback(() => {
    cleanup();
  }, [cleanup]);

  const skipCurrent = useCallback(() => {
    tapRef.current?.();
  }, []);

  /**
   * 턴 원테이크 재생 (ADR-0041) — 오디오 **1개**, 이음매 0, 배속 0, 쉼 타이머 0.
   *
   * 종전 버블별 경로와 다른 점:
   * - 합성 호출이 턴당 1회(버블당 N회 아님). Gemini는 호출마다 리롤하므로 통짜여야
   *   «버블마다 다른 아이»가 안 된다.
   * - reveal은 타이머가 아니라 **재생 위치**(timeupdate)가 정한다 — 소리와 글이 구조적으로 붙는다.
   * - 문장 사이 쉼은 엔진이 스스로 넣은 것을 쓴다(BUBBLE_GAP_MS·CHAT_PLAYBACK_RATE 불필요).
   *
   * 🔴 **늦은 합류를 하지 않는다.** 대기 상한을 넘기면 그 턴은 통째로 텍스트 전용이고,
   *    뒤늦게 도착한 오디오는 버린다(서버 캐시에는 남으므로 다음 세션엔 즉시 히트).
   *    중간부터 끼워 넣으면 «글은 3번 버블인데 소리는 2번»이 되고, 그 어긋남이 바로
   *    이번 작업이 없애려는 병이다. 콜드는 아이 이름이 든 턴뿐이라 프리페치로 줄인다.
   */
  /**
   * [Q1 무음 2026-08-29] 턴 음성은 **한 take이 기본이고, 필요하면 둘로 갈린다**(`splitAt`).
   *
   * 왜 가르나: 아이 이름이 든 버블은 전역 씨딩이 불가해 **매 세션 콜드**로 구워진다(스토리 스코프).
   * Q1이 그 유일한 턴이었고, 콜드 10~12초가 대기 상한 8초를 넘겨 «Q1만 무음»이 됐다.
   * 이름 든 앞머리(«안녕 OO! 나는 XX!»)만 떼면 ⑴꼬리는 씨딩된 것을 즉시 히트하고
   * ⑵앞머리는 아이가 테마를 고르기 전에 미리 구워 둘 수 있다(테마와 무관한 문장이라서).
   *
   * 🔴 경계를 **우리가 세지 않는다** — 서버가 `turnSplit`으로 내려준다. 씨더·런타임이 각자 세면
   *    씨딩해 둔 꼬리를 다른 경계로 조회해 캐시가 통째로 빗나간다(ADR-0041에서 실제로 터진 결함).
   *
   * `splitAt`이 없으면 구간이 하나뿐이라 **종전과 같은 경로**를 탄다.
   * 늦은 합류는 여전히 없다 — 구간 안에서 상한을 넘기면 그 지점부터 텍스트로 완주한다.
   */
  const runTurn = useCallback(
    (bubbles: string[], seq: number, splitAt = 0) => {
      const base = import.meta.env.VITE_SUPABASE_URL;
      const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

      /** 재생 구간 — 보통 하나, Q1처럼 이름 앞머리가 있으면 둘. */
      const cuts = splitAt > 0 && splitAt < bubbles.length
        ? [0, splitAt, bubbles.length]
        : [0, bubbles.length];
      const segments = cuts.slice(0, -1).map((from, i) => ({ from, to: cuts[i + 1] }));

      let revealed = 0;
      /** reveal은 누적 count 계약 — 절대 되감지 않는다(되감으면 떴던 버블이 사라진다). */
      const revealUpTo = (n: number) => {
        if (n <= revealed || seqRef.current !== seq) return;
        revealed = n;
        onReveal(n);
      };
      let finished = false;
      /** 축복 엘리먼트는 여러 소비처가 돌려 쓴다 — 넘기기 전에 이 턴의 핸들러를 지운다. */
      const releaseEl = () => {
        const el = audioRefs.current[0];
        if (!el) return;
        el.ontimeupdate = null;
        el.onended = null;
        el.onerror = null;
        try { el.pause(); } catch { /* 이미 정리됨 */ }
      };
      const finish = () => {
        if (finished || seqRef.current !== seq) return;
        finished = true;
        tapRef.current = null;
        releaseEl();
        revealUpTo(bubbles.length); // 안 보고 지나가는 버블 0
        onAllDone();
      };

      /** 오디오 없이 글자수 비례로 진행 — 체인은 어떤 경우에도 완주한다. */
      /**
       * 🔴 **글 전용 체인의 세대** — 늦은 합류가 이 숫자를 올려 **먼저 돌던 체인을 무효로** 만든다
       *    (검수 적발 2026-10-07 · 가장 위험했던 자리).
       *
       * 늦은 합류가 소리를 시작해도 `runTextOnly` 가 예약해 둔 타이머 체인은 **계속 돌았다.**
       * 가드가 `seqRef`·`finished` 뿐인데 둘 다 안 바뀌기 때문이다. 그러면 글 체인이 소리보다
       * 먼저 끝에 닿아 **`finish()` 가 울리는 중인 소리를 끊고 카드를 조기에 띄운다** —
       * 이 기능이 막으려던 어긋남을 **반대 방향으로** 재현하는 모양이다.
       * 게다가 `shouldLateJoin` 이 참인 조건 자체가 「아직 안 열린 줄이 남았다」라, 두 체인이
       * 겹치는 창은 **드문 경우가 아니라 이 기능이 겨냥하는 바로 그 흔한 경우**였다.
       */
      let textChain = 0;
      const runTextOnly = (from: number) => {
        const gen = ++textChain;
        const step = (i: number) => {
          if (gen !== textChain || seqRef.current !== seq || finished) return;
          revealUpTo(i + 1);
          const done = i === bubbles.length - 1;
          /* 🔴 [무대] 다음 «줄»은 아이가 연다 — 타이머를 아예 걸지 않는다.
             마지막 줄 뒤(= 카드)는 해당 없다: `waitsForTap` 이 그때 false 를 준다.
             ⚠️ 여기서 타이머를 안 걸므로 **탭 통로가 유일한 출구**다. 아래 `tapRef` 대입이
                빠지면 아이가 영영 갇힌다 — 그 가드가 `useBubbleSequencer.stageTap.test.ts`. */
          if (!done && waitsForTap({ stageOn: STAGE_TAP_MODE, nextIndex: i + 1, total: bubbles.length })) {
            tapRef.current = () => {
              if (seqRef.current !== seq || finished) return;
              step(i + 1);
            };
            return;
          }
          const t = setTimeout(() => (done ? finish() : step(i + 1)), textOnlyDisplayMs(bubbles[i]));
          timerRefs.current.push(t);
          // 탭은 «빨리 가자»다 — 쉼 없이 즉시 다음으로.
          tapRef.current = () => {
            if (seqRef.current !== seq || finished) return;
            clearTimeout(t);
            if (done) finish();
            else step(i + 1);
          };
        };
        step(from);
      };

      if (!enabled || !isAudioUnlocked() || !base || !key) {
        // 읽어주기는 켜져 있는데 언락이 안 됐다 = 아이는 소리를 기대했다(로그인 왕복·새로고침 진입).
        if (enabled && !isAudioUnlocked()) reportVoice("voice_silent_unlock");
        runTextOnly(0); // 읽어주기 OFF·미언락 = 소리를 원치 않은 것
        return;
      }

      const sliceOf = (si: number) => {
        const s = segments[si];
        return s ? bubbles.slice(s.from, s.to) : null;
      };
      /**
       * 🔴 **선굽기와 같은 캐시를 거친다**(turnAudioCache). 여기서 따로 fetch하면 굽는 중인
       *    선굽기와 겹쳐 **같은 구간을 두 번 합성**한다 — 지갑은 이미지와 공유다.
       */
      const askSegment = (si: number): Promise<TurnAudio | null> => {
        const seg = sliceOf(si);
        if (!seg?.length) return Promise.resolve(null);
        const hit = peekTurnAudio(storyId, seg);
        return hit ? Promise.resolve(hit) : requestTurnAudio(storyId, seg);
      };

      const playSegment = (si: number) => {
        if (seqRef.current !== seq || finished) return;
        const s = segments[si];
        const seg = sliceOf(si);
        if (!s || !seg?.length) {
          finish();
          return;
        }
        /** 이 구간을 이미 넘겼나 — onended·안전망 타이머·탭이 겹쳐도 한 번만 넘어간다. */
        let advanced = false;
        const advance = () => {
          if (advanced || seqRef.current !== seq || finished) return;
          advanced = true;
          playSegment(si + 1);
        };

        /**
         * 🔴 상한 판정은 **askSegment 뒤**다 — 자기가 방금 낸 요청도 «진행 중»으로 잡혀야 한다.
         *
         * [Q1 무음 2026-09-15] 종전엔 판정이 요청보다 앞이라, 상한 8000ms는 «선굽기의
         * story-questions가 본 요청보다 먼저 도착했는가»라는 순수 레이스에 달려 있었다.
         * 본 요청이 이기면(≈절반) 재생이 첫 TTS 요청을 스스로 내는데 그 요청은 판정에 안
         * 잡혀 상한이 3000ms였고, **캐시 히트조차 브라우저 실왕복 1.9~3.9s(유선 데스크탑,
         * CORS 프리플라이트+레이트리밋 RPC+뭄바이 RTT)** 라 상한을 넘나들었다. 늦은 합류
         * 금지라 0.6초 늦은 오디오도 통째로 버려졌다 — 「Q1이 읽힐 때도 안 읽힐 때도 있다」
         * (영어가 더 잦았던 건 왕복이 더 길어서다). 요청을 먼저 등록하면 inFlight가 곧
         * «응답이 온다»의 신호가 되어 레이스가 사라진다. 순서 계약은 chatTurnTtsWiring ⑩.
         */
        const fetched = askSegment(si);
        const capMs = turnAudioWaitCapMs({ prewarmInFlight: isTurnAudioInFlight(storyId, seg) });
        const cap = new Promise<null>((resolve) => {
          const t = setTimeout(() => resolve(null), capMs);
          timerRefs.current.push(t);
        });

        /**
         * 🔴 **오디오 시작부를 함수로 감쌌다 — 늦은 합류가 «같은 코드»를 타게** (2026-10-07).
         *
         * 안쪽은 **한 줄도 안 바꿨다.** 두 벌로 베끼면 한쪽만 고쳐져 갈라지는데, 이 블록은
         * 글·소리·안전망·탭 통로가 얽힌 자리라 갈라지면 조용히 깨진다(이 파일의 사고 이력이
         * 전부 그 모양이다). 그래서 **감싸기만** 했다.
         *
         * `joinFrom` = 소리를 **어느 줄부터** 울릴 것인가(턴 전체 기준 번호).
         * 평소에는 `s.from`(구간 처음)이고, 늦은 합류일 때만 **아직 안 열린 첫 줄**이 온다.
         */
        /**
         * 🔴 이 **구간**에 소리가 붙었는가 — 지역 변수다(검수 적발 2026-10-07 ④).
         *    `audioRefs.current[0]` 를 보면 **앞 구간의 끝난 엘리먼트**가 남아 있어
         *    (해제가 핸들러만 지우고 ref 는 안 비운다) Q1 류 2-구간 턴에서 거짓 양성이 되고,
         *    그러면 **역사적으로 가장 취약했던 그 턴**에서 늦은 합류가 통째로 막힌다.
         *
         * ⚠️ **이 값이 「합류를 두 번 막는」 장치는 아니다**(검수 2차 지적 2026-10-07).
         *    합류가 재발하지 않는 진짜 이유는 **구조**다 — `startAudio` 의 호출 지점은 구간당
         *    둘뿐이고(정상 경로 · 늦은 합류) 그 둘은 같은 `Promise.race` 의 if/else 라 **상호
         *    배타적**이며, 늦은 합류 쪽의 `shouldLateJoin` 은 `fetched.then(...)` 안에서
         *    **정확히 한 번** 평가된다. 그래서 평가 시점의 `audioStarted` 는 사실상 늘 `false` 다.
         *    즉 이 항은 **방어적**이고, 실제로 막고 있는 것은 ④(구간 간 stale 참조)뿐이다.
         *    🔴 한때 「이 가드가 degradeToText 뒤의 재합류를 막는다」고 적었는데 **틀렸다** —
         *       결론은 맞았고 메커니즘 설명이 틀렸다. 주석이 없는 방어선을 있다고 말하면,
         *       다음 사람이 그걸 믿고 진짜 방어선(구조)을 걷어낸다.
         */
        let audioStarted = false;
        /** 이 구간에서 늦은 합류를 이미 했는가 — 합류도 바닥에 걸려 또 합류하는 고리를 끊는다. */
        let lateJoined = false;
        const startAudio =(audio: TurnAudio, joinFrom: number) => {
          audioStarted = true;
          /* 🔴 **글 체인을 무효로 만든다** — 소리가 인수했으니 타이머가 더 몰면 안 된다.
             (평소 경로에서도 부른다: 그땐 돌던 체인이 없어 아무 일도 안 한다.) */
          textChain++;
          releaseEl(); // 앞 구간 엘리먼트의 핸들러를 남기지 않는다
          const el = acquireBlessedAudio(); // 제스처 안에서 축복된 엘리먼트 — iOS 재생 거부 방지
          audioRefs.current[0] = el;
          el.src = audio.audioUrl;
          /**
           * 🔴 **늦은 합류면 그 줄의 시작으로 되감는다** (2026-10-07).
           *
           * `joinFrom > s.from` 인 경우가 곧 늦은 합류다 — 글이 이미 몇 줄 열린 뒤에 소리가
           * 도착한 것이므로, **아직 안 열린 첫 줄의 경계**에서 울려야 글과 소리가 다시 붙는다.
           * 그 경계는 `boundaryStartOffset`이 내고, **실측 오프셋이 없으면 `shouldLateJoin`이
           * 애초에 거짓**이라 여기 도달하지 않는다(추정 오프셋으로 되감으면 경계가 틀린다).
           *
           * ⚠️ `currentTime` 대입은 메타데이터가 오기 전이면 무시될 수 있어 **두 번** 건다 —
           *    지금 한 번, `loadedmetadata`에서 한 번. 평소 경로(joinFrom === s.from)에서는
           *    아무 일도 하지 않으므로 종전 동작이 한 글자도 안 바뀐다.
           */
          if (joinFrom > s.from) {
            /* 🔴 `want` 는 **1-based** 다(`local = want - from - 1`). `joinFrom` 은 0-based
               «아직 안 열린 첫 줄»이므로 **+1** 해야 그 줄의 시작이 나온다. 그냥 넘기면 한 칸
               이른 경계(= 이미 열린 줄)로 되감고, 가장 흔한 `joinFrom = s.from + 1` 에서는
               `at === 0` 이 되어 되감기가 통째로 스킵된다 — 주석이 약속한 것과 정반대다.
               (검수 적발 2026-10-07. 기존 호출부 `waitAtBoundary` 도 `want` 에 1-based 를 준다.) */
            const at = boundaryStartOffset(audio.offsets, joinFrom + 1, s.from);
            if (typeof at === "number" && Number.isFinite(at) && at > 0) {
              const seek = () => { try { el.currentTime = at; } catch { /* seek 거부 — 처음부터 울린다 */ } };
              seek();
              el.addEventListener("loadedmetadata", seek, { once: true });
            }
          }

          /** 실측 오프셋이 있으면 그것, 없으면 글자수 비례 추정(콜드 경로는 항상 없다). */
          let offsets = audio.offsets;
          const ensureOffsets = () => {
            if (!offsets) {
              const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
              if (dur > 0) offsets = estimateTurnOffsets(seg, dur);
            }
            return offsets;
          };

          /**
           * onended 미도착 안전망(브라우저 stall).
           * 🔴 **일부러 멈춰 둔 동안엔 걷어야 한다** — 안 걷으면 아이가 30초 안 누를 때
           *    이 타이머가 `advance()` 를 불러 **구간을 통째로 건너뛴다.** 「눌러야 넘어간다」가
           *    30초 뒤에 조용히 깨지는 모양이라 눈으로는 거의 안 잡힌다.
           */
          let stallTimer: ReturnType<typeof setTimeout> | null = null;
          const clearStallGuard = () => {
            if (stallTimer) { clearTimeout(stallTimer); stallTimer = null; }
          };
          const armStallGuard = () => {
            clearStallGuard();
            stallTimer = setTimeout(advance, BUBBLE_SAFETY_CAP_MS);
            timerRefs.current.push(stallTimer);
          };

          /** 줄을 읽는 **중의** 탭 — 「빨리 가자」. 다음 경계로 건너뛰고 그 줄을 연다. */
          const armSkipTap = () => {
            tapRef.current = () => {
              if (seqRef.current !== seq || finished) return;
              const o = ensureOffsets();
              const next = o ? nextBoundaryAfter(o, el.currentTime) : null;
              if (next === null) {
                try { el.pause(); } catch { /* 이미 정리됨 */ }
                advance(); // 구간의 마지막 버블에서 탭 = 다음 구간(없으면 턴 끝)
                return;
              }
              el.currentTime = next; // 다음 버블 경계로 건너뛴다
              revealUpTo(s.from + revealedCountAt(o, next));
            };
          };

          /**
           * 🔴 [무대] 줄 경계에서 **멈추고 아이를 기다린다** — 「톡!」을 눌러야 다음 줄이 열린다.
           *
           * 원테이크(ADR-0041)는 턴 전체가 오디오 **하나**라, 종전엔 재생 위치가 줄을
           * 저절로 열었다. 「톡!」이 떠 있는데 안 눌러도 넘어가면 그 버튼은 장식이다
           * (편집장 2026-10-01, 두 번째 지적). 그래서 경계에서 `pause()` 하고,
           * 탭이 오면 그 줄을 열고 **같은 take 을 이어서** 재생한다 — 이음매가 생기지 않는다.
           *
           * ⚠️ 일찍 누르는 것은 막지 않는다: 줄을 읽는 중의 탭은 아래 `armSkipTap` 이 받아
           *    **다음 경계로 건너뛴다.** 즉 기다리면 끝까지 듣고, 누르면 바로 넘어간다.
           */
          const waitAtBoundary = (want: number) => {
            try { el.pause(); } catch { /* 이미 정리됨 */ }
            /**
             * 🔴 **경계로 되감는다** — 편집장 2026-10-05 「두 번째 버블에서 끊긴다」.
             *
             * `ontimeupdate` 는 ~250ms 마다 온다. 그래서 「경계를 넘었다」를 **넘고 나서** 안다 —
             * 그 사이 다음 줄의 소리가 **이미 조금 울린다.** 그 자리에서 그냥 멈추면 아이는
             * ①둘째 줄 소리의 앞머리를 글 없이 듣고 ②뚝 끊기고 ③탭하면 그 **중간부터** 이어진다.
             * 「끊긴다」는 그 모양이다.
             *
             * 되감아 두면 멈춘 자리가 둘째 줄의 **시작**이라, 탭했을 때 그 줄이 처음부터 울린다.
             * 되감는 지점 = 구간 안 오프셋 `o[want - s.from - 1]`(구간 시작을 뺀 번호).
             *
             * ⚠️ 이 경로는 **로컬에서 재현을 못 했다** — 헤드리스에 오디오 엘리먼트가 아예 안 뜬다
             *    (글 전용 경로로 떨어진다). 코드와 증상이 맞아떨어져 고쳤고 **실기기 확인이 남는다.**
             */
            const atBoundary = boundaryStartOffset(ensureOffsets(), want, s.from);
            if (typeof atBoundary === "number" && Number.isFinite(atBoundary) && el.currentTime > atBoundary) {
              try { el.currentTime = atBoundary; } catch { /* seek 거부 — 그 자리에서 기다린다 */ }
            }
            clearStallGuard(); // 기다리는 중엔 안전망이 넘기면 안 된다
            tapRef.current = () => {
              if (seqRef.current !== seq || finished) return;
              revealUpTo(want);
              armStallGuard();
              armSkipTap();
              el.play().catch(() => {
                // 재개 거부(iOS 등) — 소리는 포기하고 이 줄부터 글로 완주한다
                if (seqRef.current === seq && !finished) runTextOnly(want - 1);
              });
            };
          };

          el.ontimeupdate = () => {
            if (seqRef.current !== seq || finished) return;
            const o = ensureOffsets();
            if (!o) return;
            // 오프셋은 **구간 안** 기준이라 구간 시작을 더해야 전체 count가 된다.
            const want = s.from + revealedCountAt(o, el.currentTime);
            if (want <= revealed) return;
            // `want - 1` = 지금 열리려는 줄의 번호. 첫 줄과 마지막 뒤는 기다리지 않는다.
            if (waitsForTap({ stageOn: STAGE_TAP_MODE, nextIndex: want - 1, total: bubbles.length })) {
              waitAtBoundary(want);
              return;
            }
            revealUpTo(want);
          };
          el.onended = advance;
          el.onerror = () => {
            if (seqRef.current !== seq || finished) return;
            // 재생이 깨졌다 — **지금 보고 있는 버블부터** 텍스트로 이어 간다(체인 완주).
            // revealed는 «드러난 개수»라 현재 버블 인덱스는 revealed-1이다.
            runTextOnly(Math.max(s.from, revealed - 1));
          };

          /**
           * 🔴 **`play()`는 거부도 해소도 안 할 수 있다** — 그 자리가 비어 있었다
           *    (2026-10-06 · 편집장 모바일 실사고 「…과 톡 버튼만 뜬다」).
           *
           * 아래 `.then()` 안에만 ⑴글 공개 ⑵안전망 ⑶탭 통로가 있었다. iOS 에서 `play()`
           * 프로미스가 **미해결로 남으면 셋이 동시에 죽는다**: 글이 안 열리고, 안전망이 안 돌고,
           * **톡을 눌러도 아무 일이 없다.** 거부(reject)는 `.catch` 가 받지만 «영영 보류»는
           * 받는 곳이 없었다 — 아이가 완전히 갇히는 유일한 구멍이었다.
           *
           * 그래서 **소리를 기다리는 일에 바닥을 깐다**: 글은 늦어도 `FIRST_BUBBLE_SYNC_GRACE_MS`
           * 뒤에 열리고, 그 뒤는 이미 검증된 «글로 완주» 경로(= `.catch` 와 같은 `runTextOnly`)로
           * 간다. 탭 통로도 **play 이전에** 연다 — 아이가 기다리지 않고 나갈 수 있어야 한다.
           *
           * ⚠️ **늦은 합류는 금지**다(이 파일의 기존 계약). 바닥이 먼저 터진 뒤 `play()` 가
           *    뒤늦게 해소되면 글과 소리가 **둘 다** 체인을 몰아 줄이 건너뛴다. `degradedToText`
           *    가 그 순간 소리를 멈추고 물러나게 한다.
           */
          let degradedToText = false;
          const degradeToText = (from: number) => {
            if (degradedToText || seqRef.current !== seq || finished) return;
            degradedToText = true;
            clearStallGuard();
            try { el.pause(); } catch { /* 이미 정리됨 */ }
            runTextOnly(from);
          };
          /** 소리가 아직 안 울렸는데 아이가 눌렀다 — 기다리게 하지 않는다. */
          tapRef.current = () => degradeToText(s.from);
          const startFloor = setTimeout(() => degradeToText(s.from), FIRST_BUBBLE_SYNC_GRACE_MS);
          timerRefs.current.push(startFloor);

          el.play()
            .then(() => {
              clearTimeout(startFloor);
              if (degradedToText) {
                el.pause(); // 이 재생은 접는다 — 글이 이미 체인을 몰고 있다
                /**
                 * 🔴 **바닥(2.5초) 뒤에 시작된 소리도 버리지 않는다** (2026-10-11 · 챗 무음 재발).
                 *
                 * 종전엔 여기서 끝이었다. 그래서 «주소는 8초 안에 왔지만 파일 받기·재생 시작이
                 * 2.5초를 넘은» 구간은 **확정 무음**이었다 — 10/07 늦은 합류는 주소가 늦은 갈래
                 * (아래 `Promise.race`)에만 걸려 이 갈래를 못 덮었다.
                 *
                 * 같은 규칙(`shouldLateJoin`)으로 **아직 안 열린 첫 줄**부터 다시 붙인다.
                 * 이미 접은 재생이라 «소리가 붙어 있다»는 거짓이다. 구간당 한 번만(`lateJoined`).
                 */
                if (!lateJoined && seqRef.current === seq && shouldLateJoin({
                  finished,
                  hasRealOffsets: Array.isArray(audio.offsets) && audio.offsets.length === seg.length,
                  revealedCount: revealed,
                  segmentTo: s.to,
                  audioAlreadyPlaying: false,
                })) {
                  lateJoined = true;
                  startAudio(audio, Math.max(s.from, revealed));
                } else {
                  reportVoice("voice_silent_start");
                }
                return;
              }
              if (seqRef.current !== seq || finished) {
                el.pause();
                return;
              }
              /* 소리와 글이 같이 시작한다. 늦은 합류면 **합류한 줄**이 그 첫 글이다
                 (평소에는 `joinFrom === s.from` 이라 종전과 같은 값). */
              revealUpTo(joinFrom + 1);
              reportVoice("voice_turn_played");
              /**
               * 🔴 **파이프라이닝** — 이 구간이 울리는 동안 다음 구간을 굽는다.
               * Q1 앞머리(2.4~2.7초)가 꼬리의 조회를 덮어, 씨딩 전이라도 콜드가 그만큼 가려진다.
               * 옛 버블별 경로가 갖고 있던 성질인데 원테이크로 오며 사라졌던 것을 여기서 되살린다.
               */
              if (segments[si + 1]) void askSegment(si + 1);
              armStallGuard(); // onended 미도착 안전망 — 브라우저 stall 등
              armSkipTap();
            })
            .catch(() => {
              // iOS 재생 거부 등 — 소리는 포기하고 글로 완주한다
              clearTimeout(startFloor);
              degradeToText(s.from);
              reportVoice("voice_silent_start");
            });
        };

        void Promise.race([fetched, cap]).then((audio) => {
          if (seqRef.current !== seq || finished) return;
          if (audio) {
            startAudio(audio, s.from);
            return;
          }
          /**
           * 🔴 **상한 초과 — 글로 먼저 가되, 소리를 버리지는 않는다** (편집장 지시 2026-10-07).
           *
           * 종전엔 여기서 끝이었다(「늦은 합류 없음」). 그 금지의 이유는 어긋남이었고 타당했지만,
           * 전제(「콜드는 이름 든 턴뿐」)가 깨졌다 — **캐시 히트도 폰에서는 상한을 넘는다.**
           * 편집장 실기기 2회에서 **Q8·Q2**, 서로 **다른 질문**에서 무음이 났다(코퍼스는
           * 790/790 꽉 차 있다) ⇒ 「없어서」가 아니라 **「늦어서」**다.
           *
           * 어긋남은 **합류 지점**으로 막는다 — 아직 **안 열린 첫 줄**의 경계에서 시작하므로
           * 소리가 글을 앞지를 수가 없다. 판정은 `shouldLateJoin` 한 줄이고, 그 안에서
           * **실측 오프셋이 없으면 거짓**이다(추정으로 되감으면 그 경계가 틀린다 = 콜드 제외).
           */
          runTextOnly(s.from);
          void fetched.then((late) => {
            if (!late) {
              // 못 받았다 — 차단기가 막았나(③), 서버가 실패·늦었나(①). 둘은 고치는 곳이 다르다.
              reportVoice(isTtsCircuitOpen() ? "voice_silent_circuit" : "voice_silent_fetch");
              return;
            }
            if (!shouldLateJoin({
              finished,
              hasRealOffsets: Array.isArray(late.offsets) && late.offsets.length === seg.length,
              revealedCount: revealed,
              segmentTo: s.to,
              audioAlreadyPlaying: audioStarted,
            })) {
              if (!audioStarted) reportVoice("voice_silent_fetch");
              return;
            }
            if (seqRef.current !== seq) return;
            lateJoined = true;
            startAudio(late, Math.max(s.from, revealed));
          });
        });
      };

      playSegment(0);
    },
    [storyId, childName, enabled, onAllDone, onReveal],
  );

  const playBubbles = useCallback(
    /** `splitAt` = 서버가 내려준 `turnSplit`(이름 든 앞머리 길이). 0이면 종전대로 통짜 한 take. */
    (bubbles: string[], splitAt = 0) => {
      if (!bubbles.length) {
        onAllDone();
        return;
      }

      // 이전 시퀀스 정리 + seq 증가
      cleanup();
      const seq = seqRef.current; // cleanup 안에서 seqRef.current++ 했으므로 여기서 캡처

      // [ADR-0041] 턴 원테이크 — 플래그 ON이면 아래 버블별 경로를 통째로 대체한다.
      if (TURN_MODE) {
        runTurn(bubbles, seq, splitAt);
        return;
      }

      const base = import.meta.env.VITE_SUPABASE_URL;
      const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

      // ── 1. 순차 prefetch: 한 번에 합성 1건만 (burst 완화) ─────────────────────
      // 버블 i의 재생/노출이 시작될 때 버블 i+1 합성을 시작 — 재생 시간(수 초)이
      // 다음 합성 레이턴시를 덮는다. startPrefetch는 멱등(중복 호출 무해).
      type AudioResult = { audioUrl: string } | null;

      const audioPrefetchPromises: (Promise<AudioResult> | null)[] = bubbles.map(() => null);

      function startPrefetch(idx: number): Promise<AudioResult> {
        if (idx >= bubbles.length) return Promise.resolve(null);
        const existing = audioPrefetchPromises[idx];
        if (existing) return existing;
        const text = bubbles[idx];
        let p: Promise<AudioResult>;
        // acquire는 허가 시 즉시 fetch로 이어져야 한다(프로브 슬롯 점유 — ttsCircuit 헤더 주석).
        // 토큰은 이 요청의 신원 — 결과 기록에 되돌려줘야 half-open 프로브가 오귀속 없이 판정된다.
        const attempt = !enabled || !base || !key || !text.trim()
          ? null
          : acquireTtsAttempt();
        if (!attempt?.allowed) {
          p = Promise.resolve(null);
        } else {
          p = fetch(`${base}/functions/v1/generate-tts`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${key}`,
            },
            body: JSON.stringify({
              storyId,
              childName,
              kind: "question",
              persona: "child",
              text,
              // 같은 턴의 앞/뒤 버블 — 서버 smart 연기 + 문맥 포함 캐시 해시 (씨더와 결정성 계약)
              prevText: bubbles[idx - 1],
              nextText: bubbles[idx + 1],
            }),
          })
            .then((res) => {
              if (!res.ok) {
                recordTtsFailure(res.status, Date.now(), attempt.token); // 429 즉시·연속 실패 시 시도 중단
                return null;
              }
              recordTtsSuccess(attempt.token);
              return res.json() as Promise<AudioResult>;
            })
            .catch(() => {
              recordTtsFailure(0, Date.now(), attempt.token); // 네트워크 예외 — 조용히 무시, 타이머 폴백
              return null;
            });
        }
        audioPrefetchPromises[idx] = p;
        return p;
      }

      // ── 2. 순차 reveal 체인 ─────────────────────────────────────────────────
      // 각 버블에 gate 생성 → gate 완료 시 다음 버블로

      /** 이미 onReveal로 드러낸 버블 인덱스 — 탭이 이중 reveal을 부르지 않게 (reveal은 누적 count 계약) */
      const revealedIdx = new Set<number>();

      function startBubble(idx: number): void {
        if (seqRef.current !== seq) return; // stale

        const isLast = idx === bubbles.length - 1;
        let advancedThis = false;
        /** 이 버블이 **탭으로** 끝났는가 — 탭이면 다음 버블까지의 쉼을 건너뛴다(advanceGapMs). */
        let tappedThis = false;

        // [S11 · 감사 A-2 → B안 · CEO 확정 2026-07-30] 버블1 텍스트-먼저에 동기 그레이스 추가.
        // 오디오를 원하면(설정 ON+언락) 표시를 FIRST_BUBBLE_SYNC_GRACE_MS만큼만 미룬다 —
        // 그 안에 음성이 준비되면 아래 오디오 경로가 play()와 동시에 reveal(글+음성 동시 시작),
        // 만료되면 여기서 텍스트-먼저(종전 S11)로 폴백. 오디오를 원치 않으면 즉시 표시(지연 무의미).
        // 게이트·프리페치 시점·요청 수는 현행 그대로 — 캡(6.5s)·늦은 합류(T1)의 이중 폴백도 불변.
        // 단일 버블 턴(피날레·재시도)은 shouldEagerRevealFirstBubble이 제외(설계검토 W3).
        if (shouldEagerRevealFirstBubble({ index: idx, bubbleCount: bubbles.length })) {
          const eagerReveal = () => {
            if (seqRef.current !== seq || advancedThis || revealedIdx.has(idx)) return;
            revealedIdx.add(idx);
            onReveal(idx + 1);
          };
          if (enabled && isAudioUnlocked()) {
            const t = setTimeout(eagerReveal, FIRST_BUBBLE_SYNC_GRACE_MS);
            timerRefs.current.push(t);
          } else {
            eagerReveal();
          }
        }
        const gate = createBubbleGate(() => {
          advancedThis = true;
          tapRef.current = null; // 이 버블은 끝 — 다음 버블이 자기 통로를 다시 연다
          if (seqRef.current !== seq) return;
          if (isLast) {
            onAllDone();
            return;
          }
          /* 🔴 [무대] 다음 «줄»은 아이가 연다 — 쉼 타이머를 걸지 않고 탭만 기다린다.
             턴 원테이크(TURN_MODE)가 꺼진 폴백 경로도 **같은 계약**을 받아야 한다.
             한쪽만 고치면 플래그에 따라 「톡!」이 되기도 안 되기도 한다. */
          if (waitsForTap({ stageOn: STAGE_TAP_MODE, nextIndex: idx + 1, total: bubbles.length })) {
            /**
             * 🔴 **탭으로 끝난 줄이면 그 탭이 곧 「다음」이다** — 편집장 2026-10-05
             *    「톡 눌리면 다시 두번째 버블이 나온다」.
             *
             *    재현·실측(브라우저, 글 전용 경로): 첫 줄 2.0s 자동 → **톡 1회 = 아무 일 없음**
             *    → 톡 2회 = 둘째 줄. 즉 **두 번 눌러야** 한 줄이 열렸다.
             *
             *    원인은 한 탭이 두 가지 일을 **차례로** 하기 때문이다: ①읽는 중의 탭이
             *    「이 줄 다 읽었다」로 소비되고(`gate.receive("userTapped")`) ②그 뒤에야 여기서
             *    「다음 줄을 열 탭」을 새로 기다린다. 아이에게 그 둘은 구분되지 않는다 —
             *    탭은 언제나 **「다음」**이다.
             *
             *    스스로 끝난 줄(소리·타이머)은 종전대로 탭을 기다린다 — 그쪽이 「톡!」을
             *    장식이 아니게 만든 원래 계약이다(2026-10-01).
             */
            if (tappedThis) {
              startBubble(idx + 1);
              return;
            }
            tapRef.current = () => {
              if (seqRef.current !== seq) return;
              tapRef.current = null;
              startBubble(idx + 1);
            };
            return;
          }
          // [숨 2026-08-19] 다음 버블까지 쉰다 — 종전엔 onended가 곧바로 다음 버블을 열어
          // 턴 전체가 끊김 없는 연속 발화였다(40개월 피드백 "말이 너무 빨라 따라가기 힘들다").
          const gap = advanceGapMs({ tapped: tappedThis, isLast });
          if (gap === 0) {
            startBubble(idx + 1);
            return;
          }
          // ⚠️ 타이머는 반드시 timerRefs에 등록한다 — cleanup()이 못 걷으면 죽은 시퀀스가
          //    쉼 뒤에 되살아나 다음 턴 음성과 겹친다(seq 재검사만으로는 늦다).
          const gapTimer = setTimeout(() => {
            if (seqRef.current !== seq) return;
            tapRef.current = null;
            startBubble(idx + 1);
          }, gap);
          timerRefs.current.push(gapTimer);
          // 쉼 중의 탭도 "빨리 가자"다 — 통로를 열어 두지 않으면 700ms짜리 먹통 창이 생긴다.
          tapRef.current = () => {
            if (seqRef.current !== seq) return;
            clearTimeout(gapTimer);
            tapRef.current = null;
            startBubble(idx + 1);
          };
        });

        // [감사 P1 A-1] 탭 통로 개통 — 아이가 화면을 탭하면 이 버블을 즉시 완료 처리한다.
        // 재생 중 오디오는 멈춘다(안 멈추면 다음 버블 음성과 겹쳐 두 목소리가 된다).
        // 텍스트가 아직 안 드러났으면(오디오 대기 중 탭) 먼저 드러내고 넘어간다 — 안 보고 지나가는 버블 0.
        tapRef.current = () => {
          if (seqRef.current !== seq || advancedThis) return;
          try { audioRefs.current[idx]?.pause(); } catch { /* ignore */ }
          if (!revealedIdx.has(idx)) onReveal(idx + 1);
          tappedThis = true; // gate 콜백이 읽는다 — 탭으로 끝난 버블 뒤엔 쉼 없음
          gate.receive("userTapped");
        };

        // 텍스트 모드 — 오디오 없이 글자수 비례 페이스로 진행(짧은 버블은 기존 1.5s 그대로)
        // 반환값: 페이스 타이머 핸들 — 늦은 오디오 합류(아래) 시 이 타이머를 멈추고 오디오가 진행을 맡는다.
        const revealTextOnly = (): ReturnType<typeof setTimeout> | null => {
          if (seqRef.current !== seq) return null;
          const displayMs = textOnlyDisplayMs(bubbles[idx]);
          void startPrefetch(idx + 1); // 다음 버블 합성 시작 (노출 시간이 레이턴시를 덮음)
          // reveal 멱등 — eager reveal(첫 버블 2.5s) 뒤 캡 만료로 여기 오면 두 번째 알림이 된다.
          if (!revealedIdx.has(idx)) {
            revealedIdx.add(idx);
            onReveal(idx + 1);
          }
          const t = setTimeout(() => gate.receive("timerFired"), displayMs);
          timerRefs.current.push(t);
          return t;
        };

        // 오디오 준비 대기 상한 — 초과 시 텍스트 우선 (체인은 절대 안 멈춤)
        const cap = new Promise<null>((resolve) => {
          const t = setTimeout(() => resolve(null), REVEAL_AUDIO_WAIT_CAP_MS);
          timerRefs.current.push(t);
        });

        void Promise.race([startPrefetch(idx), cap]).then((result) => {
          // ⚠️ advancedThis 가드 필수(탭-스킵 도입과 함께 생긴 조건).
          // 탭 이전에는 이 연속(continuation)만이 gate를 열 수 있었으므로 "이미 진행했는데
          // 이 코드가 나중에 실행"되는 상황이 원천적으로 불가능했다. 이제 탭이 TTS 페치보다
          // 먼저 gate를 열 수 있어, 이 가드가 없으면 **지나간 버블의 오디오가 뒤늦게 play()되어
          // 현재 음성과 겹치고**(두 목소리), onReveal이 더 작은 count로 되감겨 화면에 떴던
          // 버블이 사라진다(revealedBubbleCount는 slice 상한).
          if (!isContinuationValid({ seqMatches: seqRef.current === seq, alreadyAdvanced: advancedThis })) return;
          const audioUrl = result && typeof result.audioUrl === "string" ? result.audioUrl : null;
          const mode = decideBubbleMode({
            enabled,
            unlocked: isAudioUnlocked(),
            audioUrlReady: audioUrl !== null,
          });
          if (mode === "textOnly" || audioUrl === null) {
            const paceTimer = revealTextOnly();
            // [T1 · RC2 2026-07-30] 늦은 오디오 합류 — 상한(6.5s) 초과로 텍스트-먼저 간 버블이라도
            // 오디오가 이 버블 표시 중에 도착하면 재생한다. 종전엔 늦은 합성이 통째로 버려져
            // 이름 포함 첫 버블(세션마다 콜드)이 모바일에서 상습적으로 무음이었다.
            // 게이트·프리페치 정책은 불변 — 재생 성공 시에만 페이스 타이머를 오디오 진행으로 교체.
            if (wantsLateAudioCatchUp({ enabled, unlocked: isAudioUnlocked(), audioUrlReady: audioUrl !== null })) {
              let paceCleared = false;
              void startPrefetch(idx).then((late) => {
                if (!isContinuationValid({ seqMatches: seqRef.current === seq, alreadyAdvanced: advancedThis })) return;
                const lateUrl = late && typeof late.audioUrl === "string" ? late.audioUrl : null;
                if (!lateUrl) return;
                const el = acquireBlessedAudio(); // 제스처 안에서 축복된 엘리먼트 — iOS 재생 거부 방지(T2)
                audioRefs.current[idx] = el; // 탭-스킵의 pause 대상으로 등록
                el.src = lateUrl;
                applyChatPlaybackRate(el); // 늦은 합류 경로도 같은 속도 — 여기만 빠지면 첫말만 빨라진다
                el.onended = () => {
                  if (seqRef.current === seq) gate.receive("audioEnded");
                };
                el.onerror = () => {
                  // 페이스 타이머가 살아있으면 그게 진행을 보장 — 재생 시작 후 오류만 직접 진행
                  if (seqRef.current !== seq || advancedThis || !paceCleared) return;
                  const t = setTimeout(() => gate.receive("audioErrored"), BUBBLE_FALLBACK_TIMER_MS);
                  timerRefs.current.push(t);
                };
                el.play()
                  .then(() => {
                    if (seqRef.current !== seq || advancedThis) {
                      el.pause();
                      return;
                    }
                    // 오디오가 진행을 담당 — 텍스트 페이스 타이머를 멈춰 재생 중 잘림 방지
                    if (paceTimer) clearTimeout(paceTimer);
                    paceCleared = true;
                    const t = setTimeout(() => gate.receive("timerFired"), BUBBLE_SAFETY_CAP_MS);
                    timerRefs.current.push(t);
                  })
                  .catch(() => { /* 재생 거부(iOS 등) — 페이스 타이머가 진행 보장 */ });
              });
            }
            return;
          }

          const el = acquireBlessedAudio(); // 제스처 안에서 축복된 엘리먼트 — iOS 재생 거부 방지(T2)
          audioRefs.current[idx] = el;
          el.src = audioUrl;
          applyChatPlaybackRate(el);
          let revealedAt = 0;
          el.onended = () => {
            if (seqRef.current === seq) gate.receive("audioEnded");
          };
          el.onerror = () => {
            if (seqRef.current !== seq) return;
            if (revealedAt === 0 && !advancedThis && !revealedIdx.has(idx)) {
              // 재생 시작 전 로드 실패 — 텍스트는 반드시 보여준다 (단 이미 드러났으면 재알림 X)
              revealedIdx.add(idx);
              onReveal(idx + 1);
            }
            // 재생 중 오류 — 최소 노출 보장 후 진행 (0초 스침 방지)
            const t = setTimeout(
              () => gate.receive("audioErrored"),
              remainingMinDisplayMs(revealedAt ? performance.now() - revealedAt : 0),
            );
            timerRefs.current.push(t);
          };
          el.play()
            .then(() => {
              // [S11 · 설계검토 W1] advancedThis 재확인 — 텍스트-먼저로 버블이 수 초 표시되는
              // 동안 탭·타이머가 gate를 열 수 있고, 그 뒤 play() 프로미스가 해소되면 지나간
              // 버블의 오디오가 현재 음성과 겹친다(두 목소리). race 시점 가드(:위)와 별개로
              // play() 해소 시점에도 필요 — 그 사이가 이제 한 프레임이 아니다.
              if (seqRef.current !== seq || advancedThis) {
                el.pause();
                return;
              }
              revealedAt = performance.now();
              void startPrefetch(idx + 1); // 다음 버블 합성 시작 (재생 시간이 레이턴시를 덮음)
              // 🔴 [검수 2026-08-03] 이미 드러난 버블이면 **다시 알리지 않는다**.
              // 첫 버블 eager reveal(2.5s) 뒤 TTS가 캡(6.5s) 안에 늦게 도착하면 여기가
              // 같은 idx로 두 번째 onReveal을 쐈다 — 콜드 Typecast 합성이 4.5~5.5s라
              // **흔한 창**이다. count만 쓰던 구 소비자에겐 무해했으나(같은 값 재설정),
              // 도착음(uxSfx ④)이 붙은 뒤로는 소리가 두 번 난다. reveal은 **멱등**이어야 한다.
              if (!revealedIdx.has(idx)) {
                revealedIdx.add(idx);
                onReveal(idx + 1); // 재생 시작과 동시에 텍스트 reveal
              }
              // onended 미도착 안전망 — 이 타이머만 남기고 1.5s 페이스는 걸지 않는다
              const t = setTimeout(() => gate.receive("timerFired"), BUBBLE_SAFETY_CAP_MS);
              timerRefs.current.push(t);
            })
            .catch(() => {
              if (seqRef.current === seq) revealTextOnly();
            });
        });
      }

      // 첫 버블 시작 (reveal은 오디오 준비 후 — 그동안 StoryStudio 인라인 점 인디케이터가 유지됨)
      startBubble(0);
    },
    [storyId, enabled, childName, onAllDone, onReveal, cleanup, runTurn]
  );

  return { playBubbles, stop, skipCurrent };
}
