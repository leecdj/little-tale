import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { bumpFunnel } from "../_shared/funnelCounter.ts";
import { normalizeFunnelSource } from "../_shared/clientFunnelStages.ts";
import { assessTossApiResult, type PaymentLedgerRow } from "../_shared/paymentLedger.ts";
import { grantFromLedger } from "../_shared/storyCredits.ts";

/**
 * 🔴 **레이트리밋을 두지 않는다 — 2026-08-14에 넣었다가 되돌렸다.**
 *
 * 넣은 이유는 아웃바운드 낭비였다: 누가 이 공개 엔드포인트를 두들기면 그때마다 우리가
 * Toss API를 대신 호출한다. 그런데 **막으려던 손해보다 만든 위험이 컸다.**
 *
 * ## 왜 되돌렸나 (reviewer 지적, 코드로 확인)
 * IP 축이 스푸핑 가능하다. `clientIp` → `clientIpFromXff`는 XFF **첫 홉**을 그대로 쓰고
 * (`_shared/tts/rateLimit.ts`), 그 함수 주석이 스스로 **"공격자가 XFF를 직접 보내면 위조 가능"**
 * 이라고 적어 뒀다. 이 엔드포인트는 무인증 공개 URL이라 누구나 헤더를 실을 수 있다.
 *
 * → 공격자가 **Toss의 발신 IP를 스푸핑**하면 진짜 웹훅과 **같은 버킷**을 쓰게 되고,
 *   아무 문자열 `paymentKey`로 연타해 버킷을 채우면 **Toss의 진짜 재시도가 429로 막힌다.**
 *   즉 "돈은 나갔는데 책이 안 열림"의 **유일한 복구 채널을 공격자가 침묵시킬 수 있다.**
 *   레이트리밋이 없던 시절엔 공유 버킷 자체가 없어 이 공격이 성립하지 않았다 —
 *   **내가 없던 공격면을 만든 것이다.**
 *
 * 전역 축으로 막을 수도 없다. `_shared/rateLimit.ts`가 "적대적 방어선은 global 축"이라
 * 적어 뒀는데, global은 **공유 자원**이라 공격자가 채우면 Toss도 함께 막힌다 — 축을 바꿔도
 * 같은 형태의 침묵이 남는다.
 *
 * ## 그래서 지금 계약
 * 낭비(아웃바운드 왕복 1회)와 가용성(복구 채널) 중 **가용성을 산다.** 낭비는 Toss API
 * 조회 비용이 없어 실질 손해가 Edge 실행 시간뿐이고, 반대편은 결제 사고 복구다.
 *
 * ## 다시 넣으려면 — 축이 위조 불가여야 한다
 * 🚫 IP·global 축으로 재시도 금지(위 이유로 둘 다 같은 결말).
 * 조건 = **Toss 웹훅 서명/검증 헤더**를 축으로 쓸 수 있는지 확인(공식 문서·담당자 회신).
 * 서명이 있으면 "검증 통과한 것만 통과"가 되어 스푸핑 자체가 성립하지 않는다.
 * 그 전까지는 무제한이 **의도된 상태**다.
 */

/**
 * toss-webhook — confirm 실패 복구 경로 (보안 10단계 성공기준 ④).
 *
 * 시나리오: 결제는 Toss에서 승인됐는데(과금 발생) 유저 브라우저가 confirm-payment에
 * 도달하지 못함(성공 리다이렉트 중 이탈·네트워크 단절). 이때 Toss가 이 웹훅으로
 * 상태 변경을 알려주면 원장을 대조해 paid를 복구한다 — 돈 냈는데 책이 잠기는 사고 방지.
 *
 * 보안 원칙: **웹훅 바디를 신뢰하지 않는다.** paymentKey만 취해 Toss API로 재조회하고
 * (GET /v1/payments/{paymentKey}, secret 인증), 응답을 원장과 대조해서만 승인한다.
 * verify_jwt=false(외부 서버 호출)지만 secret 재조회가 위조 이벤트를 무력화한다 —
 * 공격자가 아무 바디를 보내도 Toss가 "실결제 DONE"이라고 답하는 paymentKey 없이는 무효.
 *
 * 응답 규약: 처리 완료/무시 = 200 (Toss는 200 외 응답을 재시도한다), 서버 오류 = 500(재시도 유도).
 * 취소·환불 이벤트는 여기서 다루지 않는다(승인 복구 전용 — 환불 플로우는 Toss 오픈 후속).
 *
 * ⚠️ 운영 배선: Toss 개발자센터 > 웹훅에 이 함수 URL을 등록해야 실제로 호출된다.
 */
/**
 * 이용권 적립 — confirm-payment 와 **같은 판정 함수**를 쓴다.
 *
 * 🔴 두 경로가 각자 판정하면 한쪽이 조용히 약해진다. 재료는 `grantFromLedger` 하나가 만든다.
 * 🔴 실패해도 **던지지 않는다.** 웹훅이 500 을 내면 토스가 재시도하는데, 이미 끝난 결제를
 *    계속 두드리게 된다. 못 받은 권수는 원장(`product_key`·`credits_granted`)에 남아
 *    정산 가능한 결손이다 — confirm-payment 와 같은 입장.
 * 🔴 만료 기준 시각을 **호출부가 명시한다.** 여기서 추론하면 틀린다:
 *    · 이미 confirmed 인 주문 → `updated_at` 이 **승인 시각**이다(confirm-payment 가 찍었다)
 *    · 이 웹훅이 방금 전이시킨 주문 → 우리가 읽은 `updated_at` 은 **갱신 전**(주문 생성) 값이라
 *      그걸 쓰면 유효기간이 앞당겨진다. 그 경우엔 지금이 승인 시각이다.
 *    한 함수 안에서 둘을 구분할 수 없으므로 인자로 받는다.
 */
async function grantCredits(
  // supabase-js 쿼리빌더의 구조적 서브셋 — `storyOwnership.ts` 의 `DbClient` 와 같은 관례다.
  // 구체 타입을 쓰면 제네릭이 안 맞고(실제로 TS2345 3건), URL import 를 끌어오면 _shared 의
  // node --test 체인이 깨진다.
  // deno-lint-ignore no-explicit-any
  admin: { from: (table: string) => any },
  ledger: PaymentLedgerRow,
  paidAt: Date,
): Promise<void> {
  const lot = grantFromLedger(ledger, paidAt);
  if (!lot) return;
  const { error } = await admin.from("story_credit_lots").insert(lot);
  if (error && (error as { code?: string }).code !== "23505") {
    console.error("[toss-webhook] credit grant failed — order_id로 정산할 것", {
      orderId: lot.order_id,
      error,
    });
  }
}

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("method not allowed", { status: 405 });
  }

  try {
    const tossSecret = Deno.env.get("TOSS_SECRET_KEY");
    if (!tossSecret || tossSecret.trim() === "") {
      // 키 미주입 = 실검증 모드 아님 — 웹훅은 배선 전 (mock 모드에선 도달할 일도 없다)
      return new Response(JSON.stringify({ ok: false, error: "not wired" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      });
    }

    /**
     * ⚠️ **여기서 400을 쓰지 마라** (2026-08-14 수정 — 예전엔 400이었다).
     *
     * 위 §응답 규약대로 **Toss는 200이 아닌 응답을 재시도한다.** 그런데 이 함수가 읽는 것은
     * `data.paymentKey` 하나뿐이라, paymentKey를 안 싣는 이벤트를 하나라도 구독하면
     * (`DEPOSIT_CALLBACK` = 가상계좌 입금 알림이 대표적) 매번 400이 나가고 **Toss가 무한히
     * 재시도**한다. 잘못된 바디는 재시도해도 영원히 잘못된 바디다 — 재시도를 유도할 이유가 없다.
     *
     * 아래 "Toss가 모르는 paymentKey" 경로가 이미 같은 이유로 200을 쓴다 — 규약을 맞춘다.
     * 🚫 200 대신 4xx로 되돌리지 말 것. 되돌리려면 구독 이벤트 화이트리스트가 선행돼야 한다.
     */
    let body: { data?: { paymentKey?: unknown }; paymentKey?: unknown } = {};
    try {
      body = await req.json();
    } catch {
      /**
       * ⚠️ 여기만 **500**이다 — 아래 "paymentKey 없음"(200)과 근본이 다르다.
       *
       * 바디를 못 읽은 것은 **우리 쪽 일시 오류일 수 있다**(스트림 절단·타임아웃).
       * 그 경우 200으로 종결하면 **정상 결제 이벤트를 영구히 잃는다** — 이 함수가 막으려는
       * 바로 그 사고("돈은 나갔는데 책이 안 열림")를 우리가 만드는 셈이다.
       * 5xx는 §응답 규약대로 Toss가 재시도하므로, 진짜 깨진 바디면 다음에도 깨져서
       * 몇 번 더 500을 뱉고 Toss가 포기한다 — 손해는 재시도 몇 번뿐이다.
       *
       * 반대로 아래 "paymentKey 없음"은 **스키마 밖 이벤트**(취소·입금콜백 등)라
       * 재시도해도 영원히 같다. 그쪽은 200으로 조용히 끝낸다.
       * (reviewer 지적 2026-08-14 — 두 상황을 한 응답으로 접었던 것을 분리했다.)
       */
      console.warn("[toss-webhook] body read failed — 500으로 재시도 유도");
      return new Response(JSON.stringify({ ok: false, error: "body read failed" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
    const rawKey = body?.data?.paymentKey ?? body?.paymentKey;
    if (typeof rawKey !== "string" || rawKey.trim() === "") {
      // 우리가 다루지 않는 이벤트 타입(취소·입금콜백 등)이 대부분 여기로 온다.
      console.warn("[toss-webhook] no paymentKey — ignored");
      return jsonOk({ ignored: true, reason: "missing paymentKey" });
    }

    // 재조회 — 이벤트 바디가 아니라 Toss API 응답이 진실
    const basic = btoa(`${tossSecret}:`);
    const res = await fetch(
      `https://api.tosspayments.com/v1/payments/${encodeURIComponent(rawKey)}`,
      { headers: { Authorization: `Basic ${basic}` } },
    );
    if (!res.ok) {
      // Toss가 모르는 paymentKey = 위조/무관 이벤트 — 재시도 가치 없음, 200으로 종결
      console.warn("[toss-webhook] payment lookup failed", res.status);
      return jsonOk({ ignored: true });
    }
    const verified = (await res.json()) as {
      status?: unknown;
      totalAmount?: unknown;
      orderId?: unknown;
    };
    if (typeof verified.orderId !== "string" || verified.orderId === "") {
      return jsonOk({ ignored: true });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, serviceKey);

    const { data, error: ledErr } = await admin
      .from("payment_orders")
      .select("id, story_id, user_id, amount, status, payment_key, funnel_source, product_key, credits_granted, updated_at")
      .eq("id", verified.orderId)
      .maybeSingle();
    if (ledErr) {
      console.error("[toss-webhook] ledger lookup failed", ledErr);
      return new Response(JSON.stringify({ ok: false }), { status: 500 });
    }
    const ledger = data as PaymentLedgerRow | null;
    if (!ledger) {
      // 우리 원장에 없는 주문(타 환경 테스트 등) — 무시
      return jsonOk({ ignored: true });
    }
    if (ledger.status === "confirmed") {
      // confirm-payment가 이미 전이시킴 — 단 "원장 confirmed ≠ stories paid 성공"
      // (검수 지적 2026-07-30): 전이 직후 stories UPDATE가 실패했을 수 있다.
      // 이 웹훅이 그 케이스의 최후 안전망이므로 paid 마킹(멱등)을 반드시 수행하고 종결한다.
      // 🔴 열 책이 없는 주문(책장에서 묶음만 구매)은 건너뛴다 — `.eq("id", null)` 은
      //    **0행을 고치고 성공으로 보고**한다(2026-10-06 `story_id` NOT NULL 완화).
      if (ledger.story_id) {
        const { error: convergeErr } = await admin
          .from("stories")
          .update({ payment_status: "paid", last_saved_at: new Date().toISOString() })
          .eq("id", ledger.story_id);
        if (convergeErr) {
          console.error("[toss-webhook] paid converge failed", convergeErr);
          return new Response(JSON.stringify({ ok: false }), { status: 500 }); // Toss 재시도 유도
        }
      }
      // 🔴 적립도 여기서 한다. confirm-payment 가 전이는 시켰는데 적립에서 실패했을 수 있고,
      //    이 웹훅이 그 경우의 **유일한 복구 경로**다(paid 마킹을 여기서 수렴시키는 것과 같은 이유).
      // 이미 confirmed — `updated_at` 이 confirm-payment 가 찍은 **승인 시각**이다.
      await grantCredits(
        admin,
        ledger,
        ledger.updated_at ? new Date(ledger.updated_at) : new Date(),
      );
      return jsonOk({ ok: true, already: true });
    }

    const apiCheck = assessTossApiResult(verified, ledger);
    if (!apiCheck.ok) {
      // DONE 아님(취소·대기 등) 또는 금액 불일치 — 승인 복구 대상 아님
      console.warn("[toss-webhook] not confirmable:", apiCheck.reason);
      return jsonOk({ ignored: true });
    }

    /**
     * pending·failed → confirmed.
     *
     * 🔴 [2026-10-04] `failed`를 전이 대상에 **넣었다.** 종전엔 `.eq("status","pending")`이라
     *    **`failed`로 떨어진 주문을 이 웹훅이 영원히 못 살렸다** — 조용히 `already:true`로
     *    종결하고 끝났다. 그런데 이 함수의 존재 이유가 바로 「confirm이 실패해 돈은 나갔는데
     *    책이 안 열린」 주문을 되살리는 것이다. 즉 **유일한 복구 경로가 정작 그 케이스를
     *    제외하고 있었다.**
     *
     *    실제로 그 일이 났다(2026-10-03 01:13 KST, 9,900원): 토스는 결제를 승인했고
     *    `confirm-payment`가 실패해 주문이 `failed`로 굳었다. 웹훅이 와도 복구되지 않았다.
     *
     * ⚠️ 보안은 약해지지 않는다. `failed`는 «결제가 무효»가 아니라 «우리 confirm이 실패»라는
     *    뜻일 뿐이고, 이 지점에 오기까지 바로 위 `assessTossApiResult`가 토스에서 직접 조회한
     *    결제로 **status DONE · 금액 일치 · orderId 일치** 3중 대조를 이미 통과했다.
     *    되살리는 것은 «토스가 DONE이라고 말하는 결제»뿐이다.
     *
     * ⚠️ `confirmed`는 넣지 않는다 — 위에서 이미 멱등 수렴으로 처리하고 종결한다.
     *    여기 넣으면 payment_key를 덮어써 unique 제약과 싸운다.
     */
    const { data: updRows, error: updErr } = await admin
      .from("payment_orders")
      .update({ status: "confirmed", payment_key: rawKey, updated_at: new Date().toISOString() })
      .eq("id", ledger.id)
      .in("status", ["pending", "failed"])
      .select("id");
    if (updErr) {
      console.error("[toss-webhook] ledger confirm failed", updErr);
      return new Response(JSON.stringify({ ok: false }), { status: 500 });
    }
    if (!updRows || updRows.length === 0) {
      return jsonOk({ ok: true, already: true });
    }

    // 🔴 위와 같은 이유로 null 가드. 열 책이 없는 주문이 있다.
    if (ledger.story_id) {
      const { error: paidErr } = await admin
        .from("stories")
        .update({ payment_status: "paid", last_saved_at: new Date().toISOString() })
        .eq("id", ledger.story_id);
      if (paidErr) {
        console.error("[toss-webhook] mark paid failed", paidErr);
        return new Response(JSON.stringify({ ok: false }), { status: 500 });
      }
    }
    // 이 웹훅이 방금 전이시켰다 — **지금**이 승인 시각이다(읽어 둔 updated_at 은 갱신 전 값).
    await grantCredits(admin, ledger, new Date());

    /**
     * 전이가 성공한 쪽에서만 카운트 — confirm-payment 경로와 이중 카운트 없음.
     * [결제 귀속 2026-10-06] 출처를 함께 싣는다. **이 경로를 빼먹으면 조용히 새어나간다** —
     * 웹훅은 결제창 복귀가 끊긴 결제를 건져 오는 자리라, 여기서만 확정되는 결제가 전부
     * `direct`로 쌓인다. 값은 원장이 소유하고(`funnel_source`), 닫힌 허용 목록으로 접는다.
     */
    const paidSource = normalizeFunnelSource(ledger.funnel_source, { stored: true });
    /* [2026-10-09 편집장 «내 계정은 대시보드에서 항상 제외»] 웹훅엔 사용자 JWT가 없어 원장의 user_id로 운영자인지 본다
       (`internal_accounts` — 마이그레이션 20261009120000). 조회가 실패하면 종전처럼 센다(계측이 결제를 막지 않는다). */
    const internalRow = ledger.user_id
      ? (await admin.from("internal_accounts").select("user_id").eq("user_id", ledger.user_id).maybeSingle()
          .then((r) => r.data, () => null))
      : null;
    /* [2026-10-20 · ADR-0070] 리포트 주문은 책 퍼널(`payment_confirmed`·`second_book_paid`)로 세지 않는다 —
       `confirm-payment` 와 같은 판정(원장 `product_key`). 리포트는 `creport_paid`·원장으로 따로 센다. */
    const isReportOrder = ledger.product_key === "report";
    const skipFunnel = !!internalRow || isReportOrder;
    skipFunnel || bumpFunnel("payment_confirmed", { source: paidSource });

    /**
     * 🔴 **판정 숫자(`second_book_paid`)는 여기서도 세야 한다** — ADR-0068 · T3.
     *
     * `confirm-payment` 에만 넣었더니 **웹훅이 이긴 결제에서 조용히 샜다**(검수 발견).
     * 원장 전이는 **둘 중 하나만** 하므로 이중 계수는 없고, 대신 **빠지면 그 결제가
     * 영영 안 세어진다** — 위 268행 주석이 「이 경로를 빼먹으면 조용히 새어나간다」고
     * 적어 둔 바로 그 함정이다. 웹훅이 이기는 경우는 **결제창 복귀가 끊긴 결제**라 드물지만,
     * 낯선 부모 10명 규모에서는 **한 건이 분자의 전부**일 수 있다.
     *
     * 「무료를 겪었다」의 정의는 `confirm-payment` 와 같다 — `free_book_grants` 행 유무.
     * 조회 실패는 `null` 로 접는다(계측이 결제를 막지 않는다 — 위 `internalRow` 와 같은 꼴).
     */
    if (!skipFunnel && ledger.user_id) {
      const grant = await admin.from("free_book_grants").select("user_id").eq("user_id", ledger.user_id).maybeSingle()
        .then((r) => r.data, () => null);
      if (grant) bumpFunnel("second_book_paid", { source: paidSource });
    }
    console.log(`[toss-webhook] recovered payment for order ${ledger.id}`);
    return jsonOk({ ok: true });
  } catch (error) {
    console.error("[toss-webhook] unhandled error", error);
    return new Response(JSON.stringify({ ok: false }), { status: 500 });
  }
});

function jsonOk(payload: Record<string, unknown>): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
