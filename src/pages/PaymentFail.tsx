import { useEffect, useRef, useState } from "react";
import { useNightChrome } from '@/hooks/useNightChrome';
import { useNavigate, useSearchParams } from "react-router-dom";
import { GameGlyph } from "@/components/GameGlyph";
import { Button } from "@/components/ui/button";
import { trackFunnel } from "@/lib/funnelClient";
import { CHAT_PAY_RETURN_KEY, chatPayReturnMatches, parseChatPayReturn } from "@/lib/chatPayReturn";
import { getSavedStories } from "@/lib/storyStorage";

/**
 * Toss 결제창 실패/취소 리다이렉트 착지.
 * 과금 없음 — Toss가 code·message를 쿼리로 주지만 화면엔 내보내지 않는다
 * (감사 W2-5: 원문 에러·코드는 콘솔에만, 화면은 친화 문구만).
 *
 * ## [보너스 2 · 2026-09-05] 착지가 둘로 갈린다 — 성공 쪽에 이미 있던 갈림을 여기도 판다
 * 이 화면은 종전에 **미리보기로만** 보냈다. 그런데 `payments.ts`가 `failUrl`을
 * `${origin}/payment/fail`로 하드코딩하므로 **Q3 챗 페이월에서 취소한 부모도 여기 온다**.
 * 그 부모에게 `/preview/:id`는 아직 한 쪽도 쓰이지 않은 책이다 — 아이가 답한 것은 Q1~Q4뿐이다.
 * 성공 착지(`PaymentSuccess`)는 이미 챗으로 돌려보내고 있었고, 실패 쪽에만 그 배선이 없었다.
 *
 * ## 대조 대상이 성공과 다르다
 * 성공은 **서버가 승인한** storyId와 표식을 대조한다. 여기엔 승인이 없다 — 대신 이 탭이
 * 결제창을 열기 **직전에** 적어 둔 `sessionStorage.dbStoryId`(`CheckoutSheet`)가
 * «이 결제가 붙으려던 책»이다. 판정 함수는 같은 것을 쓰고 넘기는 값만 다르다
 * (`chatPayReturnMatches` — 판정을 두 벌 만들면 두 착지가 갈린다).
 *
 * 표식이 없으면 이 화면은 **한 글자도 안 바뀐다.**
 */
const PaymentFail = () => {
  useNightChrome(); // 🌙 밤 테마 «틀» 화면 — DESIGN.md §3-N
  const [params] = useSearchParams();
  const navigate = useNavigate();

  /**
   * 표식은 마운트 1회만 읽는다 — 읽는 시점이 흔들리면 아래 판정도 흔들린다.
   * sessionStorage 접근이 던지는 브라우저(락다운 인앱)에서도 화면을 죽이지 않는다.
   */
  const markerRef = useRef(
    (() => {
      try {
        return parseChatPayReturn(sessionStorage.getItem(CHAT_PAY_RETURN_KEY));
      } catch {
        return null;
      }
    })(),
  );
  const [chatReturn] = useState(() => {
    let pending: string | undefined;
    try {
      pending = sessionStorage.getItem("dbStoryId") ?? undefined;
    } catch {
      pending = undefined;
    }
    if (!chatPayReturnMatches(markerRef.current, pending)) return null;
    // 되살릴 저장분이 실제로 있을 때만 챗으로 보낸다(fail-closed) — 없으면 빈 스튜디오가 열린다.
    return getSavedStories().find((s) => s.id === markerRef.current!.savedId) ?? null;
  });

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

  /**
   * 만들던 이야기로 돌아간다 — 책장 '이어 만들기'와 **같은 입구**(`MyLibrary.handleContinue`).
   *
   * 🔴 표식은 **여기서** 소진한다. 마운트에서 지우면, 부모가 이 화면을 그냥 뒤로가기로 떠난 뒤
   *    다시 결제해 성공했을 때 성공 착지가 표식을 잃어 또 «빈 책»으로 떨어진다.
   */
  const backToChat = () => {
    const saved = chatReturn;
    if (!saved) return;
    try {
      sessionStorage.removeItem(CHAT_PAY_RETURN_KEY);
    } catch {
      /* 정리성 — 실패 무해 */
    }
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
  };

  const backToPreview = () => {
    const storyId = sessionStorage.getItem("dbStoryId");
    navigate(storyId ? `/preview/${storyId}` : "/story-studio/preview", { replace: true });
  };

  return (
    <div className="theme-night flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-background px-6 text-center">
      <GameGlyph name="sparkle" className="h-16 w-16 text-primary" aria-hidden />
      <p className="text-lg font-bold text-foreground">결제가 완료되지 않았어요</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        {/* 챗에서 왔으면 «책»이라고 부르지 않는다 — 그 부모에게 책은 아직 없다. */}
        {chatReturn
          ? "괜찮아요, 요금은 나가지 않았어요. 만들던 이야기는 그대로 있으니 이어서 만들어 볼까요?"
          : "괜찮아요, 요금은 나가지 않았어요. 책은 그대로 기다리고 있으니 다시 시도해 볼까요?"}
      </p>
      {chatReturn ? (
        <Button className="min-h-11 px-6" onClick={backToChat}>
          이야기로 돌아가기
        </Button>
      ) : (
        <Button className="min-h-11 px-6" onClick={backToPreview}>
          내 책으로 돌아가기
        </Button>
      )}
    </div>
  );
};

export default PaymentFail;
