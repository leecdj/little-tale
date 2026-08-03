import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { GameGlyph } from "@/components/GameGlyph";
import { Button } from "@/components/ui/button";
import { trackFunnel } from "@/lib/funnelClient";

/**
 * Toss 결제창 실패/취소 리다이렉트 착지.
 * 과금 없음 — Toss가 code·message를 쿼리로 주지만 화면엔 내보내지 않는다
 * (감사 W2-5: 원문 에러·코드는 콘솔에만, 화면은 친화 문구만).
 */
const PaymentFail = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    const code = params.get("code");
    console.warn("[payment] toss fail redirect", {
      code,
      message: params.get("message"),
    });
    /**
     * [운영 계기판 2026-08-04] 결제 실패 경보.
     *
     * ⚠️ **사용자 취소는 세지 않는다.** Toss는 결제창에서 뒤로 가기·닫기를 눌러도 이 페이지로
     * 보내는데(`PAY_PROCESS_CANCELED`·`USER_CANCEL`), 그건 장애가 아니라 정상 이탈이다.
     * 섞으면 경보가 매일 울려서 아무도 안 보게 된다 — 경보의 가치는 **울리지 않는 날**에 있다.
     * 코드는 화면에 내보내지 않고(감사 W2-5) 카운터 종류 판정에만 쓴다.
     */
    if (code && !/CANCEL/i.test(code)) trackFunnel("err_payment");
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
