-- =============================================================================
-- 고침: admin_book_language_stats — column reference "book_lang" is ambiguous
-- =============================================================================
-- 원인: `RETURNS TABLE(book_lang TEXT, ...)`의 **OUT 파라미터**와 테이블 컬럼 이름이
--   같은데, 합계를 구하는 서브쿼리에서 별칭 없이 `book_lang`을 썼다. plpgsql은 그 이름을
--   OUT 변수로도, 컬럼으로도 해석할 수 있어 거부한다.
--
-- 왜 다른 함수는 멀쩡했나: 나머지는 전부 `fe.` 별칭을 붙였는데 **이 서브쿼리 하나만**
--   FROM에 별칭을 안 줬다. 같은 실수를 막으려면 규칙은 하나다 —
--   **OUT 이름과 컬럼 이름이 겹치는 함수에서는 모든 컬럼 참조에 별칭을 붙인다.**
--
-- 검증 방법(이 버그를 찾은 방법): 마이그레이션 안에서 `request.jwt.claims`를 관리자
--   이메일로 설정하고 admin RPC 13개를 **전부 실제로 실행**했다. 존재 확인(PGRST202)만으로는
--   이 종류의 런타임 오류를 못 잡는다 — 함수는 있는데 부르면 깨지는 상태였다.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_book_language_stats(
  p_days INT DEFAULT 30, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL
)
RETURNS TABLE(
  book_lang TEXT, books BIGINT, authored BIGINT, fallback BIGINT,
  fallback_rate NUMERIC, share NUMERIC
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r RECORD; total BIGINT;
BEGIN
  PERFORM public.assert_admin();
  SELECT * INTO r FROM public.admin_range(p_days, p_from, p_to);

  -- 🔴 별칭 필수 — 여기가 깨졌던 자리다.
  SELECT COALESCE(SUM(t.count), 0) INTO total
  FROM public.funnel_events t
  WHERE t.day BETWEEN r.d_from AND r.d_to
    AND t.book_lang <> 'none'
    AND (t.stage = 'book_authored' OR t.stage LIKE 'book\_llm\_fallback%');

  RETURN QUERY
  SELECT fe.book_lang,
    SUM(fe.count) FILTER (WHERE fe.stage = 'book_authored' OR fe.stage LIKE 'book\_llm\_fallback%')::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'book_authored'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage LIKE 'book\_llm\_fallback%'), 0)::BIGINT,
    ROUND(
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage LIKE 'book\_llm\_fallback%'), 0) * 100.0
      / NULLIF(SUM(fe.count) FILTER (WHERE fe.stage = 'book_authored' OR fe.stage LIKE 'book\_llm\_fallback%'), 0), 1),
    ROUND(
      SUM(fe.count) FILTER (WHERE fe.stage = 'book_authored' OR fe.stage LIKE 'book\_llm\_fallback%') * 100.0
      / NULLIF(total, 0), 1)
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
    AND fe.book_lang <> 'none'
  GROUP BY fe.book_lang
  ORDER BY 2 DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_book_language_stats(INT, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_book_language_stats(INT, DATE, DATE) TO authenticated;
