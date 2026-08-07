import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { GameGlyph } from "@/components/GameGlyph";
import { Button } from "@/components/ui/button";
import { confirmPayment } from "@/lib/storyPersistence";
import { trackFunnel } from "@/lib/funnelClient";
import { supportMailtoUrl } from "@/lib/support";
// [사운드 팔레트 ⑧ · DESIGN §12] 결제 성공 차임
import { sfxPaymentSuccess } from "@/lib/uxSfx";

/**
 * Toss 결제창 성공 리다이렉트 착지 — 여기서 서버 승인(confirm-payment)을 마친다.
 *
 * ⚠️ "성공 리다이렉트 = 결제 완료"가 아니다. Toss는 카드 인증까지만 끝낸 상태로
 * paymentKey·orderId·amount를 쿼리로 붙여 보낼 뿐, **승인은 서버 confirm이 해야 확정**된다.
 * 승인 없이 이탈하면 과금도 해금도 안 된 상태로 남는다(웹훅은 승인 후 복구용이라 이 경우 무관).
 *
 * 승인 성공 시 handlePayment의 mock 경로와 동일한 세션 상태(dbStoryId·hasPaid)를 만들고
 * /preview/:id로 복귀한다 — 리다이렉트로 in-memory 상태가 날아갔으므로 저장본 복원 경로를 탄다.
 */
const PaymentSuccess = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [state, setState] = useState<"confirming" | "failed">("confirming");
  const ranRef = useRef(false);

  const runConfirm = useCallback(async () => {
    setState("confirming");
    const paymentKey = params.get("paymentKey") ?? "";
    const orderId = params.get("orderId") ?? "";
    const amount = Number(params.get("amount"));
    const storedStoryId = sessionStorage.getItem("dbStoryId") ?? undefined;

    let confirmed = await confirmPayment(storedStoryId, { paymentKey, orderId, amount });
    if (!confirmed.ok) {
      // 일시 오류 재시도 1회 — confirm은 멱등(같은 주문·같은 키 재확인 = 성공 응답)
      confirmed = await confirmPayment(storedStoryId, { paymentKey, orderId, amount });
    }
    if (!confirmed.ok) {
      // [OBS-P0-001] 돈은 나갔는데 책이 안 열린 순간 — critical 경보(err_payment, 1건부터
      // Slack)의 본래 대상인데, 카드 인증 실패(PaymentFail)만 세고 여기가 무음이었다.
      // 재시도 버튼 반복은 세션당 1회 dedupe가 거른다.
      trackFunnel("err_payment");
      setState("failed");
      return;
    }
    // [사운드 팔레트 ⑧ · DESIGN §12] 결제 성공(부모) = "차임 2음(상행)". 토스 문법 —
    // 짧고 확실하고 신뢰감. 아이 축하(⑨ 팡파레)는 책이 열리는 `/preview`에서 따로 울리므로
    // 여기서 겹치지 않는다: 이 소리는 **부모에게 결제가 됐다**는 완료 신호다.
    // ⚠️ 이 페이지는 Toss 리다이렉트 착지라 사용자 제스처가 없다 — 브라우저가 막으면
    // 무음 통과하고, 대신 ⑨가 곧바로 이어진다(둘 다 실패해도 화면은 정상).
    sfxPaymentSuccess();
    // mock 경로(handlePayment)와 동일한 세션 상태 — 이후 유료 이미지 요청이 게이트를 통과한다
    if (confirmed.storyId) sessionStorage.setItem("dbStoryId", confirmed.storyId);
    sessionStorage.setItem("hasPaid", "true");
    navigate(confirmed.storyId ? `/preview/${confirmed.storyId}` : "/story-studio/preview", {
      replace: true,
    });
  }, [navigate, params]);

  useEffect(() => {
    // StrictMode 이중 실행 가드 — confirm은 멱등이지만 불필요한 왕복을 만들지 않는다
    if (ranRef.current) return;
    ranRef.current = true;
    void runConfirm();
  }, [runConfirm]);

  if (state === "failed") {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-background px-6 text-center">
        <GameGlyph name="sparkle" className="h-16 w-16 text-primary" aria-hidden />
        <p className="text-lg font-bold text-foreground">결제 확인이 조금 늦어지고 있어요</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          카드 결제는 진행됐을 수 있어요. 아래 버튼으로 다시 확인해 주세요 —
          이중 결제는 되지 않아요.
        </p>
        <Button className="min-h-11 px-6" onClick={() => void runConfirm()}>
          결제 확인 다시 시도
        </Button>
        {/* [②-6 P1-6] 재시도가 영구 실패(세션 만료 401 등)면 이 화면이 유일한 출구였다 —
            책장은 로그인 후 결제 상태를 DB에서 다시 읽으므로 항상 안전한 착지다. */}
        <Button
          variant="ghost"
          className="min-h-11 px-6 text-muted-foreground"
          onClick={() => navigate("/my-library")}
        >
          내 책장으로 가기
        </Button>
        {/* 🔴 여기가 "돈은 나갔는데 책이 안 열린" 바로 그 순간이다 — 제품 전체에서 문의가
            가장 절실한 자리인데, 재시도와 책장 말고 사람에게 닿는 길이 없었다(2026-08-05).
            약관 8조 ②는 이 상황(기술 장애로 열람 불가)을 **전액 환불 사유**로 규정한다. */}
        <a
          href={supportMailtoUrl({ topic: "payment" })}
          className="text-xs text-muted-foreground underline underline-offset-4"
        >
          계속 안 되면 문의하기
        </a>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-background px-6 text-center">
      <GameGlyph name="sparkle" className="h-16 w-16 animate-pulse text-primary" aria-hidden />
      <p className="text-lg font-bold text-foreground">결제를 확인하고 있어요…</p>
      <p className="text-sm text-muted-foreground">잠시만요, 곧 책이 열려요.</p>
    </div>
  );
};

export default PaymentSuccess;
