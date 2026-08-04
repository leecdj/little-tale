-- =============================================================================
-- 공유 귀속 — K를 "같은 기간 비율"에서 "이 결제가 낳은 결제"로 (2026-08-04)
-- =============================================================================
-- 왜 개인 식별자를 만들지 않는가: 필요한 것은 "이 방문자가 누구인가"가 아니라
--   **"이 결제가 어느 공유 링크에서 왔나"**다. 그리고 공유 토큰은 이미 존재한다.
--   토큰은 **부모가 만든 링크의 ID**이지 방문자의 신분증이 아니므로, 처리방침의
--   "행태 추적 도구를 사용하지 않습니다"를 건드리지 않는다 — 3rd-party 행태 추적이
--   아니라 **자사 거래 귀속(attribution)**이다.
--
-- 🔴 토큰이 아니라 **share id(uuid)**를 저장한다.
--   공유 토큰은 그 자체로 책을 열 수 있는 비밀이다(평문 저장, story_shares 주석 참조).
--   두 번째 테이블에 복제하면 유출면이 두 배가 된다. id는 비밀이 아니다.
--
-- ⚠️ FK를 걸지 않는다 — payment_orders는 상품 생명주기와 독립적으로 5년 보존해야 하고
--   (20260730150000 주석), story_shares는 스토리 삭제 시 CASCADE로 사라진다.
--   FK가 있으면 정상 삭제가 결제 원장을 지우거나 삭제 자체를 막는다. 매달린 uuid는
--   **세는 데는 아무 문제가 없다**(우리는 조인하지 않고 NOT NULL 여부만 센다).
-- =============================================================================

ALTER TABLE public.payment_orders
  ADD COLUMN IF NOT EXISTS referred_by_share UUID;

COMMENT ON COLUMN public.payment_orders.referred_by_share IS
  '이 주문을 데려온 공유 링크의 story_shares.id. 토큰(비밀)이 아니라 id를 저장한다. FK 없음(원장은 5년 보존, 공유는 CASCADE 삭제).';

CREATE INDEX IF NOT EXISTS payment_orders_referred_idx
  ON public.payment_orders (referred_by_share) WHERE referred_by_share IS NOT NULL;


-- ── 바이럴 통계 — 귀속 기반 K를 함께 돌려준다 ─────────────────────────────────
-- 옛 `k_factor`(같은 기간 비율)를 지우지 않고 **나란히** 둔다:
--  · 귀속 K는 정확하지만 **세션을 넘긴 결제를 놓친다**(링크 보고 3일 뒤 결제 = 미귀속).
--  · 기간 비율 K는 부정확하지만 그 손실이 없다.
-- 둘을 같이 보면 "귀속이 얼마나 새는지"까지 읽힌다. 하나만 남기면 그 눈이 없어진다.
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
    AND created_at >= r.d_from AND created_at < r.d_to + 1;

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

REVOKE ALL ON FUNCTION public.admin_viral_stats(INT, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_viral_stats(INT, DATE, DATE) TO authenticated;
