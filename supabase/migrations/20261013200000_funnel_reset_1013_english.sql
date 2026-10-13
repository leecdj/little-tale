-- [2026-10-13 편집장 «지금까지 데이터를 다 지우고, 테스트 시작 같은 것도 다 없애고, 지금부터 모든 게 시작 — 영어 랜딩은 오늘 처음»]
-- 3회차 리셋. 10/10·10/11 리셋과 같은 방식: 지금까지의 `funnel_events`를 보관 표로 **옮기고** 비운다(버리지 않는다).
--   되돌리기: INSERT INTO public.funnel_events SELECT * FROM public.funnel_events_archive_20261013 ON CONFLICT DO NOTHING;
-- 결제·책·가입(원장)은 지우지 않는다 — 관리자 숫자는 `admin_measure_since()`(가장 최근 리셋 시각)부터만 센다.
-- 테스트 기록(`ad_test_log`)도 보관 표로 옮기고 비운다(옛 광고 자동 기록이 쌓여 있었다).
-- 정확히 한 번만 — 이 리셋의 표식이 있으면 아무것도 안 한다(두 번 돌려도 안전).

CREATE TABLE IF NOT EXISTS public.funnel_events_archive_20261013 AS
  SELECT * FROM public.funnel_events WITH NO DATA;
ALTER TABLE public.funnel_events_archive_20261013 ENABLE ROW LEVEL SECURITY; -- 정책 없음 → 직접 접근 0

CREATE TABLE IF NOT EXISTS public.ad_test_log_archive_20261013 AS
  SELECT * FROM public.ad_test_log WITH NO DATA;
ALTER TABLE public.ad_test_log_archive_20261013 ENABLE ROW LEVEL SECURITY; -- 정책 없음 → 직접 접근 0

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.funnel_reset_log WHERE note LIKE '%2026-10-13%') THEN
    WITH moved AS (DELETE FROM public.funnel_events RETURNING *)
    INSERT INTO public.funnel_events_archive_20261013 SELECT * FROM moved;

    WITH moved AS (DELETE FROM public.ad_test_log RETURNING *)
    INSERT INTO public.ad_test_log_archive_20261013 SELECT * FROM moved;

    INSERT INTO public.funnel_reset_log (note) VALUES ('영어 랜딩·새 광고 기준점 — 2026-10-13 편집장');
    INSERT INTO public.ad_test_log (at, kind, target, reason, source)
      VALUES (now(), 'landing', 'L10', '측정 시작 — 영어 랜딩·새 광고(t8). 이전 숫자는 보관 표로 옮김', 'ai');
  END IF;
END $$;
