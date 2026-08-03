-- =============================================================================
-- A/B 실험 결과 집계 (2026-08-04) — 설계 §4
-- =============================================================================
-- 이 함수는 **판정하지 않는다.** 군별 원수만 돌려주고, "이겼다고 말해도 되는가"는
-- `src/lib/experiments.ts`의 `experimentVerdict`가 정한다.
--
-- 왜 판정을 SQL에 두지 않는가:
--  1. **테스트할 수 없다.** 3명 대 1명을 보고 승자를 선언하는 실수는 조용하고 비싸다 —
--     그 잘못된 결론으로 제품을 바꾸고, 되돌릴 근거조차 남지 않는다.
--  2. 화면과 AI 답변이 각자 계산하면 두 창구가 다른 승자를 말한다.
--
-- 구간(p_from~p_to)은 **실험의 기간**이다. 레지스트리의 startsOn/endsOn을 그대로 넘긴다 —
-- 안 그러면 이전 실험의 'control'과 이번 실험의 'control'이 한 줄로 합쳐진다.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_experiment_results(
  p_from DATE, p_to DATE DEFAULT NULL
)
RETURNS TABLE(
  variant TEXT, visits BIGINT, previews BIGINT, paywalls BIGINT, payments BIGINT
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
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'payment_confirmed'), 0)::BIGINT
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
