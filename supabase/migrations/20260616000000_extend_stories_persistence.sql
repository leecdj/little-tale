-- Phase 2: 진행중 동화 + 결제상태 영속화를 위한 stories 확장.
-- 기존 컬럼(messages, answers, current_question, status, pages, character_data) 재사용.
-- RLS는 기존 정책(child_profile_id → parent_id = auth.uid())을 그대로 상속 — 새 정책 불필요.

ALTER TABLE public.stories
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'paid')),
  ADD COLUMN IF NOT EXISTS story_bible JSONB,
  ADD COLUMN IF NOT EXISTS fact_pack JSONB,
  ADD COLUMN IF NOT EXISTS outline_20 JSONB,
  ADD COLUMN IF NOT EXISTS last_saved_at TIMESTAMPTZ DEFAULT now();

-- 진행중 동화 복원 조회용 (child_profile_id + status + 최신순)
CREATE INDEX IF NOT EXISTS idx_stories_profile_status
  ON public.stories (child_profile_id, status, last_saved_at DESC);
