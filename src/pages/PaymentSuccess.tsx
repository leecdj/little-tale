import { useCallback, useEffect, useRef, useState } from "react";
import { useNightChrome } from '@/hooks/useNightChrome';
import { useNavigate, useSearchParams } from "react-router-dom";
import { GameGlyph } from "@/components/GameGlyph";
import { markTabPaid } from "@/lib/tabPaid";
import { Button } from "@/components/ui/button";
import { confirmPayment } from "@/lib/storyPersistence";
import { trackFunnel } from "@/lib/funnelClient";
import { trackMetaPurchase } from "@/lib/metaPixel";
import { supportMailtoUrl } from "@/lib/support";
import { CHAT_PAY_RETURN_KEY, parseChatPayReturn, chatPayReturnMatches } from "@/lib/chatPayReturn";
import { getSavedStories } from "@/lib/storyStorage";
import { markChildReportPaid, peekChildReportPayReturn, takeChildReportPayReturn } from "@/lib/childReport";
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
 *
 * ## [Q3 챗 페이월 2026-08-30] 착지가 둘로 갈린다 — 앞 페이즈의 전제를 뒤집는다
 * 이 화면을 "옛 미리보기 플로우 전용"으로 본 판정은 **틀렸다**: `payments.ts`가 `successUrl`을
 * `${origin}/payment/success`로 **하드코딩**하므로 챗(Q4)에서 시작한 결제도 여기 도착한다.
 * 그런데 그 부모를 `/preview/:id`로 보내면 **아직 한 쪽도 안 쓰인 책**이 열린다 —
 * 아이가 답한 것은 Q1~Q4뿐이라 본문이 없다. 그래서 챗이 남긴 표식(`chatPayReturn.ts`)이
 * 있고 그 표식이 이 결제와 같은 책을 가리킬 때만 **챗으로** 돌려보낸다.
 * 표식이 없으면(=오늘의 모든 결제) 아래 흐름은 한 글자도 다르지 않다.
 */
const PaymentSuccess = () => {
  useNightChrome(); // 🌙 밤 테마 «틀» 화면 — DESIGN.md §3-N
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [state, setState] = useState<"confirming" | "failed">("confirming");
  const ranRef = useRef(false);
  /**
   * 이 결제가 챗에서 시작했다는 **표식**(마커) — 첫 렌더에 한 번 읽는다. 표식 소비(삭제)는
   * 승인 성공 후에만 한다: 승인이 실패하면 재시도 버튼이 남는데, 그때도 복귀 자리를 알고
   * 있어야 한다. 마커 자체는 "챗에서 시작했다"만 말하고 "이 결제와 같은 책이다"는 아직
   * 모른다 — 그 대조(`chatPayReturnMatches`)는 `confirmed.storyId`가 나온 뒤에야 된다.
   */
  const chatReturnRef = useRef(
    parseChatPayReturn(
      (() => { try { return sessionStorage.getItem(CHAT_PAY_RETURN_KEY); } catch { return null; } })(),
    ),
  );
  /**
   * 대기 문구가 "곧 책이 열려요"인지 "곧 이야기로 돌아가요"인지 — **최선의 추측으로
   * 시작해 실제 판정으로 갱신**한다.
   *
   * 🔴 [Fix round 1 — Minor 1] 종전엔 `chatReturnRef.current`의 **존재 여부**만 보고 문구를
   *    고정했다 — 마커에 dbStoryId가 있는데 이 결제의 `confirmed.storyId`와 **다르면**
   *    (`chatPayReturnMatches`가 false), 실제로는 `/preview/:id`(책)로 갈 것이면서 화면은
   *    끝까지 "곧 이야기로 돌아가요"를 보여줬다. 초기값은 마커 존재 여부로 즉시 보여주고
   *    (대개 맞는 추측이라 깜빡임을 피한다), `runConfirm`이 실제 대조 결과를 알게 되는 즉시
   *    `setShowChatReturnCopy`로 고쳐 쓴다.
   */
  const [showChatReturnCopy, setShowChatReturnCopy] = useState(!!chatReturnRef.current);
  /* [ADR-0070] 리포트 결제의 대기 문구 — 「곧 책이 열려요」는 리포트 구매자에게 거짓이다(검수 [경고]). 표식을 **읽기만**
     하고(소비는 승인 뒤 `takeChildReportPayReturn`), 승인 응답의 원장 값이 오면 그걸로 고쳐 쓴다. */
  const [showReportCopy, setShowReportCopy] = useState(() => peekChildReportPayReturn(sessionStorage));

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
    /**
     * 🔴 [2026-10-16 · 메타 픽셀] 결제 **확정** 신호. 여기여야 하는 이유 셋:
     *  ⑴ **서버 승인 뒤**다 — Toss 성공 리다이렉트는 승인이 아니다(이 파일 머리 주석).
     *     리다이렉트 시점에 쏘면 승인 실패분까지 「구매」로 메타에 들어간다.
     *  ⑵ 이 주소(`/payment/success`)에는 **책 식별자가 없다** — 픽셀은 주소를 제 마음대로
     *     같이 보내므로, 식별자가 든 경로에서는 아예 안 쏜다(`metaPixel.ts` 의 차단 목록).
     *  ⑶ `trackFunnel` 로는 못 건다 — 결제 확정 단계(`payment_confirmed`)는 **서버**가 쏜다.
     *     그래서 가드(내부 기기·내부 계정·로컬/프리뷰)를 `metaPixel` 쪽에서 **같은 판정자로** 건다.
     * ⚠️ confirm 은 멱등이라 재시도로 두 번 올 수 있다 — `orderId` 로 중복을 막는다.
     *
     * 🔴 **`await` 다.** 1차 검수가 잡은 경쟁 — `void` 로 버리면 이 함수 안의 `await` 가 풀릴 때
     *    아래 `navigate` 가 이미 주소를 `/preview/:id` 로 바꿔 놓는다. 그러면 **안 나가거나
     *    책 주소를 달고 나간다**(픽셀은 주소를 제 마음대로 같이 보낸다). 발사가 끝난 뒤에
     *    화면을 넘긴다.
     * ⚠️ 그래도 **결제 흐름을 볼모로 잡지 않는다** — 상한 1.2초. 광고 신호 하나 때문에 돈을
     *    낸 부모를 기다리게 하지 않는다. 늦으면 그 한 건을 버린다.
     * ⚠️ 보내는 값은 **금액과 통화뿐**이고, 발사 직전에 주소에서 결제 쿼리를 걷는다
     *    (`metaPixel.ts` — 안 걷으면 `paymentKey`·`orderId` 가 주소째로 실린다).
     */
    await Promise.race([
      trackMetaPurchase(amount, orderId || paymentKey).catch(() => false),
      new Promise((r) => setTimeout(r, 1200)),
    ]);
    /**
     * [2026-10-20 · ADR-0070] **책 없는 결제** — 「우리 아이 기질 리포트」. 서버가 `storyId: null` 을 돌려주고
     * (`create-payment-order` 리포트 분기 · `confirm-payment` 는 책 마킹을 건너뛴다), 떠나기 전에 세운 표식이 있을
     * 때만 리포트 화면으로 돌아간다. 표식이 없으면 아래 흐름은 **한 글자도 다르지 않다**(`chatPayReturn` 과 같은 규율).
     * 🔴 표식을 먼저 꺼낸다(꺼내면 사라진다) — 책 결제인데 표식이 남아 있던 경우에도 다음 결제가 또 물지 않게.
     * `creport_paid` 는 **판정 숫자**(수요 원장 P1) — 승인 뒤 여기서만 센다(세션 1회 가드).
     */
    /* 🔴 판정의 1순위는 **원장**(`confirmed.productKey`) — 세션 표식은 옛 함수(배포 전)·표식 유실 때의 폴백이다.
       표식만 믿으면 ⑴인앱 브라우저→다른 브라우저 복귀에서 표식이 사라져 리포트 구매자가 책 화면에 떨어지고
       ⑵결제벽을 열었다 닫고 같은 탭에서 책장 묶음(책 id 없음)을 사면 리포트로 오배송된다(검수 [경고]). */
    const reportReturn = takeChildReportPayReturn(sessionStorage);
    const isReportOrder = confirmed.productKey === "report" || (confirmed.productKey === undefined && !confirmed.storyId && reportReturn);
    setShowReportCopy(isReportOrder);
    if (isReportOrder) {
      markChildReportPaid(sessionStorage);
      trackFunnel("creport_paid");
      navigate("/child-report?paid=1", { replace: true });
      return;
    }
    // mock 경로(handlePayment)와 동일한 세션 상태 — 이후 유료 이미지 요청이 게이트를 통과한다
    if (confirmed.storyId) sessionStorage.setItem("dbStoryId", confirmed.storyId);
    markTabPaid();

    // ── 챗에서 시작한 결제인가 — 이 결제의 실제 대상과 대조해 지금 판정한다 ──
    // 대조(`chatPayReturnMatches`)를 거치는 이유는 같은 탭에서 경로가 갈렸을 때의 오배송
    // 방지다 — 표식은 남았는데 실제 결제는 다른 책이었던 경우(그 함수 주석).
    const isChatReturn = chatPayReturnMatches(chatReturnRef.current, confirmed.storyId);
    // 🔴 [Fix round 1 — Minor 1] 판정이 끝나면(맞았든 틀렸든) 마커를 **여기서** 소진한다.
    //    맞았으면 다시 쓸 일이 없고, 틀렸으면 애초에 이 결제의 것이 아니었다 — 어느 쪽이든
    //    남겨 두면 이 탭의 다음 결제가 이번 마커(다른 책 것)를 또 물고 온다. 화면 문구도
    //    최선의 추측이 아니라 이 판정에 맞춘다.
    if (chatReturnRef.current) {
      try { sessionStorage.removeItem(CHAT_PAY_RETURN_KEY); } catch { /* 정리성 — 실패 무해 */ }
    }
    setShowChatReturnCopy(isChatReturn);
    if (isChatReturn) {
      const saved = getSavedStories().find((x) => x.id === chatReturnRef.current!.savedId);
      if (saved) {
        // 책장 '이어 만들기'와 **같은 입구**(MyLibrary.handleContinue)다. 다만 그쪽이 부르는
        // 🔴 `clearPerStorySession`은 부르지 않는다 — 그 정리가 방금 세운 hasPaid·dbStoryId를
        //    지워, 결제하고도 서버 게이트에 다시 막히는 상태로 되돌린다.
        navigate("/story-studio/new", {
          replace: true,
          state: {
            character: saved.customCharacter || saved.character,
            title: saved.storyTitle,
            theme: saved.storyTheme,
            language: saved.storyLanguage,
            resumeStory: saved,
          },
        });
        return;
      }
      // 저장분이 사라졌다(다른 기기·세션 정리). 결제는 유효하므로 종전 착지로 떨어진다 —
      // 책장에서 이어할 수 있다. 조용히 넘기지 않고 남긴다.
      console.warn("[chat-paywall] 복귀할 로컬 저장분을 못 찾았다 — 종전 착지로 진행");
    }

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
      <div className="theme-night flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-background px-6 text-center">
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
          /* [ADR-0070] 리포트 구매자는 책장이 아니라 리포트로. 책 쪽 리터럴은 `libraryChecklistWiring.test.ts` 가 쥔다. */
          onClick={() => { if (showReportCopy) navigate("/child-report"); else navigate("/my-library"); }}
        >
          {showReportCopy ? "리포트로 돌아가기" : "내 책장으로 가기"}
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
    <div className="theme-night flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-background px-6 text-center">
      <GameGlyph name="sparkle" className="h-16 w-16 animate-pulse text-primary" aria-hidden />
      <p className="text-lg font-bold text-foreground">결제를 확인하고 있어요…</p>
      {/* [Q3 챗 페이월] 챗에서 결제한 부모에게 "곧 책이 열려요"는 거짓이다 — 책은 아이가
          이야기를 끝까지 만든 **뒤에** 만들어진다. 표식이 없으면(오늘의 모든 결제) 문구도
          오늘 그대로다. [Fix round 1 — Minor 1] 마커 **존재**가 아니라 실제 대조 결과
          (`showChatReturnCopy`)로 고른다 — 다른 책 결제에 마커가 우연히 남아 있어도
          "이야기로 돌아가요"를 보여준 채 실제로는 책으로 보내는 불일치를 없앤다. */}
      <p className="text-sm text-muted-foreground">
        {showReportCopy ? "잠시만요, 곧 리포트가 열려요." : showChatReturnCopy ? "잠시만요, 곧 이야기로 돌아가요." : "잠시만요, 곧 책이 열려요."}
      </p>
    </div>
  );
};

export default PaymentSuccess;
