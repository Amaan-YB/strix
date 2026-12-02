-- ==============================================================================
-- GRANDMASTER AI — IMPORTED GAMES & CONNECTED ACCOUNTS SCHEMA
-- Run this migration in your Supabase SQL Editor: Dashboard -> SQL Editor -> New Query
-- ==============================================================================

-- 1. Create connected_accounts table
CREATE TABLE IF NOT EXISTS public.connected_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('lichess', 'chesscom')),
  external_username TEXT NOT NULL,
  external_user_id TEXT,
  access_token TEXT, -- Encrypted/protected access token (Lichess OAuth only, NULL for Chess.com)
  refresh_token TEXT,
  token_expires_at TIMESTAMPTZ,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  last_synced_at TIMESTAMPTZ,
  sync_status TEXT DEFAULT 'idle' CHECK (sync_status IN ('idle', 'syncing', 'completed', 'error')),
  sync_error TEXT,
  games_imported INTEGER DEFAULT 0,
  
  -- Each user can only have one connected account per platform
  CONSTRAINT uq_user_platform UNIQUE(user_id, platform)
);

-- 2. Create imported_games table
CREATE TABLE IF NOT EXISTS public.imported_games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('lichess', 'chesscom')),
  external_game_id TEXT NOT NULL,
  external_game_url TEXT,
  pgn TEXT NOT NULL,
  white_player TEXT NOT NULL,
  black_player TEXT NOT NULL,
  white_rating INTEGER,
  black_rating INTEGER,
  user_color TEXT CHECK (user_color IN ('white', 'black')),
  result TEXT, -- '1-0', '0-1', '1/2-1/2', '*'
  played_at TIMESTAMPTZ,
  time_control TEXT,
  time_class TEXT, -- 'bullet', 'blitz', 'rapid', 'classical', 'correspondence', 'daily'
  opening_name TEXT,
  eco_code TEXT,
  is_rated BOOLEAN DEFAULT false,
  variant TEXT DEFAULT 'standard',
  termination TEXT,
  starting_fen TEXT DEFAULT 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  final_fen TEXT,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),

  -- Prevent duplicate imports per user
  CONSTRAINT uq_user_platform_game UNIQUE(user_id, platform, external_game_id)
);

-- 3. Indexes for high performance querying and filtering
CREATE INDEX IF NOT EXISTS idx_imported_games_user_id ON public.imported_games(user_id);
CREATE INDEX IF NOT EXISTS idx_imported_games_platform ON public.imported_games(platform);
CREATE INDEX IF NOT EXISTS idx_imported_games_played_at ON public.imported_games(played_at DESC);
CREATE INDEX IF NOT EXISTS idx_imported_games_user_platform ON public.imported_games(user_id, platform);
CREATE INDEX IF NOT EXISTS idx_imported_games_time_class ON public.imported_games(time_class);
CREATE INDEX IF NOT EXISTS idx_connected_accounts_user_id ON public.connected_accounts(user_id);

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.connected_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.imported_games ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies for connected_accounts
DROP POLICY IF EXISTS "Users can read their own connected accounts" ON public.connected_accounts;
CREATE POLICY "Users can read their own connected accounts"
  ON public.connected_accounts
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own connected accounts" ON public.connected_accounts;
CREATE POLICY "Users can insert their own connected accounts"
  ON public.connected_accounts
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own connected accounts" ON public.connected_accounts;
CREATE POLICY "Users can update their own connected accounts"
  ON public.connected_accounts
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own connected accounts" ON public.connected_accounts;
CREATE POLICY "Users can delete their own connected accounts"
  ON public.connected_accounts
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 6. RLS Policies for imported_games
DROP POLICY IF EXISTS "Users can read their own imported games" ON public.imported_games;
CREATE POLICY "Users can read their own imported games"
  ON public.imported_games
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own imported games" ON public.imported_games;
CREATE POLICY "Users can insert their own imported games"
  ON public.imported_games
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own imported games" ON public.imported_games;
CREATE POLICY "Users can delete their own imported games"
  ON public.imported_games
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
