-- =============================================================================
-- 계기판 두 축 추가 — 화풍별 결제율 · 사용자(정식 가입) (2026-08-05)
-- 결정 브리프 2026-08-05 §5-A, §4-A
-- =============================================================================
-- 왜 지금인가: 런칭 직전 전면 리셋을 앞두고 있다. 리셋 **이후**에 이 축을 붙이면
--   런칭 첫 주 — 유입이 가장 많고 가설이 가장 많이 깨지는 구간 — 의 데이터가 축 없이
--   쌓인다. 계측은 소급이 안 된다(20260804020000의 같은 이유).
--
-- 화풍이 왜 의미 있는 축인가: 화풍은 **사용자가 고르지 않는다.** StoryStudio가
--   `pickRandomStyleIdx(Math.random())`로 무작위 배정한다(src/pages/StoryStudio.tsx:681).
--   즉 이 축은 취향 비교가 아니라 **무작위 배정 실험**이다 — 교란 없이 인과를 읽을 수 있다.
--   (사용자가 골랐다면 "크레용을 고르는 사람"과 "3D를 고르는 사람"이 애초에 다른 사람이라
--    결제율 차이를 화풍 탓으로 돌릴 수 없다.)
-- =============================================================================


-- ── 1. stories.art_style_index ───────────────────────────────────────────────
-- 왜 실컬럼인가: 지금 화풍은 `story_bible.visualAnchor.artStyle`에 **프롬프트 산문**으로만
--   남는다(src/lib/bookTypes.ts:176). 그 문구는 이미지 튜닝 때마다 바뀌는 값이라,
--   문자열 접두사로 집계하면 문구를 한 번 손보는 날 조용히 전부 '알 수 없음'이 된다.
--   인덱스는 슬롯 번호라 문구와 독립이다.
ALTER TABLE public.stories
  ADD COLUMN IF NOT EXISTS art_style_index SMALLINT;

-- 상한을 3으로 못박지 않는 이유: 슬롯이 늘면(현재 3) 제약이 먼저 깨져 저장이 실패한다.
-- 음수만 막으면 오타는 잡히고 확장은 안 막힌다.
ALTER TABLE public.stories DROP CONSTRAINT IF EXISTS stories_art_style_index_check;
ALTER TABLE public.stories
  ADD CONSTRAINT stories_art_style_index_check
  CHECK (art_style_index IS NULL OR art_style_index >= 0);

-- 🔴 이 GRANT가 빠지면 **화풍 저장만 실패하는 게 아니라 자동저장 UPDATE 전체가 실패한다.**
-- 20260711000000이 테이블 UPDATE를 회수하고 컬럼 목록만 재부여했기 때문 — 그 파일이
-- 스스로 경고한 "컬럼 추가 때마다 조용히 깨지는 지뢰"가 바로 이 자리다.
GRANT UPDATE (art_style_index) ON public.stories TO authenticated;

COMMENT ON COLUMN public.stories.art_style_index IS
  '캐릭터 화풍 슬롯(0=3D CGI, 1=2D 애니, 2=크레용). 사용자 선택이 아니라 StoryStudio의 무작위 배정이라 결제율 비교가 인과적으로 읽힌다. NULL = 이 컬럼 도입(2026-08-05) 이전에 만들어진 책.';

-- 집계는 항상 "최근 N일 × 화풍"이라 이 순서가 실제 조회 경로다.
CREATE INDEX IF NOT EXISTS stories_created_style_idx
  ON public.stories (created_at DESC, art_style_index);


-- ── 2. 화풍별 결제율 ─────────────────────────────────────────────────────────
-- 미기록(NULL)도 **한 줄로 함께 돌려준다.** 빼면 분모가 조용히 줄어 커버리지가 숨는다
-- (시장별 표에서 배운 것 — 못 잰 양을 드러내는 편이 낫다).
CREATE OR REPLACE FUNCTION public.admin_art_style_stats(
  p_days INT DEFAULT 30, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL
)
RETURNS TABLE(
  style_index SMALLINT, books BIGINT, paid BIGINT, conversion NUMERIC, share NUMERIC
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

  SELECT COUNT(*) INTO total
  FROM public.stories s
  WHERE s.created_at >= r.d_from AND s.created_at < r.d_to + 1;

  RETURN QUERY
  SELECT
    s.art_style_index,
    COUNT(*)::BIGINT,
    COUNT(*) FILTER (WHERE s.payment_status = 'paid')::BIGINT,
    ROUND(COUNT(*) FILTER (WHERE s.payment_status = 'paid') * 100.0 / NULLIF(COUNT(*), 0), 2),
    ROUND(COUNT(*) * 100.0 / NULLIF(total, 0), 1)
  FROM public.stories s
  WHERE s.created_at >= r.d_from AND s.created_at < r.d_to + 1
  GROUP BY s.art_style_index
  ORDER BY s.art_style_index NULLS LAST;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_art_style_stats(INT, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_art_style_stats(INT, DATE, DATE) TO authenticated;


-- ── 3. 사용자 축 — 정식 가입만 ───────────────────────────────────────────────
-- 왜 정식 계정만인가: 이 제품은 익명 인증을 쓰므로 auth.users 대부분이 익명 세션이다.
--   그걸 "신규 유저"로 세면 퍼널의 landing_view와 같은 말이 되고, 정작 궁금한
--   "가입 벽까지 온 사람"은 그 숫자에 묻힌다(결정 브리프 §4-A).
--
-- 익명 판별에 `is_anonymous` 컬럼을 쓰지 않는다: GoTrue 버전에 따라 없을 수 있어
--   함수 생성 자체가 실패한다. `raw_app_meta_data->>'provider'`는 전 버전에 있고
--   익명 로그인은 항상 'anonymous'다.
--
-- 반환은 전부 집계다 — 개인 행(이메일·id)은 나가지 않는다.
CREATE OR REPLACE FUNCTION public.admin_user_stats(
  p_days INT DEFAULT 30, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r RECORD; span INT;
  signups BIGINT; signups_prev BIGINT; total_real BIGINT; active BIGINT; provs JSONB;
BEGIN
  PERFORM public.assert_admin();
  SELECT * INTO r FROM public.admin_range(p_days, p_from, p_to);
  span := GREATEST((r.d_to - r.d_from) + 1, 1);

  SELECT
    COUNT(*) FILTER (WHERE u.created_at >= r.d_from AND u.created_at < r.d_to + 1),
    -- 직전 동일 길이 구간. "늘었나 줄었나"는 절대값보다 이 대조가 답한다.
    COUNT(*) FILTER (WHERE u.created_at >= r.d_from - span AND u.created_at < r.d_from),
    COUNT(*),
    -- 최근 활성 = 이 구간에 로그인한 정식 계정. 가입일과 무관하다(재방문을 잡는 축).
    COUNT(*) FILTER (WHERE u.last_sign_in_at >= r.d_from AND u.last_sign_in_at < r.d_to + 1)
  INTO signups, signups_prev, total_real, active
  FROM auth.users u
  WHERE COALESCE(u.raw_app_meta_data ->> 'provider', 'anonymous') <> 'anonymous'
    AND u.deleted_at IS NULL;

  -- 로그인 방식은 **누적** 기준이다. 구간으로 쪼개면 가입이 하루 몇 건인 시기에
  -- 전부 0이 되어 "카카오가 되긴 하나"조차 못 읽는다.
  SELECT COALESCE(jsonb_object_agg(p, c), '{}'::jsonb) INTO provs
  FROM (
    SELECT COALESCE(u.raw_app_meta_data ->> 'provider', '?') AS p, COUNT(*) AS c
    FROM auth.users u
    WHERE COALESCE(u.raw_app_meta_data ->> 'provider', 'anonymous') <> 'anonymous'
      AND u.deleted_at IS NULL
    GROUP BY 1
  ) t;

  RETURN jsonb_build_object(
    'days', span,
    'since', r.d_from,
    'signups', COALESCE(signups, 0),
    'signups_prev', COALESCE(signups_prev, 0),
    'total_real', COALESCE(total_real, 0),
    'active', COALESCE(active, 0),
    'providers', provs,
    'generated_at', NOW()
  );
END;
$$;
REVOKE ALL ON FUNCTION public.admin_user_stats(INT, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_user_stats(INT, DATE, DATE) TO authenticated;
