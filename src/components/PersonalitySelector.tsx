import { useState } from 'react';
import { cn } from '@/lib/utils';
import { 
  PERSONALITY_TRAITS, 
  PERSONALITY_CATEGORIES,
  getTraitById,
  hasConflictingTraits,
  type PersonalityTrait 
} from '@/lib/personalitySystem';
import { AlertCircle, Sparkles, Check } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface PersonalitySelectorProps {
  selectedTraits: string[];
  onTraitsChange: (traits: string[]) => void;
  maxTraits?: number;
  showCategories?: boolean;
}

export function PersonalitySelector({
  selectedTraits,
  onTraitsChange,
  maxTraits = 3,
  showCategories = true
}: PersonalitySelectorProps) {
  const [animatingTrait, setAnimatingTrait] = useState<string | null>(null);

  const toggleTrait = (traitId: string) => {
    const isSelected = selectedTraits.includes(traitId);
    
    if (isSelected) {
      onTraitsChange(selectedTraits.filter(id => id !== traitId));
    } else {
      if (selectedTraits.length < maxTraits) {
        onTraitsChange([...selectedTraits, traitId]);
        setAnimatingTrait(traitId);
        setTimeout(() => setAnimatingTrait(null), 600);
      }
    }
  };

  const { hasConflict } = hasConflictingTraits(selectedTraits);
  
  // 추천 기능 제거됨

  const renderTraitCard = (trait: PersonalityTrait) => {
    const isSelected = selectedTraits.includes(trait.id);
    const isDisabled = !isSelected && selectedTraits.length >= maxTraits;
    const isAnimating = animatingTrait === trait.id;

    return (
      <TooltipProvider key={trait.id} delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              disabled={isDisabled}
              onClick={() => toggleTrait(trait.id)}
              className={cn(
                "group relative flex flex-col items-center justify-center",
                // 모바일 최적화: 최소 80px 터치 영역 확보
                "w-full min-h-[80px] sm:min-h-[90px] aspect-square rounded-3xl",
                "border-3 transition-all duration-300 ease-out",
                "hover:scale-105 active:scale-95",
                "focus:outline-none focus:ring-4 focus:ring-primary/20",
                // 터치 피드백 개선
                "touch-manipulation",
                isSelected 
                  ? "bg-gradient-to-br from-primary/20 to-primary/10 border-primary shadow-lg shadow-primary/20" 
                  : "bg-gradient-to-br from-muted/50 to-muted/30 border-border/50 hover:border-primary/50 hover:shadow-md",
                isDisabled && "opacity-40 cursor-not-allowed hover:scale-100",
                isAnimating && "animate-bounce"
              )}
            >
              {/* 선택 체크마크 */}
              {isSelected && (
                <div className="absolute -top-2 -right-2 z-10">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary shadow-lg animate-in zoom-in-50 duration-200">
                    <Check className="w-4 h-4 text-primary-foreground stroke-[3]" />
                  </div>
                </div>
              )}

              {/* 스파클 효과 (선택 시) */}
              {isAnimating && (
                <>
                  <Sparkles className="absolute top-2 left-2 w-4 h-4 text-yellow-400 animate-ping" />
                  <Sparkles className="absolute bottom-2 right-2 w-3 h-3 text-pink-400 animate-ping delay-100" />
                  <Sparkles className="absolute top-3 right-4 w-3 h-3 text-sky-400 animate-ping delay-200" />
                </>
              )}

              {/* 이모지 - 모바일에서 더 크게 */}
              <span className={cn(
                "text-4xl sm:text-5xl mb-1 sm:mb-2 transition-transform duration-300 drop-shadow-sm",
                "group-hover:scale-110 group-hover:drop-shadow-md",
                isSelected && "scale-110"
              )}>
                {trait.emoji}
              </span>
              
              {/* 라벨 - 모바일에서 가독성 개선 */}
              <span className={cn(
                "text-xs sm:text-sm font-bold tracking-tight text-center leading-tight px-1",
                isSelected ? "text-primary" : "text-foreground/80"
              )}>
                {trait.label}
              </span>
            </button>
          </TooltipTrigger>
          <TooltipContent 
            side="bottom" 
            className="max-w-[200px] text-center p-3 bg-popover/95 backdrop-blur-sm"
          >
            <p className="text-sm font-medium">{trait.childFriendlyDesc}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  return (
    <div className="space-y-5">
      
      {/* 충돌 경고 */}
      {hasConflict && (
        <div className="flex items-center gap-3 p-3 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 rounded-xl border border-amber-200 dark:border-amber-800">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span className="text-sm font-medium">반대되는 성격이 선택됐어요! 재미있는 이야기가 될 거예요 ✨</span>
        </div>
      )}

      {/* 성격 그리드 */}
      {showCategories ? (
        <div className="space-y-6">
          {PERSONALITY_CATEGORIES.map(category => (
            <div key={category.id} className="space-y-3">
              <div className="flex items-center gap-2">
                <h4 className="text-base font-bold text-foreground">{category.name}</h4>
                <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                  {category.description}
                </span>
              </div>
              {/* 모바일: 3열, 태블릿: 4열, 데스크탑: 5열, 더 넓은 gap */}
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 sm:gap-3">
                {category.traits.map(trait => renderTraitCard(trait))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 sm:gap-3">
          {PERSONALITY_TRAITS.map(trait => renderTraitCard(trait))}
        </div>
      )}

      {/* 선택 상태 인디케이터 */}
      <div className="flex items-center justify-center gap-2 pt-2">
        {Array.from({ length: maxTraits }).map((_, i) => (
          <div
            key={i}
            className={cn(
              "w-3 h-3 rounded-full transition-all duration-300",
              i < selectedTraits.length 
                ? "bg-primary scale-110 shadow-md shadow-primary/30" 
                : "bg-muted"
            )}
          />
        ))}
      </div>
      
      {/* 안내 문구 */}
      <p className="text-center text-sm font-medium text-muted-foreground">
        {selectedTraits.length === 0 ? (
          <span>성격을 <span className="text-primary">{maxTraits}개</span>까지 골라주세요! 🎨</span>
        ) : selectedTraits.length < maxTraits ? (
          <span><span className="text-primary">{maxTraits - selectedTraits.length}개</span> 더 고를 수 있어요!</span>
        ) : (
          <span className="text-primary font-bold">완벽해요! 멋진 성격이에요! 🌟</span>
        )}
      </p>
    </div>
  );
}
