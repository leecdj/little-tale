-- [2026-10-13] 새 랜딩(L10)의 «1분·15분 두 방법» 칸(landing_seen_ways)도 돌려준다 — 관리자 «⓪ 랜딩을 어디까지 읽나».
-- 20261012200000 위에 덮는다(CREATE OR REPLACE). 다른 단계는 그대로.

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
      WHEN 'landing_seen_samples'       THEN 3
      WHEN 'landing_seen_problem'       THEN 3
      WHEN 'landing_seen_how'           THEN 3
      WHEN 'landing_seen_price'         THEN 3
      WHEN 'landing_seen_ways'          THEN 3
      WHEN 'demo_opened'                THEN 3
      WHEN 'demo_read'                  THEN 4
      WHEN 'landing_cta_clicked'        THEN 5
      WHEN 'landing_cta_quick'          THEN 5
      WHEN 'landing_cta_together'       THEN 5
      WHEN 'creation_form_started'      THEN 6
      WHEN 'quest_place_picked'         THEN 6
      WHEN 'name_entered'               THEN 7
      WHEN 'quest_hero_done'            THEN 7
      WHEN 'story_start_clicked'        THEN 8
      WHEN 'demo_then_start'            THEN 9
      WHEN 'quick_mode_chosen'          THEN 10
      WHEN 'together_mode_chosen'       THEN 11
      WHEN 'quest_mode_switched'        THEN 11
      WHEN 'quest_pick_qq'              THEN 11
      WHEN 'quest_pick_qt'              THEN 11
      WHEN 'quest_pick_tt'              THEN 11
      WHEN 'quest_pick_tq'              THEN 11
      WHEN 'quick_book_ready'           THEN 12
      WHEN 'together_book_ready'        THEN 12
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
      'account_created', 'payment_started', 'payment_confirmed', 'preview_reached',
      'landing_cta_quick', 'landing_cta_together', 'quest_place_picked', 'quest_hero_done', 'quest_mode_switched',
      'together_book_ready', 'quest_pick_qq', 'quest_pick_qt', 'quest_pick_tt', 'quest_pick_tq',
      'landing_seen_samples', 'landing_seen_problem', 'landing_seen_how', 'landing_seen_price', 'landing_seen_ways'
    )
  GROUP BY fe.stage
  ORDER BY 3, 1;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) TO authenticated;
