import { useCallback, useRef, useState } from "react";
import { isAudioUnlocked } from "@/lib/audioUnlock";
import { isTtsCircuitOpen, recordTtsFailure, recordTtsSuccess } from "@/lib/ttsCircuit";

/** 현재 질문 텍스트를 generate-tts(kind:question, child) 로 재생. seq 토큰으로 stale 취소.
 * 문맥(prevText/nextText) 미전달 — 이 훅은 버블 시퀀서가 없는 폴백/단건 경로라 턴 문맥이 없고,
 * 서버는 문맥 없으면 preset으로 합성한다(의도된 폴백. smart 캐시와 해시가 달라 별도 항목). */
export function useQuestionAudio(
  // [보안 8단계 P0-4] childName은 서버가 **캐시 네임스페이스를 고르는 데만** 쓴다 —
  // 이름이 든 문장은 전역 q9/(공개·계산가능·삭제불가)에 넣지 않는다.
  { storyId, enabled, childName }: { storyId: string; enabled: boolean; childName?: string },
) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const seqRef = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const stop = useCallback(() => {
    seqRef.current++;
    audioRef.current?.pause();
    setIsPlaying(false);
  }, []);

  const playQuestion = useCallback(async (text: string, auto: boolean) => {
    if (!enabled || !text.trim()) return;
    if (auto && !isAudioUnlocked()) return; // 모바일 자동재생 불가 → 탭 fallback
    if (isTtsCircuitOpen()) return; // 연속 실패/429 세션 — 차단된 계정을 더 두드리지 않음
    const seq = ++seqRef.current;
    try {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-tts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ storyId, kind: "question", persona: "child", text, childName }),
      });
      if (!res.ok) { recordTtsFailure(res.status); return; } // 조용히 무시(텍스트가 본질)
      recordTtsSuccess();
      const data = await res.json();
      if (seq !== seqRef.current || typeof data?.audioUrl !== "string") return;
      let el = audioRef.current;
      if (!el) { el = new Audio(); audioRef.current = el; }
      el.src = data.audioUrl;
      el.onended = () => { if (seq === seqRef.current) setIsPlaying(false); };
      await el.play();
      if (seq === seqRef.current) setIsPlaying(true);
    } catch { /* graceful: 텍스트는 화면에 있음 */ }
  }, [storyId, enabled, childName]);

  return { playQuestion, stop, isPlaying };
}
