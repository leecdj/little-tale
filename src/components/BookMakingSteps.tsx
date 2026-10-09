import { useEffect, useState } from "react";
import { Check, Music } from "lucide-react";
import { cn } from "@/lib/utils";
import { PieceTheaterLoader } from "@/components/book/PieceTheaterLoader";
import type { TheaterPiece } from "@/lib/pieceTheater";
import { PORTRAIT_ASPECT_CSS, PORTRAIT_FIT_CLASS } from "@/lib/portraitAspect";
import { knockoutPortraitUrl } from "@/lib/portraitKnockout";

/**
 * 책 만드는 중 — **세 걸음 대기 화면**(2026-10-09 편집장 «부모가 기다리는 화면이 너무 느리고 재미없다 —
 * 3스텝으로 나누고, 표지까지 생성되고 나서 동화가 열렸으면»).
 *
 * ① 이야기 쓰기 → ② 주인공 그리기(끝나면 그린 주인공을 **크게 공개**) → ③ 표지 그리기(고른 조각 무대).
 * 1분 모드는 `QuickBook`이 ①②를, 책 화면(`PreviewStory`)이 ③을 같은 컴포넌트로 이어 그린다 —
 * 화면이 바뀌어도 한 화면처럼 보이게. 챗(아이와 함께)에서 온 책도 ③을 같은 모양으로 본다(①② 완료 표시).
 *
 * `open`이 false가 되면 0.4초 페이드아웃 뒤 사라진다(표지가 그 자리에서 드러난다).
 * 🔴 화자는 앱이다 — 캐릭터 말풍선 아님. 글자는 제목·걸음·안내 한 줄뿐.
 */
type Lang = "ko" | "en";

const COPY: Record<Lang, { steps: readonly [string, string, string]; title: (n: string) => string; reveal: string; soundOn: string; soundOff: string; hint: string }> = {
  ko: {
    steps: ["이야기 쓰기", "주인공 그리기", "표지 그리기"],
    title: (n) => (n ? `${n}의 동화를 만들고 있어요` : "동화를 만들고 있어요"),
    reveal: "주인공이 나왔어요!",
    soundOn: "배경음악 켜기",
    soundOff: "배경음악 끄기",
    hint: "1분쯤 걸려요. 화면을 닫지 말아 주세요.",
  },
  en: {
    steps: ["Writing the story", "Drawing the hero", "Painting the cover"],
    title: (n) => (n ? `Making ${n}'s storybook` : "Making your storybook"),
    reveal: "Here's your hero!",
    soundOn: "Turn music on",
    soundOff: "Turn music off",
    hint: "About a minute. Please keep this screen open.",
  },
};

export function BookMakingSteps({
  open = true,
  step,
  heroName = "",
  portraitUrl,
  pieces = [],
  theme,
  language,
  muted,
  onToggleMute,
}: {
  /** 배경음악 끄기/켜기 — 책 화면과 **같은 키**(`useSfx` · `lt-sfx-muted`). 여기서 끄면 책에서도 꺼져 있다. */
  muted?: boolean;
  onToggleMute?: () => void;
  open?: boolean;
  /** 지금 진행 중인 걸음(1~3). 앞 걸음은 완료로 그린다. */
  step: 1 | 2 | 3;
  heroName?: string;
  /** ② 끝에 공개할 초상 — 오면 ②는 «공개» 상태가 되고 ③에서도 무대 가운데 작게 남는다. */
  portraitUrl?: string;
  pieces?: readonly TheaterPiece[];
  theme?: string;
  language?: string;
}) {
  const t = COPY[language === "en" ? "en" : "ko"];
  const [mounted, setMounted] = useState(open);
  /**
   * [2026-10-09 편집장 «등장할 때 배경이 흰색이라 이상하다 — 밤하늘색으로»] 초상의 흰 바탕만 걷어 밤하늘 위에 세운다.
   * 처리 전엔 그리지 않는다(흰 사각형이 번쩍이지 않게). 실패하면(null) 원본.
   */
  const [cutout, setCutout] = useState<{ src: string; out: string | null } | null>(null);
  useEffect(() => {
    if (!portraitUrl) return;
    let alive = true;
    void knockoutPortraitUrl(portraitUrl).then((out) => { if (alive) setCutout({ src: portraitUrl, out }); });
    return () => { alive = false; };
  }, [portraitUrl]);
  const shownPortrait = cutout && cutout.src === portraitUrl ? (cutout.out ?? portraitUrl) : undefined;
  useEffect(() => {
    if (open) { setMounted(true); return; }
    const id = window.setTimeout(() => setMounted(false), 400);
    return () => window.clearTimeout(id);
  }, [open]);
  if (!mounted) return null;

  return (
    <div
      /* 불투명 바탕 — `.theme-night .bg-background`는 70% 반투명이라(index.css) 뒤의 책이 비친다. */
      role="status"
      aria-live="polite"
      className={cn(
        "theme-night fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-[hsl(var(--background))] px-6 text-center transition-opacity duration-300",
        open ? "opacity-100" : "opacity-0 pointer-events-none",
      )}
    >
      {onToggleMute && (
        <button
          type="button"
          onClick={onToggleMute}
          aria-pressed={!muted}
          aria-label={muted ? t.soundOn : t.soundOff}
          className={cn(
            "absolute right-4 top-[max(env(safe-area-inset-top),16px)] grid h-11 w-11 place-items-center rounded-full ring-1 ring-inset transition-colors",
            muted ? "text-muted-foreground opacity-75 ring-border" : "text-primary bg-primary/15 ring-primary/30",
          )}
        >
          <Music className="h-5 w-5" aria-hidden />
        </button>
      )}
      <h1 className="text-xl sm:text-2xl font-bold text-foreground break-keep">{t.title(heroName)}</h1>

      <ol className="flex items-center gap-1.5 text-xs sm:text-sm font-bold" aria-label={t.steps.join(" → ")}>
        {t.steps.map((label, i) => {
          const n = i + 1;
          const done = n < step;
          const now = n === step;
          return (
            <li key={label} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden className={cn("h-px w-4 sm:w-6", done || now ? "bg-primary" : "bg-border")} />}
              <span
                aria-current={now ? "step" : undefined}
                className={cn(
                  "flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1",
                  now ? "bg-primary text-primary-foreground" : done ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
                )}
              >
                {done ? <Check aria-hidden className="h-3.5 w-3.5" /> : <span aria-hidden>{["①", "②", "③"][i]}</span>}
                {label}
              </span>
            </li>
          );
        })}
      </ol>

      {/* [2026-10-09 편집장 «스텝 1·2·3 다 조각 무대로 — 캐릭터를 보지도 못했는데 3이 됐다»]
          세 걸음 내내 **같은 조각 무대**(조각은 이야기가 엮이는 대로 들어온다). 그린 주인공은 무대 **가운데**에 떠서
          ③ 내내 남는다 — 걸음이 바뀌어도 주인공을 놓치지 않는다. */}
      <div className="relative aspect-square w-[min(78vw,340px)] overflow-hidden rounded-3xl border border-border shadow-xl">
        <PieceTheaterLoader pieces={pieces} theme={theme} />
        {shownPortrait && (
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 animate-pop">
            <span aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,hsl(var(--background)/.75),transparent_55%)]" />
            {/* 초상은 공유 fit 계약(잘라내지 않음 — portraitAspect.test가 잠근다). */}
            <img
              src={shownPortrait}
              alt=""
              style={{ aspectRatio: PORTRAIT_ASPECT_CSS }}
              className={cn(PORTRAIT_FIT_CLASS, "relative h-44 drop-shadow-[0_10px_24px_rgba(0,0,0,.5)]")}
            />
            <span className="relative rounded-full bg-primary px-3 py-0.5 text-sm font-bold text-primary-foreground">{t.reveal}</span>
          </div>
        )}
      </div>

      <p className="text-sm text-muted-foreground break-keep">{t.hint}</p>
    </div>
  );
}
