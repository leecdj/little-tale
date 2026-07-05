/**
 * Choice Buttons Component
 * Mobile-optimized with large touch targets
 */

import { cn } from "@/lib/utils";
import { Check, Sparkles } from "lucide-react";
import type { ChoiceOption } from "@/lib/choiceOptions";

interface ChoiceButtonsProps {
  /** display/value 분리 선택지 (companion·story-hints) */
  options: ChoiceOption[];
  onSelect: (option: ChoiceOption) => void;
  disabled?: boolean;
  /** 선택 표시 — option.value 기준 */
  selectedValue?: string | null;
}

export const ChoiceButtons = ({
  options,
  onSelect,
  disabled = false,
  selectedValue = null,
}: ChoiceButtonsProps) => {
  const tones = [
    { tile: "bg-sky/25 text-sky-foreground", ring: "border-sky/50" },
    { tile: "bg-mint/25 text-mint-foreground", ring: "border-mint/50" },
    { tile: "bg-peach/25 text-peach-foreground", ring: "border-peach/50" },
  ];

  return (
    <div className="flex flex-col gap-2.5">
      {options.map((option, index) => {
        const isSelected = selectedValue === option.value;
        const tone = tones[index % tones.length];

        return (
          <button
            key={`${option.value}-${index}`}
            disabled={disabled}
            onClick={() => onSelect(option)}
            style={{ animationDelay: `${index * 70}ms` }}
            className={cn(
              "relative flex items-center gap-3 w-full text-left py-3 px-3.5 rounded-2xl border-2 bg-card shadow-md transition-all duration-150 touch-target animate-pop",
              "hover:-translate-y-0.5 active:scale-[0.97]",
              isSelected ? "border-primary ring-2 ring-primary/20" : tone.ring,
              disabled && "opacity-50 cursor-not-allowed",
            )}
          >
            <span
              className={cn(
                "flex-shrink-0 w-9 h-9 rounded-xl flex items-center justify-center",
                isSelected ? "bg-primary text-primary-foreground" : tone.tile,
              )}
            >
              {isSelected ? <Check className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
            </span>
            <span className="flex-1 text-[15px] sm:text-base font-semibold text-foreground leading-snug break-keep">
              {option.display}
            </span>
          </button>
        );
      })}
    </div>
  );
};
