-- [2026-10-10 편집장 «앞으로 4일 랜딩을 안 바꾼다 — 광고 시험(T4)을 퍼널·KPI로 쪼개 보게, 숫자는 0부터»]
--
-- ① 광고별 표(admin_source_funnel)에 칸 넷을 더한다 — 이름 적음 · 샘플 읽고 시작 · 1분 결제창에서 카카오 누름 · 새 가입.
--    (20261010200000이 만든 모양에 덧붙인다 — 반환 모양이 바뀌어 DROP 후 다시 만든다.)
-- ② 퍼널 카운터를 0부터 — 지금까지의 `funnel_events`를 보관 표로 **옮기고** 비운다(지울 뿐 버리지 않는다).
--    되돌리기: INSERT INTO public.funnel_events SELECT * FROM public.funnel_events_archive_20261010 ON CONFLICT DO NOTHING;
--    ⚠️ 책·결제 숫자는 원장(stories·payment_orders)에서 오고 운영자 계정은 이미 빠진다 — 대시보드 기본 구간이 «측정 시작(10/10)부터»다.

-- ── ① ──────────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.admin_source_funnel(INT, DATE, DATE, TEXT);
CREATE FUNCTION public.admin_source_funnel(
  p_days INT DEFAULT 7, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL, p_market TEXT DEFAULT NULL
)
RETURNS TABLE(
  source TEXT, visits BIGINT, engaged BIGINT, demo BIGINT, cta BIGINT, form BIGINT, start BIGINT,
  paywall BIGINT, pay_started BIGINT, paid BIGINT, revenue BIGINT, first_seen DATE,
  quick_chosen BIGINT, together_chosen BIGINT, quick_ready BIGINT, quick_paywall BIGINT, chat_paywall BIGINT,
  name_entered BIGINT, demo_start BIGINT, kakao BIGINT, signup BIGINT
)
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
  WITH f AS (
    SELECT fe.source AS src,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'landing_view'), 0)::BIGINT          AS visits,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'landing_engaged'), 0)::BIGINT       AS engaged,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'demo_opened'), 0)::BIGINT           AS demo,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'landing_cta_clicked'), 0)::BIGINT   AS cta,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'creation_form_started'), 0)::BIGINT AS form,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'name_entered'), 0)::BIGINT          AS name_entered,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'story_start_clicked'), 0)::BIGINT   AS start,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'demo_then_start'), 0)::BIGINT       AS demo_start,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'chat_paywall_shown'), 0)::BIGINT    AS chat_paywall,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage IN ('quick_lock_shown', 'paywall_shown')), 0)::BIGINT AS quick_paywall,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'quick_mode_chosen'), 0)::BIGINT     AS quick_chosen,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'together_mode_chosen'), 0)::BIGINT  AS together_chosen,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'quick_book_ready'), 0)::BIGINT      AS quick_ready,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'quick_lock_login'), 0)::BIGINT      AS kakao,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'account_created'), 0)::BIGINT       AS signup,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'payment_started'), 0)::BIGINT       AS pay_started,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'payment_confirmed'), 0)::BIGINT     AS paid
    FROM public.funnel_events fe
    WHERE fe.day BETWEEN r.d_from AND r.d_to
      AND (p_market IS NULL OR fe.market = p_market)
    GROUP BY fe.source
  ),
  m AS (
    SELECT COALESCE(po.funnel_source, 'direct') AS src,
      COALESCE(SUM(COALESCE(po.amount_krw, po.amount)), 0)::BIGINT AS revenue
    FROM public.payment_orders po
    WHERE po.status = 'confirmed'
      AND po.created_at >= r.d_from AND po.created_at < r.d_to + 1
      AND NOT public.is_internal_user(po.user_id)
    GROUP BY 1
  )
  SELECT COALESCE(f.src, m.src),
    COALESCE(f.visits, 0), COALESCE(f.engaged, 0), COALESCE(f.demo, 0), COALESCE(f.cta, 0),
    COALESCE(f.form, 0), COALESCE(f.start, 0),
    COALESCE(f.chat_paywall, 0) + COALESCE(f.quick_paywall, 0),
    COALESCE(f.pay_started, 0), COALESCE(f.paid, 0), COALESCE(m.revenue, 0), t.first_seen,
    COALESCE(f.quick_chosen, 0), COALESCE(f.together_chosen, 0), COALESCE(f.quick_ready, 0),
    COALESCE(f.quick_paywall, 0), COALESCE(f.chat_paywall, 0),
    COALESCE(f.name_entered, 0), COALESCE(f.demo_start, 0), COALESCE(f.kakao, 0), COALESCE(f.signup, 0)
  FROM f
  FULL OUTER JOIN m ON m.src = f.src
  LEFT JOIN public.funnel_source_tags t ON t.tag = COALESCE(f.src, m.src)
  WHERE COALESCE(f.visits, 0) + COALESCE(f.start, 0) + COALESCE(f.paid, 0) + COALESCE(m.revenue, 0) > 0
  ORDER BY 2 DESC, 1;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_source_funnel(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_source_funnel(INT, DATE, DATE, TEXT) TO authenticated;


-- ── ② 0부터 ─────────────────────────────────────────────────────────────────
-- ⚠️ funnel_events 는 광고 퍼널만이 아니라 **오류 경보·설문 점수·실험 결과** 카운터도 담는다 — 그것들도 0부터 다시 센다(보관 표에 남는다).
CREATE TABLE IF NOT EXISTS public.funnel_events_archive_20261010 AS
  SELECT * FROM public.funnel_events WITH NO DATA;
ALTER TABLE public.funnel_events_archive_20261010 ENABLE ROW LEVEL SECURITY; -- 정책 없음 → 직접 접근 0
-- 🔴 정확히 한 번만(검수 지적) — 표식 표에 기록이 없을 때만. 옮기기와 지우기는 한 문장(DELETE … RETURNING)이라
--    그 사이에 들어온 숫자를 놓치지 않는다.
CREATE TABLE IF NOT EXISTS public.funnel_reset_log (reset_at TIMESTAMPTZ PRIMARY KEY DEFAULT NOW(), note TEXT);
ALTER TABLE public.funnel_reset_log ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.funnel_reset_log) THEN
    WITH moved AS (DELETE FROM public.funnel_events RETURNING *)
    INSERT INTO public.funnel_events_archive_20261010 SELECT * FROM moved;
    INSERT INTO public.funnel_reset_log (note) VALUES ('광고 시험(T4) 측정 시작 — 2026-10-10 편집장');
  END IF;
END $$;


-- ── ③ 운영자 계정(이메일로) — 결제·책 원장에서도 빠지게. 클라·Edge 목록과 같은 셋 ───────────────
INSERT INTO public.internal_accounts (user_id, email, note)
SELECT u.id, lower(u.email), '운영자 계정 (2026-10-10 편집장 «laura2243도 운영자»)'
FROM auth.users u
WHERE lower(u.email) IN ('[비공개 메일]', 'person6@example.com', 'claude-qa-quickpay@littletale.co.kr')
ON CONFLICT (user_id) DO NOTHING;
