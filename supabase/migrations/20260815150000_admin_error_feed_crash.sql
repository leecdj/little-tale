-- =============================================================================
-- /admin 에러 피드가 `crash_*`를 보게 한다 — 안 보면 계측이 orphan이다 (2026-08-15)
-- =============================================================================
-- 같은 브랜치에서 `crash_*` 7종을 배선했는데(예상 밖 실패의 **종류**), 그 데이터가
-- `funnel_events`에는 쌓이지만 **/admin 어디에도 안 뜨는** 상태였다(검수 [심각]):
--   · `admin_error_feed`의 WHERE가 `err\_%`·`error\_%`·`budget\_%`… 만 통과시킨다
--     → `crash\_%`는 어느 패턴에도 안 걸려 에러 피드에서 통째로 빠진다
--   · `admin_funnel_stages`는 필터가 없어 집계는 되지만 rank 99라
--     화면이 걸러낸다(`AdminDashboard.tsx`의 `rows.filter(r => r.rank < 99)`)
-- 결과: `docs/DASHBOARD.md` §⑥의 수동 SQL을 **사람이 기억해서 돌려야만** 보였다.
-- 그런데 그 문서는 스스로를 "/admin이 안 뜰 때의 비상 경로"로 규정한다 — 즉 §⑥만
-- 관례를 깨고 "화면엔 없고 문서에만 있는" 섹션이 될 뻔했다.
--
-- 이 마이그레이션은 그 구멍 하나만 닫는다. **producer(계측)와 consumer(화면)를 잇는다.**
--
-- ## 심각도는 일부러 올리지 않는다 (info 유지)
-- `crash_render`(화면이 통째로 죽음)·`crash_server`(우리 5xx)는 경보 후보로 보이지만,
-- **발생률의 기준선이 아직 0이다** — 이 축은 오늘 처음 생겼다. 기준선 없이 임계를 걸면
-- 늑대가 되고, 늑대가 되면 아무도 안 본다(`patches/OBS-P0-002.md`가 같은 이유로
-- 테스트 모니터를 반드시 지우라고 못박는다). `err_safety_blocked`도 같은 순서를 밟았다.
--
-- 🔴 승격 조건을 미리 못박는다 — 다음 중 하나가 참이면 `crash_render`·`crash_server`를
--    `WARNING_STAGES`로 올린다(그때 **SQL의 CASE와 `alertPolicy.ts`를 함께** 고친다 —
--    `alertPolicy.test.ts`가 둘의 동기화를 강제한다):
--      ⒜ 주간 `crash_render` 또는 `crash_server`가 3세션 이상
--      ⒝ 런칭 후 첫 주가 지나 기준선이 생겼을 때
--
-- ## 왜 severity CASE를 안 고치나
-- 안 고치면 `ELSE 'info'`로 떨어진다 — 그것이 위 판단의 구현이다. 즉 이 파일은
-- **WHERE 한 줄만** 바꾼다. 심각도 정책을 건드리지 않으므로 `alertPolicy.ts`와의
-- 동기화도 그대로 유지된다(양쪽 다 `crash_*`를 모른다 = info).
-- =============================================================================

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
      -- crash_* 는 여기로 떨어져 'info'가 된다 — 위 "심각도는 일부러 올리지 않는다" 참조.
      ELSE 'info'
    END
  FROM public.funnel_events fe
  WHERE fe.day >= CURRENT_DATE - (d - 1)
    AND (
      fe.stage LIKE 'err\_%'
      OR fe.stage LIKE 'error\_%'
      OR fe.stage LIKE 'budget\_%'
      -- [2026-08-15] 예상 밖 실패의 종류. 이 줄이 없으면 계측이 화면에 안 닿는다.
      OR fe.stage LIKE 'crash\_%'
      OR fe.stage LIKE 'book\_llm\_fallback%'
      OR fe.stage LIKE 'image\_retry\_clicked%'
      OR fe.stage LIKE 'hint\_card\_art\_missing%'
    )
  GROUP BY 1, 2
  ORDER BY 1 DESC, 3 DESC;
END;
$$;

COMMENT ON FUNCTION public.admin_error_feed(INT) IS
  '/admin 에러·경보 피드. 통과 패턴에 crash_%가 포함돼야 예상 밖 실패의 종류가 화면에 뜬다 '
  '(migration 20260815150000). 심각도 CASE는 alertPolicy.ts와 한 벌 — 한쪽만 고치면 '
  '화면은 빨간데 Slack은 조용한 상태가 된다(alertPolicy.test.ts가 강제).';
