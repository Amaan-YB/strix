-- ==============================================================================
-- GRANDMASTER AI — GAME ANALYSES, TRAINING TASKS & COACHING INSIGHTS SCHEMA
-- Run this migration in your Supabase SQL Editor: Dashboard -> SQL Editor -> New Query
-- ==============================================================================

-- 1. Extend connected_accounts with avatar and live ratings
ALTER TABLE public.connected_accounts 
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS ratings JSONB DEFAULT '{}'::jsonb;

-- 2. Create game_analyses table to persist Stockfish analysis outputs
CREATE TABLE IF NOT EXISTS public.game_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL,
  external_game_id TEXT,
  platform TEXT NOT NULL CHECK (platform IN ('lichess', 'chesscom')),
  depth INTEGER NOT NULL DEFAULT 12,
  user_accuracy NUMERIC(5,2),
  white_accuracy NUMERIC(5,2),
  black_accuracy NUMERIC(5,2),
  white_acpl INTEGER,
  black_acpl INTEGER,
  user_blunders INTEGER DEFAULT 0,
  user_mistakes INTEGER DEFAULT 0,
  user_inaccuracies INTEGER DEFAULT 0,
  summary JSONB NOT NULL,
  analyzed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  
  CONSTRAINT uq_user_game_analysis UNIQUE(user_id, game_id)
);

CREATE INDEX IF NOT EXISTS idx_game_analyses_user_id ON public.game_analyses(user_id);
CREATE INDEX IF NOT EXISTS idx_game_analyses_analyzed_at ON public.game_analyses(analyzed_at DESC);

-- 3. Create daily_training_tasks table for persistent agenda tracking
CREATE TABLE IF NOT EXISTS public.daily_training_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_key TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('tactics', 'opening', 'endgame', 'calculation', 'time_management', 'general')),
  description TEXT,
  estimated_time TEXT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ,
  target_date DATE NOT NULL DEFAULT CURRENT_DATE,
  evidence_game_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),

  CONSTRAINT uq_user_task_date UNIQUE(user_id, task_key, target_date)
);

CREATE INDEX IF NOT EXISTS idx_training_tasks_user_date ON public.daily_training_tasks(user_id, target_date);

-- 4. Create coaching_insights table for caching personalized GM insights
CREATE TABLE IF NOT EXISTS public.coaching_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  headline TEXT NOT NULL,
  advice TEXT NOT NULL,
  evidence TEXT NOT NULL,
  opening_name TEXT,
  eco_code TEXT,
  referenced_game_id TEXT,
  analyzed_games_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),

  CONSTRAINT uq_user_insight UNIQUE(user_id)
);

-- 5. Enable Row Level Security (RLS)
ALTER TABLE public.game_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_training_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coaching_insights ENABLE ROW LEVEL SECURITY;

-- 6. RLS Policies for game_analyses
DROP POLICY IF EXISTS "Users can read their own game analyses" ON public.game_analyses;
CREATE POLICY "Users can read their own game analyses"
  ON public.game_analyses FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own game analyses" ON public.game_analyses;
CREATE POLICY "Users can insert their own game analyses"
  ON public.game_analyses FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own game analyses" ON public.game_analyses;
CREATE POLICY "Users can update their own game analyses"
  ON public.game_analyses FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own game analyses" ON public.game_analyses;
CREATE POLICY "Users can delete their own game analyses"
  ON public.game_analyses FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- 7. RLS Policies for daily_training_tasks
DROP POLICY IF EXISTS "Users can read their own training tasks" ON public.daily_training_tasks;
CREATE POLICY "Users can read their own training tasks"
  ON public.daily_training_tasks FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can manage their own training tasks" ON public.daily_training_tasks;
CREATE POLICY "Users can manage their own training tasks"
  ON public.daily_training_tasks FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 8. RLS Policies for coaching_insights
DROP POLICY IF EXISTS "Users can read their own coaching insights" ON public.coaching_insights;
CREATE POLICY "Users can read their own coaching insights"
  ON public.coaching_insights FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can manage their own coaching insights" ON public.coaching_insights;
CREATE POLICY "Users can manage their own coaching insights"
  ON public.coaching_insights FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

