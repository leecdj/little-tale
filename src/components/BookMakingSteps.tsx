import { useEffect, useState } from "react";
import { BookOpen, Check, Lock, Music } from "lucide-react";
import { cn } from "@/lib/utils";
import { PieceTheaterLoader } from "@/components/book/PieceTheaterLoader";
import type { TheaterPiece } from "@/lib/pieceTheater";
import { CharacterRevealParcel } from "@/components/CharacterRevealParcel";
import { characterRevealText } from "@/lib/characterRevealCopy";
import { chatShellCopy } from "@/lib/chatShellCopy";
import { sceneBgSrc } from "@/lib/sceneProgress";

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

const COPY: Record<Lang, { steps: readonly [string, string, string]; micro: readonly (readonly string[])[]; title: (n: string) => string; reveal: string; soundOn: string; soundOff: string; hint: string; photoNote: string }> = {
  ko: {
    steps: ["이야기 쓰기", "주인공 그리기", "표지 그리기"],
    micro: [["줄거리 짜는 중", "대사 쓰는 중", "결말 다듬는 중"], ["얼굴 그리는 중", "옷 입히는 중", "색 칠하는 중"], ["표지 구도 잡는 중", "배경 칠하는 중", "제목 새기는 중"]],
    title: (n) => (n ? `${n}의 동화를 만들고 있어요` : "동화를 만들고 있어요"),
    reveal: "주인공이 나왔어요!",
    soundOn: "배경음악 켜기",
    soundOff: "배경음악 끄기",
    /* [2026-10-10 편집장 «1분 동안 보고 있으라는 건가 — 나갔다 와도 돼야»] 그림은 서버가 그리고, 돌아오면 이어서 보여 준다.
       창을 «닫으면» 처음부터라 그것만 말한다. */
    /* [2026-10-10 편집장 «한 줄로 깔끔하게, 중복 빼고»] 두 줄로 접히던 문장 → 한 줄. */
    /* [2026-10-12 편집장 «1~2분 앞부분 이런 게 이상 — 1분 걸려요, 다른 앱 가도 된다»] */
    hint: "1분쯤 걸려요 · 다른 앱을 봐도 괜찮아요",
    photoNote: "사진은 그림이 나오면 바로 지워요",
  },
  en: {
    steps: ["Writing the story", "Drawing the hero", "Painting the cover"],
    micro: [["Plotting the story", "Writing the lines", "Polishing the ending"], ["Drawing the face", "Dressing up", "Adding colors"], ["Framing the cover", "Painting the background", "Lettering the title"]],
    title: (n) => (n ? `Making ${n}'s storybook` : "Making your storybook"),
    reveal: "Here's your hero!",
    soundOn: "Turn music on",
    soundOff: "Turn music off",
    hint: "About a minute · Feel free to switch apps",
    photoNote: "Your photo is deleted as soon as the picture is drawn",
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
  expectedDrawMs = 30_000,
  photoUsed = false,
  step1MicroMs = 900,
}: {
  /** ① 작은 일 하나에 머무는 시간 — 1분 책은 3초(`QuickBook` STEP1_MICRO_MS). */
  step1MicroMs?: number;
  /** 배경음악 끄기/켜기 — 책 화면과 **같은 키**(`useSfx` · `lt-sfx-muted`). 여기서 끄면 책에서도 꺼져 있다. */
  muted?: boolean;
  onToggleMute?: () => void;
  /** ② 주인공 그리기에 걸릴 것으로 보는 시간 — 진행 막대가 이 시간에 맞춰 차오른다(사진 주인공은 GPU가 깨어나는 시간까지 ~70초). */
  expectedDrawMs?: number;
  /** [2026-10-10 브랜딩 패널 «안심 문구를 사진 칸·동의 창·대기 화면 세 곳에»] 사진으로 만들 때만 안내 한 줄. */
  photoUsed?: boolean;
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
   * [2026-10-10 편집장 «step2는 아이와 함께의 «작가님의 동화 주인공을 만나봐» 편지처럼 — 완전 동일하게»]
   * ② 동안 챗의 리빌 편지(`CharacterRevealParcel`)를 **그대로** 띄운다: 반딧불 봉투가 날아와 밝아지고(진행률),
   * 초상이 오면 그 테마 무대 위에 주인공이 그려지듯 올라온다. 진행률은 기다린 시간으로 0→0.95까지 차오른다.
   */
  const [drawProgress, setDrawProgress] = useState(0);
  useEffect(() => {
    if (step !== 2 || portraitUrl) return;
    const t0 = Date.now();
    const id = window.setInterval(() => {
      /* [2026-10-10 편집장 «② 주인공이 안 나오는 줄 알았다»] 30초 고정이면 사진 주인공(~70초)에서 95%에 40초 멈춰 «멈춘 것»처럼 보였다.
         예상 시간에 맞춰 차오르고, 넘기면 아주 느리게 계속 움직인다(멈추지 않는다). */
      const f = (Date.now() - t0) / expectedDrawMs;
      setDrawProgress(f < 0.9 ? f : Math.min(0.97, 0.9 + (f - 0.9) * 0.15));
    }, 400);
    return () => window.clearInterval(id);
  }, [step, portraitUrl, expectedDrawMs]);
  /* [2026-10-10 편집장 «스텝마다 너무 오래 걸려 지친다 — 워크플로를 잘게 쪼개 더 짧게 느끼도록 감정 설계»]
     한 걸음을 작은 일 세 개로 쪼개 하나씩 체크된다(«일하는 모습이 보이면 기다림이 짧게 느껴진다» — labor illusion,
     Buell & Norton 2011). 마지막 하나는 그 걸음이 실제로 끝날 때까지 «하는 중»으로 남는다(거짓 완료 금지). */
  const [microDone, setMicroDone] = useState(0);
  useEffect(() => {
    setMicroDone(0);
    const every = step === 1 ? step1MicroMs : step === 2 ? Math.max(2500, expectedDrawMs / 4) : 2500;
    const id = window.setInterval(() => setMicroDone((n) => Math.min(n + 1, 2)), every);
    return () => window.clearInterval(id);
  }, [step, expectedDrawMs, step1MicroMs]);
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
        /* 작은 폰: 음악 버튼(위 오른쪽) 밑으로 내용을 내린다 — 제목이 버튼에 겹쳤다(360×620 실측 2026-10-11). 넘치면 스크롤. */
        "theme-night fixed inset-0 z-50 flex flex-col items-center justify-center [justify-content:safe_center] gap-6 overflow-y-auto bg-[hsl(var(--background))] px-6 pb-4 pt-[calc(max(env(safe-area-inset-top),16px)+52px)] text-center transition-opacity duration-300",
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
      <h1 className="font-jua text-2xl font-normal text-foreground break-keep sm:text-3xl">{t.title(heroName)}</h1>

      {/* [2026-10-10 편집장 «표지 스텝을 없애고, 주인공이 나오면 2초 보여 주고 바로 동화책으로 — 표지 그림이 없어도 글은 볼 수 있다»]
          걸음 띠는 ①②만. 표지 그림은 책을 연 뒤 가장 먼저 그려져 채워진다(③ 문구·작은 일은 되살릴 때를 위해 남겨 둔다). */}
      <ol className="flex items-center gap-1.5 text-xs sm:text-sm font-bold" aria-label={t.steps.slice(0, 2).join(" → ")}>
        {t.steps.slice(0, 2).map((label, i) => {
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
      {step === 2 ? (
        <div data-reveal-paper className="w-[min(86vw,360px,46dvh)]">
          <CharacterRevealParcel
            language={language}
            text={portraitUrl ? "" : characterRevealText(language)}
            phase={portraitUrl ? "done" : "generating"}
            revealProgress={drawProgress}
            revealProgressLabel={chatShellCopy(language).revealDrawing}
            portraitUrl={portraitUrl}
            characterName={heroName}
            stageSceneFallbackSrc={theme ? sceneBgSrc(theme) : undefined}
            stageSceneSrc={theme ? sceneBgSrc(theme) : undefined}
            stageDressed
          />
        </div>
      ) : step === 1 || !pieces?.length ? (
        /* 조각이 없으면(사진으로 만든 책 — 아래 QuickBook 주석) ③에서도 같은 별 고리로. */
        /* [2026-10-10 편집장 «① 이야기 쓰기에는 조각 없이 그냥 돌기만 — ③과 같아서 반복되는 것 같다»]
           ①은 조각 무대 대신 **도는 별 고리**(이야기 무대의 밤하늘 위). 조각 무대는 ③(표지 그리기)에만 — 걸음마다 그림이 다르다. */
        <div className="relative grid aspect-square w-[min(78vw,340px,44dvh)] place-items-center overflow-hidden rounded-3xl border border-border shadow-xl">
          {theme && <img src={sceneBgSrc(theme)} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-40" />}
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,hsl(var(--background)/.2),hsl(var(--background)/.85))]" />
          <div aria-hidden className="relative h-40 w-40 motion-safe:animate-[spin_6s_linear_infinite]">
            {Array.from({ length: 8 }, (_, k) => (
              <span
                key={k}
                className="absolute left-1/2 top-1/2 h-3 w-3 -ml-1.5 -mt-1.5 rounded-full bg-primary shadow-[0_0_12px_hsl(var(--primary))]"
                style={{ transform: `rotate(${k * 45}deg) translateY(-72px) scale(${0.45 + k * 0.08})`, opacity: 0.35 + k * 0.08 }}
              />
            ))}
          </div>
          <BookOpen aria-hidden className="absolute h-12 w-12 text-primary motion-safe:animate-pulse" />
        </div>
      ) : (
      <div className="relative aspect-square w-[min(78vw,340px,44dvh)] overflow-hidden rounded-3xl border border-border shadow-xl">
        <PieceTheaterLoader pieces={pieces} theme={theme} />
      </div>
      )}

      {!(step === 2 && portraitUrl) && (
        <ul aria-hidden className="-mt-2 flex flex-col gap-1 text-left text-[13px]">
          {t.micro[step - 1].map((label, k) => {
            const done = k < microDone;
            const now = k === microDone;
            return (
              <li key={label} className={cn("flex items-center gap-2 transition-colors", done ? "text-primary" : now ? "text-foreground" : "text-muted-foreground/50")}>
                {done ? <Check className="h-3.5 w-3.5" /> : now ? <span className="h-3.5 w-3.5 rounded-full border-2 border-primary border-t-transparent motion-safe:animate-spin" /> : <span className="h-3.5 w-3.5 rounded-full border border-border" />}
                {label}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-sm text-muted-foreground break-keep">{t.hint}</p>
      {photoUsed && (
        <p className="-mt-4 flex items-center gap-1.5 text-xs text-muted-foreground break-keep">
          <Lock aria-hidden className="h-3.5 w-3.5 shrink-0" />{t.photoNote}
        </p>
      )}
    </div>
  );
}
