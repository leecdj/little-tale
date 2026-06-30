import { useRef, useState, useCallback } from "react";
import { Play, Pause } from "lucide-react";
import type { Persona } from "@/lib/voicePersonas";
import { useToast } from "@/hooks/use-toast";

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
 * 읽어주기 플레이어 골격 — 현재 페이지 오디오 재생/일시정지, 끝나면 onAdvance.
 * 모바일 자동재생 정책: 첫 play()는 사용자 탭(toggle)에서 호출.
 */
export function ReadAloudPlayer({
  storyId,
  pages,
  persona,
  currentPage,
  onAdvance,
}: {
  storyId: string;
  pages: Pg[];
  persona: Persona;
  currentPage: number;
  onAdvance?: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const playPage = useCallback(async () => {
    const page = pages.find((p) => p.number === currentPage) ?? pages[0];
    if (!page) return;
    try {
      setLoading(true);
      const url = await fetchPageAudio(storyId, page, persona);
      const el = audioRef.current;
      setLoading(false);
      if (!el) return;
      el.src = url;
      el.onended = () => {
        setPlaying(false);
        onAdvance?.();
      };
      await el.play();
      setPlaying(true);
    } catch (e) {
      setLoading(false);
      setPlaying(false);
      toast({ title: "잠깐만요", description: e instanceof Error ? e.message : "다시 시도해 주세요" });
    }
  }, [storyId, pages, persona, currentPage, onAdvance, toast]);

  const toggle = useCallback(() => {
    const el = audioRef.current;
    if (playing && el) {
      el.pause();
      setPlaying(false);
      return;
    }
    void playPage();
  }, [playing, playPage]);

  return (
    <div className="flex items-center justify-center">
      <audio ref={audioRef} preload="none" />
      <button
        type="button"
        onClick={toggle}
        disabled={loading}
        className="inline-flex items-center gap-2 rounded-full bg-primary text-primary-foreground px-5 py-2.5 text-sm font-serif disabled:opacity-60"
      >
        {playing ? <Pause className="w-4 h-4" aria-hidden /> : <Play className="w-4 h-4" aria-hidden />}
        {loading ? "준비 중…" : playing ? "일시정지" : "읽어주기"}
      </button>
    </div>
  );
}
