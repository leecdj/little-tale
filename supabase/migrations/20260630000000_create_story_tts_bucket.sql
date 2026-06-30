-- =============================================================================
-- Create 'story-tts' Storage Bucket — Voice 읽어주기 V1
-- =============================================================================
-- Path: {storyId}/{pageNumber}-{persona}.mp3, {storyId}/preview-{persona}.mp3
-- 엣지(generate-tts, service role)가 합성 오디오를 업로드/캐싱. Public read(클라 재생).
-- story-images(Phase 3C) 패턴 미러. 클라 직접 쓰기 불필요 → 엣지(service role) 전용.
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'story-tts',
  'story-tts',
  true,
  10485760,
  ARRAY['audio/mpeg', 'audio/mp3']
)
ON CONFLICT (id) DO NOTHING;

-- SELECT: public read (클라이언트 <audio src>로 재생)
CREATE POLICY "Anyone can view story tts"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'story-tts');

-- INSERT/UPDATE/DELETE: generate-tts 엣지가 service role로 RLS 우회 → 별도 정책 불필요.
