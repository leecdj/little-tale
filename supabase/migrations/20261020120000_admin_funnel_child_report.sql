-- [2026-10-20 · ADR-0070 피봇] 「우리 아이 기질 리포트」(/child-report) 스모크 퍼널 다섯 칸을 관리자 여정이
-- **볼 수 있게** 한다. 20261015090000 위에 덮는다(CREATE OR REPLACE) — 다른 단계·순위는 그대로.
--
-- 🔴 왜 필요한가(같은 사고의 재발 방지): `admin_funnel_stages` 는 허용 목록(`stage IN (…)`)으로 단계를 거른다.
--    코드에만 심고 이 목록을 안 고치면 RPC 가 통째로 걸러 새 깔때기가 전부 0으로 그려진다 —
--    「아무도 안 했다」로 읽히는데 사실은 「안 보여 준다」다. 판정 숫자(결제 ≥3%)가 그 0 위에 서면 안 된다.
--
-- 순위 30~34: 랜딩 차례(1~28) 밖의 **별도 깔때기**다 — 모두가 거치는 길이 아니라 광고 진입 상품이다.
-- 전부 세션 척도다: 넷은 클라 `trackFunnel` 세션 1회 가드, `creport_paid` 는 승인 착지(`/payment/success`)가
-- 결제 1건당 1회 쏜다.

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
      WHEN 'free_book_offered'          THEN 23
      WHEN 'free_book_claimed'          THEN 23
      WHEN 'free_book_blocked'          THEN 23
      WHEN 'payment_started'            THEN 24
      WHEN 'payment_confirmed'          THEN 25
      WHEN 'second_book_paywall'        THEN 26
      WHEN 'second_book_paid'           THEN 27
      WHEN 'preview_reached'            THEN 28
      -- [2026-10-20 · ADR-0070] 기질 리포트 스모크 — 별도 깔때기(30~34)
      WHEN 'creport_view'               THEN 30
      WHEN 'creport_started'            THEN 31
      WHEN 'creport_done'               THEN 32
      WHEN 'creport_paywall'            THEN 33
      WHEN 'creport_paid'               THEN 34
      ELSE 99
    END
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
    AND (p_market IS NULL OR fe.market = p_market)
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
      'landing_seen_samples', 'landing_seen_problem', 'landing_seen_how', 'landing_seen_price', 'landing_seen_ways',
      'free_book_offered', 'free_book_claimed', 'free_book_blocked',
      'second_book_paywall', 'second_book_paid',
      -- [2026-10-20 · ADR-0070] 기질 리포트 스모크 다섯 칸
      'creport_view', 'creport_started', 'creport_done', 'creport_paywall', 'creport_paid'
    )
  GROUP BY fe.stage
  ORDER BY 3, 1;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) TO authenticated;
