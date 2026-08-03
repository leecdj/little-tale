import { useCallback, useRef } from "react";
import { appendixTtsBody } from "@/lib/appendix/appendixAudio";
import { acquireTtsAttempt, recordTtsFailure, recordTtsSuccess } from "@/lib/ttsCircuit";
import { claimBlessedAudio, isAudioUnlocked } from "@/lib/audioUnlock";

/**
 * 부록 낱말·뜻풀이 재생.
 *
 * 기존 `useQuestionAudio`와 같은 규율을 따른다 — 회로차단기(연속 실패·429 계정을 더 두드리지
 * 않는다) · 축복 오디오 대여(iOS 재생 거부 방지) · **실패는 조용히**(글자가 화면에 이미 있다).
 *
 * 낱말·뜻풀이는 씨딩돼 있어 `q9/{hash}.mp3` 전역 캐시에서 즉시 온다(유저당 0원).
 * 씨딩 안 된 텍스트가 와도 그때 합성되므로 **기능이 죽지는 않는다**(첫 1회 지연뿐).
 */
export function useAppendixAudio(enabled = true) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const seqRef = useRef(0);

  const play = useCallback(
    async (text: string, opts: { auto?: boolean } = {}) => {
      if (!enabled || !text.trim()) return;
      // 자동재생은 오디오 잠금이 풀린 뒤에만 — 모바일은 사용자 제스처가 있어야 소리가 난다.
      if (opts.auto && !isAudioUnlocked()) return;
      const attempt = acquireTtsAttempt();
      if (!attempt.allowed) return;
      const seq = ++seqRef.current;

      let res: Response;
      try {
        res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-tts`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          // ⚠️ childName을 넣지 않는다 — 넣으면 전역 캐시가 무너진다(appendixAudio.ts 주석).
          body: JSON.stringify(appendixTtsBody(text)),
        });
      } catch {
        recordTtsFailure(0, Date.now(), attempt.token);
        return;
      }

      try {
        if (!res.ok) {
          recordTtsFailure(res.status, Date.now(), attempt.token);
          return;
        }
        recordTtsSuccess(attempt.token);
        const data = await res.json();
        // 늦게 도착한 응답은 버린다 — 아이가 이미 다음 카드를 눌렀을 수 있다.
        if (seq !== seqRef.current || typeof data?.audioUrl !== "string") return;
        let el = audioRef.current;
        if (!el) {
          el = claimBlessedAudio();
          audioRef.current = el;
        }
        el.src = data.audioUrl;
        await el.play();
      } catch {
        /* graceful: 낱말은 화면에 글자로 있다 */
      }
    },
    [enabled],
  );

  return { play };
}
