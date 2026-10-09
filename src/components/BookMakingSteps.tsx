import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandFace } from "@/components/ui/BrandFace";
import { PieceTheaterLoader } from "@/components/book/PieceTheaterLoader";
import type { TheaterPiece } from "@/lib/pieceTheater";
import { PORTRAIT_ASPECT_CSS, PORTRAIT_FIT_CLASS } from "@/lib/portraitAspect";
import { STORY_THEMES } from "@/lib/storyThemes";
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

const COPY: Record<Lang, { steps: readonly [string, string, string]; title: (n: string) => string; reveal: string; hint: string }> = {
  ko: {
    steps: ["이야기 쓰기", "주인공 그리기", "표지 그리기"],
    title: (n) => (n ? `${n}의 동화를 만들고 있어요` : "동화를 만들고 있어요"),
    reveal: "주인공이 나왔어요!",
    hint: "1분쯤 걸려요. 화면을 닫지 말아 주세요.",
  },
  en: {
    steps: ["Writing the story", "Drawing the hero", "Painting the cover"],
    title: (n) => (n ? `Making ${n}'s storybook` : "Making your storybook"),
    reveal: "Here's your hero!",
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
}: {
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
  const themeImage = STORY_THEMES.find((x) => x.value === theme)?.image;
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

      <div className="relative grid aspect-square w-[min(78vw,340px)] place-items-center overflow-hidden rounded-3xl border border-border bg-card shadow-xl">
        {step === 3 && pieces.length > 0 ? (
          <PieceTheaterLoader pieces={pieces} theme={theme} />
        ) : step === 1 && themeImage ? (
          /* ① 이야기 쓰기 — 고른 테마의 그림 위로 빛이 훑는다(그 이야기가 지금 쓰이는 중). */
          <>
            <img src={themeImage} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80" />
            <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden">
              <span className="ww-card-shimmer absolute -inset-y-4 -left-1/2 w-1/2 skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/40 to-transparent" />
            </span>
          </>
        ) : shownPortrait ? (
          <div className="flex flex-col items-center gap-3 animate-pop">
            {/* 초상은 공유 fit 계약(잘라내지 않음 — portraitAspect.test가 잠근다). 원형 크롭 대신 초상 비율 그대로. */}
            <span aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,hsl(var(--primary)/.28),transparent_62%)]" />
            <img
              src={shownPortrait}
              alt=""
              style={{ aspectRatio: PORTRAIT_ASPECT_CSS }}
              className={cn(PORTRAIT_FIT_CLASS, "relative drop-shadow-[0_10px_24px_rgba(0,0,0,.45)]", step === 3 ? "h-40 animate-pulse motion-reduce:animate-none" : "h-60")}
            />
            {step === 2 && <span className="text-base font-bold text-primary">{t.reveal}</span>}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <span className="relative grid place-items-center">
              <span aria-hidden className="absolute h-28 w-28 rounded-full bg-primary/20 animate-ping motion-reduce:animate-none" />
              <BrandFace size={72} />
            </span>
          </div>
        )}
      </div>

      <p className="text-sm text-muted-foreground break-keep">{t.hint}</p>
    </div>
  );
}
