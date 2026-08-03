-- =============================================================================
-- 운영 계기판 코어 — 관리자 전용 집계 RPC (2026-08-04)
-- =============================================================================
-- 왜 이 파일인가:
--   지금 운영 숫자를 보는 유일한 방법이 Supabase SQL Editor 복붙(docs/DASHBOARD.md)이다.
--   그 SQL을 **DB 안에 함수로 심으면** 사람이 볼 화면(/admin)과 AI가 던지는 질문이
--   같은 정의를 읽는다. md에 SQL을 적어두면 둘이 갈라져 두 벌을 유지해야 한다.
--
-- 보안 설계 (핵심):
--   funnel_events·payment_orders·tts_usage는 RLS enable + **정책 0개**다.
--   = anon/authenticated 직접 접근 전면 차단. 그 벽을 유지한 채 집계만 내보내려고
--   이 파일의 함수들은 SECURITY DEFINER로 벽을 넘되, 첫 줄에서 is_admin()으로 막는다.
--   → **새 Edge Function 0개.** 프런트는 supabase.rpc()로 직접 부른다
--     (storyPersistence.ts와 동일 경로).
--
-- PII 계약 유지:
--   반환값에 개인 식별자가 하나도 없다. 전부 집계(count/sum/avg)다.
--   funnel_events 자체가 일자×단계 카운터라 개인 추적이 원천적으로 불가능하고,
--   stories/payment_orders는 여기서 **집계로만** 읽는다. 행 단위 노출 0.
-- =============================================================================

-- ── 1. 관리자 판별 ───────────────────────────────────────────────────────────
-- 이메일 allowlist 하드코딩. 별도 admin 테이블을 만들지 않는 이유:
-- 테이블을 만들면 그 테이블의 RLS가 새 공격면이 되고, 운영자가 1명인 지금은
-- 함수 하나를 CREATE OR REPLACE 하는 편이 더 적은 표면이다.
-- ⚠️ 이 목록이 유일한 방벽이다. 여기 오타 = 계기판 잠김 또는 데이터 노출.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    LOWER(NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email'),
    ''
  ) IN (
    '[비공개 메일]',
    'person4@example.com'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- 관리자가 아니면 즉시 예외. 모든 집계 함수의 첫 줄이 이걸 부른다.
CREATE OR REPLACE FUNCTION public.assert_admin()
RETURNS VOID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.assert_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assert_admin() TO authenticated;

-- 일수 파라미터를 1~90으로 강제. 90일을 넘길 이유가 없고, 무한 범위는 느려진다.
CREATE OR REPLACE FUNCTION public.clamp_days(p_days INT)
RETURNS INT
LANGUAGE sql
IMMUTABLE
AS $$ SELECT LEAST(GREATEST(COALESCE(p_days, 7), 1), 90); $$;


-- ── 2. 상단 KPI 요약 ─────────────────────────────────────────────────────────
-- 화면 맨 위 카드들. 한 번의 호출로 다 채운다(라운드트립 1회).
--
-- ⚠️ 전환율의 한계(docs/DASHBOARD.md와 동일): funnel_events는 개인을 추적하지 않으므로
-- "오늘 미리보기 본 사람" ÷ "오늘 결제한 사람"이다. 어제 보고 오늘 산 사람은 어긋난다.
-- 여정이 20분이라 방향 판단엔 충분하지만 소수점을 믿으면 안 된다.
CREATE OR REPLACE FUNCTION public.admin_kpi_summary(p_days INT DEFAULT 7)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  d INT := public.clamp_days(p_days);
  since DATE := CURRENT_DATE - (d - 1);
  f JSONB;
  s JSONB;
  p JSONB;
  img INT;
BEGIN
  PERFORM public.assert_admin();

  -- 퍼널 카운터 (유입경로 접미사 '__insta' 등을 벗겨 base 단계로 합산)
  SELECT jsonb_object_agg(base, total) INTO f
  FROM (
    SELECT SPLIT_PART(stage, '__', 1) AS base, SUM(count) AS total
    FROM public.funnel_events
    WHERE day >= since
    GROUP BY 1
  ) t;
  f := COALESCE(f, '{}'::jsonb);

  -- 스토리 원장 (여기서만 알 수 있는 것: 방치율·테마 다양성)
  SELECT jsonb_build_object(
    'created',      COUNT(*),
    'completed',    COUNT(*) FILTER (WHERE status = 'completed'),
    'in_progress',  COUNT(*) FILTER (WHERE status = 'in-progress'),
    'paid',         COUNT(*) FILTER (WHERE payment_status = 'paid'),
    'themes_used',  COUNT(DISTINCT theme)
  ) INTO s
  FROM public.stories
  WHERE created_at >= since;

  -- 결제 원장 (매출·객단가·실패율은 여기가 진실. funnel 카운터는 중복 계수라 못 쓴다)
  SELECT jsonb_build_object(
    'orders',       COUNT(*),
    'confirmed',    COUNT(*) FILTER (WHERE status = 'confirmed'),
    'failed',       COUNT(*) FILTER (WHERE status = 'failed'),
    'pending',      COUNT(*) FILTER (WHERE status = 'pending'),
    'revenue',      COALESCE(SUM(amount) FILTER (WHERE status = 'confirmed'), 0),
    'aov',          COALESCE(ROUND(AVG(amount) FILTER (WHERE status = 'confirmed')), 0),
    'fail_rate',    ROUND(
                      COUNT(*) FILTER (WHERE status = 'failed') * 100.0
                      / NULLIF(COUNT(*) FILTER (WHERE status IN ('confirmed','failed')), 0)
                    , 1)
  ) INTO p
  FROM public.payment_orders
  WHERE created_at >= since;

  -- 오늘 그림 장수 = 오늘 비용의 85%. 버킷 키는 rateLimit.ts가 만드는 형식과 같아야 한다.
  SELECT COALESCE(count, 0) INTO img
  FROM public.tts_usage
  WHERE bucket = 'global:img:' || TO_CHAR(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD');

  RETURN jsonb_build_object(
    'days',    d,
    'since',   since,
    'funnel',  f,
    'stories', COALESCE(s, '{}'::jsonb),
    'payment', COALESCE(p, '{}'::jsonb),
    'images_today', COALESCE(img, 0),
    -- 58원/장은 docs/DASHBOARD.md ②의 단가와 같은 값이다. 바뀌면 두 곳을 함께 고친다.
    'cost_today_krw', COALESCE(img, 0) * 58,
    'generated_at', NOW()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_kpi_summary(INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_kpi_summary(INT) TO authenticated;


-- ── 3. 퍼널 단계별 ───────────────────────────────────────────────────────────
-- 위에서 아래로 숫자가 뚝 떨어지는 곳이 문제 지점. 정렬 순서는 사람이 지나가는 순서다.
CREATE OR REPLACE FUNCTION public.admin_funnel_stages(p_days INT DEFAULT 7)
RETURNS TABLE(stage TEXT, total BIGINT, rank INT)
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
    base,
    SUM(fe.count)::BIGINT,
    CASE base
      WHEN 'landing_view'        THEN 1
      WHEN 'story_start_clicked' THEN 2
      WHEN 'chat_gate_blocked'   THEN 3
      WHEN 'chat_gate_returned'  THEN 4
      WHEN 'chat_q1'             THEN 5
      WHEN 'chat_q10'            THEN 6
      WHEN 'preview_reached'     THEN 7
      WHEN 'paywall_shown'       THEN 8
      WHEN 'account_created'     THEN 9
      WHEN 'payment_started'     THEN 10
      WHEN 'payment_confirmed'   THEN 11
      WHEN 'book_completed'      THEN 12
      ELSE 99
    END
  FROM public.funnel_events fe
  CROSS JOIN LATERAL (SELECT SPLIT_PART(fe.stage, '__', 1)) AS x(base)
  WHERE fe.day >= CURRENT_DATE - (d - 1)
  GROUP BY base
  ORDER BY 3, 1;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_funnel_stages(INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_funnel_stages(INT) TO authenticated;


-- ── 4. 테마별 ────────────────────────────────────────────────────────────────
-- "어떤 테마를 제일 많이 들어갔어?" — funnel_events로는 답이 안 나온다(차원 0개).
-- stories 테이블만이 이 질문에 답할 수 있다.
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
  WHERE st.created_at >= CURRENT_DATE - (d - 1)
  GROUP BY 1
  ORDER BY 2 DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_theme_stats(INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_theme_stats(INT) TO authenticated;


-- ── 5. 일별 추세 ─────────────────────────────────────────────────────────────
-- 차트의 x축. 데이터가 없는 날도 0으로 채워야 선이 끊기지 않는다.
CREATE OR REPLACE FUNCTION public.admin_daily_trend(p_days INT DEFAULT 14)
RETURNS TABLE(day DATE, visits BIGINT, previews BIGINT, payments BIGINT, books BIGINT)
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
    g.day::DATE,
    COALESCE(SUM(fe.count) FILTER (WHERE SPLIT_PART(fe.stage,'__',1) = 'landing_view'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE SPLIT_PART(fe.stage,'__',1) = 'preview_reached'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE SPLIT_PART(fe.stage,'__',1) = 'payment_confirmed'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE SPLIT_PART(fe.stage,'__',1) = 'book_completed'), 0)::BIGINT
  FROM generate_series(CURRENT_DATE - (d - 1), CURRENT_DATE, '1 day') AS g(day)
  LEFT JOIN public.funnel_events fe ON fe.day = g.day::DATE
  GROUP BY g.day
  ORDER BY g.day;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_daily_trend(INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_daily_trend(INT) TO authenticated;


-- ── 6. 유입경로별 ────────────────────────────────────────────────────────────
-- 광고비를 어디에 몰지 결정하는 표. src 접미사(landing_view__insta)를 쪼개 본다.
CREATE OR REPLACE FUNCTION public.admin_source_stats(p_days INT DEFAULT 14)
RETURNS TABLE(source TEXT, visits BIGINT, previews BIGINT, payments BIGINT, conversion NUMERIC)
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
    COALESCE(NULLIF(SPLIT_PART(fe.stage, '__', 2), ''), '(직접)'),
    COALESCE(SUM(fe.count) FILTER (WHERE SPLIT_PART(fe.stage,'__',1) = 'landing_view'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE SPLIT_PART(fe.stage,'__',1) = 'preview_reached'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE SPLIT_PART(fe.stage,'__',1) = 'payment_confirmed'), 0)::BIGINT,
    ROUND(
      COALESCE(SUM(fe.count) FILTER (WHERE SPLIT_PART(fe.stage,'__',1) = 'payment_confirmed'), 0) * 100.0
      / NULLIF(COALESCE(SUM(fe.count) FILTER (WHERE SPLIT_PART(fe.stage,'__',1) = 'landing_view'), 0), 0)
    , 2)
  FROM public.funnel_events fe
  WHERE fe.day >= CURRENT_DATE - (d - 1)
  GROUP BY 1
  ORDER BY 2 DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_source_stats(INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_source_stats(INT) TO authenticated;


-- ── 7. 에러·경보 피드 ────────────────────────────────────────────────────────
-- 화면 최상단 빨간 배너의 원천. 심각도는 여기서 정한다(화면이 아니라).
-- 'critical' = 사람이 지금 봐야 하는 것(로그인·결제·예산 100%).
CREATE OR REPLACE FUNCTION public.admin_error_feed(p_days INT DEFAULT 3)
RETURNS TABLE(day DATE, stage TEXT, total BIGINT, severity TEXT)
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
    fe.day,
    SPLIT_PART(fe.stage, '__', 1),
    SUM(fe.count)::BIGINT,
    CASE
      WHEN SPLIT_PART(fe.stage,'__',1) IN ('err_login','err_payment','budget_img_100') THEN 'critical'
      WHEN SPLIT_PART(fe.stage,'__',1) IN ('err_image','err_book','budget_img_90')     THEN 'warning'
      ELSE 'info'
    END
  FROM public.funnel_events fe
  WHERE fe.day >= CURRENT_DATE - (d - 1)
    AND (
      fe.stage LIKE 'err\_%'
      OR fe.stage LIKE 'error\_%'
      OR fe.stage LIKE 'budget\_%'
      OR fe.stage LIKE 'book\_llm\_fallback%'
      OR fe.stage LIKE 'image\_retry\_clicked%'
      OR fe.stage LIKE 'hint\_card\_art\_missing%'
    )
  GROUP BY 1, 2
  ORDER BY 1 DESC, 3 DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_error_feed(INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_error_feed(INT) TO authenticated;


-- ── 8. 책 품질 ───────────────────────────────────────────────────────────────
-- "책마다 수준이 다르다"의 정체. 결정론 저작 vs LLM 폴백 비율.
CREATE OR REPLACE FUNCTION public.admin_quality_stats(p_days INT DEFAULT 7)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  d INT := public.clamp_days(p_days);
  authored BIGINT;
  fallback BIGINT;
BEGIN
  PERFORM public.assert_admin();
  SELECT
    COALESCE(SUM(count) FILTER (WHERE SPLIT_PART(stage,'__',1) = 'book_authored'), 0),
    COALESCE(SUM(count) FILTER (WHERE SPLIT_PART(stage,'__',1) LIKE 'book\_llm\_fallback%'), 0)
  INTO authored, fallback
  FROM public.funnel_events
  WHERE day >= CURRENT_DATE - (d - 1);

  RETURN jsonb_build_object(
    'authored', authored,
    'fallback', fallback,
    'fallback_rate', ROUND(fallback * 100.0 / NULLIF(authored + fallback, 0), 1)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_quality_stats(INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_quality_stats(INT) TO authenticated;
