-- [2026-10-10 편집장 «admin 오늘 것도 다 지우고 지금(right now) 기준으로 다시 측정» · Aside «광고 시험 구간을 시각 단위로»]
--
-- 퍼널 카운터는 20261010210000이 **실행하는 순간** 0으로 비웠다(그 시각이 funnel_reset_log.reset_at).
-- 책·결제·가입 숫자는 원장(stories·payment_orders·auth.users)에서 오고 날짜 단위로 잘려 «오늘 앞선 기록»이 섞였다 —
-- 이 파일이 그 집계 함수들에 «측정 시작 시각 이후만» 조건을 더한다. 측정 시작 시각 = 리셋 시각.
-- ⚠️ 20261010200000 → 20261010210000 → 이 파일 순서로 실행한다(이 파일은 funnel_reset_log를 읽는다).

-- 측정 시작 시각 — 리셋 기록이 없으면 제한 없음(-infinity).
CREATE OR REPLACE FUNCTION public.admin_measure_since()
RETURNS TIMESTAMPTZ
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT MIN(reset_at) FROM public.funnel_reset_log), '-infinity'::timestamptz);
$$;
REVOKE ALL ON FUNCTION public.admin_measure_since() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_measure_since() TO authenticated;

-- ── admin_kpi_summary (원본 20261009120000) — 측정 시작 시각 이후만
CREATE OR REPLACE FUNCTION public.admin_kpi_summary(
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
  WHERE created_at >= GREATEST(r.d_from::timestamptz, public.admin_measure_since()) AND created_at < r.d_to + 1
    AND (p_market IS NULL OR language = p_market)
    AND NOT public.is_internal_child_profile(child_profile_id);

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
  WHERE created_at >= GREATEST(r.d_from::timestamptz, public.admin_measure_since()) AND created_at < r.d_to + 1
    AND NOT public.is_internal_user(user_id);

  SELECT COALESCE(count, 0) INTO img
  FROM public.tts_usage
  WHERE bucket = 'global:img:' || TO_CHAR(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD');

  RETURN jsonb_build_object(
    'days', (r.d_to - r.d_from) + 1, 'since', r.d_from, 'until', r.d_to,
    'market', p_market,
    'funnel', f, 'stories', COALESCE(s, '{}'::jsonb), 'payment', COALESCE(p, '{}'::jsonb),
    'images_today', COALESCE(img, 0), 'cost_today_krw', COALESCE(img, 0) * 50,
    'generated_at', NOW()
  );
END;
$$;

-- ── admin_art_style_stats (원본 20261009120000) — 측정 시작 시각 이후만
CREATE OR REPLACE FUNCTION public.admin_art_style_stats(
  p_days INT DEFAULT 30, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL
)
RETURNS TABLE(
  style_index SMALLINT, books BIGINT, paid BIGINT, conversion NUMERIC, share NUMERIC
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r RECORD; total BIGINT;
BEGIN
  PERFORM public.assert_admin();
  SELECT * INTO r FROM public.admin_range(p_days, p_from, p_to);

  SELECT COUNT(*) INTO total
  FROM public.stories s
  WHERE s.created_at >= GREATEST(r.d_from::timestamptz, public.admin_measure_since()) AND s.created_at < r.d_to + 1
    AND NOT public.is_internal_child_profile(s.child_profile_id);

  RETURN QUERY
  SELECT
    s.art_style_index,
    COUNT(*)::BIGINT,
    COUNT(*) FILTER (WHERE s.payment_status = 'paid')::BIGINT,
    ROUND(COUNT(*) FILTER (WHERE s.payment_status = 'paid') * 100.0 / NULLIF(COUNT(*), 0), 2),
    ROUND(COUNT(*) * 100.0 / NULLIF(total, 0), 1)
  FROM public.stories s
  WHERE s.created_at >= GREATEST(r.d_from::timestamptz, public.admin_measure_since()) AND s.created_at < r.d_to + 1
    AND NOT public.is_internal_child_profile(s.child_profile_id)
  GROUP BY s.art_style_index
  ORDER BY s.art_style_index NULLS LAST;
END;
$$;

-- ── admin_theme_stats (원본 20261009120000) — 측정 시작 시각 이후만
CREATE OR REPLACE FUNCTION public.admin_theme_stats(p_days INT DEFAULT 30)
RETURNS TABLE(theme TEXT, started BIGINT, completed BIGINT, paid BIGINT, completion_rate NUMERIC)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  d INT := public.clamp_days(p_days);
BEGIN
  PERFORM public.assert_admin();
  RETURN QUERY
  SELECT
    COALESCE(st.theme, '(미지정)'),
    COUNT(*)::BIGINT,
    COUNT(*) FILTER (WHERE st.status = 'completed')::BIGINT,
    COUNT(*) FILTER (WHERE st.payment_status = 'paid')::BIGINT,
    ROUND(COUNT(*) FILTER (WHERE st.status = 'completed') * 100.0 / NULLIF(COUNT(*), 0), 1)
  FROM public.stories st
  WHERE st.created_at >= GREATEST((CURRENT_DATE - (d - 1))::timestamptz, public.admin_measure_since())
    AND NOT public.is_internal_child_profile(st.child_profile_id)
  GROUP BY 1
  ORDER BY 2 DESC;
END;
$$;

-- ── admin_unit_economics (원본 20261009120000) — 측정 시작 시각 이후만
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
    WHERE status = 'confirmed' AND created_at >= GREATEST(since::timestamptz, public.admin_measure_since()) AND NOT public.is_internal_user(user_id)
    GROUP BY user_id
  ) u;

  -- 가입 → 첫 결제까지 걸린 시간(중앙값). 평균이 아니라 중앙값인 이유:
  -- 몇 달 뒤 결제한 한 명이 평균을 통째로 왜곡한다.
  SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (po.first_paid - pr.created_at)) / 3600)
  INTO median_hours
  FROM (
    SELECT user_id, MIN(created_at) AS first_paid
    FROM public.payment_orders WHERE status = 'confirmed' AND created_at >= GREATEST(since::timestamptz, public.admin_measure_since()) AND NOT public.is_internal_user(user_id)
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

-- ── admin_viral_stats (원본 20261009120000) — 측정 시작 시각 이후만
CREATE OR REPLACE FUNCTION public.admin_viral_stats(
  p_days INT DEFAULT 30, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r RECORD;
  payments BIGINT; shares BIGINT; views BIGINT;
  ref_visits BIGINT; ref_payments BIGINT;
  paid_orders BIGINT; attributed BIGINT;
BEGIN
  PERFORM public.assert_admin();
  SELECT * INTO r FROM public.admin_range(p_days, p_from, p_to);

  SELECT
    COALESCE(SUM(count) FILTER (WHERE stage = 'payment_confirmed'), 0),
    COALESCE(SUM(count) FILTER (WHERE stage = 'share_created'), 0),
    COALESCE(SUM(count) FILTER (WHERE stage = 'share_viewed'), 0),
    COALESCE(SUM(count) FILTER (WHERE stage = 'landing_view'      AND source = 'share'), 0),
    COALESCE(SUM(count) FILTER (WHERE stage = 'payment_confirmed' AND source = 'share'), 0)
  INTO payments, shares, views, ref_visits, ref_payments
  FROM public.funnel_events
  WHERE day BETWEEN r.d_from AND r.d_to;

  -- 귀속 기반: 결제 원장에서 직접 센다. 퍼널 카운터와 달리 **중복 계수가 없다**.
  SELECT COUNT(*), COUNT(*) FILTER (WHERE referred_by_share IS NOT NULL)
  INTO paid_orders, attributed
  FROM public.payment_orders
  WHERE status = 'confirmed'
    AND created_at >= GREATEST(r.d_from::timestamptz, public.admin_measure_since()) AND created_at < r.d_to + 1
    AND NOT public.is_internal_user(user_id);

  RETURN jsonb_build_object(
    'payments', payments,
    'shares', shares,
    'views', views,
    'referred_visits', ref_visits,
    'referred_payments', ref_payments,
    'share_rate', ROUND(shares * 100.0 / NULLIF(payments, 0), 1),
    'views_per_share', ROUND(views * 1.0 / NULLIF(shares, 0), 2),
    'view_to_visit', ROUND(ref_visits * 100.0 / NULLIF(views, 0), 1),
    -- 근사 K(같은 기간 비율). 귀속이 없던 시절의 지표 — 비교용으로 남긴다.
    'k_factor', ROUND(ref_payments * 1.0 / NULLIF(payments, 0), 3),
    -- 🔴 귀속 K — "이 결제가 낳은 결제". 결제 원장 기준이라 중복 계수가 없다.
    'paid_orders', paid_orders,
    'attributed_payments', attributed,
    'k_attributed', ROUND(attributed * 1.0 / NULLIF(paid_orders, 0), 3)
  );
END;
$$;

-- ── admin_user_stats (원본 20261009120000) — 측정 시작 시각 이후만
CREATE OR REPLACE FUNCTION public.admin_user_stats(
  p_days INT DEFAULT 30, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r RECORD; span INT;
  signups BIGINT; signups_prev BIGINT; total_real BIGINT; active BIGINT; provs JSONB;
  ok BOOLEAN := TRUE;
BEGIN
  PERFORM public.assert_admin();
  SELECT * INTO r FROM public.admin_range(p_days, p_from, p_to);
  span := GREATEST((r.d_to - r.d_from) + 1, 1);

  -- 🔴 auth.users 접근 전부를 한 블록에 가둔다. 여기서 무슨 일이 나든 이 함수는 **반드시
  --    JSONB를 돌려준다** — 예외가 밖으로 나가는 순간 계기판 전체가 함께 죽기 때문이다.
  BEGIN
    SELECT
      COUNT(*) FILTER (WHERE u.created_at >= GREATEST(r.d_from::timestamptz, public.admin_measure_since()) AND u.created_at < r.d_to + 1),
      COUNT(*) FILTER (WHERE u.created_at >= r.d_from - span AND u.created_at < r.d_from),
      COUNT(*),
      COUNT(*) FILTER (WHERE u.last_sign_in_at >= r.d_from AND u.last_sign_in_at < r.d_to + 1)
    INTO signups, signups_prev, total_real, active
    FROM auth.users u
    WHERE COALESCE(u.raw_app_meta_data ->> 'provider', 'anonymous') <> 'anonymous'
      AND u.deleted_at IS NULL AND NOT public.is_internal_user(u.id);

    SELECT COALESCE(jsonb_object_agg(p, c), '{}'::jsonb) INTO provs
    FROM (
      SELECT COALESCE(u.raw_app_meta_data ->> 'provider', '?') AS p, COUNT(*) AS c
      FROM auth.users u
      WHERE COALESCE(u.raw_app_meta_data ->> 'provider', 'anonymous') <> 'anonymous'
        AND u.deleted_at IS NULL AND NOT public.is_internal_user(u.id)
      GROUP BY 1
    ) t;
  EXCEPTION
    -- 권한(42501)이든 컬럼 부재(42703)든 GoTrue 스키마 변경이든 전부 같은 결말로 접는다.
    -- 원인 구분은 화면이 할 일이 아니라 이 주석과 로그가 할 일이다.
    WHEN OTHERS THEN
      ok := FALSE;
      signups := 0; signups_prev := 0; total_real := 0; active := 0;
      provs := '{}'::jsonb;
  END;

  RETURN jsonb_build_object(
    'days', span,
    'since', r.d_from,
    -- false = 숫자가 0인 게 아니라 **못 읽었다**는 뜻. 화면은 이때 숫자를 보여주지 않는다.
    'available', ok,
    'signups', COALESCE(signups, 0),
    'signups_prev', COALESCE(signups_prev, 0),
    'total_real', COALESCE(total_real, 0),
    'active', COALESCE(active, 0),
    'providers', provs,
    'generated_at', NOW()
  );
END;
$$;

-- ── admin_source_funnel (20261010210000) — 매출도 측정 시작 시각 이후만
DROP FUNCTION IF EXISTS public.admin_source_funnel(INT, DATE, DATE, TEXT);
CREATE FUNCTION public.admin_source_funnel(
  p_days INT DEFAULT 7, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL, p_market TEXT DEFAULT NULL
)
RETURNS TABLE(
  source TEXT, visits BIGINT, engaged BIGINT, demo BIGINT, cta BIGINT, form BIGINT, start BIGINT,
  paywall BIGINT, pay_started BIGINT, paid BIGINT, revenue BIGINT, first_seen DATE,
  quick_chosen BIGINT, together_chosen BIGINT, quick_ready BIGINT, quick_paywall BIGINT, chat_paywall BIGINT,
  name_entered BIGINT, demo_start BIGINT, kakao BIGINT, signup BIGINT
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
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'name_entered'), 0)::BIGINT          AS name_entered,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'story_start_clicked'), 0)::BIGINT   AS start,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'demo_then_start'), 0)::BIGINT       AS demo_start,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'chat_paywall_shown'), 0)::BIGINT    AS chat_paywall,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage IN ('quick_lock_shown', 'paywall_shown')), 0)::BIGINT AS quick_paywall,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'quick_mode_chosen'), 0)::BIGINT     AS quick_chosen,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'together_mode_chosen'), 0)::BIGINT  AS together_chosen,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'quick_book_ready'), 0)::BIGINT      AS quick_ready,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'quick_lock_login'), 0)::BIGINT      AS kakao,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'account_created'), 0)::BIGINT       AS signup,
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
      AND po.created_at >= GREATEST(r.d_from::timestamptz, public.admin_measure_since()) AND po.created_at < r.d_to + 1
      AND NOT public.is_internal_user(po.user_id)
    GROUP BY 1
  )
  SELECT COALESCE(f.src, m.src),
    COALESCE(f.visits, 0), COALESCE(f.engaged, 0), COALESCE(f.demo, 0), COALESCE(f.cta, 0),
    COALESCE(f.form, 0), COALESCE(f.start, 0),
    COALESCE(f.chat_paywall, 0) + COALESCE(f.quick_paywall, 0),
    COALESCE(f.pay_started, 0), COALESCE(f.paid, 0), COALESCE(m.revenue, 0), t.first_seen,
    COALESCE(f.quick_chosen, 0), COALESCE(f.together_chosen, 0), COALESCE(f.quick_ready, 0),
    COALESCE(f.quick_paywall, 0), COALESCE(f.chat_paywall, 0),
    COALESCE(f.name_entered, 0), COALESCE(f.demo_start, 0), COALESCE(f.kakao, 0), COALESCE(f.signup, 0)
  FROM f
  FULL OUTER JOIN m ON m.src = f.src
  LEFT JOIN public.funnel_source_tags t ON t.tag = COALESCE(f.src, m.src)
  WHERE COALESCE(f.visits, 0) + COALESCE(f.start, 0) + COALESCE(f.paid, 0) + COALESCE(m.revenue, 0) > 0
  ORDER BY 2 DESC, 1;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_source_funnel(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_source_funnel(INT, DATE, DATE, TEXT) TO authenticated;
