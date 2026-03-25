import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Check, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface SubscriptionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const SubscriptionModal = ({ open, onOpenChange }: SubscriptionModalProps) => {
  const navigate = useNavigate();

  const handleSignup = () => {
    onOpenChange(false);
    navigate('/signup');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center justify-center mb-4">
            <Sparkles className="w-12 h-12 text-primary animate-pulse" />
          </div>
          <DialogTitle className="text-center text-2xl">
            무료 체험이 끝났어요!
          </DialogTitle>
          <DialogDescription className="text-center text-base pt-2">
            더 많은 질문으로 완벽한 동화책을 만들어보세요
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="bg-gradient-to-br from-primary/10 to-lilac/10 rounded-2xl p-4 space-y-3">
            <div className="flex items-start gap-3">
              <Check className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium">30개 질문으로 완성된 이야기</p>
                <p className="text-sm text-muted-foreground">AI가 아이의 상상력을 최대한 끌어냅니다</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Check className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium">20페이지 동화책 자동 생성</p>
                <p className="text-sm text-muted-foreground">질문과 답변이 멋진 동화책으로</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Check className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium">페이지별 AI 삽화 생성</p>
                <p className="text-sm text-muted-foreground">각 장면을 아름다운 그림으로</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Check className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium">실제 책으로 제작 가능</p>
                <p className="text-sm text-muted-foreground">세상에 하나뿐인 동화책</p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <Button 
            className="w-full" 
            size="lg"
            onClick={handleSignup}
          >
            회원가입하고 계속하기
          </Button>
          <Button 
            variant="ghost" 
            className="w-full"
            onClick={() => onOpenChange(false)}
          >
            나중에 하기
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
