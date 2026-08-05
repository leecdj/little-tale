-- =============================================================================
-- admin_user_stats — auth.users 접근 실패가 계기판 전체를 죽이지 않게 (2026-08-05)
-- 후속: 20260805000000 · reviewer 검수 [심각] 항목
-- =============================================================================
-- 무엇이 문제였나: `admin_user_stats`는 이 리포에서 **처음으로 `auth.users`를 직접 읽는**
--   함수다. 앞선 admin RPC들은 전부 JWT claim(`is_admin`)만 봤다. SECURITY DEFINER 소유자
--   (postgres)가 `auth.users`에 SELECT 권한을 갖는 것은 Supabase 관례상 거의 확실하지만
--   **이 프로젝트에서 실증된 적이 없다.**
--
-- 왜 "거의 확실"로 넘기지 않나: 계기판은 부분 실패를 허용하지 않는다
--   (`AdminDashboard.tsx`의 Promise.all — "반쯤 맞는 것보다 안 뜨는 게 낫다").
--   그래서 이 함수 하나가 권한 오류로 죽으면 **화풍·사용자 축만이 아니라 KPI·퍼널·단위경제·
--   바이럴까지 계기판 전부가 안 뜬다.** 런칭 D-12에 계기판 전면 블랙아웃은 감당할 수 없고,
--   막는 비용은 EXCEPTION 블록 하나다. 확률은 낮고 피해는 총체적이니 막는 쪽이 맞다.
--
-- 왜 0을 돌려주고 끝내지 않나: 그러면 "가입자 0명"과 "못 읽음"이 같은 화면이 된다.
--   계측이 조용히 죽는 것이 최악이므로 `available` 플래그로 **못 읽었다는 사실 자체를**
--   화면까지 올린다(화면은 숫자 대신 안내를 띄운다).
-- =============================================================================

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
  ok BOOLEAN := TRUE;
BEGIN
  PERFORM public.assert_admin();
  SELECT * INTO r FROM public.admin_range(p_days, p_from, p_to);
  span := GREATEST((r.d_to - r.d_from) + 1, 1);

  -- 🔴 auth.users 접근 전부를 한 블록에 가둔다. 여기서 무슨 일이 나든 이 함수는 **반드시
  --    JSONB를 돌려준다** — 예외가 밖으로 나가는 순간 계기판 전체가 함께 죽기 때문이다.
  BEGIN
    SELECT
      COUNT(*) FILTER (WHERE u.created_at >= r.d_from AND u.created_at < r.d_to + 1),
      COUNT(*) FILTER (WHERE u.created_at >= r.d_from - span AND u.created_at < r.d_from),
      COUNT(*),
      COUNT(*) FILTER (WHERE u.last_sign_in_at >= r.d_from AND u.last_sign_in_at < r.d_to + 1)
    INTO signups, signups_prev, total_real, active
    FROM auth.users u
    WHERE COALESCE(u.raw_app_meta_data ->> 'provider', 'anonymous') <> 'anonymous'
      AND u.deleted_at IS NULL;

    SELECT COALESCE(jsonb_object_agg(p, c), '{}'::jsonb) INTO provs
    FROM (
      SELECT COALESCE(u.raw_app_meta_data ->> 'provider', '?') AS p, COUNT(*) AS c
      FROM auth.users u
      WHERE COALESCE(u.raw_app_meta_data ->> 'provider', 'anonymous') <> 'anonymous'
        AND u.deleted_at IS NULL
      GROUP BY 1
    ) t;
  EXCEPTION
    -- 권한(42501)이든 컬럼 부재(42703)든 GoTrue 스키마 변경이든 전부 같은 결말로 접는다.
    -- 원인 구분은 화면이 할 일이 아니라 이 주석과 로그가 할 일이다.
    WHEN OTHERS THEN
      ok := FALSE;
      signups := 0; signups_prev := 0; total_real := 0; active := 0;
      provs := '{}'::jsonb;
  END;

  RETURN jsonb_build_object(
    'days', span,
    'since', r.d_from,
    -- false = 숫자가 0인 게 아니라 **못 읽었다**는 뜻. 화면은 이때 숫자를 보여주지 않는다.
    'available', ok,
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
