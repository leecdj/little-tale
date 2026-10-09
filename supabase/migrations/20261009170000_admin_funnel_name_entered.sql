-- [2026-10-09 랜딩 한 단계 시작] 새 클라 단계 `name_entered`(이름 칸 첫 입력)를 계기판 퍼널이 읽게 한다.
-- 원본 = 20261009150000 ②. 바뀐 것은 IN 목록과 CASE에 한 줄씩뿐이다(화면 순서는 src/lib/funnelChain.ts가 정한다).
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
      WHEN 'chat_gate_blocked'          THEN 9
      WHEN 'chat_gate_returned'         THEN 10
      WHEN 'chat_paywall_shown'         THEN 11
      WHEN 'chat_paywall_login_started' THEN 12
      WHEN 'chat_paywall_login_done'    THEN 13
      WHEN 'paywall_shown'              THEN 14
      WHEN 'account_created'            THEN 15
      WHEN 'payment_started'            THEN 16
      WHEN 'payment_confirmed'          THEN 17
      WHEN 'preview_reached'            THEN 18
      ELSE 99
    END
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
    AND (p_market IS NULL OR fe.market = p_market)
    -- 🔴 세션 척도 단계만(20260804100000 주석) — 전부 클라 세션 1회 가드이거나 결제 원장 1건 = 1회다.
    AND fe.stage IN (
      'landing_view', 'landing_engaged', 'demo_opened', 'demo_read', 'landing_cta_clicked',
      'creation_form_started', 'name_entered', 'story_start_clicked',
      'chat_gate_blocked', 'chat_gate_returned',
      'chat_paywall_shown', 'chat_paywall_login_started', 'chat_paywall_login_done',
      'paywall_shown', 'account_created', 'payment_started', 'payment_confirmed', 'preview_reached'
    )
  GROUP BY fe.stage
  ORDER BY 3, 1;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) TO authenticated;
