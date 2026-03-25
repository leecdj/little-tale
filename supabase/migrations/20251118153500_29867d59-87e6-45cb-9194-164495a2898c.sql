-- Add new fields to stories table for Round 1
ALTER TABLE stories 
ADD COLUMN IF NOT EXISTS final_title TEXT,
ADD COLUMN IF NOT EXISTS cover_metadata JSONB,
ADD COLUMN IF NOT EXISTS pages JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS chat_phase TEXT DEFAULT 'A',
ADD COLUMN IF NOT EXISTS chat_summary TEXT;

-- Add comment to explain the structure
COMMENT ON COLUMN stories.cover_metadata IS 'Cover illustration metadata: {sceneDescription: string, styleNotes: string}';
COMMENT ON COLUMN stories.pages IS 'Array of 20 page objects: [{pageNumber: number, sceneLabel: string, storyText: string, sceneDescription: string}]';
COMMENT ON COLUMN stories.chat_phase IS 'Current chat phase: A (setup), B (adventure start), C (world-building), D (conflict), E (climax), F (ending)';
COMMENT ON COLUMN stories.chat_summary IS 'Korean summary of the chat after 30 questions';