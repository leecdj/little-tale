-- [ADR-0019 텍스트 페이월 C안] ① 재유도 결손 입력(variation_seed) ② pages 원자 병합 RPC.
--
-- ① 저작 경로(buildAuthoredBookOutputs)는 {theme, variationSeed, allAnswers, heroName}의
--    순수 함수다. 이 중 variationSeed만 DB에 없어(ADR-0020 §결손 입력) 서버가 결제 시점에
--    본문을 재유도할 수 없었다. 이 컬럼이 채워지면 유료 본문은 "보관"이 아니라 "재계산"이
--    되므로, 결제 전 클라이언트·DB 어디에도 5장 이상 전문이 존재할 필요가 없어진다.
--    값 범위: 0-3 (chatSummaryTitlesBodySchema와 동일 계약). NULL = 레거시(LLM 폴백).
ALTER TABLE public.stories ADD COLUMN IF NOT EXISTS variation_seed integer
  CHECK (variation_seed IS NULL OR (variation_seed >= 0 AND variation_seed <= 3));

-- 클라 write-through 허용 — 20260711000000이 UPDATE를 컬럼 화이트리스트로 좁혔으므로
-- 새 컬럼은 명시적으로 추가해야 saveProgress가 쓸 수 있다(그 마이그레이션 하단 주석의 지시).
GRANT UPDATE (variation_seed) ON public.stories TO authenticated;

-- ② stories.pages 원자 병합 — 설계검토 v2 위험 2-A/2-B(lost update) 봉쇄.
--    쓰기 주체가 4곳(클라 백업·sync·complete + 서버 배달)이라 read-modify-write가 겹치면
--    한쪽이 통째로 사라진다(이미지 URL 4장 유실 or 본문 16장 유실 — 매번 다르게 진다).
--    FOR UPDATE 행잠금 안에서 pageNumber 단위 병합: incoming 비어있지 않은 필드가 이기고,
--    없는 필드는 기존 값 보존 — 부분 배열로 호출해도 남의 페이지를 지울 수 없다.
--    선례: _shared/rateLimit.ts의 increment_tts_counters(원자 카운터 RPC).
CREATE OR REPLACE FUNCTION public.merge_story_pages(p_story_id uuid, p_pages jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing jsonb;
  v_merged jsonb;
BEGIN
  IF jsonb_typeof(p_pages) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'p_pages must be a jsonb array';
  END IF;

  -- SECURITY DEFINER는 RLS를 우회하므로 소유권을 직접 검증한다(service_role은 서버 전용이라 면제).
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.stories s
      JOIN public.child_profiles cp ON cp.id = s.child_profile_id
      WHERE s.id = p_story_id AND cp.parent_id = auth.uid()
    ) THEN
      RAISE EXCEPTION 'not story owner';
    END IF;
  END IF;

  SELECT COALESCE(pages, '[]'::jsonb) INTO v_existing
  FROM public.stories WHERE id = p_story_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'story not found';
  END IF;

  WITH e AS (
    SELECT (x->>'pageNumber')::int AS pn, x FROM jsonb_array_elements(v_existing) x
    WHERE x->>'pageNumber' ~ '^[0-9]+$'
  ), i AS (
    SELECT (x->>'pageNumber')::int AS pn, x FROM jsonb_array_elements(p_pages) x
    WHERE x->>'pageNumber' ~ '^[0-9]+$'
  ), pns AS (
    SELECT pn FROM e UNION SELECT pn FROM i
  ), rows_merged AS (
    SELECT pns.pn,
      jsonb_strip_nulls(jsonb_build_object(
        'pageNumber', pns.pn,
        'content',     COALESCE(NULLIF(i.x->>'content', ''), e.x->>'content', ''),
        'imagePrompt', COALESCE(NULLIF(i.x->>'imagePrompt', ''), e.x->>'imagePrompt'),
        'imageUrl',    COALESCE(NULLIF(i.x->>'imageUrl', ''), e.x->>'imageUrl'),
        'sceneSpec',   COALESCE(NULLIF(i.x->'sceneSpec', 'null'::jsonb), NULLIF(e.x->'sceneSpec', 'null'::jsonb))
      )) AS row
    FROM pns
    LEFT JOIN e ON e.pn = pns.pn
    LEFT JOIN i ON i.pn = pns.pn
  )
  SELECT COALESCE(jsonb_agg(row ORDER BY pn), '[]'::jsonb) INTO v_merged FROM rows_merged;

  UPDATE public.stories SET pages = v_merged, last_saved_at = now() WHERE id = p_story_id;
  RETURN jsonb_array_length(v_merged);
END;
$$;

REVOKE ALL ON FUNCTION public.merge_story_pages(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.merge_story_pages(uuid, jsonb) TO authenticated, service_role;
