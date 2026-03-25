-- Add fields for Round 3: animation, music, and TTS
ALTER TABLE stories 
ADD COLUMN IF NOT EXISTS animation_metadata JSONB,
ADD COLUMN IF NOT EXISTS music_metadata JSONB;

-- Comments to explain the structure
COMMENT ON COLUMN stories.animation_metadata IS 'Animation data structure: {
  scenes: [{
    pageNumber: number,
    imageUrl: string,
    duration: number (seconds),
    transition: string (fade/slide),
    storyPhase: string (intro/adventure/conflict/climax/resolution/ending)
  }],
  totalDuration: number,
  musicCues: [{timing: number, event: string}]
}';

COMMENT ON COLUMN stories.music_metadata IS 'Background music metadata: {
  overallMood: string,
  sections: [{
    name: string (intro/build-up/climax/resolution),
    startPage: number,
    endPage: number,
    intensity: number (1-10),
    tempo: string (slow/medium/fast),
    mood: string,
    instruments: string[]
  }],
  description: string
}';

-- Note: TTS audio URLs will be stored in pages array as audioUrl field
COMMENT ON COLUMN stories.pages IS 'Array of 20 page objects: [{
  pageNumber: number, 
  sceneLabel: string, 
  storyText: string, 
  sceneDescription: string, 
  imageUrl?: string,
  audioUrl?: string (TTS audio URL for read-aloud),
  estimatedReadTime?: number (seconds)
}]';