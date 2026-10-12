-- =============================================================================
-- ad_test_log — 광고·랜딩 테스트 기록(언제 무엇을 켜고 껐나, 왜)
-- =============================================================================
-- 왜 (편집장 2026-10-13): 「앞으로 광고를 끄고 켤 때 뭐 때문에 껐고 뭐 때문에 다시 틀었는지 다 추적하자 —
-- A/B 테스트 제대로」. 관리자 «광고» 탭이 이 기록을 비교 차트 옆에 보여 준다.
-- 사장님이 계기판에서 적고, Claude도 랜딩을 바꿀 때마다 한 줄 적는다(source='ai').
--
-- 🔴 `admin_tasks`(20261007120000)와 같은 관문 — SECURITY DEFINER 쓰기 함수 0개, RLS 정책만,
--    정책 관문은 `is_admin_human()`(이메일 허용 목록만 · service_role 불통과). 새 함수를 만들지 않는다.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.ad_test_log (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- 일이 일어난 시각(적은 시각과 다를 수 있다 — 어제 끈 것을 오늘 적기도 한다).
  at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- ad_on 광고 켬 · ad_off 광고 끔 · landing 랜딩 버전 바꿈 · creative 소재 바꿈 · note 메모.
  kind       TEXT NOT NULL CHECK (kind IN ('ad_on', 'ad_off', 'landing', 'creative', 'note')),
  -- 무엇을 — 광고 이름·꼬리표(예: «L7 · 아이가먼저 · t7a») 또는 랜딩 버전(«L7»).
  target     TEXT NOT NULL CHECK (char_length(btrim(target)) BETWEEN 1 AND 120),
  -- 왜 — 이 표의 본업.
  reason     TEXT NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 500),
  source     TEXT NOT NULL DEFAULT 'human' CHECK (source IN ('human', 'ai')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ad_test_log_at_idx ON public.ad_test_log (at DESC);

ALTER TABLE public.ad_test_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ad_test_log_read  ON public.ad_test_log;
DROP POLICY IF EXISTS ad_test_log_write ON public.ad_test_log;

CREATE POLICY ad_test_log_read ON public.ad_test_log
  FOR SELECT TO authenticated
  USING (public.is_admin_human());

CREATE POLICY ad_test_log_write ON public.ad_test_log
  FOR ALL TO authenticated
  USING (public.is_admin_human())
  WITH CHECK (public.is_admin_human());

REVOKE ALL ON public.ad_test_log FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ad_test_log TO authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.ad_test_log FROM authenticated;

-- 지금까지의 일 — 기록이 빈 채로 시작하지 않게(여러 번 붙여넣어도 한 번만 들어간다).
INSERT INTO public.ad_test_log (at, kind, target, reason, source)
SELECT v.at, v.kind, v.target, v.reason, 'ai'
FROM (VALUES
  ('2026-10-12 17:00+09'::timestamptz, 'ad_on',   't6a · t6m',
   'T6 광고 시작(아이가 먼저 / 엄마 공감). 랜딩은 17~21시에 수십 번 바뀌어 이 구간 숫자는 버전별로 못 가른다.'),
  ('2026-10-12 21:20+09'::timestamptz, 'landing', 'L6',
   '광고 첫 줄 «용기·배려·양보, 이렇게 가르쳐요»를 랜딩 맨 위에(#1837). 21시까지 방문 48 · 머묾 83~89% · 버튼 0.'),
  ('2026-10-12 23:45+09'::timestamptz, 'landing', 'L7',
   '대화 카드 «너도 우는 친구를 위로해 준 적 있어?» · 두 방법 카드(1분 주황) · 데스크탑 가격 칸 버튼 하나(#1846~#1849).')
) AS v(at, kind, target, reason)
WHERE NOT EXISTS (
  SELECT 1 FROM public.ad_test_log l WHERE l.at = v.at AND l.kind = v.kind AND l.target = v.target
);

NOTIFY pgrst, 'reload schema';
