-- [2026-10-11 편집장 «지금부터 기준으로 데이터 다 밀고 지금부터 분석»] 퍼널 카운터를 0부터 — 2회차.
-- 새 랜딩(별 퀘스트) · 샘플 지우 · ★2·★3·들어온 버튼 계측 · 15분 입구 로그인 없음이 다 들어간 지금이 기준점이다.
-- 10/10 리셋(20261010210000)과 같은 방식: 지금까지의 `funnel_events`를 보관 표로 **옮기고** 비운다(버리지 않는다).
--   되돌리기: INSERT INTO public.funnel_events SELECT * FROM public.funnel_events_archive_20261011 ON CONFLICT DO NOTHING;
-- ⚠️ 오류 경보·설문·실험 카운터도 같은 표라 함께 0부터 센다(보관 표에 남는다). 책·결제 숫자는 원장(stories·payment_orders)에서 와서 그대로다.
CREATE TABLE IF NOT EXISTS public.funnel_events_archive_20261011 AS
  SELECT * FROM public.funnel_events WITH NO DATA;
ALTER TABLE public.funnel_events_archive_20261011 ENABLE ROW LEVEL SECURITY; -- 정책 없음 → 직접 접근 0
DO $$
BEGIN
  -- 정확히 한 번만 — 이 리셋의 표식이 없을 때만(다시 돌려도 두 번 지우지 않는다).
  IF NOT EXISTS (SELECT 1 FROM public.funnel_reset_log WHERE note LIKE '%2026-10-11%') THEN
    WITH moved AS (DELETE FROM public.funnel_events RETURNING *)
    INSERT INTO public.funnel_events_archive_20261011 SELECT * FROM moved;
    INSERT INTO public.funnel_reset_log (note) VALUES ('새 랜딩·별 퀘스트 계측 기준점 — 2026-10-11 편집장');
  END IF;
END $$;

-- 결제·책·가입 숫자(원장)도 **이 리셋 시각부터** 세게 한다 — 종전엔 첫 리셋(MIN)을 봐서 결제가 10/11 오전 9시부터 잡혀
-- 손님 흐름(이 SQL을 돌린 시각부터)보다 먼저 시작했다(전환율이 첫날 부풀었다, 검수 지적). 가장 최근 리셋(MAX)을 기준점으로.
CREATE OR REPLACE FUNCTION public.admin_measure_since()
RETURNS TIMESTAMPTZ
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT MAX(reset_at) FROM public.funnel_reset_log), '-infinity'::timestamptz);
$$;
REVOKE ALL ON FUNCTION public.admin_measure_since() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_measure_since() TO authenticated;
