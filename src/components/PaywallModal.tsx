import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Check, BookOpen, Sparkles, Crown } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";

interface PaywallModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectPlan: (planType: 'single' | 'subscription') => void;
}

export const PaywallModal = ({ open, onOpenChange, onSelectPlan }: PaywallModalProps) => {
  const navigate = useNavigate();

  const handleSelectSingle = () => {
    onSelectPlan('single');
    onOpenChange(false);
    navigate('/checkout?plan=single');
  };

  const handleSelectSubscription = () => {
    onSelectPlan('subscription');
    onOpenChange(false);
    navigate('/checkout?plan=subscription');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl p-0 overflow-hidden">
        {/* Header with gradient */}
        <div className="bg-gradient-to-br from-primary/20 via-lilac/20 to-peach/20 p-6 pb-4">
          <DialogHeader>
            <div className="flex items-center justify-center mb-3">
              <div className="relative">
                <Sparkles className="w-14 h-14 text-primary animate-pulse" />
                <div className="absolute -top-1 -right-1 w-4 h-4 bg-peach rounded-full animate-bounce" />
              </div>
            </div>
            <DialogTitle className="text-center text-2xl">
              이야기가 점점 재미있어지고 있어요! ✨
            </DialogTitle>
            <DialogDescription className="text-center text-base pt-2">
              지금까지 만든 이야기를 완성하고 동화책으로 만들어보세요
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* Plan Options */}
        <div className="p-6 space-y-4">
          {/* Single Purchase */}
          <div 
            className={cn(
              "relative p-5 rounded-2xl border-2 cursor-pointer transition-all duration-300",
              "hover:border-primary/50 hover:shadow-lg hover:scale-[1.01]",
              "bg-gradient-to-br from-muted/30 to-muted/10 border-border/50"
            )}
            onClick={handleSelectSingle}
          >
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                <BookOpen className="w-6 h-6 text-primary" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-lg font-bold">이 동화책만 구매</h3>
                  <span className="text-xl font-bold text-primary">₩12,900</span>
                </div>
                <p className="text-sm text-muted-foreground mb-3">
                  지금 만들고 있는 동화책 1권을 완성해요
                </p>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-sm">
                    <Check className="w-4 h-4 text-primary flex-shrink-0" />
                    <span>20개 질문으로 완성된 스토리</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Check className="w-4 h-4 text-primary flex-shrink-0" />
                    <span>20페이지 AI 삽화 동화책</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Check className="w-4 h-4 text-primary flex-shrink-0" />
                    <span>TTS 읽어주기 기능</span>
                  </div>
                </div>
              </div>
            </div>
            <Button 
              className="w-full mt-4"
              variant="outline"
              size="lg"
            >
              이 동화책 구매하기
            </Button>
          </div>

          {/* Subscription */}
          <div 
            className={cn(
              "relative p-5 rounded-2xl border-2 cursor-pointer transition-all duration-300",
              "hover:shadow-xl hover:scale-[1.01]",
              "bg-gradient-to-br from-primary/10 via-lilac/10 to-peach/10",
              "border-primary/50 shadow-lg"
            )}
            onClick={handleSelectSubscription}
          >
            {/* Popular Badge */}
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-peach via-primary to-lilac text-white px-4 py-1 rounded-full text-xs font-bold shadow-md">
              추천 💖
            </div>

            <div className="flex items-start gap-4 pt-2">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-lilac flex items-center justify-center flex-shrink-0">
                <Crown className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-lg font-bold">월간 구독</h3>
                  <div className="text-right">
                    <span className="text-xl font-bold text-primary">₩19,900</span>
                    <span className="text-sm text-muted-foreground">/월</span>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mb-3">
                  매달 새로운 동화책을 만들고 그림일기도 써요
                </p>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-sm">
                    <Check className="w-4 h-4 text-primary flex-shrink-0" />
                    <span><strong>월 3권</strong> 동화책 제작</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Check className="w-4 h-4 text-primary flex-shrink-0" />
                    <span><strong>무제한</strong> 그림일기</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Check className="w-4 h-4 text-primary flex-shrink-0" />
                    <span>모든 동화책 TTS 읽어주기</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Check className="w-4 h-4 text-primary flex-shrink-0" />
                    <span>디지털 책장 영구 보관</span>
                  </div>
                </div>
              </div>
            </div>
            <Button 
              className="w-full mt-4 bg-gradient-to-r from-primary to-lilac hover:from-primary/90 hover:to-lilac/90"
              size="lg"
            >
              구독 시작하기 ✨
            </Button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 text-center">
          <Button 
            variant="ghost" 
            className="text-muted-foreground"
            onClick={() => onOpenChange(false)}
          >
            나중에 할게요
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
