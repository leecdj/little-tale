-- =============================================================================
-- 교차 제공자 폴백이 «조용한 장애»가 되지 않게 한다 (2026-08-30)
-- =============================================================================
-- ## 무엇이 문제였나 — 폴백이 알람을 지웠다
--
-- 이미지 3단 폴백(PR#1349)은 Gemini가 통째로 죽어도 그림이 나오게 만들었다. 의도대로다.
-- 그런데 **그 부작용으로 기존 경보가 사라졌다**:
--   전: Gemini 사망 → 그림 생성 실패 → 프런트가 `err_image` → 3건째에 Slack.
--   후: Gemini 사망 → `gpt-image-1-mini`가 조용히 성공 → `err_image` 안 오름 → **Slack 침묵.**
--
-- 즉 제품은 안 죽는데 **아무도 모르게 안 죽는다.** 그동안 지갑은 계속 말라 있고,
-- 그 시간에 만들어지는 책은 CHARACTER LOCK이 빠진 채 나간다(Vision은 아직 Gemini 전용 —
-- BACKLOG DEFER 항목). 장애를 견디게 만든 대가로 장애를 못 보게 된 것이다.
--
-- 이 마이그레이션은 그 자리를 메운다: **성공 카운터를 장애 신호로 승격**한다.
--
-- ## 왜 `img_ok_*`(성공 이름)가 에러 피드에 들어가는가
-- 이름은 「그림이 나왔다」지만 뜻은 「**Gemini 두 모델이 다 실패했다**」이다.
-- 이 값이 0이 아닌 유일한 경로가 그것뿐이다(`generate-images`·`generate-character-images`의
-- 3단 진입 조건). 그래서 사용자에겐 성공이고 운영자에겐 사고다 — 피드에 들어갈 자격은
-- 「실패했는가」가 아니라 「사람이 지금 알아야 하는가」로 정한다.
--
-- ## 왜 warning인가 (critical 아님)
-- critical은 1건부터 밤에 깨운다 — 「돈과 계정이 막힌 것」의 등급이다. 여기서는 **매출
-- 경로가 살아 있다**(결제도 책 생성도 된다). 느려지고 캐릭터 일관성이 떨어질 뿐이라
-- 아침에 알아도 된다. 이게 3단 폴백을 지은 이유 그 자체다.
--
-- ## 왜 임계 3이 늑대가 되지 않는가
-- 20260815150000이 `crash_*`를 info로 남긴 이유는 **발생률 기준선이 없어서**였다.
-- 여기는 다르다 — 이 카운터의 **정상값은 설계상 정확히 0**이다(두 모델이 다 실패해야만
-- 오른다). 그래서 「얼마가 정상인가」를 몰라서 못 거는 상황이 아니다.
-- 다만 일시적 5xx 하나로 1건이 튈 수는 있어 1이 아니라 3으로 둔다(`ALERT_THRESHOLDS.warning`).
--
-- ## 이 파일이 바꾸는 것 둘 — 한쪽만 고치면 안 된다
--   ⑴ WHERE 통과 패턴에 `img_ok_xprov`·`img_ok_portrait_xp`를 넣는다.
--      (`img\_ok\_%` 와일드카드가 아니다 — 그러면 정상 카운터인 `img_ok_portrait`·
--       `img_ok_fallback`까지 에러 피드로 쏟아져 피드가 쓸모없어진다. 두 개만 명시한다.)
--   ⑵ 심각도 CASE의 warning 목록에 같은 둘을 넣는다.
-- 🔴 그리고 `_shared/alertPolicy.ts`의 `WARNING_STAGES`도 **같은 커밋에서** 고친다 —
--    갈리면 화면은 빨간데 Slack은 조용하다. `alertPolicy.test.ts`가 양방향으로 강제한다.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_error_feed(p_days INT DEFAULT 3)
RETURNS TABLE(day DATE, stage TEXT, total BIGINT, severity TEXT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  d INT := public.clamp_days(p_days);
BEGIN
  PERFORM public.assert_admin();
  RETURN QUERY
  SELECT
    fe.day,
    SPLIT_PART(fe.stage, '__', 1),
    SUM(fe.count)::BIGINT,
    CASE
      WHEN SPLIT_PART(fe.stage,'__',1) IN ('err_login','err_payment','budget_img_100') THEN 'critical'
      -- [2026-08-30] img_ok_xprov·img_ok_portrait_xp = 「Gemini 두 모델이 다 실패했다」.
      --   이름은 성공이지만 뜻은 사고다(이 파일 머리말 참조).
      WHEN SPLIT_PART(fe.stage,'__',1) IN (
        'err_image','err_book','budget_img_90','err_safety_blocked',
        'img_ok_xprov','img_ok_portrait_xp'
      ) THEN 'warning'
      -- crash_* 는 여기로 떨어져 'info'가 된다 — 20260815150000의 "심각도는 일부러 올리지 않는다".
      ELSE 'info'
    END
  FROM public.funnel_events fe
  WHERE fe.day >= CURRENT_DATE - (d - 1)
    AND (
      fe.stage LIKE 'err\_%'
      OR fe.stage LIKE 'error\_%'
      OR fe.stage LIKE 'budget\_%'
      -- [2026-08-15] 예상 밖 실패의 종류. 이 줄이 없으면 계측이 화면에 안 닿는다.
      OR fe.stage LIKE 'crash\_%'
      OR fe.stage LIKE 'book\_llm\_fallback%'
      OR fe.stage LIKE 'image\_retry\_clicked%'
      OR fe.stage LIKE 'hint\_card\_art\_missing%'
      -- [2026-08-30] 교차 제공자 폴백 = Gemini 전면 실패의 유일한 신호.
      --   ⚠️ `img\_ok\_%`로 넓히지 않는다 — 정상 카운터(img_ok_portrait·img_ok_fallback)까지
      --      끌려와 에러 피드가 일상 트래픽으로 덮인다. 딱 둘만 통과시킨다.
      OR fe.stage LIKE 'img\_ok\_xprov%'
      OR fe.stage LIKE 'img\_ok\_portrait\_xp%'
    )
  GROUP BY 1, 2
  ORDER BY 1 DESC, 3 DESC;
END;
$$;

COMMENT ON FUNCTION public.admin_error_feed(INT) IS
  '/admin 에러·경보 피드. img_ok_xprov·img_ok_portrait_xp는 이름이 성공이지만 '
  '「Gemini 두 모델이 다 실패했다」는 뜻이라 warning으로 넣는다 (migration 20260830090000). '
  '심각도 CASE는 alertPolicy.ts와 한 벌 — 한쪽만 고치면 화면은 빨간데 Slack은 조용하다 '
  '(alertPolicy.test.ts가 양방향 강제).';
