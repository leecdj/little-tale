-- Create stories table for storing completed storybooks
CREATE TABLE public.stories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  child_profile_id UUID NOT NULL REFERENCES public.child_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  theme TEXT,
  language TEXT,
  character_data JSONB NOT NULL,
  messages JSONB NOT NULL,
  answers JSONB NOT NULL,
  current_question INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'in-progress' CHECK (status IN ('in-progress', 'completed')),
  cover_image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create emotion_journals table for storing picture journals
CREATE TABLE public.emotion_journals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  child_profile_id UUID NOT NULL REFERENCES public.child_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  emotion TEXT NOT NULL,
  weather TEXT NOT NULL,
  content TEXT NOT NULL,
  image_url TEXT,
  journal_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emotion_journals ENABLE ROW LEVEL SECURITY;

-- Stories RLS Policies
CREATE POLICY "Users can view own child stories"
ON public.stories
FOR SELECT
USING (
  child_profile_id IN (
    SELECT id FROM public.child_profiles WHERE parent_id = auth.uid()
  )
);

CREATE POLICY "Users can create stories for own children"
ON public.stories
FOR INSERT
WITH CHECK (
  child_profile_id IN (
    SELECT id FROM public.child_profiles WHERE parent_id = auth.uid()
  )
);

CREATE POLICY "Users can update own child stories"
ON public.stories
FOR UPDATE
USING (
  child_profile_id IN (
    SELECT id FROM public.child_profiles WHERE parent_id = auth.uid()
  )
);

CREATE POLICY "Users can delete own child stories"
ON public.stories
FOR DELETE
USING (
  child_profile_id IN (
    SELECT id FROM public.child_profiles WHERE parent_id = auth.uid()
  )
);

-- Emotion Journals RLS Policies
CREATE POLICY "Users can view own child journals"
ON public.emotion_journals
FOR SELECT
USING (
  child_profile_id IN (
    SELECT id FROM public.child_profiles WHERE parent_id = auth.uid()
  )
);

CREATE POLICY "Users can create journals for own children"
ON public.emotion_journals
FOR INSERT
WITH CHECK (
  child_profile_id IN (
    SELECT id FROM public.child_profiles WHERE parent_id = auth.uid()
  )
);

CREATE POLICY "Users can update own child journals"
ON public.emotion_journals
FOR UPDATE
USING (
  child_profile_id IN (
    SELECT id FROM public.child_profiles WHERE parent_id = auth.uid()
  )
);

CREATE POLICY "Users can delete own child journals"
ON public.emotion_journals
FOR DELETE
USING (
  child_profile_id IN (
    SELECT id FROM public.child_profiles WHERE parent_id = auth.uid()
  )
);

-- Create triggers for automatic updated_at
CREATE TRIGGER update_stories_updated_at
BEFORE UPDATE ON public.stories
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_emotion_journals_updated_at
BEFORE UPDATE ON public.emotion_journals
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for better query performance
CREATE INDEX idx_stories_child_profile_id ON public.stories(child_profile_id);
CREATE INDEX idx_stories_created_at ON public.stories(created_at DESC);
CREATE INDEX idx_emotion_journals_child_profile_id ON public.emotion_journals(child_profile_id);
CREATE INDEX idx_emotion_journals_journal_date ON public.emotion_journals(journal_date DESC);