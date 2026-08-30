-- =============================================================================
-- /admin 에러 피드가 **화면이 실제로 부르는 함수**를 고치게 한다 (2026-08-30)
-- =============================================================================
-- ## 무엇이 문제였나 — 세 번의 수리가 전부 죽은 함수에 들어갔다
--
-- `admin_error_feed`는 **오버로드가 둘**이었다.
--   · `admin_error_feed(INT)`            — 20260804000000이 만든 원본
--   · `admin_error_feed(INT, DATE, DATE)` — 20260804030000이 날짜 범위를 붙이며 만든 것
--
-- 화면은 후자만 부른다 — `src/lib/adminDashboard.ts`의 `fetchErrorFeed`가
-- `{p_days, p_from, p_to}`를 보낸다. 그런데 20260804030000이 `DROP ... (INT)`로 원본을
-- 지운 뒤, **이후 세 개의 마이그레이션이 `CREATE OR REPLACE ... (INT)`로 그것을 되살리며
-- 수리를 거기에 넣었다**:
--   · 20260813060000 — `err_safety_blocked`를 warning으로 (CS-P0-002)
--   · 20260815150000 — `crash_%`를 WHERE에 (「안 보면 계측이 orphan이다」)
--   · 20260830090000 — `img_ok_xprov`·`img_ok_portrait_xp`를 warning으로
--
-- 셋 다 **화면에 안 닿았다.** 라이브 DB에서 확인한 3-인자 본문(2026-08-30):
--   warning = ('err_image','err_book','budget_img_90')   ← err_safety_blocked 없음
--   WHERE   에 `crash\_%` 없음 · `hint_card_art_missing%`(접미사형) 없음
--   그리고 `SPLIT_PART` 없이 `fe.stage IN (...)` — 유입경로 접미사가 붙은
--   `err_payment__insta`는 **critical이 아니라 info로 표시**된다.
--
-- ## 왜 아무도 몰랐나 — 가드가 죽은 함수를 지키고 있었다
-- 테스트 셋(`alertPolicy.test.ts` · `safetyBlockedMetric.test.ts` · `crashKindWiring.test.ts`)이
-- 전부 「`admin_error_feed`를 정의한 **가장 최신 마이그레이션**」을 찾아 검사한다.
-- 그 최신본이 계속 1-인자였으므로 **가드는 통과하는데 화면은 안 바뀌는** 상태가 유지됐다.
-- 「존재=목표」 계약이 아니라 프록시였던 셈이다.
--
-- ⚠️ 슬랙은 무사했다 — 경보 판단은 `_shared/alertPolicy.ts`(TS)가 하고 이 SQL을 안 본다.
--    깨져 있던 것은 **/admin 화면의 심각도 표시**뿐이다.
--
-- ## 이 파일이 하는 것
--   ⑴ 화면이 부르는 3-인자 본체를 현행 규칙으로 맞춘다(SPLIT_PART · warning 6종 · WHERE 전량).
--   ⑵ **1-인자 오버로드를 지운다.** 진실을 하나로 만들지 않으면 다음 수리도 같은 곳에 들어간다.
--      리포 전수 확인: 프로덕션 호출부 0건(테스트가 마이그레이션 파일을 읽을 뿐).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_error_feed(
  p_days INT DEFAULT 3, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL
)
RETURNS TABLE(day DATE, stage TEXT, total BIGINT, severity TEXT)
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
  -- SPLIT_PART: 유입경로 접미사(`err_payment__insta`)를 벗겨 base 단계로 묶는다.
  -- 종전 3-인자 본문엔 이게 없어 접미사가 붙은 결제 실패가 info로 표시됐다.
  SELECT fe.day, SPLIT_PART(fe.stage, '__', 1), SUM(fe.count)::BIGINT,
    CASE
      WHEN SPLIT_PART(fe.stage,'__',1) IN ('err_login','err_payment','budget_img_100') THEN 'critical'
      -- img_ok_xprov·img_ok_portrait_xp = 「Gemini 두 모델이 다 실패했다」.
      -- 이름은 성공이지만 뜻은 사고다 (20260830090000 머리말).
      WHEN SPLIT_PART(fe.stage,'__',1) IN (
        'err_image','err_book','budget_img_90','err_safety_blocked',
        'img_ok_xprov','img_ok_portrait_xp'
      ) THEN 'warning'
      -- crash_* 는 여기로 떨어져 'info' — 20260815150000의 "심각도는 일부러 올리지 않는다".
      ELSE 'info'
    END
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
    AND (
      fe.stage LIKE 'err\_%'
      OR fe.stage LIKE 'error\_%'
      OR fe.stage LIKE 'budget\_%'
      OR fe.stage LIKE 'crash\_%'
      OR fe.stage LIKE 'book\_llm\_fallback%'
      OR fe.stage LIKE 'image\_retry\_clicked%'
      OR fe.stage LIKE 'hint\_card\_art\_missing%'
      -- ⚠️ `img\_ok\_%`로 넓히지 않는다 — 정상 카운터(img_ok_portrait·img_ok_fallback)까지
      --    끌려와 에러 피드가 일상 트래픽으로 덮인다. 두 단계만 통과시킨다.
      OR fe.stage LIKE 'img\_ok\_xprov%'
      OR fe.stage LIKE 'img\_ok\_portrait\_xp%'
    )
  GROUP BY 1, 2
  ORDER BY 1 DESC, 3 DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_error_feed(INT, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_error_feed(INT, DATE, DATE) TO authenticated;

-- 진실을 하나로. 이게 남아 있는 한 다음 수리도 여기 들어가고 화면은 또 안 바뀐다.
DROP FUNCTION IF EXISTS public.admin_error_feed(INT);

COMMENT ON FUNCTION public.admin_error_feed(INT, DATE, DATE) IS
  '/admin 에러·경보 피드 — **오버로드는 이것 하나뿐이다**(1-인자 판은 20260830100000이 지웠다). '
  '심각도 CASE는 _shared/alertPolicy.ts와 한 벌이고 alertPolicy.test.ts가 양방향 강제한다. '
  '1-인자 판을 다시 만들면 수리가 화면에 안 닿는 상태로 돌아간다 — adminErrorFeedSingleTruth 테스트가 막는다.';
