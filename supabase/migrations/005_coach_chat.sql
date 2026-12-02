-- Migration: 005_coach_chat.sql
-- Description: Persists AI Coach Chat messages with Mikhail Tal, engine evals, and game references

CREATE TABLE IF NOT EXISTS public.coach_chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  persona_id TEXT NOT NULL DEFAULT 'tal',
  content TEXT NOT NULL,
  fen TEXT,
  eval_data JSONB,
  game_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Index for speedy retrieval of chat history by user and creation time
CREATE INDEX IF NOT EXISTS idx_coach_chat_user_created ON public.coach_chat_messages(user_id, created_at ASC);

-- Enable RLS
ALTER TABLE public.coach_chat_messages ENABLE ROW LEVEL SECURITY;

-- Policies: Users can view and manage their own chat messages
CREATE POLICY "Users can view own coach chat messages"
  ON public.coach_chat_messages
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own coach chat messages"
  ON public.coach_chat_messages
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own coach chat messages"
  ON public.coach_chat_messages
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

