/**
 * Choice Buttons Component
 * Displays multiple choice options with hover animations
 * Use this as WeWeb custom component for story choices
 */

import { useState } from "react";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";
import { Sparkles, Check } from "lucide-react";

interface ChoiceButtonsProps {
  choices: string[];
  onSelect: (choice: string) => void;
  disabled?: boolean;
  selectedChoice?: string | null;
}

export const ChoiceButtons = ({ choices, onSelect, disabled = false, selectedChoice }: ChoiceButtonsProps) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const emojis = ['🌟', '✨', '💫', '🎯', '🌈'];

  return (
    <div className="flex flex-col gap-3 animate-fade-in">
      {choices.map((choice, index) => {
        const isSelected = selectedChoice === choice;
        const isHovered = hoveredIndex === index;
        
        return (
          <Button
            key={index}
            variant="outline"
            size="lg"
            disabled={disabled}
            onClick={() => onSelect(choice)}
            onMouseEnter={() => setHoveredIndex(index)}
            onMouseLeave={() => setHoveredIndex(null)}
            className={cn(
              "relative justify-start text-left h-auto py-4 px-4 transition-all duration-300 rounded-2xl",
              "border-2 backdrop-blur-sm shadow-md",
              isHovered && "scale-[1.02] shadow-lg",
              isSelected 
                ? "bg-gradient-to-r from-mint/30 via-sky/20 to-lilac/30 border-primary shadow-xl ring-2 ring-primary/30"
                : "hover:bg-gradient-to-r hover:from-primary/10 hover:to-lilac/10 hover:border-primary/50",
              disabled && "opacity-50 cursor-not-allowed"
            )}
          >
            <span className="flex items-center gap-3 w-full">
              {/* 번호 뱃지 - 더 크고 화려하게 */}
              <span 
                className={cn(
                  "flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center font-bold text-base transition-all shadow-md",
                  isSelected
                    ? "bg-primary text-primary-foreground"
                    : "bg-gradient-to-br from-peach to-primary text-white",
                  isHovered && "scale-110 shadow-lg"
                )}
              >
                {isSelected ? <Check className="w-5 h-5" /> : index + 1}
              </span>
              
              {/* 선택지 텍스트 */}
              <span className="flex-1 font-semibold text-base">{choice}</span>
              
              {/* 호버/선택 시 이모지 */}
              {(isHovered || isSelected) && (
                <span className="text-xl animate-scale-in">
                  {isSelected ? '✅' : emojis[index % emojis.length]}
                </span>
              )}
            </span>
            
            {/* 선택 시 스파클 효과 */}
            {isSelected && (
              <>
                <Sparkles className="absolute top-1 right-1 w-4 h-4 text-primary animate-pulse" />
                <Sparkles className="absolute bottom-1 left-1 w-3 h-3 text-peach animate-pulse delay-100" />
              </>
            )}
          </Button>
        );
      })}
    </div>
  );
};
