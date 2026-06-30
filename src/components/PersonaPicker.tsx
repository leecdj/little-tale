import { Lock } from "lucide-react";
import { PERSONA_UI, type Persona } from "@/lib/voicePersonas";

/** 읽어주기 음성 페르소나 선택 — 5칩. locked=true면 티저(잠금·선택불가). */
export function PersonaPicker({
  selected,
  onSelect,
  locked = false,
}: {
  selected: Persona;
  onSelect: (p: Persona) => void;
  locked?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2 justify-center">
      {PERSONA_UI.map(({ key, label, emoji }) => {
        const active = key === selected;
        return (
          <button
            key={key}
            type="button"
            disabled={locked}
            aria-pressed={active}
            onClick={() => onSelect(key)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-serif transition-colors ${
              active
                ? "bg-primary text-primary-foreground"
                : "bg-muted hover:bg-muted/80 text-foreground/80"
            } ${locked ? "opacity-60 cursor-not-allowed" : ""}`}
          >
            <span aria-hidden>{emoji}</span>
            {label}
            {locked && <Lock className="w-3 h-3" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}
