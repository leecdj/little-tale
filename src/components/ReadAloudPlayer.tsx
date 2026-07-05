import { useRef, useState, useCallback, useEffect } from "react";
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
  variant = "outline",
  size = "lg",
  className,
}: {
  storyId: string;
  pages: Pg[];
  persona: Persona;
  onPageChange?: (pageNumber: number) => void;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  // 최신값 ref (async/onended 클로저 stale 방지)
  const idxRef = useRef(0);
  const playingRef = useRef(false);
  const personaRef = useRef(persona);
  const seqRef = useRef(0); // stale 재생 취소 토큰
  useEffect(() => { idxRef.current = idx; }, [idx]);
  useEffect(() => { playingRef.current = playing; }, [playing]);
  useEffect(() => { personaRef.current = persona; }, [persona]);

  const playAt = useCallback(async (i: number) => {
    const page = pages[i];
    if (!page) { setPlaying(false); return; }
    const seq = ++seqRef.current; // 이 재생 토큰
    setIdx(i);
    onPageChange?.(page.number);
    try {
      setLoading(true);
      const url = await fetchPageAudio(storyId, page, personaRef.current);
      if (seq !== seqRef.current) return; // 그 사이 persona/정지로 무효화
      const el = audioRef.current;
      setLoading(false);
      if (!el) return;
      el.src = url;
      el.onended = () => {
        if (seq !== seqRef.current) return;
        const next = idxRef.current + 1;
        if (next < pages.length) void playAt(next); // 자동 다음 페이지
        else setPlaying(false);
      };
      await el.play();
      setPlaying(true);
      // 다음 페이지 미리 생성(캐싱) → 자동 넘김 시 Typecast 합성 지연 숨김(이미 캐시 → 즉시 재생)
      const nextI = i + 1;
      if (nextI < pages.length) {
        void fetchPageAudio(storyId, pages[nextI], personaRef.current).catch(() => {});
      }
    } catch (e) {
      if (seq !== seqRef.current) return;
      setLoading(false);
      setPlaying(false);
      toast({ title: "잠깐만요", description: e instanceof Error ? e.message : "다시 시도해 주세요" });
    }
  }, [storyId, pages, onPageChange, toast]);

  // 페르소나 변경 → 재생 중이면 현재 페이지를 새 목소리로 다시 읽기
  useEffect(() => {
    personaRef.current = persona;
    if (playingRef.current) {
      const el = audioRef.current;
      if (el) el.pause();
      void playAt(idxRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persona]);

  const toggle = useCallback(() => {
    const el = audioRef.current;
    if (playingRef.current && el) {
      el.pause();
      seqRef.current++; // 진행 중 onended/fetch 무효화
      setPlaying(false);
      return;
    }
    void playAt(idxRef.current);
  }, [playAt]);

  const label = loading ? "준비 중…" : playing ? "일시정지" : "들어보기";

  return (
    <>
      <audio ref={audioRef} preload="none" />
      <Button
        type="button"
        variant={variant}
        size={size}
        onClick={toggle}
        disabled={loading}
        className={cn("w-full font-display font-extrabold", className)}
      >
        {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
        {label}
      </Button>
    </>
  );
}
