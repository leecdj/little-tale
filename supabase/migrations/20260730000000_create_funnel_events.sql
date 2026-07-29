-- =============================================================================
-- 서버측 익명 퍼널 카운터 (2026-07-29 마케팅 감사 F4 · remediation W3-3 옵션 b)
-- =============================================================================
-- 일자×단계 집계만 저장한다. 유저 식별자·IP·스토리ID 없음 = PII 0.
-- 개인정보 처리방침 "광고·행태 추적 도구를 사용하지 않습니다"와 충돌하지 않는 근거:
-- 클라이언트 코드·쿠키·SDK 0, 개인 단위 행태 프로필 불가능한 서버 집계 카운터다.
-- 읽기: 운영자 SQL만(정책 없음). 쓰기: 엣지(service_role)의 RPC만.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.funnel_events (
  day    DATE   NOT NULL,
  stage  TEXT   NOT NULL,
  count  BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (day, stage)
);

ALTER TABLE public.funnel_events ENABLE ROW LEVEL SECURITY;
-- 정책 없음 → anon/authenticated 직접 접근 0 (tts_usage와 동일 구조).

CREATE OR REPLACE FUNCTION public.increment_funnel_stage(p_stage TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- 쓰레기 키로 테이블이 팽창하지 않게 서버에서도 한 번 더 거른다
  -- (엣지 헬퍼의 ^[a-z0-9_]{1,40}$ 검증과 이중).
  IF p_stage IS NULL OR p_stage !~ '^[a-z0-9_]{1,40}$' THEN
    RETURN;
  END IF;
  INSERT INTO public.funnel_events(day, stage, count) VALUES (CURRENT_DATE, p_stage, 1)
    ON CONFLICT (day, stage) DO UPDATE SET count = public.funnel_events.count + 1;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_funnel_stage(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_funnel_stage(TEXT) TO service_role;
