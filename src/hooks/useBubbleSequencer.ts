import { useCallback, useEffect, useRef } from "react";
import { isAudioUnlocked } from "@/lib/audioUnlock";
import { createBubbleGate } from "@/lib/bubbleScheduler";

/**
 * useBubbleSequencer — companion sayBubbles 순차 재생 + reveal 훅
 *
 * 사용법:
 *   const { playBubbles, stop, revealedCount } = useBubbleSequencer({ storyId, enabled, onAllDone });
 *
 *   playBubbles(["문장1","문장2","질문"]) 호출 시:
 *   1. N개 generate-tts 병렬 prefetch (한 번에 전부 시작, 네트워크 중간 stall 방지)
 *   2. 버블 0 reveal → 오디오 재생
 *      - onended OR 1.5s 타이머 (먼저 오는 것) → 버블 1 reveal → …
 *      - 오디오 오류/꺼짐/429 → 타이머만으로 reveal 진행 (체인 안 멈춤)
 *   3. 마지막 버블 완료 → onAllDone() (choice 카드 pop 트리거)
 *
 * companion OFF / sayBubbles 없는 턴에는 이 훅을 호출하지 않는다.
 * (StoryStudio가 sayBubbles.length > 0일 때만 playBubbles 호출)
 */

const BUBBLE_FALLBACK_TIMER_MS = 1500; // 버블별 폴백 타이머 (ms)

interface UseBubbleSequencerProps {
  storyId: string;
  enabled: boolean;        // readAloud 설정
  onAllDone: () => void;   // 마지막 버블 완료 → choice 카드 pop
  onReveal: (count: number) => void; // 버블 i reveal 시 호출 (count = 드러난 개수)
}

interface UseBubbleSequencer {
  playBubbles: (bubbles: string[]) => void;
  stop: () => void;
}

export function useBubbleSequencer({
  storyId,
  enabled,
  onAllDone,
  onReveal,
}: UseBubbleSequencerProps): UseBubbleSequencer {
  // seq 토큰: 새 턴 도착 / stop() 시 증가 → stale prefetch/timer 무시
  const seqRef = useRef(0);
  const audioRefs = useRef<HTMLAudioElement[]>([]);
  const timerRefs = useRef<ReturnType<typeof setTimeout>[]>([]);

  /**
   * 현재 시퀀스의 모든 오디오 + 타이머 정리.
   * stop() 또는 새 playBubbles() 시작 시 호출.
   */
  const cleanup = useCallback(() => {
    seqRef.current++;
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

  const playBubbles = useCallback(
    (bubbles: string[]) => {
      if (!bubbles.length) {
        onAllDone();
        return;
      }

      // 이전 시퀀스 정리 + seq 증가
      cleanup();
      const seq = seqRef.current; // cleanup 안에서 seqRef.current++ 했으므로 여기서 캡처

      const base = import.meta.env.VITE_SUPABASE_URL;
      const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

      // ── 1. 병렬 prefetch: 모든 버블 오디오를 동시에 fetch 시작 ──────────────
      // Promise가 resolve되기 전에 시퀀서가 이미 해당 버블을 건너뛸 수 있으므로
      // Promise 배열로 관리하되 각 버블 gate에서 개별 활용
      type AudioResult = { audioUrl: string } | null;

      const audioPrefetchPromises: Promise<AudioResult>[] = bubbles.map(
        (text) => {
          if (!enabled || !base || !key || !text.trim()) {
            return Promise.resolve(null);
          }
          return fetch(`${base}/functions/v1/generate-tts`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${key}`,
            },
            body: JSON.stringify({
              storyId,
              kind: "question",
              persona: "child",
              text,
            }),
          })
            .then((res) => {
              if (!res.ok) return null;
              return res.json() as Promise<AudioResult>;
            })
            .catch(() => null); // 조용히 무시 — 타이머 폴백
        }
      );

      // ── 2. 순차 reveal 체인 ─────────────────────────────────────────────────
      // 각 버블에 gate 생성 → gate 완료 시 다음 버블로

      function revealBubble(idx: number): void {
        if (seqRef.current !== seq) return; // stale

        // i번째 버블 reveal
        onReveal(idx + 1); // count = 드러난 개수 (1-indexed)

        const isLast = idx === bubbles.length - 1;

        // gate: audioEnded OR timerFired OR audioErrored 중 먼저 오는 것
        const gate = createBubbleGate(() => {
          if (seqRef.current !== seq) return; // stale
          if (isLast) {
            onAllDone();
          } else {
            revealBubble(idx + 1);
          }
        });

        // 폴백 타이머 — 오디오가 꺼짐/실패/모바일 블록 시 보장
        const timerId = setTimeout(() => {
          gate.receive("timerFired");
        }, BUBBLE_FALLBACK_TIMER_MS);
        timerRefs.current[idx] = timerId;

        // 오디오 재생 (prefetch Promise 완료 시)
        audioPrefetchPromises[idx]
          .then((result) => {
            if (seqRef.current !== seq) return; // stale — 버림
            if (!result?.audioUrl || !isAudioUnlocked()) {
              // 오디오 꺼짐 / prefetch 실패 → 타이머 폴백으로 진행 (이미 걸림)
              return;
            }
            const el = new Audio();
            audioRefs.current[idx] = el;
            el.src = result.audioUrl;
            el.onended = () => {
              if (seqRef.current !== seq) return;
              gate.receive("audioEnded");
            };
            el.onerror = () => {
              if (seqRef.current !== seq) return;
              gate.receive("audioErrored");
            };
            el.play().catch(() => {
              if (seqRef.current !== seq) return;
              gate.receive("audioErrored");
            });
          })
          .catch(() => {
            if (seqRef.current !== seq) return;
            gate.receive("audioErrored");
          });
      }

      // 첫 버블 reveal 시작
      revealBubble(0);
    },
    [storyId, enabled, onAllDone, onReveal, cleanup]
  );

  return { playBubbles, stop };
}
