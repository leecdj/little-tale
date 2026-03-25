/**
 * Choice Buttons Component
 * Mobile-optimized with large touch targets
 */

import { useState } from "react";
import { cn } from "@/lib/utils";

interface ChoiceButtonsProps {
  choices: string[];
  onSelect: (choice: string) => void;
  disabled?: boolean;
  selectedChoice?: string | null;
}

export const ChoiceButtons = ({ choices, onSelect, disabled = false, selectedChoice }: ChoiceButtonsProps) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  return (
    <div className="flex flex-col gap-2.5 animate-fade-in">
      {choices.map((choice, index) => {
        const isSelected = selectedChoice === choice;

        return (
          <button
            key={index}
            disabled={disabled}
            onClick={() => onSelect(choice)}
            onMouseEnter={() => setHoveredIndex(index)}
            onMouseLeave={() => setHoveredIndex(null)}
            className={cn(
              "relative flex items-center gap-3 w-full text-left py-3.5 px-4 rounded-xl border transition-all duration-200 touch-target",
              "active:scale-[0.98]",
              isSelected
                ? "bg-primary/8 border-primary/40 shadow-sm ring-1 ring-primary/15"
                : "bg-card border-border hover:border-primary/30 hover:bg-muted/30",
              disabled && "opacity-50 cursor-not-allowed"
            )}
          >
            {/* Number badge */}
            <span
              className={cn(
                "flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm",
                isSelected
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {index + 1}
            </span>

            {/* Choice text */}
            <span className="flex-1 text-[15px] sm:text-base font-medium text-foreground leading-snug">
              {choice}
            </span>

            {isSelected && (
              <span className="text-base flex-shrink-0">✓</span>
            )}
          </button>
        );
      })}
    </div>
  );
};
