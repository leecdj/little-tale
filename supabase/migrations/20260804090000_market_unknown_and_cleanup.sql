-- =============================================================================
-- 시장 표에서 '측정 이전'을 걷어낸다 + 검증용 테스트 행 제거 (2026-08-04)
-- =============================================================================
-- 편집장 지적: "ko/en 나누는 게 정합한지 봐라, 좀 이상한데." — 맞았다. 실측해 보니 둘이었다.
--
-- ① **테스트 오염**: 배포 실측 때 curl로 넣은 2행(`mkt=ja/landing_view`,
--    `mkt=ko/preview_reached`)이 시장 표에 **진짜 방문자처럼** 떴다. 계기판의 첫 데이터가
--    가짜였던 셈이라, 보는 사람이 "일본에서 1명 왔네"로 읽는다. 지운다.
--
-- ② **'unknown'이 1위 시장으로 보인다**: 467건이 전부 차원화 **이전** 백필분인데
--    (`hour = -1`), 시장별 표에서는 `unknown`이라는 이름의 시장 한 줄로 뜬다.
--    "어느 나라를 열 가치가 있나"에 답해야 할 표가 "측정 이전 데이터가 제일 많다"고
--    답하고 있었다 — 질문과 답이 어긋난 것이다.
--
--    → `admin_market_stats`에서 `unknown`을 **순위에서 빼고**, 몇 건인지는 따로 돌려준다.
--      숨기지 않는 이유: 안 보이면 "왜 합계가 안 맞지"가 되고, 그건 더 나쁜 혼란이다.
-- =============================================================================

-- ① 검증용으로 넣은 행 제거. 정확한 튜플만 지운다(범위 삭제 금지 — 실데이터와 섞여 있다).
DELETE FROM public.funnel_events
WHERE (day = DATE '2026-08-03' AND hour = 7  AND stage = 'landing_view'
       AND source = 'insta' AND market = 'ja'  AND book_lang = 'none' AND count = 1)
   OR (day = DATE '2026-08-03' AND hour = 11 AND stage = 'preview_reached'
       AND source = 'kakao' AND market = 'ko' AND book_lang = 'none' AND count = 1);


-- ② 시장 표 — 'unknown'은 시장이 아니라 **측정 상태**다.
DROP FUNCTION IF EXISTS public.admin_market_stats(INT, DATE, DATE);
CREATE FUNCTION public.admin_market_stats(
  p_days INT DEFAULT 30, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL
)
RETURNS TABLE(market TEXT, visits BIGINT, previews BIGINT, payments BIGINT, conversion NUMERIC)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r RECORD;
BEGIN
  PERFORM public.assert_admin();
  SELECT * INTO r FROM public.admin_range(p_days, p_from, p_to);
  RETURN QUERY
  SELECT fe.market,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'landing_view'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'preview_reached'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'payment_confirmed'), 0)::BIGINT,
    ROUND(
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'payment_confirmed'), 0) * 100.0
      / NULLIF(COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'preview_reached'), 0), 0), 2)
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
    -- 🔴 'unknown'은 나라가 아니라 "아직 못 잰 것"이다. 순위에 끼면 표가 질문에 답하지 않는다.
    AND fe.market <> 'unknown'
  GROUP BY fe.market
  ORDER BY 2 DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_market_stats(INT, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_market_stats(INT, DATE, DATE) TO authenticated;


-- ③ 계측 커버리지 — "이 표가 얼마나 믿을 만한가"를 화면이 스스로 말할 수 있게.
--    숨기는 대신 **얼마나 못 쟀는지**를 보여준다. 커버리지가 낮은데 시장 표를 믿으면
--    표본 몇 건으로 나라를 고르게 된다.
CREATE OR REPLACE FUNCTION public.admin_dimension_coverage(
  p_days INT DEFAULT 30, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r RECORD; total BIGINT; measured BIGINT; mkt BIGINT; books BIGINT; book_tagged BIGINT;
BEGIN
  PERFORM public.assert_admin();
  SELECT * INTO r FROM public.admin_range(p_days, p_from, p_to);

  SELECT
    COALESCE(SUM(count), 0),
    -- hour >= 0 = 차원화 이후에 들어온 이벤트. 이전 데이터는 축이 비어 있는 게 정상이다.
    COALESCE(SUM(count) FILTER (WHERE hour >= 0), 0),
    COALESCE(SUM(count) FILTER (WHERE market <> 'unknown'), 0),
    COALESCE(SUM(count) FILTER (WHERE stage = 'book_authored' OR stage LIKE 'book\_llm\_fallback%'), 0),
    COALESCE(SUM(count) FILTER (WHERE (stage = 'book_authored' OR stage LIKE 'book\_llm\_fallback%')
                                  AND book_lang <> 'none'), 0)
  INTO total, measured, mkt, books, book_tagged
  FROM public.funnel_events
  WHERE day BETWEEN r.d_from AND r.d_to;

  RETURN jsonb_build_object(
    'total', total,
    'measured', measured,
    'legacy', total - measured,
    'market_tagged', mkt,
    'market_coverage', ROUND(mkt * 100.0 / NULLIF(measured, 0), 1),
    'books', books,
    'book_lang_tagged', book_tagged,
    'book_lang_coverage', ROUND(book_tagged * 100.0 / NULLIF(books, 0), 1)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_dimension_coverage(INT, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_dimension_coverage(INT, DATE, DATE) TO authenticated;
