-- =============================================================================
-- Create 'character-portraits' Storage Bucket for Little Tale
-- =============================================================================
-- Purpose: Store user-selected character portrait images for use as Gemini
-- reference image during storybook page generation.
--
-- Architecture:
-- - Path structure: {userId}/{characterUuid}/portrait-{variantIdx}.png
-- - Anonymous users (via Supabase Anonymous Auth) can upload to their own folder
-- - Public read enabled (Gemini fetches via HTTPS URL during page generation)
-- =============================================================================

-- 1. Create the bucket (public, with size & mime-type limits)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'character-portraits',
  'character-portraits',
  true,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- 2. INSERT policy: authenticated users (incl. anonymous) can upload to their own folder
CREATE POLICY "Users can upload own character portraits"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'character-portraits'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- 3. SELECT policy: public read (Gemini fetches via HTTPS URL)
CREATE POLICY "Anyone can view character portraits"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'character-portraits');

-- 4. UPDATE policy: users can replace/overwrite their own portraits
CREATE POLICY "Users can update own character portraits"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'character-portraits'
    AND auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'character-portraits'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- 5. DELETE policy: users can delete their own portraits (cleanup)
CREATE POLICY "Users can delete own character portraits"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'character-portraits'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
