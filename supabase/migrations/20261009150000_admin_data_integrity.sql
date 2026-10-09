-- [2026-10-09 데이터 정합 감사] 편집장 «대시보드 데이터가 정합한지 모르겠다 — 메타 광고로 계속 분석할 건데
-- GA4 수준으로 어디가 병목인지 보이나».
--
-- 감사 실측(10/7~10/9):
--   · 방문 766 중 202가 `other` — 메타 광고 새 소재 꼬리표(t3sok·t3dong)가 허용 목록 밖이라 한 칸에 뭉쳤다.
--   · 랜딩 안쪽(머묾·데모)이 계측 0 — 99% 이탈의 «어디서»를 못 갈랐다.
--   · 유입경로 표가 방문·책 열림·결제 셋뿐 — 광고별로 «어느 칸에서 새나»가 안 보였다.
--
-- 이 파일:
--   ① funnel_source_tags + admit_funnel_source — 목록 밖 꼬리표를 하루 상한 안에서 제 이름으로 받는다.
--   ② admin_funnel_stages — 새 랜딩 단계·챗 결제벽 단계를 함께 돌려준다(화면이 순서를 정한다).
--   ③ admin_source_funnel — 유입경로 × 단계 표(GA4 «경로별 퍼널»). 매출은 원장에서, 운영자 제외.

-- ── ① 꼬리표 접수 ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.funnel_source_tags (
  tag        TEXT PRIMARY KEY CHECK (tag ~ '^[a-z0-9]{1,12}$' AND tag ~ '[a-z]' AND tag !~ '[0-9]{6,}'),
  first_seen DATE NOT NULL DEFAULT CURRENT_DATE
);
ALTER TABLE public.funnel_source_tags ENABLE ROW LEVEL SECURITY;
-- 정책 없음 → anon/authenticated 직접 접근 0. 쓰는 쪽은 아래 함수(서비스 롤)뿐.

-- 이미 받은 꼬리표면 true. 처음 보는 꼬리표는 **오늘 새로 받은 것이 20개 미만일 때만** 받는다 —
-- URL로 아무 문자열이나 밀어 넣어도 카운터 키가 하루 20개 넘게 늘지 않는다(카디널리티 상한).
CREATE OR REPLACE FUNCTION public.admit_funnel_source(p_tag TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- 🔴 PII 0: 글자 하나 이상 · 숫자 6자리 연속 없음 — 전화번호 같은 값을 꼬리표로 받지 않는다
  --    (`_shared/clientFunnelStages.ts`의 `isAdmissibleTag`와 같은 규칙).
  IF p_tag IS NULL OR p_tag !~ '^[a-z0-9]{1,12}$' OR p_tag !~ '[a-z]' OR p_tag ~ '[0-9]{6,}' THEN
    RETURN FALSE;
  END IF;
  IF EXISTS (SELECT 1 FROM public.funnel_source_tags WHERE tag = p_tag) THEN
    RETURN TRUE;
  END IF;
  IF (SELECT COUNT(*) FROM public.funnel_source_tags WHERE first_seen = CURRENT_DATE) >= 20 THEN
    RETURN FALSE;
  END IF;
  INSERT INTO public.funnel_source_tags (tag) VALUES (p_tag) ON CONFLICT (tag) DO NOTHING;
  RETURN TRUE;
END;
$$;
REVOKE ALL ON FUNCTION public.admit_funnel_source(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admit_funnel_source(TEXT) TO service_role;


-- ── ② 퍼널 단계 (원본 20261008130000) ──────────────────────────────────────────
-- rank는 참고값이다 — 화면 순서는 src/lib/funnelChain.ts의 FUNNEL_CHAIN이 정한다.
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
      WHEN 'demo_opened'                THEN 3
      WHEN 'demo_read'                  THEN 4
      WHEN 'landing_cta_clicked'        THEN 5
      WHEN 'creation_form_started'      THEN 6
      WHEN 'story_start_clicked'        THEN 7
      WHEN 'chat_gate_blocked'          THEN 8
      WHEN 'chat_gate_returned'         THEN 9
      WHEN 'chat_paywall_shown'         THEN 10
      WHEN 'chat_paywall_login_started' THEN 11
      WHEN 'chat_paywall_login_done'    THEN 12
      WHEN 'paywall_shown'              THEN 13
      WHEN 'account_created'            THEN 14
      WHEN 'payment_started'            THEN 15
      WHEN 'payment_confirmed'          THEN 16
      WHEN 'preview_reached'            THEN 17
      ELSE 99
    END
  FROM public.funnel_events fe
  WHERE fe.day BETWEEN r.d_from AND r.d_to
    AND (p_market IS NULL OR fe.market = p_market)
    -- 🔴 세션 척도 단계만(20260804100000 주석) — 전부 클라 세션 1회 가드이거나 결제 원장 1건 = 1회다.
    AND fe.stage IN (
      'landing_view', 'landing_engaged', 'demo_opened', 'demo_read', 'landing_cta_clicked',
      'creation_form_started', 'story_start_clicked',
      'chat_gate_blocked', 'chat_gate_returned',
      'chat_paywall_shown', 'chat_paywall_login_started', 'chat_paywall_login_done',
      'paywall_shown', 'account_created', 'payment_started', 'payment_confirmed', 'preview_reached'
    )
  GROUP BY fe.stage
  ORDER BY 3, 1;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_funnel_stages(INT, DATE, DATE, TEXT) TO authenticated;


-- ── ③ 유입경로 × 단계 ─────────────────────────────────────────────────────────
-- 한 줄 = 한 꼬리표. 칸은 전부 «세션 1회» 단계라 서로 나눌 수 있다(chat_q* 같은 요청 척도는 넣지 않는다 —
-- 그건 출처 축도 없다: 서버가 쏘고 출처를 모른다).
-- 매출은 funnel_events가 아니라 **원장**(payment_orders.funnel_source)에서 — 금액은 카운터에 없다.
-- ⚠️ 원장엔 시장 축이 없어 매출 칸은 p_market을 **따르지 않는다**(화면 안내문이 말한다).
-- first_seen = 자동 접수된 꼬리표가 처음 들어온 날(목록에 원래 있던 꼬리표는 NULL).
CREATE OR REPLACE FUNCTION public.admin_source_funnel(
  p_days INT DEFAULT 7, p_from DATE DEFAULT NULL, p_to DATE DEFAULT NULL, p_market TEXT DEFAULT NULL
)
RETURNS TABLE(
  source TEXT, visits BIGINT, engaged BIGINT, demo BIGINT, cta BIGINT, form BIGINT, start BIGINT,
  paywall BIGINT, pay_started BIGINT, paid BIGINT, revenue BIGINT, first_seen DATE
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
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'story_start_clicked'), 0)::BIGINT   AS start,
      COALESCE(SUM(fe.count) FILTER (WHERE fe.stage = 'chat_paywall_shown'), 0)::BIGINT    AS paywall,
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
    COALESCE(f.form, 0), COALESCE(f.start, 0), COALESCE(f.paywall, 0), COALESCE(f.pay_started, 0),
    COALESCE(f.paid, 0), COALESCE(m.revenue, 0), t.first_seen
  FROM f
  FULL OUTER JOIN m ON m.src = f.src
  LEFT JOIN public.funnel_source_tags t ON t.tag = COALESCE(f.src, m.src)
  WHERE COALESCE(f.visits, 0) + COALESCE(f.start, 0) + COALESCE(f.paid, 0) + COALESCE(m.revenue, 0) > 0
  ORDER BY 2 DESC, 1;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_source_funnel(INT, DATE, DATE, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_source_funnel(INT, DATE, DATE, TEXT) TO authenticated;


-- ── ④ 지인·운영자 테스트 계정 (편집장 확인 2026-10-09 «이거 다 지인이거나 내 테스트야») ──────────────
-- 10/7 결제 4건(₩23,700×2 · ₩34,500 · ₩9,900)이 전부 이 셋이었다 — 즉 그때까지 **외부 고객 결제는 0건**.
-- internal_accounts에 넣으면 결제·책·사용자를 읽는 admin RPC 6개(20261009120000)가 과거 행까지 소급해서 뺀다.
-- ⚠️ 퍼널 카운터(funnel_events)는 합계라 이들의 지난 방문·시작은 못 뺀다 — 「10/9부터」 구간이 그 답이다.
-- 계정이 없으면(삭제됨) 조용히 건너뛴다(auth.users에서 고르므로 FK 위반 없음).
INSERT INTO public.internal_accounts (user_id, email, note)
SELECT u.id, lower(u.email), '지인·운영자 테스트 결제 (2026-10-09 편집장 확인)'
FROM auth.users u
WHERE u.id IN (
  'b0640b4c-3f8d-4f04-84dc-d564425d1284',
  '8a46d28f-3974-4d27-8987-9fde41bc5a3f',
  '152de48c-7afc-4a71-8cf3-ac0a898df77a'
)
ON CONFLICT (user_id) DO NOTHING;
