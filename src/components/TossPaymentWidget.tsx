/**
 * 결제위젯 렌더 영역 — 결제 시트가 열려 있는 동안만 존재한다.
 *
 * ## 왜 컴포넌트인가
 * 토스 위젯은 **CSS 선택자로 DOM에 직접 그린다**(React 바깥). 그래서 그릴 자리(div)와
 * 마운트 시점(effect)이 한 몸이어야 한다 — 자리만 PreviewStory에 두고 effect를 딴 데 두면
 * "자리는 있는데 아직 안 그려졌다"·"그렸는데 자리가 언마운트됐다"가 갈라진다.
 *
 * ## 계약
 * - 마운트 성공 시 `onReady(handle)` — 소비처는 그 핸들로 '결제하기'에서 결제를 요청한다.
 * - 실패 시 `onError(message)` — 결제 버튼을 막는 책임은 소비처에 있다(여기서 막으면
 *   시트가 위젯 실패를 모른 채 mock 경로로 흘러가 **돈을 안 받고 책을 열 수 있다**).
 * - 마운트는 **1회**. StrictMode의 개발용 이중 effect에서 위젯이 두 번 그려지지 않도록
 *   ref로 잠근다(두 번 그리면 결제수단 목록이 중복 렌더된다).
 */
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { mountTossWidget, type TossWidgetHandle } from "@/lib/payments";

/** 토스가 그려 넣을 자리의 id — 선택자와 DOM이 어긋나면 렌더가 조용히 실패하므로 상수로 묶는다. */
const METHODS_ID = "toss-payment-methods";
const AGREEMENT_ID = "toss-payment-agreement";

interface TossPaymentWidgetProps {
  /** 결제 금액(원) — 위젯이 결제수단을 그리기 전에 알아야 한다. */
  amount: number;
  onReady: (handle: TossWidgetHandle) => void;
  onError: (message: string) => void;
}

export const TossPaymentWidget = ({ amount, onReady, onError }: TossPaymentWidgetProps) => {
  const [loading, setLoading] = useState(true);
  const mountedOnce = useRef(false);
  /* 콜백을 ref로 잡아 두는 이유: 소비처가 인라인 화살표 함수를 넘기면 매 렌더마다 새 참조가
     되어, deps에 넣으면 effect가 다시 돌고 위젯이 반복 렌더된다. deps는 amount만 본다. */
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  onReadyRef.current = onReady;
  onErrorRef.current = onError;

  useEffect(() => {
    if (mountedOnce.current) return;
    mountedOnce.current = true;

    let alive = true;
    (async () => {
      const res = await mountTossWidget({
        amount,
        methodsSelector: `#${METHODS_ID}`,
        agreementSelector: `#${AGREEMENT_ID}`,
      });
      if (!alive) return;
      setLoading(false);
      if (res.ok && res.handle) {
        onReadyRef.current(res.handle);
        return;
      }
      onErrorRef.current(res.error ?? "결제 수단을 불러오지 못했어요.");
    })();

    return () => {
      alive = false;
    };
  }, [amount]);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-1">
      {loading && (
        <p className="flex items-center gap-2 px-1 py-6 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          결제 수단을 불러오는 중...
        </p>
      )}
      {/* 🔴 두 div는 loading과 무관하게 **항상 렌더**돼야 한다 — 토스가 그리려는 순간에
          자리가 없으면 렌더가 실패한다. 그래서 스피너는 자리를 가리는 게 아니라 위에 얹는다. */}
      <div id={METHODS_ID} />
      <div id={AGREEMENT_ID} />
    </div>
  );
};

export default TossPaymentWidget;
