-- Add is_published field to track if journal is used in published book
ALTER TABLE emotion_journals 
ADD COLUMN is_published boolean DEFAULT false;