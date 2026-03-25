import { Loader2, Sparkles, Wand2, Star } from "lucide-react";

interface LoadingAnimationProps {
  text?: string;
  subText?: string;
}

export const LoadingAnimation = ({ 
  text = "마법을 만드는 중...", 
  subText 
}: LoadingAnimationProps) => {
  return (
    <div className="flex flex-col items-center justify-center gap-5 py-12 animate-fade-in">
      {/* 메인 로딩 애니메이션 */}
      <div className="relative">
        {/* 배경 원 */}
        <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary/20 via-peach/20 to-lilac/20 animate-pulse" />
        
        {/* 중앙 아이콘 */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <Wand2 className="w-10 h-10 text-primary animate-bounce" />
        </div>
        
        {/* 회전하는 스파클들 */}
        <Sparkles className="w-5 h-5 text-primary absolute -top-1 left-1/2 -translate-x-1/2 animate-ping" />
        <Star className="w-4 h-4 text-peach fill-peach absolute top-1/2 -right-1 animate-pulse" />
        <Sparkles className="w-4 h-4 text-lilac absolute -bottom-1 left-1/2 -translate-x-1/2 animate-ping delay-150" />
        <Star className="w-4 h-4 text-mint fill-mint absolute top-1/2 -left-1 animate-pulse delay-300" />
      </div>

      {/* 텍스트 */}
      <div className="text-center space-y-2">
        <p className="text-xl font-bold bg-gradient-to-r from-primary via-peach to-lilac bg-clip-text text-transparent">
          {text}
        </p>
        {subText && (
          <p className="text-sm text-muted-foreground">{subText}</p>
        )}
      </div>

      {/* 점 애니메이션 */}
      <div className="flex gap-2">
        <div className="w-3 h-3 rounded-full bg-primary animate-bounce" />
        <div className="w-3 h-3 rounded-full bg-peach animate-bounce delay-100" />
        <div className="w-3 h-3 rounded-full bg-lilac animate-bounce delay-200" />
      </div>
    </div>
  );
};
