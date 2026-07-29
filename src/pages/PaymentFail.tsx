import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { GameGlyph } from "@/components/GameGlyph";
import { Button } from "@/components/ui/button";

/**
 * Toss 결제창 실패/취소 리다이렉트 착지.
 * 과금 없음 — Toss가 code·message를 쿼리로 주지만 화면엔 내보내지 않는다
 * (감사 W2-5: 원문 에러·코드는 콘솔에만, 화면은 친화 문구만).
 */
const PaymentFail = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    console.warn("[payment] toss fail redirect", {
      code: params.get("code"),
      message: params.get("message"),
    });
  }, [params]);

  const backToPreview = () => {
    const storyId = sessionStorage.getItem("dbStoryId");
    navigate(storyId ? `/preview/${storyId}` : "/story-studio/preview", { replace: true });
  };

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-background px-6 text-center">
      <GameGlyph name="sparkle" className="h-16 w-16 text-primary" aria-hidden />
      <p className="text-lg font-bold text-foreground">결제가 완료되지 않았어요</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        괜찮아요, 요금은 나가지 않았어요. 책은 그대로 기다리고 있으니 다시 시도해 볼까요?
      </p>
      <Button className="min-h-11 px-6" onClick={backToPreview}>
        내 책으로 돌아가기
      </Button>
    </div>
  );
};

export default PaymentFail;
