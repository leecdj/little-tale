-- =============================================================================
-- A/B 실험 결과 집계에 «시작» 열 추가 (2026-09-17) — 랜딩 가격 실험(편집장 결정 1-A)
-- =============================================================================
-- 2026-08-04 원본(20260804050000)은 페이월 실험을 전제해 «미리보기 → 결제»만 돌려줬다.
-- 랜딩 카피 실험은 그 분모가 틀리다 — 랜딩 문구가 움직이는 첫 지표는 «랜딩 방문 → 시작
-- 눌렀다»(story_start_clicked)이고, 미리보기까지 온 사람은 이미 그 문구를 지나온 뒤라
-- 차이가 희석된다. 그래서 `starts` 열을 더한다. 어느 열이 분모·분자인지는 SQL이 아니라
-- `src/lib/experiments.ts`의 `metric`이 실험마다 선언한다(판정 규칙과 같은 자리).
--
-- ⚠️ RETURNS TABLE의 열이 바뀌므로 CREATE OR REPLACE로는 안 된다(반환 타입 변경 불가) —
--    DROP 뒤 CREATE. 권한(REVOKE/GRANT)은 DROP과 함께 사라지므로 다시 건다.
-- 열 순서는 원본 네 열을 그대로 두고 **끝에** 붙인다 — 위치로 읽는 소비자가 없지만
-- (`adminDashboard.ts`는 이름으로 읽는다), 원본 열의 뜻·순서를 바꾸지 않는 편이 안전하다.
-- =============================================================================

DROP FUNCTION IF EXISTS public.admin_experiment_results(DATE, DATE);

CREATE FUNCTION public.admin_experiment_results(
  p_from DATE, p_to DATE DEFAULT NULL
)
RETURNS TABLE(
  variant TEXT, visits BIGINT, previews BIGINT, paywalls BIGINT, payments BIGINT, starts BIGINT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.assert_admin();
  RETURN QUERY
  SELECT fe.variant,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'landing_view'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'preview_reached'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'paywall_shown'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'payment_confirmed'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'story_start_clicked'), 0)::BIGINT
  FROM public.funnel_events fe
  WHERE fe.day >= p_from
    AND fe.day <= COALESCE(p_to, CURRENT_DATE)
    -- 실험에 속하지 않은 트래픽('none')은 비교 대상이 아니다. 넣으면 대조군이 두 개가 된다.
    AND fe.variant <> 'none'
  GROUP BY fe.variant
  ORDER BY 1;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_experiment_results(DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_experiment_results(DATE, DATE) TO authenticated;
