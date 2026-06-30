-- =============================================================================
-- TTS 비용 가드 — 질문 읽어주기(kind:question) 호출 카운터 (3겹 가드)
-- =============================================================================
-- bucket 예: global:2026-07-01 / ip:1.2.3.4:202607011230 / story:<storyId>
-- 엣지(service_role)만 increment_tts_counters RPC로 증가. 클라이언트 직접 접근 차단(RLS, 정책 없음).
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.tts_usage (
  bucket     TEXT PRIMARY KEY,
  count      INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.tts_usage ENABLE ROW LEVEL SECURITY;
-- 정책 없음 → anon/authenticated 직접 접근 0. service_role(RLS 우회)만 RPC 통해 사용.

-- 세 버킷을 원자적으로 +1 후 카운트 반환. 첫 호출은 1(insert count=1), 이후 conflict 시 +1.
CREATE OR REPLACE FUNCTION public.increment_tts_counters(
  p_global TEXT, p_ip TEXT, p_story TEXT
) RETURNS TABLE(global_count INT, ip_count INT, story_count INT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE g INT; i INT; s INT;
BEGIN
  INSERT INTO public.tts_usage(bucket, count) VALUES (p_global, 1)
    ON CONFLICT (bucket) DO UPDATE SET count = public.tts_usage.count + 1
    RETURNING count INTO g;
  INSERT INTO public.tts_usage(bucket, count) VALUES (p_ip, 1)
    ON CONFLICT (bucket) DO UPDATE SET count = public.tts_usage.count + 1
    RETURNING count INTO i;
  INSERT INTO public.tts_usage(bucket, count) VALUES (p_story, 1)
    ON CONFLICT (bucket) DO UPDATE SET count = public.tts_usage.count + 1
    RETURNING count INTO s;
  RETURN QUERY SELECT g, i, s;
END;
$$;

-- 클라이언트 롤에는 실행권 회수, service_role만 실행.
REVOKE ALL ON FUNCTION public.increment_tts_counters(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_tts_counters(TEXT, TEXT, TEXT) TO service_role;

-- 스테일 행 정리(선택): pg_cron 가능 시 일일 삭제. 행은 작아(텍스트+int) 누적돼도 무해.
-- 미사용 시 운영에서 주기적으로: DELETE FROM public.tts_usage WHERE created_at < now() - INTERVAL '2 days';
