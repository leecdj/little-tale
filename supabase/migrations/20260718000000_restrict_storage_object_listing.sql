-- =============================================================================
-- Storage 객체 열거(list) 차단 — 공개 읽기는 유지
-- =============================================================================
-- 설계 근거는 이 주석에 자족적으로 기술한다(외부 문서 참조 없이 검증 가능하도록).
--
-- 【문제】
-- 3개 버킷의 SELECT 정책이 `TO public USING (bucket_id = ...)` 이라
-- storage.objects 행 자체에 SELECT를 열어준다. Supabase의 list API는 이
-- 권한으로 동작하므로, 프론트 번들에 실려 공개되는 anon publishable 키만으로
-- 전 이용자의 폴더를 열거할 수 있다.
--
-- 2026-07-18 실측(anon 키만 사용):
--   story-images        루트 → userId 폴더 목록 반환 → {userId}/ → storyId 폴더 반환
--   character-portraits 루트 → userId 폴더 목록 반환
--   story-tts           [] (열거 안 됨)
-- 경로 스킴({userId}/{storyId}/page-N-{uploadId}.webp)이 알려져 있어
-- 파일명까지 도달 가능하다. 아동의 창작물·초상이 대상이다.
--
-- 【해법 — 열거와 읽기는 다른 권한이다】
--   * getPublicUrl()은 클라이언트 문자열 조립일 뿐 API를 호출하지 않는다
--     (src/lib/uploadStoryImage.ts:98, src/lib/uploadPortrait.ts:61)
--   * /object/public/... 엔드포인트는 bucket.public = true 이면 RLS를 우회한다
--   * list API는 storage.objects의 SELECT를 요구한다
-- ⇒ anon의 SELECT만 걷어내면 열거는 막히고 공개 URL 읽기는 그대로다.
--    코드 변경 0, 저장된 URL 리팩터 0.
--
-- 【공개 읽기를 반드시 보존해야 하는 이유 — 절대룰 #8】
-- 20260508120000 주석: "Public read enabled (Gemini fetches via HTTPS URL
-- during page generation)". 엣지가 참조 초상을 인증 헤더 없는 raw fetch로
-- 당긴다(supabase/functions/_shared/referenceImageForGemini.ts:35-59).
-- 이 경로가 깨지면 403 → null 반환 → throw 없이 텍스트 LOCK만으로 계속 생성 →
-- 캐릭터 일관성이 무증상으로 열화된다. 그래서 버킷은 public=true 그대로 두고
-- 정책만 좁힌다. 버킷 자체를 private로 바꾸는 작업은 B2(별도 설계).
--
-- 【영향 없음 확인】
--   * 프론트 storage list() 호출: 0건 (grep)
--   * 엣지 list(): generate-tts 하나뿐이며 SERVICE_ROLE 클라이언트로 RLS 우회
--     (supabase/functions/generate-tts/index.ts:44, :61, :126)
--   * 업로드(INSERT)/수정(UPDATE)/삭제(DELETE) 정책은 손대지 않는다
--
-- 【⚠️ 머지 ≠ 적용 — 이 파일은 자동으로 실행되지 않는다】
-- CI(.github/workflows/ci.yml)는 npm test/typecheck만 돌고 supabase CLI를
-- 호출하지 않는다. deploy-reminder.yml은 supabase/functions/ 경로만 감시하므로
-- 마이그레이션 변경엔 리마인더조차 뜨지 않는다.
-- ⇒ PR을 머지해도 열거 노출은 그대로다. 반드시 사람이 적용해야 한다:
--      supabase db push
--    (또는 Supabase 대시보드 SQL Editor에 이 파일 본문을 붙여 실행)
--
-- 【⚠️ 적용 "전" 확인 — 정책 이름 드리프트】
-- 아래 DROP은 정책 이름으로 대상을 찾는다. 초기 마이그레이션 일부가 외부 도구
-- 생성분이라 프로덕션 정책이 대시보드에서 수정됐을 여지가 있고, 그 경우
-- DROP IF EXISTS가 조용히 no-op → 노출은 유지되는데 "적용됨"으로 오인된다.
-- 적용 전에 실제 이름을 눈으로 확인할 것:
--   select policyname, roles, cmd from pg_policies
--    where schemaname='storage' and tablename='objects' order by policyname;
-- → "Anyone can view character portraits" / "Anyone can view story images"
--   / "Anyone can view story tts" 3개가 그대로 있어야 한다. 다르면 이 파일의
--   DROP 대상 이름을 실제 이름으로 고친 뒤 적용한다.
--
-- 【배포 후 반드시 둘 다 확인 — 하나라도 실패 시 즉시 롤백】
--   S1  anon 키로 list 재시도 → 3개 버킷 전부 []
--   S2  배포 프리뷰에서 기존 책 열람 → 삽화·표지 정상
--       + 신규 1권 생성 → 캐릭터 일관성 유지(엣지 참조 fetch 성공)
--   ⚠️ S2는 배포 후에만 검증 가능하다. typecheck/test로는 잡히지 않는다.
--   ⚠️ 스테이징 프로젝트가 없어(config.toml 단일 프로젝트) 이 변경은
--      프로덕션을 직접 친다. 적용 직후 S1·S2를 연속 확인하고,
--      사이에 다른 작업을 끼우지 말 것.
--
-- 【롤백】 이 파일 맨 아래 주석 블록의 SQL을 그대로 실행하면 원상복구된다.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. character-portraits — 공개 SELECT를 소유자 범위로 교체
-- -----------------------------------------------------------------------------
-- 소유자에게 SELECT를 남겨두는 이유: upload(..., { upsert: true })
-- (src/lib/uploadPortrait.ts:56)가 내부적으로 행 가시성을 요구할 수 있어,
-- 소유자에 한해 현행 동작을 그대로 보장한다.
DROP POLICY IF EXISTS "Anyone can view character portraits" ON storage.objects;

CREATE POLICY "Users can list own character portraits"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'character-portraits'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- -----------------------------------------------------------------------------
-- 2. story-images — 동일 패턴 (경로도 {userId}/ 프리픽스로 동일)
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Anyone can view story images" ON storage.objects;

CREATE POLICY "Users can list own story images"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'story-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- -----------------------------------------------------------------------------
-- 3. story-tts — 드롭만, 대체 정책 없음
-- -----------------------------------------------------------------------------
-- 경로가 {storyId}/... 와 q9/{textHash}.mp3 라 userId 프리픽스가 없어
-- 소유자 범위 정책이 성립하지 않는다. 그리고 필요가 없다:
--   쓰기 = 엣지 service_role (RLS 우회)
--   읽기 = <audio src> 공개 URL (RLS 우회)
--   list = 엣지 service_role (RLS 우회)
-- 즉 anon/authenticated가 이 버킷의 storage.objects를 읽을 이유가 없다.
DROP POLICY IF EXISTS "Anyone can view story tts" ON storage.objects;

-- =============================================================================
-- 롤백 SQL — S2(공개 읽기) 실패 시 아래를 그대로 실행
-- =============================================================================
-- DROP POLICY IF EXISTS "Users can list own character portraits" ON storage.objects;
-- DROP POLICY IF EXISTS "Users can list own story images" ON storage.objects;
--
-- CREATE POLICY "Anyone can view character portraits"
--   ON storage.objects FOR SELECT
--   TO public
--   USING (bucket_id = 'character-portraits');
--
-- CREATE POLICY "Anyone can view story images"
--   ON storage.objects FOR SELECT
--   TO public
--   USING (bucket_id = 'story-images');
--
-- CREATE POLICY "Anyone can view story tts"
--   ON storage.objects FOR SELECT
--   TO public
--   USING (bucket_id = 'story-tts');
-- =============================================================================
