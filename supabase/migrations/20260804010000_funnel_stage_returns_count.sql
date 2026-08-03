-- =============================================================================
-- increment_funnel_stage: 증가 후 카운트를 돌려준다 (2026-08-04, 운영 계기판 2단계)
-- =============================================================================
-- 왜: 경보를 "임계에 정확히 닿을 때만" 보내려면 호출측이 **지금 몇 번째인지** 알아야 한다.
--     지금은 VOID라 호출측이 모르고, 그래서 매 발생마다 보내거나(스팸) 아예 못 보낸다.
--     읽어서 판단하는 방식(SELECT 후 비교)은 동시 호출에서 같은 값을 두 번 읽어 알림이
--     중복되므로, **증가와 같은 문장에서** RETURNING으로 받는다.
--
-- ⚠️ 반환 타입 변경이라 CREATE OR REPLACE로는 안 되고 DROP이 필요하다.
--    기존 호출측(`funnelCounter.ts`)은 결과를 무시하고 있어 무중단으로 안전하다.
-- =============================================================================

DROP FUNCTION IF EXISTS public.increment_funnel_stage(TEXT);

CREATE FUNCTION public.increment_funnel_stage(p_stage TEXT)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_count BIGINT;
BEGIN
  -- 쓰레기 키로 테이블이 팽창하지 않게 서버에서도 한 번 더 거른다
  -- (엣지 헬퍼의 ^[a-z0-9_]{1,40}$ 검증과 이중). 거부는 0을 돌려준다 —
  -- NULL이면 호출측 산술이 조용히 NaN이 되고, 그건 경보 침묵으로 이어진다.
  IF p_stage IS NULL OR p_stage !~ '^[a-z0-9_]{1,40}$' THEN
    RETURN 0;
  END IF;

  INSERT INTO public.funnel_events(day, stage, count) VALUES (CURRENT_DATE, p_stage, 1)
    ON CONFLICT (day, stage) DO UPDATE SET count = public.funnel_events.count + 1
    RETURNING count INTO new_count;

  RETURN new_count;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_funnel_stage(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_funnel_stage(TEXT) TO service_role;
