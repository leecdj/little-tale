-- [2026-10-08] 랜딩 퍼널 두 칸을 관리자 퍼널에 올린다 — landing_cta_clicked · creation_form_started.
--
-- admin_funnel_stages는 세션 척도 단계만 고르는 **하드코딩 IN 목록**이라(20260804100000), 클라·서버
-- 화이트리스트에 단계를 더해도 이 목록에 없으면 관리자 화면에 안 나온다(검수 지적). 시그니처는 같고
-- 목록과 순위만 늘린다. 순서: 방문 → 시작 버튼(곁가지) → 폼 시작 → 시작 누름(폼 끝) → …
-- 🔴 콘솔에서 사람이 실행한다(리포 규칙).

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
      WHEN 'landing_view'          THEN 1
      WHEN 'landing_cta_clicked'   THEN 2
      WHEN 'creation_form_started' THEN 3
      WHEN 'story_start_clicked'   THEN 4
      WHEN 'chat_gate_blocked'     THEN 5
      WHEN 'chat_gate_returned'    THEN 6
      WHEN 'preview_reached'       THEN 7
      WHEN 'paywall_shown'         THEN 8
      WHEN 'account_created'       THEN 9
      WHEN 'payment_started'       THEN 10
      WHEN 'payment_confirmed'     THEN 11
      ELSE 99
    END
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
    AND (p_market IS NULL OR fe.market = p_market)
    -- 🔴 세션 척도 단계만(20260804100000 주석).
    AND fe.stage IN (
      'landing_view', 'landing_cta_clicked', 'creation_form_started', 'story_start_clicked',
      'chat_gate_blocked', 'chat_gate_returned',
      'preview_reached', 'paywall_shown', 'account_created', 'payment_started', 'payment_confirmed'
    )
  GROUP BY fe.stage
  ORDER BY 3, 1;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) TO authenticated;
