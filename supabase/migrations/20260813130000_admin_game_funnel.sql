-- ─────────────────────────────────────────────────────────────────────────────
-- 게임 진입 지표 — /admin이 읽을 한 줄
--
-- ## 왜 새 함수인가
-- `admin_funnel_stages`는 **결제 퍼널 9단계만** 반환하도록 필터돼 있다(세션 척도가 섞이면
-- 순서가 모순되기 때문 — 그 함수 안 주석). 게임 단계를 거기 끼우면 그 계약이 깨진다.
-- 그래서 자기 척도를 가진 **별도 표**로 낸다(`admin_question_dropoff`와 같은 판단).
--
-- ## 무엇을 답하는 표인가
-- 편집장 피드백(2026-08-13) "게임에 진입할 때 뭘 해야 할지 몰라 당황스럽다"에 대응해
-- 온보딩 큐를 고치고 진입 시연을 붙였는데, **효과를 판정할 수단이 계기판에 없었다.**
-- 지금까지는 Supabase 콘솔에 SQL을 붙여넣어야 볼 수 있었다 — 매번 할 일이 아니다.
--
--   조작 개시율 = first_input / started   ← 1에서 빼면 "손도 못 댄 비율"
--   늦은 시작   = input_late / first_input ← 당황의 대리 지표(문턱 5초)
--
-- 둘을 나눠 세는 이유는 **처방이 다르기 때문**이다. 개시율이 낮으면 시연이 안 통한 것이고,
-- late만 많으면 시연은 통했으나 느린 것이다. 한 숫자로는 안 갈린다.
--
-- ⚠️ `started`가 분모다. `cleared`는 분모로 못 쓴다 — 셸의 45초 상한 때문에 **아무것도
--    안 하고 있던 판도 cleared로 들어온다**(그게 이 지표가 생긴 이유다).
-- ─────────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.admin_game_funnel(INT, DATE, DATE, TEXT);
CREATE FUNCTION public.admin_game_funnel(
  p_days INT DEFAULT 7, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL, p_market TEXT DEFAULT NULL
)
RETURNS TABLE(
  started BIGINT,
  first_input BIGINT,
  input_late BIGINT,
  skipped BIGINT,
  cleared BIGINT,
  error_skipped BIGINT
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
  SELECT
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'game_started'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'game_first_input'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'game_input_late'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'game_skipped'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'game_cleared'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'game_error_skipped'), 0)::BIGINT
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
    AND (p_market IS NULL OR fe.market = p_market)
    AND fe.stage IN (
      'game_started', 'game_first_input', 'game_input_late',
      'game_skipped', 'game_cleared', 'game_error_skipped'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_game_funnel(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_game_funnel(INT, DATE, DATE, TEXT) TO authenticated;
