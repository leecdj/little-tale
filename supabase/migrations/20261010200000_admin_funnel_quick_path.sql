-- [2026-10-10 마케팅 지시서 «결제까지 흐름 개선» 1-1 · 1-4 · 1-5] 1분 길(부모가 만든 책)을 계기판이 읽게 한다.
--
-- ① admin_funnel_stages — 1분 길 단계 일곱(서버는 이미 받고 있었는데 IN 목록에 없어 화면에 영영 0이었다)과
--    새 단계 `demo_then_start`(샘플을 세 장 넘게 읽은 세션이 시작을 눌렀다)를 돌려준다. 순서는 화면(funnelChain.ts)이 정한다.
-- ② admin_source_funnel — 광고별 표에 1분 길 칸을 더한다. `paywall` = 두 길의 결제창을 **합친** 값
--    (챗 결제벽 + 1분 결제창: 로그인 전 `quick_lock_shown` + 로그인 뒤 `paywall_shown`. 클라가 한 세션에 하나만 보낸다 —
--    `funnelClient.ts` QUICK_PAYWALL_DEDUP). 반환 모양이 바뀌어 DROP 후 다시 만든다.
-- ③ internal_accounts — 2026-10-10 QA 계정(claude-qa-quickpay@littletale.co.kr)을 운영자로(결제 대기 주문 1건이 KPI에 섞였다).

-- ── ① ──────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.admin_funnel_stages(
  p_days INT DEFAULT 7, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL, p_market TEXT DEFAULT NULL
)
RETURNS TABLE(stage TEXT, total BIGINT, rank INT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r RECORD;
BEGIN
  PERFORM public.assert_admin();
  SELECT * INTO r FROM public.admin_range(p_days, p_from, p_to);
  RETURN QUERY
  SELECT fe.stage, SUM(fe.count)::BIGINT,
    CASE fe.stage
      WHEN 'landing_view'               THEN 1
      WHEN 'landing_engaged'            THEN 2
      WHEN 'demo_opened'                THEN 3
      WHEN 'demo_read'                  THEN 4
      WHEN 'landing_cta_clicked'        THEN 5
      WHEN 'creation_form_started'      THEN 6
      WHEN 'name_entered'               THEN 7
      WHEN 'story_start_clicked'        THEN 8
      WHEN 'demo_then_start'            THEN 9
      WHEN 'quick_mode_chosen'          THEN 10
      WHEN 'together_mode_chosen'       THEN 11
      WHEN 'quick_book_ready'           THEN 12
      WHEN 'chat_gate_blocked'          THEN 13
      WHEN 'chat_gate_returned'         THEN 14
      WHEN 'chat_paywall_shown'         THEN 15
      WHEN 'chat_paywall_login_started' THEN 16
      WHEN 'chat_paywall_login_done'    THEN 17
      WHEN 'quick_lock_shown'           THEN 18
      WHEN 'paywall_shown'              THEN 19
      WHEN 'quick_lock_login'           THEN 20
      WHEN 'checkout_opened'            THEN 21
      WHEN 'checkout_gate_passed'       THEN 22
      WHEN 'account_created'            THEN 23
      WHEN 'payment_started'            THEN 24
      WHEN 'payment_confirmed'          THEN 25
      WHEN 'preview_reached'            THEN 26
      ELSE 99
    END
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
    AND (p_market IS NULL OR fe.market = p_market)
    -- 🔴 세션 척도 단계만(20260804100000 주석) — 전부 클라 세션 1회 가드이거나 결제 원장 1건 = 1회다.
    AND fe.stage IN (
      'landing_view', 'landing_engaged', 'demo_opened', 'demo_read', 'landing_cta_clicked',
      'creation_form_started', 'name_entered', 'story_start_clicked', 'demo_then_start',
      'quick_mode_chosen', 'together_mode_chosen', 'quick_book_ready',
      'chat_gate_blocked', 'chat_gate_returned',
      'chat_paywall_shown', 'chat_paywall_login_started', 'chat_paywall_login_done',
      'quick_lock_shown', 'paywall_shown', 'quick_lock_login', 'checkout_opened', 'checkout_gate_passed',
      'account_created', 'payment_started', 'payment_confirmed', 'preview_reached'
    )
  GROUP BY fe.stage
  ORDER BY 3, 1;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) TO authenticated;


-- ── ② ──────────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.admin_source_funnel(INT, DATE, DATE, TEXT);
CREATE FUNCTION public.admin_source_funnel(
  p_days INT DEFAULT 7, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL, p_market TEXT DEFAULT NULL
)
RETURNS TABLE(
  source TEXT, visits BIGINT, engaged BIGINT, demo BIGINT, cta BIGINT, form BIGINT, start BIGINT,
  paywall BIGINT, pay_started BIGINT, paid BIGINT, revenue BIGINT, first_seen DATE,
  quick_chosen BIGINT, together_chosen BIGINT, quick_ready BIGINT, quick_paywall BIGINT, chat_paywall BIGINT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r RECORD;
BEGIN
  PERFORM public.assert_admin();
  SELECT * INTO r FROM public.admin_range(p_days, p_from, p_to);
  RETURN QUERY
  WITH f AS (
    SELECT fe.source AS src,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'landing_view'), 0)::BIGINT          AS visits,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'landing_engaged'), 0)::BIGINT       AS engaged,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'demo_opened'), 0)::BIGINT           AS demo,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'landing_cta_clicked'), 0)::BIGINT   AS cta,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'creation_form_started'), 0)::BIGINT AS form,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'story_start_clicked'), 0)::BIGINT   AS start,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'chat_paywall_shown'), 0)::BIGINT    AS chat_paywall,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage IN ('quick_lock_shown', 'paywall_shown')), 0)::BIGINT AS quick_paywall,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'quick_mode_chosen'), 0)::BIGINT     AS quick_chosen,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'together_mode_chosen'), 0)::BIGINT  AS together_chosen,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'quick_book_ready'), 0)::BIGINT      AS quick_ready,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'payment_started'), 0)::BIGINT       AS pay_started,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'payment_confirmed'), 0)::BIGINT     AS paid
    FROM public.funnel_events fe
    WHERE fe.day BETWEEN r.d_from AND r.d_to
      AND (p_market IS NULL OR fe.market = p_market)
    GROUP BY fe.source
  ),
  m AS (
    SELECT COALESCE(po.funnel_source, 'direct') AS src,
      COALESCE(SUM(COALESCE(po.amount_krw, po.amount)), 0)::BIGINT AS revenue
    FROM public.payment_orders po
    WHERE po.status = 'confirmed'
      AND po.created_at >= r.d_from AND po.created_at < r.d_to + 1
      AND NOT public.is_internal_user(po.user_id)
    GROUP BY 1
  )
  SELECT COALESCE(f.src, m.src),
    COALESCE(f.visits, 0), COALESCE(f.engaged, 0), COALESCE(f.demo, 0), COALESCE(f.cta, 0),
    COALESCE(f.form, 0), COALESCE(f.start, 0),
    COALESCE(f.chat_paywall, 0) + COALESCE(f.quick_paywall, 0),
    COALESCE(f.pay_started, 0), COALESCE(f.paid, 0), COALESCE(m.revenue, 0), t.first_seen,
    COALESCE(f.quick_chosen, 0), COALESCE(f.together_chosen, 0), COALESCE(f.quick_ready, 0),
    COALESCE(f.quick_paywall, 0), COALESCE(f.chat_paywall, 0)
  FROM f
  FULL OUTER JOIN m ON m.src = f.src
  LEFT JOIN public.funnel_source_tags t ON t.tag = COALESCE(f.src, m.src)
  WHERE COALESCE(f.visits, 0) + COALESCE(f.start, 0) + COALESCE(f.paid, 0) + COALESCE(m.revenue, 0) > 0
  ORDER BY 2 DESC, 1;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_source_funnel(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_source_funnel(INT, DATE, DATE, TEXT) TO authenticated;


-- ── ③ ──────────────────────────────────────────────────────────────────────
INSERT INTO public.internal_accounts (user_id, email, note)
SELECT u.id, lower(u.email), 'QA 테스트 계정 — 1분 책 결제 복귀 재현용 (2026-10-10)'
FROM auth.users u
WHERE u.id = '368e7b6c-3afb-4967-a523-2eb87da6d916'
ON CONFLICT (user_id) DO NOTHING;
