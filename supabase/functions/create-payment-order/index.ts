import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { resolveOwnedStoryId } from "../_shared/storyOwnership.ts";
import { resolveProduct, isSellableProduct } from "../_shared/pricing.ts";
import { creditsForProduct } from "../_shared/storyCredits.ts";
import { isBundleEnabledServer } from "../_shared/bundleGate.ts";
// 공유 귀속 — 토큰 형식 검증만 재사용한다(비밀은 저장하지 않고 share id로 바꾼다).
import { isWellFormedToken } from "../_shared/shareLink.ts";
/**
 * 유입 출처 정규화 — **클라가 보낸 값을 그대로 저장하지 않는다.** 금액과 같은 원칙이다
 * (이 파일 머리 주석: 진실은 서버가 소유). 허용 목록 밖은 `other`, 형식 밖은 `direct`로
 * 접히므로 임의 문자열이 원장에 들어오지 못하고, 그래서 이 열은 PII가 될 수 없다.
 * [2026-10-09] 목록 밖 꼬리표는 `admitFunnelSource`가 하루 20개 상한 안에서 받는다 — 단 **꼬리표처럼 생긴
 * 값만**(글자 1개 이상 · 숫자 6자리 연속 없음, `isAdmissibleTag`). 전화번호 같은 값은 여전히 `other`다.
 */
import { normalizeFunnelSource } from "../_shared/clientFunnelStages.ts";
import { admitFunnelSource } from "../_shared/funnelSourceAdmit.ts";

/**
 * create-payment-order — 결제창을 열기 *전에* 서버가 주문 원장을 발급한다.
 *
 * 왜: 금액·대상 스토리의 진실을 서버가 먼저 기록해야 confirm-payment가
 * "클라가 보낸 금액"이 아니라 "서버가 발급한 주문"과 대조할 수 있다
 * (보안 10단계 성공기준 ② — 금액 위조 차단의 전제).
 *
 * 흐름: JWT 유저 확인 → 스토리 소유권 해석(storyId 없으면 최근 in-progress) →
 *       payment_orders에 pending row 삽입(금액 = 서버 상수) → { orderId, storyId, amount } 반환.
 * 프런트는 orderId·amount를 그대로 Toss 결제창에 넘긴다(재계산 금지).
 *
 * TOSS 키 불필요 — 원장 발급은 DB 작업뿐이라 mock/실검증 모드 공통으로 안전하다
 * (mock 모드 프런트는 이 함수를 호출하지 않는다 — VITE_TOSS_CLIENT_KEY 분기).
 */
serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // 유저 확인 (verify_jwt=true + 함수 내 getUser 이중 확인 — confirm-payment와 동일 패턴)
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) {
      return errorResponse("unauthorized", 401);
    }

    /**
     * ⚠️ **이 타입 선언을 빠뜨리면 CI가 못 잡는다.** Deno 함수는 `npm run typecheck`
     * (tsconfig.app.json = 프런트) 범위 **밖**이라 `body.source`를 읽으면서 타입에 없으면
     * `deno check`만 TS2339를 내고 CI는 초록이다. 런타임은 JS라 `undefined`로 조용히 돌아가
     * **출처가 영원히 direct로 쌓이는** 결함이 된다(검수 지적 2026-10-06 — 실제로 그랬다).
     * `paymentSourceWiring.test.ts`가 이 선언을 문자열로 잠근다.
     *
     * 🔴 같은 이유로 `productKey`도 **여기 있어야 한다**(묶음 1·3·5권). 빠뜨리면 모든 결제가
     *    조용히 단품으로 떨어지고, 3권을 산 부모에게 1권만 적립된다 — 환불 분쟁이 되는 종류다.
     */
    let body: { storyId?: string; referredByShare?: string; source?: string; productKey?: string } = {};
    try {
      body = await req.json();
    } catch {
      // storyId 없이도 동작 — 서버가 in-progress row를 해석
    }

    /**
     * 상품 해석 — **금액은 서버가 정한다.** 프런트는 키만 보내고 금액을 보내지 않는다.
     *
     * 🔴 모르는 키는 400으로 끊는다. 기본값(단품)으로 떨어뜨리면 `bundle3` 오타 하나가
     *    조용히 «3권을 9,900원에» 파는 길이 된다. 키가 아예 없으면(구 프런트·플래그 OFF)
     *    단품으로 읽는다 — 그건 오늘과 같은 동작이다.
     */
    const product = resolveProduct(body.productKey ?? "single");
    if (!product) {
      return errorResponse("unknown product", 400);
    }
    /**
     * 🔴 [2026-10-26 · ADR-0072] **판매 중단 상품은 새 주문을 받지 않는다** — 묶음 스위치와 **무관하게**.
     *    `BUNDLE_ENABLED` 는 켠 채 둔다(`spend-credit` 이 같은 스위치를 봐서, 끄면 이미 산 이용권을 못 쓴다).
     *    그래서 이 줄이 아래 스위치 검사보다 **먼저** 와야 한다 — 뒤에 두면 스위치가 켜진 동안 묶음이 팔린다.
     *    410 = 「있었지만 이제 없다」. 지난 주문의 승인·이용권·환불은 이 함수를 지나지 않는다.
     */
    if (!isSellableProduct(product.key)) {
      return errorResponse("bundle_retired", 410, { code: "bundle_retired" });
    }
    /**
     * 🔴 **서버가 직접 막는다.** 프런트 플래그(`VITE_BUNDLE`)는 빌드 시점 값이라
     *    이 런타임에 존재하지 않는다 — 화면에 묶음이 안 보여도 본문에 키만 넣으면 통과한다.
     *    적립 배선이 끝나기 전에 그 주문이 승인되면 **돈을 받고 1권만 여는** 사고가 된다.
     */
    // 묶음만 묶음 스위치를 탄다 — 책 없는 `report`(권수 0)는 묶음이 아니다(`books > 0` 이 그 제외).
    if (product.books > 0 && product.key !== "single" && !isBundleEnabledServer()) {
      return errorResponse("bundle not available", 400);
    }
    const creditsGranted = creditsForProduct(product.key);

    const admin = createClient(supabaseUrl, serviceKey);

    /**
     * [2026-10-20 · ADR-0070] **책 없는 상품**(`report` — 우리 아이 기질 리포트).
     *
     * 아래 책 경로는 전부 「어느 책을 여는 결제인가」를 전제한다(소유권 해석 → 이미 산 책 409 →
     * 책별 pending 재사용 → `story_id` 삽입). 리포트는 그 전제가 없다: 열 책이 없고, 승인이 책을
     * 마킹하지 않으며(`confirm-payment` 의 `if (targetStoryId)` 가드가 그대로 건너뛴다), 이용권도
     * 적립하지 않는다(`creditsForProduct("report") === 0` → `grantFromLedger` null). 납품은 사람이
     * 한다(수요 원장 P1 · Wizard-of-Oz). 그래서 여기서 **갈라져 끝난다** — 책 경로에 `if (report)` 를
     * 흩뿌리면 한 곳을 빠뜨린 자리가 남의 책을 연다(DEV-LESSONS C27 과 같은 결).
     *
     * 🔴 금액·출처 규율은 책과 동일하다 — 금액은 카탈로그, 출처는 서버가 정규화한다.
     * 🔴 pending 재사용은 (user, product_key=report, pending) 로 좁힌다 — 결제창을 닫았다 다시 열 때
     *    행이 쌓이지 않게. 이미 산 리포트를 또 사는 것은 막지 않는다(아이가 둘일 수 있다 — 책의 409 와
     *    다른 이유로, 「같은 책을 두 번」이 아니라 「다른 아이를 한 번 더」가 정상이다).
     */
    if (product.books === 0) {
      const reportSource = await admitFunnelSource(admin, body.source, normalizeFunnelSource(body.source));
      const { data: pendingReport, error: pendingReportErr } = await admin
        .from("payment_orders")
        .select("id")
        .eq("user_id", user.id)
        .eq("product_key", product.key)
        .eq("status", "pending")
        .eq("amount", product.amount)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (pendingReportErr) {
        console.error("[create-payment-order] report pending lookup failed", pendingReportErr);
        return errorResponse("order lookup failed", 500);
      }
      if (pendingReport) {
        return successResponse({
          ok: true,
          orderId: (pendingReport as { id: string }).id,
          storyId: null,
          amount: product.amount,
          productKey: product.key,
        });
      }
      const { data: reportOrder, error: reportInsErr } = await admin
        .from("payment_orders")
        .insert({
          story_id: null,
          user_id: user.id,
          amount: product.amount,
          funnel_source: reportSource,
          product_key: product.key,
          credits_granted: creditsGranted,
        })
        .select("id")
        .single();
      if (reportInsErr || !reportOrder) {
        console.error("[create-payment-order] report insert failed", reportInsErr);
        return errorResponse("order creation failed", 500);
      }
      return successResponse({
        ok: true,
        orderId: (reportOrder as { id: string }).id,
        storyId: null,
        amount: product.amount,
        productKey: product.key,
      });
    }
    // storyId가 없으면 폴백이 대상을 정한다 — **이미 산 책은 후보에서 뺀다.**
    // 넣으면 결제 끝난 책에 새 주문이 발급되고, 아래 409 `already_paid`가 그제야 막는다.
    const owned = await resolveOwnedStoryId(admin, user.id, body.storyId, {
      fallbackPaymentStatus: "unpaid",
    });
    if (!owned.ok) {
      return errorResponse(owned.error, owned.httpStatus);
    }

    // 🔴 이미 결제가 끝난 책이면 **주문을 만들지 않는다** (2026-07-31 편집장 결정).
    //
    // 왜 서버가 막는가: 프런트는 `hasPaidDigital`이 false로 보이면 결제 버튼을 다시 띄운다.
    // 그 상태는 실제로 도달한다 — 결제 후 빈 책에 착지했던 R4, 오래 켜둔 탭, 다른 기기.
    // 고객이 "책이 안 보여서 다시 결제"하는 것이 가장 흔한 이중과금 시나리오다.
    // 테스트 키 구간에선 돈이 안 빠지지만 라이브 키에선 **실제 이중 청구**가 된다.
    //
    // 원장(confirmed 주문)과 stories.payment_status **둘 다** 본다 — mock·레거시 경로로
    // paid가 된 책은 원장에 주문이 없을 수 있고, 반대로 stories 갱신만 실패한 경우도 있다.
    // 어느 한쪽이라도 "샀다"고 하면 산 것으로 취급한다(과금 쪽으로 기울지 않는다).
    // 🔴 fail-CLOSED — 조회가 실패하면 "결제 안 했다"로 넘기지 않는다.
    // 비대칭이 이 선택을 강제한다: 오탐(정상 결제를 막음)은 사용자가 다시 눌러 복구되지만,
    // fail-open으로 새는 이중과금은 **환불 경로가 아직 없어 되돌릴 방법이 없다**
    // (toss-webhook은 취소·환불 이벤트를 다루지 않는다). 게다가 payment_orders에는
    // story당 confirmed 중복을 막는 유니크 제약이 없어 **이 가드가 유일한 방어선**이다.
    // 같은 함수 아래 pending 조회(exErr)와 동일한 패턴으로 맞춘다. (검수 지적 2026-07-31)
    const [paidOrderRes, storyRowRes] = await Promise.all([
      admin
        .from("payment_orders")
        .select("id")
        .eq("story_id", owned.storyId)
        .eq("user_id", user.id)
        .eq("status", "confirmed")
        .limit(1)
        .maybeSingle(),
      admin
        .from("stories")
        .select("payment_status")
        .eq("id", owned.storyId)
        .maybeSingle(),
    ]);
    if (paidOrderRes.error || storyRowRes.error) {
      console.error(
        "[create-payment-order] paid-state lookup failed",
        paidOrderRes.error?.message ?? storyRowRes.error?.message,
      );
      return errorResponse("payment status check failed", 500);
    }
    const paidOrder = paidOrderRes.data;
    const storyRow = storyRowRes.data;
    if (paidOrder || storyRow?.payment_status === "paid") {
      // 409 + storyId — 프런트가 결제창 대신 그 책으로 보내도록(막기만 하면 "왜 안 되지"로 끝난다).
      return errorResponse("already_paid", 409, { storyId: owned.storyId });
    }

    // 같은 스토리의 동일 금액 pending 주문이 있으면 재사용(검수 반영 2026-07-30) —
    // 결제창 이탈 후 재시도마다 새 행이 쌓이는 것을 막고, orderId가 안정적이라 멱등에도 유리.
    /**
     * 🔴 **금액만으로 재사용하면 안 된다.** 상품이 늘어난 뒤로는 「같은 금액의 pending」이
     *    「같은 상품의 pending」을 뜻하지 않는다 — 1권짜리 pending 을 3권 주문으로 재사용하면
     *    원장엔 9,900원이 적힌 채 3권이 열린다(2권을 공짜로 주는 길).
     *
     * ⚠️ `product_key` 가 **null 인 행은 단품 시절의 주문**이다(이 기능 이전에 만들어진 행).
     *    그래서 'single' 일 때만 null 도 같이 받는다 — `.is()` 는 null·boolean 전용이라
     *    문자열 비교에는 못 쓰고, 둘을 함께 받으려면 `.or()` 여야 한다.
     */
    let pendingQ = admin
      .from("payment_orders")
      .select("id")
      .eq("story_id", owned.storyId)
      .eq("user_id", user.id)
      .eq("amount", product.amount)
      .eq("status", "pending");
    pendingQ = product.key === "single"
      ? pendingQ.or("product_key.is.null,product_key.eq.single")
      : pendingQ.eq("product_key", product.key);
    const { data: existing, error: exErr } = await pendingQ
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (exErr) {
      console.error("[create-payment-order] pending lookup failed", exErr);
      return errorResponse("order lookup failed", 500);
    }
    if (existing) {
      return successResponse({
        ok: true,
        orderId: existing.id,
        storyId: owned.storyId,
        amount: product.amount,
        productKey: product.key,
      });
    }

    /**
     * [공유 귀속 2026-08-04 · P5] 이 결제를 데려온 공유 링크를 기록한다.
     *
     * 왜 방문자 식별자를 만들지 않는가: 필요한 것은 "이 방문자가 누구인가"가 아니라
     * **"이 결제가 어느 링크에서 왔나"**다. 토큰은 부모가 만든 링크의 ID이지
     * 방문자의 신분증이 아니라, 처리방침의 "행태 추적 도구 미사용"을 건드리지 않는다.
     *
     * 🔴 **토큰이 아니라 share id를 저장한다.** 토큰은 그 자체로 책을 여는 비밀이라
     * (평문 저장), 두 번째 테이블에 복제하면 유출면이 두 배가 된다.
     *
     * 실패는 전부 조용한 null이다 — 귀속은 있으면 좋은 정보이지 결제의 조건이 아니다.
     * 여기서 400을 던지면 잘못된 ref 하나가 **결제를 막는다**.
     */
    /**
     * [결제 귀속 2026-10-06] 이 결제를 데려온 **유입 출처**를 원장에 박는다.
     *
     * 왜 여기인가: 출처는 브라우저 `sessionStorage`에 살고(`funnelClient.ts`) 서버는 그걸
     * 모른다. 그래서 종전엔 `payment_confirmed`가 **전부 `direct`** 로 쌓여 「인스타가 결제
     * 몇 건을 데려왔나」가 구조적으로 안 보였다. 결제 성공 화면에서 클라가 쏘는 방식은
     * 더 나빠진다 — 인스타 인앱에서 외부 브라우저로 튕기면 세션이 갈려 출처가 사라지고,
     * **결제는 대개 그 튕긴 뒤에 일어난다.** 결제창을 열기 전인 이 자리가 가장 안전하다.
     *
     * 🔴 `normalizeFunnelSource`를 거친다 — 클라 값을 신뢰하지 않는다(금액과 같은 원칙).
     * 공유 귀속과 달리 DB 조회가 없다: 꼬리표는 그 자체가 값이고 비밀이 아니다.
     */
    // [2026-10-09 정합 감사] 목록 밖 꼬리표(새 광고)도 방문과 같은 이름으로 박는다 — 하루 상한은 DB가 쥔다.
    const funnelSource = await admitFunnelSource(admin, body.source, normalizeFunnelSource(body.source));

    let referredByShare: string | null = null;
    if (isWellFormedToken(body.referredByShare)) {
      const { data: refShare } = await admin
        .from("story_shares")
        .select("id")
        .eq("token", body.referredByShare)
        .is("revoked_at", null)
        .maybeSingle();
      referredByShare = (refShare as { id?: string } | null)?.id ?? null;
    }

    const { data: order, error: insErr } = await admin
      .from("payment_orders")
      .insert({
        story_id: owned.storyId,
        user_id: user.id,
        // 🔴 금액은 **상품 카탈로그**에서 온다(`pricing.ts` — 단품만 판다, ADR-0072).
        //    클라이언트가 보낸 금액은 절대 쓰지 않는다 — 1원 결제로 책을 여는 길이 된다.
        amount: product.amount,
        funnel_source: funnelSource,
        // 🔴 적립 권수를 **원장에 박는다.** 승인 때 클라이언트 말을 다시 듣지 않기 위해서다 —
        //    confirm-payment 는 이 행만 보고 몇 권을 적립할지 정한다.
        product_key: product.key,
        credits_granted: creditsGranted,
        ...(referredByShare ? { referred_by_share: referredByShare } : {}),
      })
      .select("id")
      .single();
    if (insErr || !order) {
      console.error("[create-payment-order] insert failed", insErr);
      return errorResponse("order creation failed", 500);
    }

    return successResponse({
      ok: true,
      orderId: order.id,
      storyId: owned.storyId,
      amount: product.amount,
      productKey: product.key,
    });
  } catch (error) {
    console.error("[create-payment-order] unhandled error", error);
    return errorResponse(
      error instanceof Error ? error.message : "create-payment-order failed",
      500,
    );
  }
});
