-- =============================================================================
-- 바이럴 계수 (2026-08-04 · P5) — 설계 §2 결론 1
-- =============================================================================
-- 왜 이게 주력 지표인가: 광고 예산 100만원/월로는 목표 매출(10억/1년)의 **2.4%**밖에
-- 못 산다. 나머지 97.6%는 유기적 유입이어야 하고, 그 유일한 측정 수단이 이 체인이다.
--
--   결제 → 공유 링크 만듦 → 링크 열림 → 그 사람이 방문 → 그 사람이 결제
--
-- 재료는 전부 이미 있었다(`share_created` 계측 · `story_shares.view_count` ·
-- `shared-story` Edge). **연결만 없었다** — 공유 뷰어의 CTA가 출처 없이 홈으로
-- 보내서, 그 방문이 어디서 왔는지 아무도 몰랐다.
--
-- K = 공유 유입 결제 ÷ 전체 결제. K가 1에 가까울수록 자가증식에 가깝다.
-- ⚠️ 엄밀한 바이럴 계수는 코호트 추적이 필요하지만 우리는 개인 식별자가 없다.
--    이건 **같은 기간 비율**이라 근사치다. 방향 판단용이고 소수점을 믿으면 안 된다.
-- =============================================================================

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

  RETURN jsonb_build_object(
    'payments', payments,
    'shares', shares,
    'views', views,
    'referred_visits', ref_visits,
    'referred_payments', ref_payments,
    -- 결제한 사람 중 몇 %가 공유했나. 이 체인의 첫 관문 — 여기가 막히면 뒤는 볼 것도 없다.
    'share_rate', ROUND(shares * 100.0 / NULLIF(payments, 0), 1),
    -- 링크 하나가 몇 번 열렸나. 1 미만이면 만들어 놓고 안 보낸다는 뜻이다.
    'views_per_share', ROUND(views * 1.0 / NULLIF(shares, 0), 2),
    -- 열어 본 사람 중 몇 %가 우리 홈까지 왔나(CTA 효율).
    'view_to_visit', ROUND(ref_visits * 100.0 / NULLIF(views, 0), 1),
    -- 🔴 K — 결제 1건이 만든 새 결제 수. 1 이상이면 광고 없이 자가증식한다.
    'k_factor', ROUND(ref_payments * 1.0 / NULLIF(payments, 0), 3)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_viral_stats(INT, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_viral_stats(INT, DATE, DATE) TO authenticated;
