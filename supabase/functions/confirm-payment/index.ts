import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { bumpFunnel } from "../_shared/funnelCounter.ts";
import { isInternalRequest } from "../_shared/internalAccounts.ts";
import { normalizeFunnelSource } from "../_shared/clientFunnelStages.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { shouldMockApprove } from "../_shared/paymentGate.ts";
import { resolveOwnedStoryId } from "../_shared/storyOwnership.ts";
import { logCtx } from "../_shared/logCtx.ts";
import {
  assessTossConfirm,
  assessTossApiResult,
  type PaymentLedgerRow,
} from "../_shared/paymentLedger.ts";
import { grantFromLedger } from "../_shared/storyCredits.ts";

/**
 * confirm-payment — 결제 승인의 유일한 서버측 진입점.
 *
 * 흐름:
 *   1. Authorization 헤더의 유저 JWT로 사용자 확인 (verify_jwt=true + 함수 내 getUser 이중 확인)
 *   2-A. (TOSS_SECRET_KEY 있음 = 실검증 모드) 주문 원장(payment_orders) 대조 →
 *        Toss /v1/payments/confirm 실검증 → 원장 confirmed 마킹. 대상 스토리는 **원장이 진실**
 *        (클라 storyId 무시 — 원장은 create-payment-order가 소유권 검증 후 발급했다).
 *        거부 사유·멱등 규칙은 _shared/paymentLedger.ts(순수 로직, node 테스트)가 단일 소유.
 *   2-B. (키 없음 = mock 모드, 현 프로덕션) 소유권만 검증해 paid 마킹 — 기존 동작 그대로.
 *   3. service role로 payment_status='paid' 마킹
 *
 * ⚠️ 정직성: mock 모드는 결제 실검증이 없다. 진짜 강제는 TOSS_SECRET_KEY 주입 시 켜진다.
 *    (테스트 키 test_sk_로도 실검증 경로 전체가 동작한다 — 보안 10단계 선배선 2026-07-30.)
 */
serve(async (req) => {
  /* 운영자 본인 계정 요청은 퍼널 카운터에 올리지 않는다(2026-10-09 편집장 — `_shared/internalAccounts.ts`). */
  const skipFunnel = isInternalRequest(req);
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // ── 1. 유저 확인 (요청자 JWT 컨텍스트) ──
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) {
      return errorResponse("unauthorized", 401);
    }

    let body: { storyId?: string; paymentKey?: string; orderId?: string; amount?: number } = {};
    try {
      body = await req.json();
    } catch {
      // storyId 없이도 동작(in-progress 마킹) — 빈 바디 허용 (mock 모드 한정; 실검증 모드는 아래서 402)
    }
    const { storyId, paymentKey, orderId, amount } = body;

    // [OBS-P0-004] 이 함수의 모든 로그에 어느 책인지를 붙인다. 부모 문의는 "어제 만든 책이
    // 안 열려요"로 오는데, 종전엔 그 한 건의 결제·본문·삽화 로그가 서로 다른 줄에 흩어져 있어
    // 시간대로 훑는 수밖에 없었다. storyId가 그 조사 단위와 정확히 같다.
    const l = logCtx("confirm-payment", storyId);

    const admin = createClient(supabaseUrl, serviceKey);
    const tossSecret = Deno.env.get("TOSS_SECRET_KEY");

    /**
     * 🔴 **null 일 수 있다**(2026-10-06). 책장에서 묶음만 사는 주문에는 대상 책이 없다.
     *    `string` 으로 두면 `.eq("id", null)` 이 되어 **조용히 0행을 업데이트**한다 —
     *    `npm run typecheck` 는 `src/` 만 보므로 이 파일의 타입 오류는 **아무도 안 잡는다.**
     */
    let targetStoryId: string | null;

    // 적립의 재료 — 실검증 경로에서만 채워진다(mock 모드엔 원장이 없다).

    let targetLedger: PaymentLedgerRow | null = null;
    /**
     * 적립 만료의 기준이 될 **승인 시각**. 추론하지 않고 분기마다 명시한다 —
     * `targetLedger.updated_at` 을 그냥 쓰면 **방금 전이시킨 경로에서 갱신 «전»** 값이라
     * 유효기간이 앞당겨진다(toss-webhook 에서 실제로 만난 함정).
     */
    let grantPaidAt = new Date();
    // 원장 pending→confirmed 전이를 *이번 호출*이 수행했는가 — 퍼널 카운트는 전이 1회당 1번만.
    let didConfirmTransition = false;
    /**
     * [결제 귀속 2026-10-06] 원장에 적힌 유입 출처. **여기(바깥)에 선언하는 이유**가 있다 —
     * `ledger`는 실검증 모드 블록 안에만 사는 지역 변수라 아래 퍼널 호출 자리에서 안 보인다.
     * 🔴 그런데 Deno 함수는 `npm run typecheck`(tsconfig.app.json = 프런트) 범위 **밖**이라,
     *    거기서 `ledger`를 참조하면 CI가 초록인 채로 **운영에서만 터진다.** 실제로 초안이
     *    그렇게 쓰였고 스코프를 눈으로 확인해서 잡았다. 블록 밖으로 끌어내 그 경로를 없앤다.
     * mock 모드는 원장을 읽지 않으므로 `null`로 남고 `direct`로 접힌다(= 오늘과 같은 동작).
     */
    let orderFunnelSource: string | null = null;

    if (!shouldMockApprove(tossSecret)) {
      // ── 2-A. 실검증 모드 — 원장 대조 후 Toss confirm ──
      let ledger: PaymentLedgerRow | null = null;
      if (typeof orderId === "string" && orderId.trim() !== "") {
        const { data, error: ledErr } = await admin
          .from("payment_orders")
          .select("id, story_id, user_id, amount, status, payment_key, funnel_source, product_key, credits_granted, updated_at")
          .eq("id", orderId)
          .maybeSingle();
        if (ledErr) {
          l.error("ledger lookup failed", ledErr);
          return errorResponse("order lookup failed", 500);
        }
        ledger = data as PaymentLedgerRow | null;
        // 승인 판정에는 쓰지 않는다(3중 대조 불변) — 승인 뒤 계측에만 쓴다.
        orderFunnelSource = ledger?.funnel_source ?? null;
      }

      const assessment = assessTossConfirm({
        ledger,
        userId: user.id,
        paymentKey,
        orderId,
        amount,
      });
      if (assessment.kind === "reject") {
        l.warn(`rejected: ${assessment.reason}`);
        return errorResponse(assessment.reason, assessment.httpStatus);
      }
      const row = ledger!; // reject가 아니면 non-null (assessTossConfirm 계약)

      if (assessment.kind === "already-confirmed") {
        // 승인 리다이렉트 이중 히트 — 멱등. ⚠️ 조기 리턴 금지(검수 지적 2026-07-30):
        // "원장 confirmed"가 "stories paid 마킹 성공"을 보장하지 않는다 — 직전 호출이
        // 전이 후 stories UPDATE에서 실패했으면 여기가 유일한 복구 경로다.
        // 아래 공통 paid 마킹(멱등)으로 흘려보내 원장↔stories를 수렴시킨다.
        targetStoryId = row.story_id;
        targetLedger = row;
        // 이미 confirmed — `updated_at` 이 **앞선 호출이 찍은 승인 시각**이다.
        grantPaidAt = row.updated_at ? new Date(row.updated_at) : new Date();
      } else {
        // Toss 승인 — 금액·주문은 **원장 값**으로 요청한다(클라 값 아님).
        const basic = btoa(`${tossSecret}:`);
        const res = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
          method: "POST",
          headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/json" },
          body: JSON.stringify({ paymentKey, orderId: row.id, amount: row.amount }),
        });
        if (!res.ok) {
          const errText = await res.text();
          l.error("toss confirm failed", res.status, errText);
          // pending에서만 failed로 — 경쟁 confirm이 이미 승인했다면 덮지 않는다
          await admin
            .from("payment_orders")
            .update({ status: "failed", updated_at: new Date().toISOString() })
            .eq("id", row.id)
            .eq("status", "pending");
          return errorResponse("payment verification failed", 402);
        }
        const verified = (await res.json()) as {
          status?: unknown;
          totalAmount?: unknown;
          orderId?: unknown;
        };
        const apiCheck = assessTossApiResult(verified, row);
        if (!apiCheck.ok) {
          l.error("toss result mismatch:", apiCheck.reason);
          await admin
            .from("payment_orders")
            .update({ status: "failed", updated_at: new Date().toISOString() })
            .eq("id", row.id)
            .eq("status", "pending");
          return errorResponse("payment verification failed", 402);
        }

        // 원장 확정: pending → confirmed. payment_key unique 제약이 "같은 키로 다른 주문 승인"을
        // DB 층에서 최종 거부한다(성공기준 ③의 2차 방어).
        const { data: updRows, error: ledgerUpdErr } = await admin
          .from("payment_orders")
          .update({
            status: "confirmed",
            payment_key: paymentKey,
            updated_at: new Date().toISOString(),
          })
          .eq("id", row.id)
          .eq("status", "pending")
          .select("id");
        if (ledgerUpdErr) {
          l.error("ledger confirm failed", ledgerUpdErr);
          return errorResponse("payment key already used", 402);
        }
        if (!updRows || updRows.length === 0) {
          // 경쟁 confirm이 먼저 전이시킴 — 같은 키면 멱등 진행, 아니면 재시도 유도.
          // ⚠️ 여기서도 조기 성공 리턴 금지(검수 지적과 동일 결함) — 경쟁자의 stories UPDATE가
          // 실패했을 수 있으므로 공통 paid 마킹으로 흘려보내 수렴시킨다.
          const { data: cur } = await admin
            .from("payment_orders")
            .select("status, payment_key, story_id")
            .eq("id", row.id)
            .maybeSingle();
          if (!(cur?.status === "confirmed" && cur.payment_key === paymentKey)) {
            return errorResponse("order state changed — retry", 409);
          }
        } else {
          didConfirmTransition = true;
        }

        targetStoryId = row.story_id;
        // 🔴 **정상 승인 경로에도 반드시 있어야 한다.** 한때 `already-confirmed` 분기에만
        //    있었고, 그 결과 happy path 에서 적립이 **한 번도 실행되지 않았다**(2026-10-06 검수).
        //    「블록이 존재하는가」를 재는 테스트는 이 구멍을 못 봤다 — 도달성은 다른 질문이다.
        targetLedger = row;
        // 방금 전이시켰다 — **지금**이 승인 시각이다(읽어 둔 updated_at 은 갱신 전 값).
        grantPaidAt = new Date();
      }
    } else {
      // ── 2-B. mock 모드 (TOSS_SECRET_KEY 없음, 현 프로덕션) — 소유권만 검증. 기존 동작 그대로. ──
      // 🔴 세션 소실로 storyId가 안 실려 오면 이 폴백이 **paid로 마킹할 책을 정한다.**
      // 옛 코드는 결제 상태를 안 봐서 이미 산 책(paid + in-progress = 배달 중인 정상 상태)이
      // 후보에 섞였다 — 돈은 A에 냈는데 B가 열리는 창이었다. 결제 대상은 정의상 unpaid다.
      const owned = await resolveOwnedStoryId(admin, user.id, storyId, {
        fallbackPaymentStatus: "unpaid",
      });
      if (!owned.ok) {
        return errorResponse(owned.error, owned.httpStatus);
      }
      targetStoryId = owned.storyId;
    }

    // ── 3. paid 마킹 (service role) ──
    //
    // 🔴 이 UPDATE는 **단방향이 의도다**(편집장 확정 2026-08-05, 결정 D3).
    // 환불해도 열람 권한을 회수하지 않는다 — 돈만 돌려주고 책은 남긴다. 회수는 아이에게서
    // 책을 뺏는 그림이라, 9,900원짜리 한 권에서 그 브랜드 손상이 남용 손실보다 크다.
    // 남용 상한은 "재량 환불 계정당 1회"가 CS 기준에서 건다(docs/REFUND-OPS.md §3).
    // ⚠️ 되돌리는 경로가 없는 것을 **버그로 보고 고치지 말 것** — 뒤집으려면 문서부터 고친다.
    // 🔴 열 책이 없는 주문(책장에서 묶음만 구매)은 이 단계를 건너뛴다.
    //    건너뛰지 않으면 `.eq("id", null)` 로 0행을 고치고 **성공으로 보고**한다.
    if (targetStoryId) {
      const { error: updErr } = await admin
        .from("stories")
        .update({ payment_status: "paid", last_saved_at: new Date().toISOString() })
        .eq("id", targetStoryId);
      if (updErr) {
        l.error("mark paid failed", updErr);
        return errorResponse("mark paid failed", 500);
      }
    }

    /**
     * ── 4. 이용권 적립 (묶음 전용) ───────────────────────────────────────────
     *
     * 🔴 **권수는 원장이 정한다.** 요청 본문이 아니라 `payment_orders.product_key` 를 읽는다 —
     *    클라이언트가 `bundle5` 를 보내고 9,900원을 내는 길을 원천에서 막는다.
     *
     * 🔴 **중복 적립은 DB 가 막는다.** `story_credit_lots_order_uniq`(order_id unique)가
     *    승인 재시도·웹훅 중복·경쟁 confirm 을 전부 한 행으로 수렴시킨다.
     *    그래서 `didConfirmTransition` 과 무관하게 **항상 시도**한다 — 전이를 수행한 호출에서만
     *    적립하면, 경쟁자가 전이시키고 그쪽 적립이 실패했을 때 **아무도 다시 안 준다.**
     *
     * 🔴 **순서가 paid 마킹 뒤인 것은 의도다.** 적립이 실패해도 **책은 이미 열려 있다** —
     *    고객이 지금 당장 필요한 건 그것이다. 못 받은 권수는 원장(`credits_granted`)에
     *    그대로 남아 있어 **나중에 정산 가능한 결손**이지 소실이 아니다.
     *    반대로 적립을 먼저 하고 실패해 500 을 내면, 돈은 나갔는데 책도 안 열린다.
     */
    const lot = grantFromLedger(targetLedger, grantPaidAt);
    if (lot) {
      const { error: lotErr } = await admin.from("story_credit_lots").insert(lot);
      // 23505 = unique 위반 = 이미 적립됨. 그건 성공이지 오류가 아니다.
      if (lotErr && (lotErr as { code?: string }).code !== "23505") {
        l.error("credit grant failed — 결손이 남았다. order_id로 정산할 것", {
          orderId: lot.order_id,
          productKey: lot.product_key,
          error: lotErr,
        });
      }
    }

    // 익명 퍼널 카운터(F4) — 결제 확정. PII 없음(단계명만, storyId 미전달).
    // 실검증 모드에선 원장 전이를 수행한 호출만 카운트 — 멱등 재확인(리다이렉트 새로고침·
    // stories 수렴 재시도)이 전환 지표를 부풀리지 않게 한다. mock 모드는 기존 동작 유지.
    const mockMode = shouldMockApprove(tossSecret);
    /**
     * [2026-10-20 · ADR-0070] **리포트 주문은 책 퍼널로 세지 않는다.** `payment_confirmed`(관리자 여정 25)와
     * `second_book_paid`(ADR-0068 T3 판정 숫자)는 **책**의 숫자다 — 무료 한 권을 받았던 부모가 9,900원 리포트를 사면
     * 「두 번째 책을 샀다」로 세어지는 거짓이 난다(검수 [심각]). 리포트는 `creport_paid`(승인 착지)와 원장
     * `product_key='report'`(DASHBOARD ⑤-2)로 따로 센다. 판정은 **원장**이 한다 — 요청 본문이 아니다.
     */
    const isReportOrder = targetLedger?.product_key === "report";
    if ((mockMode || didConfirmTransition) && !isReportOrder) {
      /**
       * [결제 귀속 2026-10-06] 출처를 함께 싣는다 — 이게 없으면 관리자 「유입경로」 표의
       * 결제 열이 **전부 `direct`** 다(`funnelCounter.ts`가 `p_source`를 그렇게 접는다).
       * 값의 출처는 **원장**이다(주문 발급 때 서버가 박았다) — 클라가 지금 보내는 값이
       * 아니다. 그래야 결제 왕복에서 세션이 갈려도 귀속이 살아남는다.
       *
       * 🔴 PII 0 계약 그대로다: `normalizeFunnelSource`가 닫힌 허용 목록으로 접으므로
       *    실리는 것은 채널 라벨뿐이고 개인을 가리킬 수 없다. mock 모드엔 원장이 없어
       *    `undefined` → `direct`로 접힌다 = **오늘과 같은 동작**(무회귀).
       */
      const paidSource = normalizeFunnelSource(orderFunnelSource, { stored: true });
      skipFunnel || bumpFunnel("payment_confirmed", { source: paidSource });

      /**
       * 🔴 **10/23 판정의 숫자** — 「공짜로 한 권 끝까지 겪은 부모가 **다시 사는가**」.
       * (ADR-0068 · T3 측정 여섯 칸 중 마지막 칸)
       *
       * ## 왜 **여기**인가 — 클라에서는 셀 수 없다
       * 처음엔 결제 시트(`CheckoutSheet`)에서 셌는데, 그 자리는 **mock 결제에서만 닿는다**.
       * 실결제는 토스로 **리다이렉트**되고 승인은 이 함수가 한다 — 즉 그 계측은
       * **실결제에서 한 번도 안 쏘였다**(검수 발견). 판정 숫자가 영원히 0일 뻔했다.
       * `free_book_claimed` 와 같은 원칙이다: **돈·권한이 확정되는 쪽이 서버면 서버가 센다.**
       *
       * ## 왜 `free_book_grants` 인가 — 「무료를 겪었다」의 정확한 정의
       * 클라의 `eligible:false` 는 **너무 넓다** — 처음부터 돈 내고 산 부모도 거기 들어간다.
       * 이 행이 있다 = **그 계정이 무료 한 권을 실제로 받았다.** 그게 ADR 이 묻는 사람이다.
       *
       * ⚠️ 실패해도 결제를 막지 않는다 — 계측은 돈보다 아래다(`bumpFunnel` 은 fire-and-forget).
       */
      if (!skipFunnel) {
        /* 🔴 **throw 할 수 없는 모양으로 감싼다**(검수 지적). 이 조회는 paid 마킹·적립이 끝난
           **뒤 응답 직전**이라, 여기서 예외가 나면 바깥 catch 가 500 을 돌려준다 —
           **돈은 나갔고 책은 열렸는데 클라는 실패로 보는** 최악의 조합이다. 주석이
           「실패해도 결제를 막지 않는다」고 말했는데 코드가 그 말을 안 지키고 있었다.
           `toss-webhook` 의 `internalRow` 와 같은 꼴로 맞춘다. */
        const grant = await admin.from("free_book_grants").select("user_id").eq("user_id", user.id).maybeSingle()
          .then((r) => r.data, () => null);
        if (grant) bumpFunnel("second_book_paid", { source: paidSource });
      }
    }
    /* [ADR-0070] 상품 키를 돌려준다 — 승인 착지(`PaymentSuccess`)가 「어디로 돌아갈지」를 세션 표식이 아니라
       **원장 값**으로 가른다(인앱 브라우저 → 다른 브라우저 복귀처럼 세션이 갈려도 리포트 구매자가 책 화면에 안 떨어진다). */
    return successResponse({ ok: true, storyId: targetStoryId, mock: mockMode, productKey: targetLedger?.product_key ?? null });
  } catch (error) {
    /* 🔴 `l`은 try 안(storyId를 읽은 뒤)에서 만들어져 여기서 안 보인다 — 종전엔 이 줄이 ReferenceError를 던져
       500 응답 대신 런타임이 죽었고, 원래 오류는 로그에 안 남았다(deno check TS2304). 여기선 새로 만든다. */
    logCtx("confirm-payment").error("unhandled error", error);
    return errorResponse(error instanceof Error ? error.message : "confirm-payment failed", 500);
  }
});
