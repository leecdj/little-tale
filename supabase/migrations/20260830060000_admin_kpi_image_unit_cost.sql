-- 2026-08-30 · 이미지 장당 원가 58원 → 50원 (모델 교체)
--
-- 왜: `_shared/imageModels.ts`의 PRIMARY가 `gemini-2.5-flash-image`($0.039/장)에서
-- `gemini-3.1-flash-lite-image`($0.0336/장)로 바뀌었다. 58원은 raw 모델가가 아니라
-- **실사 장당**(410원 ÷ 7장, 부대 토큰 포함)이었으므로 같은 방식으로 환산해 50원이 된다.
--
-- 🔴 이 값은 **혼자 살지 않는다.** 같은 단가를 쓰는 곳이 셋이고 함께 움직여야 한다:
--   ① 여기 `admin_kpi_summary.cost_today_krw`  — 라이브 /admin 화면
--   ② `docs/DASHBOARD.md` ② 쿼리와 한도 안내   — 사람이 읽는 대시보드
--   ③ `_shared/rateLimit.ts` bumpBudgetAlarm 독스트링 + `budgetAlarm.test.ts` 예시 산술
-- 셋 중 하나만 고치면 **두 화면이 서로 다른 금액을 말한다** — 2026-08-30에 실제로 그럴 뻔했다
-- (①을 놓쳐 reviewer가 잡았다). 다음에 단가가 바뀌면 이 목록부터 볼 것.
--
-- 함수 본문은 20260804030000_admin_dimension_rpcs.sql에서 그대로 가져왔고, 바뀐 것은
-- `* 58` → `* 50` 한 곳뿐이다. 시그니처가 같아 CREATE OR REPLACE로 덮는다(권한 재부여 불필요).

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
    'images_today', COALESCE(img, 0), 'cost_today_krw', COALESCE(img, 0) * 50,
    'generated_at', NOW()
  );
END;
$$;
