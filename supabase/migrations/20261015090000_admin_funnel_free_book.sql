-- [2026-10-15 · ADR-0068 · T3] 「계정당 한 권 무료」의 여섯 칸을 관리자 여정이 **볼 수 있게** 한다.
--
-- 🔴 왜 필요한가: `admin_funnel_stages` 는 허용 목록(`stage IN (…)`)으로 단계를 거른다.
--    새 단계를 코드에만 심고 이 목록을 안 고치면 **RPC 가 통째로 걸러서** 화면의 새 갈래가
--    전부 0으로 그려진다. 0은 사람에게 「아무도 안 했다」로 읽히는데 사실은 「안 보여 준다」다 —
--    무료로 받은 사람이 여전히 「결제창 봄」에서 이탈로 읽히는, 고치려던 바로 그 거짓이 남는다.
--
-- 20261013170000 위에 덮는다(CREATE OR REPLACE). 다른 단계·순위는 그대로.
-- ⚠️ `preview_reached` 의 rank 가 26 → 28 로 밀린다(판정 줄 둘이 그 앞에 들어온다). 순위는
--    흐름도의 **세로 순서**일 뿐이고 숫자 자체에 뜻은 없다.

CREATE OR REPLACE FUNCTION public.admin_funnel_stages(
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
      WHEN 'landing_view'               THEN 1
      WHEN 'landing_engaged'            THEN 2
      WHEN 'landing_seen_samples'       THEN 3
      WHEN 'landing_seen_problem'       THEN 3
      WHEN 'landing_seen_how'           THEN 3
      WHEN 'landing_seen_price'         THEN 3
      WHEN 'landing_seen_ways'          THEN 3
      WHEN 'demo_opened'                THEN 3
      WHEN 'demo_read'                  THEN 4
      WHEN 'landing_cta_clicked'        THEN 5
      WHEN 'landing_cta_quick'          THEN 5
      WHEN 'landing_cta_together'       THEN 5
      WHEN 'creation_form_started'      THEN 6
      WHEN 'quest_place_picked'         THEN 6
      WHEN 'name_entered'               THEN 7
      WHEN 'quest_hero_done'            THEN 7
      WHEN 'story_start_clicked'        THEN 8
      WHEN 'demo_then_start'            THEN 9
      WHEN 'quick_mode_chosen'          THEN 10
      WHEN 'together_mode_chosen'       THEN 11
      WHEN 'quest_mode_switched'        THEN 11
      WHEN 'quest_pick_qq'              THEN 11
      WHEN 'quest_pick_qt'              THEN 11
      WHEN 'quest_pick_tt'              THEN 11
      WHEN 'quest_pick_tq'              THEN 11
      WHEN 'quick_book_ready'           THEN 12
      WHEN 'together_book_ready'        THEN 12
      WHEN 'chat_gate_blocked'          THEN 13
      WHEN 'chat_gate_returned'         THEN 14
      WHEN 'chat_paywall_shown'         THEN 15
      WHEN 'chat_paywall_login_started' THEN 16
      WHEN 'chat_paywall_login_done'    THEN 17
      WHEN 'quick_lock_shown'           THEN 18
      WHEN 'paywall_shown'              THEN 19
      WHEN 'quick_lock_login'           THEN 20
      WHEN 'checkout_opened'            THEN 21
      WHEN 'checkout_gate_passed'       THEN 22
      WHEN 'account_created'            THEN 23
      -- [2026-10-15 · ADR-0068] 무료 갈래는 결제창(18·19) **뒤**, 결제(24) **앞**이다 —
      -- 여정에서 결제창 뒤가 갈리기 때문(무료 | 결제). 판정 줄은 결제 뒤(26·27).
      WHEN 'free_book_offered'          THEN 23
      WHEN 'free_book_claimed'          THEN 23
      WHEN 'free_book_blocked'          THEN 23
      WHEN 'payment_started'            THEN 24
      WHEN 'payment_confirmed'          THEN 25
      WHEN 'second_book_paywall'        THEN 26
      WHEN 'second_book_paid'           THEN 27
      WHEN 'preview_reached'            THEN 28
      ELSE 99
    END
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
    AND (p_market IS NULL OR fe.market = p_market)
    -- 🔴 세션 척도 단계만(20260804100000 주석) — 전부 클라 세션 1회 가드이거나 결제 원장 1건 = 1회다.
    AND fe.stage IN (
      'landing_view', 'landing_engaged', 'demo_opened', 'demo_read', 'landing_cta_clicked',
      'creation_form_started', 'name_entered', 'story_start_clicked', 'demo_then_start',
      'quick_mode_chosen', 'together_mode_chosen', 'quick_book_ready',
      'chat_gate_blocked', 'chat_gate_returned',
      'chat_paywall_shown', 'chat_paywall_login_started', 'chat_paywall_login_done',
      'quick_lock_shown', 'paywall_shown', 'quick_lock_login', 'checkout_opened', 'checkout_gate_passed',
      'account_created', 'payment_started', 'payment_confirmed', 'preview_reached',
      'landing_cta_quick', 'landing_cta_together', 'quest_place_picked', 'quest_hero_done', 'quest_mode_switched',
      'together_book_ready', 'quest_pick_qq', 'quest_pick_qt', 'quest_pick_tt', 'quest_pick_tq',
      'landing_seen_samples', 'landing_seen_problem', 'landing_seen_how', 'landing_seen_price', 'landing_seen_ways',
      -- [2026-10-15 · ADR-0068 · T3] 무료 한 권의 여섯 칸. 이 목록에 없으면 **RPC 가 거르고**
      -- 관리자 여정의 새 갈래가 전부 0으로 그려진다 — 「아무도 안 했다」로 읽히는데 사실은
      -- 「안 보여 준다」이다(검수 발견: 자[尺]가 화면 호출만 보고 데이터 경로를 안 봤다).
      -- 전부 세션 척도다: 클라 넷은 `trackFunnel` 세션 1회 가드, `free_book_claimed`·
      -- `second_book_paid` 는 서버가 **결제 1건당 1회** 찍는다(계정당 1회가 아니다 —
      --    무료를 쓴 부모가 묶음을 사고 또 단품을 사면 2회다. DASHBOARD ④-0 의 단위표가 정본).
      'free_book_offered', 'free_book_claimed', 'free_book_blocked',
      'second_book_paywall', 'second_book_paid'
    )
  GROUP BY fe.stage
  ORDER BY 3, 1;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) TO authenticated;
