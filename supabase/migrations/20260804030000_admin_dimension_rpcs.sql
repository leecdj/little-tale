-- =============================================================================
-- 계기판 RPC — 차원 대응 + 임의 날짜 구간 + 시간대·시장 (2026-08-04)
-- 앞선 20260804020000이 funnel_events를 실컬럼으로 바꿨으므로, SPLIT_PART로 문자열을
-- 쪼개던 함수들이 이제 **틀린 값을 준다**(stage에 접미사가 더는 없다). 전부 갱신한다.
--
-- 함께 들어오는 것 2개:
--  · 임의 날짜 구간(p_from/p_to) — 지금까지 1/7/30일 버튼뿐이었다.
--  · 시간대별·시장별 신규 함수 — 광고 집행 타이밍과 "해외를 열 가치가 있나"의 근거.
-- =============================================================================

-- 구간 해석 한 곳. p_from/p_to가 있으면 그게 이기고, 없으면 최근 p_days.
-- 두 곳에서 각자 계산하면 화면과 AI 답변이 다른 구간을 보게 된다.
CREATE OR REPLACE FUNCTION public.admin_range(p_days INT, p_from DATE, p_to DATE)
RETURNS TABLE(d_from DATE, d_to DATE)
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT
    COALESCE(p_from, CURRENT_DATE - (public.clamp_days(p_days) - 1)),
    COALESCE(p_to, CURRENT_DATE);
$$;


-- ── 상단 KPI ─────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.admin_kpi_summary(INT);
CREATE FUNCTION public.admin_kpi_summary(
  p_days INT DEFAULT 7, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL, p_market TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r RECORD; f JSONB; s JSONB; p JSONB; img INT;
BEGIN
  PERFORM public.assert_admin();
  SELECT * INTO r FROM public.admin_range(p_days, p_from, p_to);

  SELECT jsonb_object_agg(stage, total) INTO f
  FROM (
    SELECT fe.stage, SUM(fe.count) AS total
    FROM public.funnel_events fe
    WHERE fe.day BETWEEN r.d_from AND r.d_to
      AND (p_market IS NULL OR fe.market = p_market)
    GROUP BY fe.stage
  ) t;
  f := COALESCE(f, '{}'::jsonb);

  SELECT jsonb_build_object(
    'created',     COUNT(*),
    'completed',   COUNT(*) FILTER (WHERE status = 'completed'),
    'in_progress', COUNT(*) FILTER (WHERE status = 'in-progress'),
    'paid',        COUNT(*) FILTER (WHERE payment_status = 'paid'),
    'themes_used', COUNT(DISTINCT theme)
  ) INTO s
  FROM public.stories
  WHERE created_at >= r.d_from AND created_at < r.d_to + 1
    AND (p_market IS NULL OR language = p_market);

  -- 매출은 amount가 아니라 **amount_krw**로 합산한다. 통화가 섞이는 순간
  -- amount 합계는 원화와 달러를 더한 무의미한 수가 된다(20260804020000 주석).
  SELECT jsonb_build_object(
    'orders',    COUNT(*),
    'confirmed', COUNT(*) FILTER (WHERE status = 'confirmed'),
    'failed',    COUNT(*) FILTER (WHERE status = 'failed'),
    'pending',   COUNT(*) FILTER (WHERE status = 'pending'),
    'revenue',   COALESCE(SUM(COALESCE(amount_krw, amount)) FILTER (WHERE status = 'confirmed'), 0),
    'aov',       COALESCE(ROUND(AVG(COALESCE(amount_krw, amount)) FILTER (WHERE status = 'confirmed')), 0),
    'fail_rate', ROUND(
                   COUNT(*) FILTER (WHERE status = 'failed') * 100.0
                   / NULLIF(COUNT(*) FILTER (WHERE status IN ('confirmed','failed')), 0), 1)
  ) INTO p
  FROM public.payment_orders
  WHERE created_at >= r.d_from AND created_at < r.d_to + 1;

  SELECT COALESCE(count, 0) INTO img
  FROM public.tts_usage
  WHERE bucket = 'global:img:' || TO_CHAR(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD');

  RETURN jsonb_build_object(
    'days', (r.d_to - r.d_from) + 1, 'since', r.d_from, 'until', r.d_to,
    'market', p_market,
    'funnel', f, 'stories', COALESCE(s, '{}'::jsonb), 'payment', COALESCE(p, '{}'::jsonb),
    'images_today', COALESCE(img, 0), 'cost_today_krw', COALESCE(img, 0) * 58,
    'generated_at', NOW()
  );
END;
$$;
REVOKE ALL ON FUNCTION public.admin_kpi_summary(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_kpi_summary(INT, DATE, DATE, TEXT) TO authenticated;


-- ── 퍼널 ─────────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.admin_funnel_stages(INT);
CREATE FUNCTION public.admin_funnel_stages(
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
      WHEN 'landing_view' THEN 1 WHEN 'story_start_clicked' THEN 2
      WHEN 'chat_gate_blocked' THEN 3 WHEN 'chat_gate_returned' THEN 4
      WHEN 'chat_q1' THEN 5 WHEN 'chat_q10' THEN 6
      WHEN 'preview_reached' THEN 7 WHEN 'paywall_shown' THEN 8
      WHEN 'account_created' THEN 9 WHEN 'payment_started' THEN 10
      WHEN 'payment_confirmed' THEN 11 WHEN 'book_completed' THEN 12
      ELSE 99
    END
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
    AND (p_market IS NULL OR fe.market = p_market)
  GROUP BY fe.stage
  ORDER BY 3, 1;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) TO authenticated;


-- ── 일별 추세 ────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.admin_daily_trend(INT);
CREATE FUNCTION public.admin_daily_trend(
  p_days INT DEFAULT 14, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL, p_market TEXT DEFAULT NULL
)
RETURNS TABLE(day DATE, visits BIGINT, previews BIGINT, payments BIGINT, books BIGINT)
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
  SELECT g.day::DATE,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'landing_view'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'preview_reached'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'payment_confirmed'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'book_completed'), 0)::BIGINT
  FROM generate_series(r.d_from, r.d_to, '1 day') AS g(day)
  LEFT JOIN public.funnel_events fe
    ON fe.day = g.day::DATE AND (p_market IS NULL OR fe.market = p_market)
  GROUP BY g.day
  ORDER BY g.day;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_daily_trend(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_daily_trend(INT, DATE, DATE, TEXT) TO authenticated;


-- ── 유입경로 ─────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.admin_source_stats(INT);
CREATE FUNCTION public.admin_source_stats(
  p_days INT DEFAULT 14, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL
)
RETURNS TABLE(source TEXT, visits BIGINT, previews BIGINT, payments BIGINT, conversion NUMERIC)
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
  SELECT fe.source,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'landing_view'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'preview_reached'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'payment_confirmed'), 0)::BIGINT,
    ROUND(
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'payment_confirmed'), 0) * 100.0
      / NULLIF(COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'landing_view'), 0), 0), 2)
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
  GROUP BY fe.source
  ORDER BY 2 DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_source_stats(INT, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_source_stats(INT, DATE, DATE) TO authenticated;


-- ── 에러·경보 ────────────────────────────────────────────────────────────────
-- ⚠️ 심각도 분류는 `_shared/alertPolicy.ts`와 **같아야 한다**. alertPolicy.test.ts가
--    이 파일을 직접 읽어 동기화를 강제한다 — 갈리면 화면은 빨간데 Slack은 조용해진다.
DROP FUNCTION IF EXISTS public.admin_error_feed(INT);
CREATE FUNCTION public.admin_error_feed(
  p_days INT DEFAULT 3, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL
)
RETURNS TABLE(day DATE, stage TEXT, total BIGINT, severity TEXT)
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
  SELECT fe.day, fe.stage, SUM(fe.count)::BIGINT,
    CASE
      WHEN fe.stage IN ('err_login','err_payment','budget_img_100') THEN 'critical'
      WHEN fe.stage IN ('err_image','err_book','budget_img_90')     THEN 'warning'
      ELSE 'info'
    END
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
    AND (fe.stage LIKE 'err\_%' OR fe.stage LIKE 'error\_%' OR fe.stage LIKE 'budget\_%'
         OR fe.stage LIKE 'book\_llm\_fallback%' OR fe.stage = 'image_retry_clicked'
         OR fe.stage = 'hint_card_art_missing')
  GROUP BY 1, 2
  ORDER BY 1 DESC, 3 DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_error_feed(INT, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_error_feed(INT, DATE, DATE) TO authenticated;


-- ── 책 품질 ──────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.admin_quality_stats(INT);
CREATE FUNCTION public.admin_quality_stats(
  p_days INT DEFAULT 7, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL, p_market TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r RECORD; authored BIGINT; fallback BIGINT;
BEGIN
  PERFORM public.assert_admin();
  SELECT * INTO r FROM public.admin_range(p_days, p_from, p_to);
  SELECT
    COALESCE(SUM(count) FILTER (WHERE stage = 'book_authored'), 0),
    COALESCE(SUM(count) FILTER (WHERE stage LIKE 'book\_llm\_fallback%'), 0)
  INTO authored, fallback
  FROM public.funnel_events
  WHERE day BETWEEN r.d_from AND r.d_to
    AND (p_market IS NULL OR market = p_market);

  RETURN jsonb_build_object(
    'authored', authored, 'fallback', fallback,
    'fallback_rate', ROUND(fallback * 100.0 / NULLIF(authored + fallback, 0), 1)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.admin_quality_stats(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_quality_stats(INT, DATE, DATE, TEXT) TO authenticated;


-- ── 신규: 시간대별 ───────────────────────────────────────────────────────────
-- 광고를 몇 시에 트느냐의 근거. hour는 UTC이므로 화면이 현지시로 환산한다.
-- ⚠️ -1(차원화 이전 데이터)은 제외한다 — 섞으면 "0시에 트래픽 폭주"처럼 보인다.
CREATE OR REPLACE FUNCTION public.admin_hourly_stats(
  p_days INT DEFAULT 14, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL, p_market TEXT DEFAULT NULL
)
RETURNS TABLE(hour_utc SMALLINT, visits BIGINT, previews BIGINT, payments BIGINT)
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
  SELECT g.h::SMALLINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'landing_view'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'preview_reached'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'payment_confirmed'), 0)::BIGINT
  FROM generate_series(0, 23) AS g(h)
  LEFT JOIN public.funnel_events fe
    ON fe.hour = g.h
   AND fe.day BETWEEN r.d_from AND r.d_to
   AND (p_market IS NULL OR fe.market = p_market)
  GROUP BY g.h
  ORDER BY g.h;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_hourly_stats(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_hourly_stats(INT, DATE, DATE, TEXT) TO authenticated;


-- ── 신규: 시장별 ─────────────────────────────────────────────────────────────
-- "해외를 열 가치가 있는가"의 유일한 근거.
-- 핵심은 전환율이 아니라 **fallback_rate**다 — 결정론 저작이 한국어 전용이라,
-- 다른 언어는 LLM 폴백으로 떨어져 품질이 내려가고 원가가 오른다. 팔레트 재저작
-- (이 로드맵에서 가장 비싼 항목)을 시작하기 전에 이 숫자를 먼저 본다.
CREATE OR REPLACE FUNCTION public.admin_market_stats(
  p_days INT DEFAULT 30, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL
)
RETURNS TABLE(
  market TEXT, visits BIGINT, previews BIGINT, payments BIGINT,
  conversion NUMERIC, authored BIGINT, fallback BIGINT, fallback_rate NUMERIC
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
  SELECT fe.market,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'landing_view'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'preview_reached'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'payment_confirmed'), 0)::BIGINT,
    ROUND(
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'payment_confirmed'), 0) * 100.0
      / NULLIF(COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'preview_reached'), 0), 0), 2),
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'book_authored'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage LIKE 'book\_llm\_fallback%'), 0)::BIGINT,
    ROUND(
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage LIKE 'book\_llm\_fallback%'), 0) * 100.0
      / NULLIF(COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'book_authored' OR fe.stage LIKE 'book\_llm\_fallback%'), 0), 0), 1)
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
  GROUP BY fe.market
  ORDER BY 2 DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_market_stats(INT, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_market_stats(INT, DATE, DATE) TO authenticated;


-- ── 신규: 단위경제 ───────────────────────────────────────────────────────────
-- funnel_events로는 원천 불가하지만 **거래 원장으로는 계산 가능한** 것들.
-- 3rd-party 행태 추적이 아니라 우리 결제 기록의 집계라 처리방침과 충돌하지 않는다.
-- 반환은 전부 집계 — 개인 행은 나가지 않는다.
CREATE OR REPLACE FUNCTION public.admin_unit_economics(p_days INT DEFAULT 90)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  d INT := public.clamp_days(p_days);
  since DATE := CURRENT_DATE - (d - 1);
  buyers BIGINT; repeat_buyers BIGINT; ltv NUMERIC; median_hours NUMERIC;
BEGIN
  PERFORM public.assert_admin();

  SELECT COUNT(*), COUNT(*) FILTER (WHERE orders >= 2), COALESCE(AVG(spent), 0)
  INTO buyers, repeat_buyers, ltv
  FROM (
    SELECT user_id, COUNT(*) AS orders, SUM(COALESCE(amount_krw, amount)) AS spent
    FROM public.payment_orders
    WHERE status = 'confirmed' AND created_at >= since
    GROUP BY user_id
  ) u;

  -- 가입 → 첫 결제까지 걸린 시간(중앙값). 평균이 아니라 중앙값인 이유:
  -- 몇 달 뒤 결제한 한 명이 평균을 통째로 왜곡한다.
  SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (po.first_paid - pr.created_at)) / 3600)
  INTO median_hours
  FROM (
    SELECT user_id, MIN(created_at) AS first_paid
    FROM public.payment_orders WHERE status = 'confirmed' AND created_at >= since
    GROUP BY user_id
  ) po
  JOIN public.profiles pr ON pr.id = po.user_id;

  RETURN jsonb_build_object(
    'days', d,
    'buyers', COALESCE(buyers, 0),
    'repeat_buyers', COALESCE(repeat_buyers, 0),
    'repeat_rate', ROUND(COALESCE(repeat_buyers, 0) * 100.0 / NULLIF(buyers, 0), 1),
    'ltv_krw', ROUND(COALESCE(ltv, 0)),
    'signup_to_pay_hours', ROUND(COALESCE(median_hours, 0), 1)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.admin_unit_economics(INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_unit_economics(INT) TO authenticated;
