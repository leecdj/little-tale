import { useRef, useState, useCallback, useEffect } from "react";
import { toChildSafeMessage } from "@/lib/errorInWorld";
import { Play, Pause } from "lucide-react";
import type { Persona } from "@/lib/voicePersonas";
import { useToast } from "@/hooks/use-toast";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Pg = { number: number; content: string };

/** generate-tts 호출 → 페이지 오디오 URL. 501(미구성)이면 안내 메시지. */
async function fetchPageAudio(storyId: string, page: Pg, persona: Persona): Promise<string> {
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-tts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify({ storyId, pageNumber: page.number, persona, text: page.content }),
  });
  if (!res.ok) {
    throw new Error(res.status === 501 ? "음성이 곧 추가돼요" : `오디오 생성 실패 (${res.status})`);
  }
  const data = await res.json();
  if (typeof data?.audioUrl !== "string") throw new Error("오디오 URL 오류");
  return data.audioUrl;
}

/**
 * 읽어주기 플레이어 — 연속재생(페이지 끝나면 자동 다음) + 페르소나 전환 시 현재 페이지 새 목소리로 다시 읽기.
 * onPageChange로 부모(책장)를 해당 페이지로 넘김. 모바일 자동재생: 첫 play는 사용자 탭(toggle).
 */
export function ReadAloudPlayer({
  storyId,
  pages,
  persona,
  onPageChange,
  onPlayingChange,
  variant = "outline",
  size = "lg",
  className,
  fullWidth = true,
  playLabel = "들어보기",
  pauseLabel = "일시정지",
  loadingLabel = "준비 중…",
}: {
  storyId: string;
  pages: Pg[];
  persona: Persona;
  onPageChange?: (pageNumber: number) => void;
  onPlayingChange?: (playing: boolean) => void;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
  fullWidth?: boolean;
  playLabel?: string;
  pauseLabel?: string;
  loadingLabel?: string;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const idxRef = useRef(0);
  const playingRef = useRef(false);
  const personaRef = useRef(persona);
  const seqRef = useRef(0);
  useEffect(() => { idxRef.current = idx; }, [idx]);
  useEffect(() => { playingRef.current = playing; }, [playing]);
  useEffect(() => { personaRef.current = persona; }, [persona]);
  useEffect(() => { onPlayingChange?.(playing); }, [playing, onPlayingChange]);

  const playAt = useCallback(async (i: number) => {
    const page = pages[i];
    if (!page) { setPlaying(false); return; }
    const seq = ++seqRef.current;
    setIdx(i);
    onPageChange?.(page.number);
    try {
      setLoading(true);
      const url = await fetchPageAudio(storyId, page, personaRef.current);
      if (seq !== seqRef.current) return;
      const el = audioRef.current;
      setLoading(false);
      if (!el) return;
      el.src = url;
      el.onended = () => {
        if (seq !== seqRef.current) return;
        const next = idxRef.current + 1;
        if (next < pages.length) void playAt(next);
        else setPlaying(false);
      };
      await el.play();
      setPlaying(true);
      const nextI = i + 1;
      if (nextI < pages.length) {
        void fetchPageAudio(storyId, pages[nextI], personaRef.current).catch(() => {});
      }
    } catch (e) {
      if (seq !== seqRef.current) return;
      setLoading(false);
      setPlaying(false);
      // [W2-5] 원문 노출 금지 — iOS는 재생 거부 시 NotAllowedError를 던지는데
      //   그 영문이 그대로 아이 화면에 떴다. 매퍼가 폴백으로 흡수한다.
      toast({ variant: "warning", title: "잠깐만요", description: toChildSafeMessage(e, "다시 시도해 주세요") });
    }
  }, [storyId, pages, onPageChange, toast]);

  useEffect(() => {
    personaRef.current = persona;
    if (playingRef.current) {
      const el = audioRef.current;
      if (el) el.pause();
      void playAt(idxRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persona]);

  /**
   * [S20 · 감사 P2 "오디오 누수"] 언마운트 정리 — 없으면 페이지를 떠난 뒤에도 낭독이
   * 계속되는 **유령 낭독**이 가능하다(react가 <audio>를 DOM에서 떼도 재생 중 요소는
   * 살아 있고, 진행 중 fetch의 늦은 play()도 막을 게 없었다).
   * seq 증가 = 진행 중인 비동기 연속(playAt의 fetch→play)을 stale로 만드는 기존 장치의 재사용.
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

  const toggle = useCallback(() => {
    const el = audioRef.current;
    if (playingRef.current && el) {
      el.pause();
      seqRef.current++;
      setPlaying(false);
      return;
    }
    void playAt(idxRef.current);
  }, [playAt]);

  const label = loading ? loadingLabel : playing ? pauseLabel : playLabel;

  return (
    <>
      <audio ref={audioRef} preload="none" />
      <Button
        type="button"
        variant={variant}
        size={size}
        onClick={toggle}
        disabled={loading}
        className={cn(
          fullWidth ? "w-full" : "flex-1 min-w-0",
          "font-sans font-extrabold touch-target-lg",
          className,
        )}
      >
        {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
        {label}
      </Button>
    </>
  );
}
