-- =============================================================================
-- 퍼널의 척도를 통일한다 — 지금은 세션과 이벤트가 한 줄에 섞여 있다 (2026-08-04)
-- =============================================================================
-- 편집장 지적: "다른 모든 데이터는 정합한가." 실측하니 **아니었다.**
--
-- 프로덕션 실수치:
--     landing_view        105   (클라 · 세션당 1회)
--     story_start_clicked  25   (클라 · 세션당 1회)
--     chat_q2              34   (서버 · **매 발생**)   ← 시작보다 크다
--
-- `chat_q*`는 "질문에 답한 횟수"이고 `story_start_clicked`는 "시작을 누른 세션 수"다.
-- 척도가 다른 둘을 한 퍼널에 세우면 위에서 아래로 읽을 때 **"시작을 안 눌렀는데 채팅을
-- 했다"**로 읽힌다. 퍼널은 한 사람이 지나가는 순서여야 하므로, **세션 척도만** 남긴다.
--
-- 함께 고치는 것: `chat_q1`은 **영원히 오지 않는다** — `story-questions`가 의도적으로
--   q2부터 센다("q1 카운트는 오염된다"). 그런데 순위표는 그걸 5번째 단계로 세워 뒀다.
--   존재하지 않을 단계를 자리에 두면 퍼널에 영구히 빈 칸이 생긴다.
--
-- 질문별 이탈은 버리지 않고 **자기 척도를 가진 별도 표**로 옮긴다(아래 신규 함수).
-- =============================================================================

DROP FUNCTION IF EXISTS public.admin_funnel_stages(INT, DATE, DATE, TEXT);
CREATE FUNCTION public.admin_funnel_stages(
  p_days INT DEFAULT 7, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL, p_market TEXT DEFAULT NULL
)
RETURNS TABLE(stage TEXT, total BIGINT, rank INT)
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
  SELECT fe.stage, SUM(fe.count)::BIGINT,
    CASE fe.stage
      WHEN 'landing_view'        THEN 1
      WHEN 'story_start_clicked' THEN 2
      WHEN 'chat_gate_blocked'   THEN 3
      WHEN 'chat_gate_returned'  THEN 4
      WHEN 'preview_reached'     THEN 5
      WHEN 'paywall_shown'       THEN 6
      WHEN 'account_created'     THEN 7
      WHEN 'payment_started'     THEN 8
      WHEN 'payment_confirmed'   THEN 9
      ELSE 99
    END
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
    AND (p_market IS NULL OR fe.market = p_market)
    -- 🔴 세션 척도 단계만. chat_q*·book_*·image_generated는 매 발생이라 여기 세우면
    --    퍼널이 위아래로 모순된 순서를 보인다(위 주석의 34 > 25).
    AND fe.stage IN (
      'landing_view', 'story_start_clicked', 'chat_gate_blocked', 'chat_gate_returned',
      'preview_reached', 'paywall_shown', 'account_created', 'payment_started', 'payment_confirmed'
    )
  GROUP BY fe.stage
  ORDER BY 3, 1;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) TO authenticated;


-- ── 질문별 이탈 — 자기 척도를 가진 별도 표 ────────────────────────────────────
-- 여기 숫자는 **답변 횟수**다(세션 수가 아니다). 퍼널과 섞지 않는 이유가 그것이고,
-- 이 표 안에서는 단조 감소가 성립하므로 "몇 번째 질문에서 지치는가"를 정확히 읽는다.
--
-- ⚠️ q1은 없다 — `story-questions`가 의도적으로 q2부터 센다("q1 카운트는 오염된다").
--    그래서 분모는 q2이고, 화면도 그렇게 라벨한다.
CREATE OR REPLACE FUNCTION public.admin_question_dropoff(
  p_days INT DEFAULT 30, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL, p_market TEXT DEFAULT NULL
)
RETURNS TABLE(q INT, answers BIGINT, remaining_pct NUMERIC)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r RECORD; base BIGINT;
BEGIN
  PERFORM public.assert_admin();
  SELECT * INTO r FROM public.admin_range(p_days, p_from, p_to);

  SELECT COALESCE(SUM(t.count), 0) INTO base
  FROM public.funnel_events t
  WHERE t.day BETWEEN r.d_from AND r.d_to
    AND t.stage = 'chat_q2'
    AND (p_market IS NULL OR t.market = p_market);

  RETURN QUERY
  SELECT
    SUBSTRING(fe.stage FROM 7)::INT,
    SUM(fe.count)::BIGINT,
    ROUND(SUM(fe.count) * 100.0 / NULLIF(base, 0), 1)
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
    AND fe.stage ~ '^chat_q[0-9]+$'
    AND (p_market IS NULL OR fe.market = p_market)
  GROUP BY fe.stage
  ORDER BY 1;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_question_dropoff(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_question_dropoff(INT, DATE, DATE, TEXT) TO authenticated;
