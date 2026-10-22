-- [2026-10-22 계기판 회신 B] 관리자 «두 테스트» 탭의 원본 — 기질 리포트(creport_*) · 양육 테스트(ptest_*) 깔때기를
-- **출처(source)별로** 돌려준다. 계측은 세션 단위 숫자뿐이라(PII 0) «이 테스트 손님이 책을 끝냈나»를 잇는 끈은
-- 출처 하나다 — 그래서 책 완성·결제 단계도 같은 출처 축으로 함께 돌려준다.
--
-- 왜 새 함수인가: `admin_funnel_stages` 는 출처를 접어 합계만 준다(테스트 손님의 책 완성을 랜딩 손님과 못 가른다).
-- 그 함수의 허용 목록·순위는 건드리지 않는다(손님 흐름 탭 그대로).
--
-- 돌려주는 단계(닫힌 목록 — 계기판이 모르는 단계가 섞이지 않게):
--   테스트: *_view · *_started · *_done · *_cta_* · *_landed(리포트에서 눌러 랜딩에 도착) · *_type_* · *_fit_*
--   이어지는 길: creation_form_started(★1) · quick_book_ready · together_book_ready(책 완성 — 클라 단계라 출처를 싣는다)
--                · payment_confirmed(서버 단계 — 출처는 주문 원장의 funnel_source)
--   ⚠️ book_completed 는 서버가 출처 없이(direct) 쏘므로 쓰지 않는다.
-- 문항·점수·축 분포(ptest_item_* · ptest_score_* · ptest_lead|talk_*)는 뺀다 — 이 탭의 질문이 아니다(DASHBOARD ⑤-1 이 읽는다).

CREATE OR REPLACE FUNCTION public.admin_tests_funnel(
  p_days INT DEFAULT 7, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL
)
RETURNS TABLE(source TEXT, stage TEXT, total BIGINT)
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
  SELECT fe.source, fe.stage, SUM(fe.count)::BIGINT
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
    AND (
      fe.stage IN (
        'creport_view', 'creport_started', 'creport_done', 'creport_cta_quick', 'creport_cta_clicked', 'creport_landed',
        'creport_fit_yes', 'creport_fit_no',
        'creport_type_explorer', 'creport_type_pioneer', 'creport_type_artist', 'creport_type_observer',
        'ptest_view', 'ptest_started', 'ptest_done', 'ptest_cta_clicked', 'ptest_landed',
        'ptest_fit_yes', 'ptest_fit_no',
        'ptest_type_care', 'ptest_type_empathy', 'ptest_type_effort', 'ptest_type_autonomy',
        'creation_form_started', 'quick_book_ready', 'together_book_ready', 'payment_confirmed'
      )
    )
  GROUP BY fe.source, fe.stage
  ORDER BY 1, 2;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_tests_funnel(INT, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_tests_funnel(INT, DATE, DATE) TO authenticated;
