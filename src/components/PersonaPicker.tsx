import { ChevronDown, Lock, Repeat, Volume2 } from "lucide-react";
import { PERSONA_UI, type Persona } from "@/lib/voicePersonas";
import { bookShellCopy, personaLabel } from "@/lib/bookShellCopy";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const PERSONA_ORDER: Persona[] = PERSONA_UI.map((p) => p.key);

/** 읽어주기 음성 페르소나 — 팝오버(데스크톱) 또는 2칸 캐러셀(모바일). locked=true면 티저(잠금·선택불가). */
export function PersonaPicker({
  selected,
  onSelect,
  locked = false,
  compact = false,
  variant = "popover",
  language,
}: {
  selected: Persona;
  onSelect: (p: Persona) => void;
  locked?: boolean;
  /** 모바일 원형 트리거 (popover 전용) */
  compact?: boolean;
  /** carousel: 왼쪽=선택, 오른쪽=다음 — 오른쪽 탭 시 순환 */
  variant?: "popover" | "carousel";
  /** 그 책의 언어 (ADR-0052) — 목소리 이름이 이걸 따른다. */
  language?: string;
}) {
  const current = PERSONA_UI.find((p) => p.key === selected) ?? PERSONA_UI[0];
  /** 순서는 `PERSONA_UI`, 이름은 언어 표 — 둘을 여기서 잇는다. */
  const nameOf = (k: Persona) => personaLabel(k, language);

  if (variant === "carousel") {
    const currentIdx = PERSONA_ORDER.indexOf(selected);
    const safeIdx = currentIdx >= 0 ? currentIdx : 0;
    const nextKey = PERSONA_ORDER[(safeIdx + 1) % PERSONA_ORDER.length];
    const next = PERSONA_UI.find((p) => p.key === nextKey) ?? PERSONA_UI[1];

    return (
      <div
        className={cn(
          "inline-flex items-center gap-1 rounded-full bg-card p-1 shadow-md shrink-0",
          locked && "opacity-60",
        )}
        role="group"
        aria-label="목소리 선택"
      >
        <div
          /* 🔴 `text-primary` → `text-primary-ink` [2026-08-24]. 코랄 잉크가 자기 틴트 면
             (`bg-primary/10`) 위에서 **2.71:1**로 AA 미달이었다(실측). 알파를 올려도 안 된다 —
             코랄은 밝은 지면에서 3:1이 천장이다(원장 판례 #9). 어두운 코랄 잉크로 옮긴다. */
          className="inline-flex items-center gap-1 h-9 pl-2.5 pr-2 rounded-full bg-primary/10 text-primary-ink"
          aria-current="true"
        >
          <span className="text-[11px] font-semibold whitespace-nowrap">{nameOf(current.key)}</span>
        </div>
        <button
          type="button"
          disabled={locked}
          onClick={() => onSelect(next.key)}
          aria-label={`${nameOf(next.key)} 목소리로 바꾸기`}
          /* 🔴 44px + `-my-1` — 같은 줄의 다른 컨트롤은 전부 h-11인데 이것만 36이었다
             (mobile-flow 감사 MOB-P1-007). 음수 마진이 감싼 알약의 `p-1`을 상쇄해서
             **줄 높이는 44 그대로**다 — 안 그러면 하단 바가 8px 두꺼워져 책이 그만큼 작아진다. */
          className="inline-flex items-center justify-center h-11 w-11 -my-1 rounded-full bg-muted/80 text-muted-foreground transition-all active:scale-[0.97] disabled:cursor-not-allowed"
        >
          {/* 순환(다음 목소리) — 페이지 넘김 화살표와 안 헷갈리게 회전 아이콘을 쓴다. */}
          <Repeat className="w-4 h-4" aria-hidden />
        </button>
        {locked && <Lock className="w-3 h-3 text-muted-foreground mr-1" aria-hidden />}
      </div>
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={locked}
          aria-label={`목소리 선택: ${nameOf(current.key)}`}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 font-sans font-semibold transition-all active:scale-[0.97]",
            compact
              ? "h-[50px] w-[50px] rounded-full bg-card shadow-md text-xl"
              : "h-11 rounded-full bg-card px-3.5 py-2 text-sm shadow-md hover:-translate-y-0.5",
            locked && "opacity-60 cursor-not-allowed",
          )}
        >
          {!compact && (
            <>
              <span>{nameOf(current.key)}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-60" aria-hidden />
            </>
          )}
          {compact && <Volume2 className="w-5 h-5" aria-hidden />}
          {locked && <Lock className="w-3 h-3" aria-hidden />}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 rounded-[22px] p-5">
        <p className="text-center text-[13px] font-semibold mb-4">{bookShellCopy(language).whoReads}</p>
        <div className="flex justify-between gap-1.5">
          {PERSONA_UI.map(({ key }) => {
            const label = nameOf(key);
            const active = key === selected;
            return (
              <button
                key={key}
                type="button"
                disabled={locked}
                onClick={() => onSelect(key)}
                className="flex flex-col items-center touch-target"
              >
                <span
                  className={cn(
                    "w-[52px] h-[52px] rounded-full grid place-items-center px-1 text-center text-[11px] font-bold leading-tight break-keep transition-all",
                    active
                      ? "bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2 shadow-[0_5px_14px_hsl(var(--primary)/.45)]"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
