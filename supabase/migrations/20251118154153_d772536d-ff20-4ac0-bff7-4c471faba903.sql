-- Add image URL field to pages array structure
-- Note: pages is already JSONB, we just need to document the expected structure
-- Each page object should have: { pageNumber, sceneLabel, storyText, sceneDescription, imageUrl }

COMMENT ON COLUMN stories.pages IS 'Array of 20 page objects: [{pageNumber: number, sceneLabel: string, storyText: string, sceneDescription: string, imageUrl?: string}]';
COMMENT ON COLUMN stories.cover_image_url IS 'URL of the generated cover image';

-- Ensure cover_metadata has the right structure
COMMENT ON COLUMN stories.cover_metadata IS 'Cover illustration metadata: {sceneDescription: string, styleNotes: string, imageUrl?: string}';