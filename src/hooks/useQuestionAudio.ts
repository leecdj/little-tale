import { useCallback, useEffect, useRef, useState } from "react";
import { claimBlessedAudio, isAudioUnlocked } from "@/lib/audioUnlock";
import { acquireTtsAttempt, recordTtsFailure, recordTtsSuccess } from "@/lib/ttsCircuit";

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

  /**
   * [S20 · 감사 P2 "오디오 누수"] 언마운트 정리 — 이 훅은 <audio>를 DOM이 아니라
   * `new Audio()`로 만들어 ref에 들고 있어, 컴포넌트가 사라져도 **재생이 계속된다**
   * (챗을 떠난 뒤 질문 음성이 따라오는 유령 낭독). seq 증가로 진행 중 fetch의 늦은
   * play()도 함께 무효화한다 — stop()과 같은 장치를 언마운트에 건다.
   */
  useEffect(() => {
    return () => {
      seqRef.current++;
      const el = audioRef.current;
      if (el) {
        try { el.pause(); } catch { /* 이미 정리됨 */ }
        el.src = "";
      }
    };
  }, []);

  const playQuestion = useCallback(async (text: string, auto: boolean) => {
    if (!enabled || !text.trim()) return;
    if (auto && !isAudioUnlocked()) return; // 모바일 자동재생 불가 → 탭 fallback
    // 연속 실패/429 세션 — 차단된 계정을 더 두드리지 않음. 허가 시 즉시 fetch(프로브 슬롯 점유).
    const attempt = acquireTtsAttempt();
    if (!attempt.allowed) return;
    const seq = ++seqRef.current;
    // fetch 예외는 회로에 기록한다(프로브면 결과 유실 방지 — 예전엔 아래 catch가 삼켜 30s
    // 만료에만 의존했다). 재생 예외(play() 거부 등)는 합성 실패가 아니므로 기록하지 않는다.
    let res: Response;
    try {
      res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-tts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ storyId, kind: "question", persona: "child", text, childName }),
      });
    } catch {
      recordTtsFailure(0, Date.now(), attempt.token); // 네트워크 예외 — 텍스트가 본질이라 조용히
      return;
    }
    try {
      if (!res.ok) { recordTtsFailure(res.status, Date.now(), attempt.token); return; } // 조용히 무시(텍스트가 본질)
      recordTtsSuccess(attempt.token);
      const data = await res.json();
      if (seq !== seqRef.current || typeof data?.audioUrl !== "string") return;
      let el = audioRef.current;
      if (!el) { el = claimBlessedAudio(); audioRef.current = el; } // 축복 전용 대여(캐시 소비처) — iOS 재생 거부 방지(T2)
      el.src = data.audioUrl;
      el.onended = () => { if (seq === seqRef.current) setIsPlaying(false); };
      await el.play();
      if (seq === seqRef.current) setIsPlaying(true);
    } catch { /* graceful: 텍스트는 화면에 있음 */ }
  }, [storyId, enabled, childName]);

  return { playQuestion, stop, isPlaying };
}
