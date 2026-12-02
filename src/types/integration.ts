/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type PlatformType = 'lichess' | 'chesscom';

export interface ConnectedAccount {
  id: string;
  user_id?: string;
  platform: PlatformType;
  external_username: string;
  external_user_id?: string | null;
  connected_at: string;
  last_synced_at: string | null;
  sync_status: 'idle' | 'syncing' | 'completed' | 'error';
  sync_error?: string | null;
  games_imported: number;
  avatar_url?: string | null;
  ratings?: {
    rapid?: number;
    blitz?: number;
    bullet?: number;
    classical?: number;
  };
}

export interface ImportedGame {
  id: string;
  user_id?: string;
  platform: PlatformType;
  external_game_id: string;
  external_game_url: string | null;
  pgn: string;
  white_player: string;
  black_player: string;
  white_rating: number | null;
  black_rating: number | null;
  user_color: 'white' | 'black' | null;
  result: string; // '1-0' | '0-1' | '1/2-1/2' | '*'
  played_at: string;
  time_control: string | null;
  time_class: string;
  opening_name: string | null;
  eco_code: string | null;
  is_rated: boolean;
  variant: string;
  termination: string | null;
  starting_fen: string;
  final_fen: string | null;
  imported_at: string;
}

export interface SyncProgress {
  platform: PlatformType;
  status: 'idle' | 'syncing' | 'completed' | 'error';
  totalFound: number;
  imported: number;
  duplicates: number;
  startedAt?: string;
  completedAt?: string;
  error?: string;
}

export interface GameListResponse {
  success: boolean;
  games: ImportedGame[];
  total: number;
  page: number;
  limit: number;
}

