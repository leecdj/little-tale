-- CS-P0-002 — 안전 차단이 계기판과 Slack에 도달하게 한다.
--
-- 왜: `SAFETY_BLOCKED`는 3곳에서 throw되는데 **소비부가 0건**이었다. 부적절한 요청이
--     실제로 들어왔다는 유일한 증거인데 console.warn 한 줄로 끝나, ①오늘 몇 건인지 모르고
--     ②특정 사용자가 반복 시도하는지 모르고 ③필터를 고쳐도 나아졌는지 모른다.
--     근거: docs/audits/2026-08-08-child-safety.md CS-P0-002.
--
-- 단계 이름을 `err_safety_blocked`로 잡은 이유: 아래 WHERE의 `err\_%` 필터에 **자동으로 걸려**
-- 에러 피드에 새 조건을 안 붙여도 뜬다. 형제(err_image·err_book)와 명명도 일관된다.
--
-- 심각도 = warning. 그림 한 장 실패(err_image)와 같은 급이 아니라 더 중요하지만,
-- critical(1건부터 밤에 깨움)로 두면 오차단 하나에 새벽에 깨는 구조가 된다.
-- ⚠️ 발생률을 **한 번도 측정한 적이 없다**(이 커밋이 첫 측정이다). 런칭 후 노이즈로 판명되면
--    임계를 올리는 것이 맞고, 그 판단은 데이터가 쌓인 뒤에 한다.
--
-- 🔗 `_shared/alertPolicy.ts`의 WARNING_STAGES와 **같아야 한다**. alertPolicy.test.ts가
--    이 파일(정의가 가장 나중인 마이그레이션)을 읽어 동기화를 강제한다.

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
      WHEN SPLIT_PART(fe.stage,'__',1) IN ('err_image','err_book','budget_img_90','err_safety_blocked') THEN 'warning'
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
