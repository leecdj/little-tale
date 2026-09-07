/**
 * tossPaymentWindow — 떠 있는 **토스 결제창을 누가 치우는가**의 단일 소스.
 *
 * ## 왜 모듈 하나가 필요한가 (2026-09-05 브라우저 재현)
 * 결제위젯의 `renderPaymentWindow()`는 우리 React 트리 밖, `document.body`에 직접
 * 디머(`z-index: 9999998` · `pointer-events: auto`)와 전면 iframe을 붙인다. 닫는 길이 둘인데
 * **결과가 다르다**:
 *
 *   · 토스 X 버튼 → 둘 다 사라진다. 아래 페이지 클릭이 정상으로 돌아온다.
 *   · `history.back()`(폰 뒤로가기·스와이프백) → **둘 다 남는다.** 디머 바깥을 눌러도 안 닫히고,
 *     그 아래 뜬 나가기 다이얼로그(`z-50`)는 클릭이 한 번도 닿지 않는다. 복구는 새로고침뿐.
 *
 * 모바일에서 결제창을 닫는 가장 자연스러운 동작이 뒤로가기다. 그래서 이 정리는 «있으면 좋은 것»이
 * 아니라 결제 퍼널의 잠김을 여는 유일한 장치다.
 *
 * ## 왜 payments.ts 안이 아니라 별도 모듈인가
 * `payments.ts`는 SDK 없이는 한 줄도 못 돌려서 정리 계약을 테스트로 잠글 수가 없다.
 * 여기는 핸들 모양(`{ destroy? }`)만 알면 되므로 jsdom에서 전수 검증된다
 * (`tossPaymentWindow.test.tsx` — 재현된 증상이 그대로 테스트 이름이다).
 *
 * ## 수명
 * 모듈 변수 — 결제창은 시트보다 오래 살고(시트를 덮고 떠 있다) 라우트 전환도 넘긴다.
 * 전체 페이지 로드로 사라지는 것이 맞다: 새 문서 = 결제창도 없다.
 */

/**
 * 토스가 붙이는 노드의 id. **안전망 전용**이지 정상 경로의 수단이 아니다 —
 * 정상 경로는 SDK의 `destroy()`이고, 여기는 그것이 못 걷었을 때만 쓰인다.
 *
 * ⚠️ SDK 내부 id라 언젠가 바뀔 수 있다. 바뀌면 **안전망만 조용히 죽고 본 경로는 산다** —
 *    그래서 여기서 못 찾는 것을 오류로 취급하지 않는다. 반대로 이 목록을 정상 경로로
 *    승격시키면(= destroy 없이 노드만 지우면) SDK가 들고 있는 리스너·상태가 남는다.
 */
export const TOSS_WINDOW_NODE_IDS = [
  "__tosspayments_payment_widget_window_dimmer__",
  "__tosspayments_payment_widget_window_iframe__",
] as const;

/** 우리가 필요로 하는 결제창 핸들의 전부. SDK 타입에 묶지 않는다(버전 이동에 안전). */
export interface TossPaymentWindowHandle {
  destroy?: () => void;
}

let tracked: TossPaymentWindowHandle | null = null;
let disarm: (() => void) | null = null;

/** 정상 경로가 못 걷은 잔존 레이어를 걷는다. 없으면 아무 일도 하지 않는다. */
function removeStrandedLayer(): void {
  if (typeof document === "undefined") return;
  for (const id of TOSS_WINDOW_NODE_IDS) {
    try {
      document.getElementById(id)?.remove();
    } catch {
      /* 이미 정리됨 — 정리성 실패는 무해하다 */
    }
  }
}

/**
 * 결제창이 떴다 — 정리 책임을 여기로 넘긴다.
 *
 * 왜 리스너를 여는 쪽(`payments.ts`)이 아니라 여기서 다는가: 창을 연 컴포넌트가 먼저
 * 언마운트돼도 창은 남는다(창이 시트를 덮고 있어 시트를 닫을 방법이 사실상 없다).
 * 창의 수명을 아는 유일한 곳이 창을 들고 있는 이 모듈이다.
 */
export function trackTossPaymentWindow(handle: TossPaymentWindowHandle | null): void {
  /**
   * 🔴 앞 창이 남아 있어도 **걷지 않는다**(테스트가 이 실수를 잡았다 — 2026-09-05 red).
   *
   * 첫 구현은 여기서 `closeTossPaymentWindow()`를 불렀는데, 그 안의 안전망이 노드를 **id로**
   * 찾는다. 새 창은 방금 그 id로 붙었다 — 즉 «앞 창 정리»가 **방금 뜬 창을 지운다.**
   * 같은 이유로 앞 핸들의 `destroy()`도 부르지 않는다(SDK도 같은 id를 본다).
   * 남은 것은 리스너뿐이라 그것만 내린다. 창이 둘 열리는 경로는 없다 —
   * 결제 버튼은 `isPaying`으로 잠기고, 떠 있는 디머가 그 버튼을 통째로 덮는다.
   *
   * ⚠️ **남는 위험 한 줄**(검수 지적 2026-09-05): `isPaying`은 렌더 직후 곧바로 풀리므로,
   *    «렌더가 resolve된 뒤 디머가 페인트되기 전» 한 프레임에 재탭이 들어오면 이론상 창이
   *    둘이 된다. 그때 안전망은 `getElementById`라 **같은 id 중 하나만** 걷는다.
   *    실사용 경로에서 도달한 적은 없고(사람 손이 그 프레임을 못 맞춘다), 막으려면
   *    `payments.ts`가 «떠 있음»을 상태로 들고 버튼을 계속 잠가야 한다 —
   *    지금 고치는 잠김과 다른 축이라 여기서 하지 않는다. 재발하면 여기부터 읽을 것.
   */
  if (tracked) console.warn("[payments] 앞 결제창 핸들이 남은 채로 새 창이 떴다 — 핸들만 교체한다");
  disarm?.();
  disarm = null;
  tracked = handle;
  if (typeof window === "undefined") return;

  const onPop = () => closeTossPaymentWindow();
  /**
   * bfcache 복원 — **다른 문서로 나갔다 돌아오는 뒤로가기**에는 `popstate`가 안 온다.
   * 그렇게 살아 돌아온 결제창은 이미 죽은 창이다(주문 컨텍스트가 끝났다).
   */
  const onShow = (e: Event) => {
    if ((e as PageTransitionEvent).persisted) closeTossPaymentWindow();
  };
  /**
   * 🔴 `pagehide`는 **일부러 듣지 않는다**(계획 문구에서 뺀 하나 — 이유를 남긴다).
   * 그 이벤트는 «문서가 사라진다»가 아니라 «잠깐 감춘다»에도 온다(iOS 앱 전환·탭 전환).
   * 거기서 걷으면 부모가 결제 중에 카드 앱을 다녀오는 사이 창이 사라진다 —
   * 지금 고치는 잠김보다 나쁜 회귀다. 진짜로 문서가 사라지는 경우엔 DOM도 함께 사라지므로
   * 걷을 것 자체가 없다. 대신 bfcache 복귀를 위 `pageshow`가 받는다.
   */
  window.addEventListener("popstate", onPop);
  window.addEventListener("pageshow", onShow);
  disarm = () => {
    window.removeEventListener("popstate", onPop);
    window.removeEventListener("pageshow", onShow);
  };
}

/**
 * 결제창을 걷는다. **멱등** — 시트 닫힘·언마운트·뒤로가기가 같은 순간에 겹쳐도 안전하다.
 * 핸들이 없어도 잔존 레이어는 걷는다(정리가 핸들에만 매이면 핸들을 잃은 순간 잠김이 돌아온다).
 */
export function closeTossPaymentWindow(): void {
  disarm?.();
  disarm = null;
  const handle = tracked;
  tracked = null;
  try {
    handle?.destroy?.();
  } catch (e) {
    // 정리 실패가 아래 안전망까지 막으면 안 된다 — 잠김을 여는 것이 이 함수의 목적이다.
    console.warn("[payments] 토스 결제창 destroy 실패 — 잔존 레이어를 직접 걷는다:", e);
  }
  removeStrandedLayer();
}
