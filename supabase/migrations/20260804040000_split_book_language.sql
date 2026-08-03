-- =============================================================================
-- 방문자 시장 ≠ 책 언어 — 한 컬럼에 섞인 두 축을 가른다 (2026-08-04)
-- =============================================================================
-- 왜: 이 제품의 언어 선택은 **"채팅은 한국어, 책만 다른 언어"**다(편집장 확인).
--   즉 한국 부모가 영어 책을 고를 수 있고, 그때 두 값이 서로 다르다:
--     · 방문자 시장  = ko  (브라우저 언어 — 이 사람이 어디서 왔나)
--     · 책 언어      = en  (무엇을 만들어 달라 했나)
--
--   지금은 둘 다 `market`에 들어간다. 국내 트래픽만 있는 동안은 티가 안 나지만,
--   **해외를 여는 순간 시장별 퍼널이 어긋난다** — 같은 사람이 landing_view에서는 ko,
--   book_authored에서는 en으로 세어져 분모와 분자가 다른 사람을 가리킨다.
--   그때 고치면 이미 섞인 과거 데이터는 되돌릴 수 없다. 트래픽이 오기 전에 가른다.
--
-- 두 축이 답하는 질문이 애초에 다르다:
--   · market    → "어느 나라를 열 가치가 있나"
--   · book_lang → "번역할 가치가 있나" (지금 당장 답이 나오는 쪽)
-- =============================================================================

ALTER TABLE public.funnel_events
  -- 'none' = 책과 무관한 이벤트(방문·결제 등). 책 이벤트만 실제 언어를 갖는다.
  ADD COLUMN IF NOT EXISTS book_lang TEXT NOT NULL DEFAULT 'none';

ALTER TABLE public.funnel_events DROP CONSTRAINT IF EXISTS funnel_events_pkey;

-- 이미 쌓인 책 이벤트는 `market`에 **책 언어**가 들어가 있다(20260804020000 배선).
-- 그대로 두면 방문자 시장 표에 "영어권 방문자 N명"이라는 거짓이 남는다 → 옮긴다.
UPDATE public.funnel_events
SET book_lang = market,
    market    = 'unknown'
WHERE (stage = 'book_authored' OR stage LIKE 'book\_llm\_fallback%' OR stage = 'book_completed')
  AND market <> 'unknown';

ALTER TABLE public.funnel_events
  ADD CONSTRAINT funnel_events_pkey
  PRIMARY KEY (day, hour, stage, source, variant, market, book_lang);

COMMENT ON COLUMN public.funnel_events.book_lang IS
  '사용자가 고른 **책 언어**. 방문자 시장(market)과 다른 축이다 — 채팅은 한국어로 하고 책만 다른 언어를 고를 수 있다. none = 책과 무관한 이벤트.';


-- ── 증가 RPC — 6차원 ─────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.increment_funnel_stage_dim(
  p_stage TEXT, p_hour SMALLINT, p_source TEXT, p_variant TEXT, p_market TEXT, p_book_lang TEXT
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hour SMALLINT; v_source TEXT; v_variant TEXT; v_market TEXT; v_book TEXT; new_count BIGINT;
BEGIN
  IF p_stage IS NULL OR p_stage !~ '^[a-z0-9_]{1,40}$' THEN
    RETURN 0;
  END IF;

  -- 차원은 거부하지 않고 안전값으로 접는다 — 하나가 이상하다고 카운트를 버리면
  -- 분모가 사라져 퍼널 전체가 거짓말이 된다.
  v_hour    := CASE WHEN p_hour BETWEEN 0 AND 23 THEN p_hour ELSE -1 END;
  v_source  := CASE WHEN p_source  ~ '^[a-z0-9]{1,12}$'  THEN p_source  ELSE 'direct'  END;
  v_variant := CASE WHEN p_variant ~ '^[a-z0-9_]{1,24}$' THEN p_variant ELSE 'none'    END;
  v_market  := CASE WHEN p_market  ~ '^[a-z]{2,8}$'      THEN p_market  ELSE 'unknown' END;
  v_book    := CASE WHEN p_book_lang ~ '^[a-z]{2,8}$'    THEN p_book_lang ELSE 'none'  END;

  INSERT INTO public.funnel_events(day, hour, stage, source, variant, market, book_lang, count)
  VALUES (CURRENT_DATE, v_hour, p_stage, v_source, v_variant, v_market, v_book, 1)
  ON CONFLICT (day, hour, stage, source, variant, market, book_lang)
    DO UPDATE SET count = public.funnel_events.count + 1
  RETURNING count INTO new_count;

  RETURN new_count;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_funnel_stage_dim(TEXT, SMALLINT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_funnel_stage_dim(TEXT, SMALLINT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- 구 5인자 버전은 **남긴다** — 마이그레이션과 Edge 배포 사이 시차 동안 라이브 Edge가
-- 옛 시그니처로 부른다. 지우면 그 창 동안 계측이 통째로 죽는다(bumpFunnel이 실패를 삼킨다).
CREATE OR REPLACE FUNCTION public.increment_funnel_stage_dim(
  p_stage TEXT, p_hour SMALLINT, p_source TEXT, p_variant TEXT, p_market TEXT
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN public.increment_funnel_stage_dim(p_stage, p_hour, p_source, p_variant, p_market, 'none');
END;
$$;

REVOKE ALL ON FUNCTION public.increment_funnel_stage_dim(TEXT, SMALLINT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_funnel_stage_dim(TEXT, SMALLINT, TEXT, TEXT, TEXT) TO service_role;


-- ── 시장별(방문자) — 책 언어를 섞지 않는다 ────────────────────────────────────
-- 폴백률을 여기서 뺀다: 폴백은 **책 언어**의 성질이지 방문자 시장의 성질이 아니다.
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
  GROUP BY fe.market
  ORDER BY 2 DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_market_stats(INT, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_market_stats(INT, DATE, DATE) TO authenticated;


-- ── 책 언어별 — **번역할 가치가 있나**에 지금 답하는 표 ────────────────────────
-- 해외를 안 열어도 데이터가 쌓인다: 한국 부모가 어떤 언어의 책을 원하는지가 여기 남는다.
--
-- ⚠️ `authored`를 "좋은 신호"로 읽으면 안 된다. 결정론 저작은 언어를 보지 않으므로
--    (`companionBook.ts`에 language 분기 0건) 비한국어에서 authored가 오르는 것은
--    "그 언어로 잘 만들었다"가 아니라 **"고른 언어와 다른 언어로 나갔다"**는 뜻이다.
--    번역이 붙기 전까지 이 열은 품질이 아니라 **수요**를 읽는 데만 쓴다.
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

  SELECT COALESCE(SUM(count), 0) INTO total
  FROM public.funnel_events
  WHERE day BETWEEN r.d_from AND r.d_to
    AND book_lang <> 'none'
    AND (stage = 'book_authored' OR stage LIKE 'book\_llm\_fallback%');

  RETURN QUERY
  SELECT fe.book_lang,
    SUM(fe.count) FILTER (WHERE fe.stage = 'book_authored' OR fe.stage LIKE 'book\_llm\_fallback%')::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'book_authored'), 0)::BIGINT,
    COALESCE(SUM(fe.count) FILTER (WHERE fe.stage LIKE 'book\_llm\_fallback%'), 0)::BIGINT,
    ROUND(
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage LIKE 'book\_llm\_fallback%'), 0) * 100.0
      / NULLIF(SUM(fe.count) FILTER (WHERE fe.stage = 'book_authored' OR fe.stage LIKE 'book\_llm\_fallback%'), 0), 1),
    -- 전체 책 중 이 언어의 비중 = "번역할 가치가 있나"의 답.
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
