-- =============================================================================
-- Create 'story-images' Storage Bucket for Little Tale (Phase 3C)
-- =============================================================================
-- Purpose: 완성 동화책 페이지 이미지를 영속화해 재방문 시 재생성 방지.
-- Path: {userId}/{storyId}/page-{n}.webp
-- - 로그인/익명 user가 자기 폴더에 업로드 (character-portraits와 동일 RLS 패턴)
-- - Public read (페이지·책장에서 <img src>로 표시)
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'story-images',
  'story-images',
  true,
  10485760,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- INSERT: authenticated(익명 포함)이 자기 폴더에 업로드
CREATE POLICY "Users can upload own story images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'story-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- SELECT: public read
CREATE POLICY "Anyone can view story images"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'story-images');

-- UPDATE: 자기 이미지 덮어쓰기(upsert)
CREATE POLICY "Users can update own story images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'story-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'story-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- DELETE: 자기 이미지 삭제(cleanup)
CREATE POLICY "Users can delete own story images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'story-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
