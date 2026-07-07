import { ChevronDown, Lock } from "lucide-react";
import { PERSONA_UI, type Persona } from "@/lib/voicePersonas";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** 읽어주기 음성 페르소나 — 팝오버 아바타 5종. locked=true면 티저(잠금·선택불가). */
export function PersonaPicker({
  selected,
  onSelect,
  locked = false,
  compact = false,
}: {
  selected: Persona;
  onSelect: (p: Persona) => void;
  locked?: boolean;
  /** 모바일 원형 트리거 */
  compact?: boolean;
}) {
  const current = PERSONA_UI.find((p) => p.key === selected) ?? PERSONA_UI[0];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={locked}
          aria-label={`목소리 선택: ${current.label}`}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 font-sans font-semibold transition-all active:scale-[0.97]",
            compact
              ? "h-[50px] w-[50px] rounded-full bg-card shadow-md text-xl"
              : "h-11 rounded-full bg-card px-3.5 py-2 text-sm shadow-md hover:-translate-y-0.5",
            locked && "opacity-60 cursor-not-allowed",
          )}
        >
          <span aria-hidden>{current.emoji}</span>
          {!compact && (
            <>
              <span>{current.label}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-60" aria-hidden />
            </>
          )}
          {locked && <Lock className="w-3 h-3" aria-hidden />}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 rounded-[22px] p-5">
        <p className="text-center text-[13px] font-semibold mb-4">누구 목소리로 읽어줄까요?</p>
        <div className="flex justify-between gap-1.5">
          {PERSONA_UI.map(({ key, label, emoji }) => {
            const active = key === selected;
            return (
              <button
                key={key}
                type="button"
                disabled={locked}
                onClick={() => onSelect(key)}
                className="flex flex-col items-center gap-1.5 touch-target"
              >
                <span
                  className={cn(
                    "w-[52px] h-[52px] rounded-full grid place-items-center text-2xl transition-all",
                    active
                      ? "bg-primary ring-2 ring-primary ring-offset-2 shadow-[0_5px_14px_hsl(var(--primary)/.45)]"
                      : "bg-muted",
                  )}
                >
                  <span aria-hidden>{emoji}</span>
                </span>
                <span
                  className={cn(
                    "text-[11px]",
                    active ? "font-bold text-primary" : "text-muted-foreground",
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
