/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { getAuthHeaders } from '../lib/authHelper';

export type PlatformFilter = 'all' | 'lichess' | 'chesscom';

export interface PlatformRatings {
  rapid?: number;
  blitz?: number;
  bullet?: number;
  classical?: number;
}

export interface AccountOverview {
  platform: 'lichess' | 'chesscom';
  username: string;
  avatar_url?: string | null;
  ratings: PlatformRatings;
  games_imported: number;
  connected_at: string;
}

export interface DashboardStats {
  rating: { value: number | null; type: string; platform: string };
  accuracy: { value: number | null; gamesCount: number };
  gamesAnalyzed: number;
  winRate: { value: number | null; wins: number; draws: number; losses: number; total: number };
}

export interface CoachInsight {
  id: string;
  headline: string;
  advice: string;
  evidence: string;
  opening_name?: string | null;
  eco_code?: string | null;
  referenced_game_id?: string | null;
  analyzed_games_count: number;
  updated_at: string;
}

export interface AnalyzedGameSummary {
  id: string;
  opponent: string;
  opponentRating: number | null;
  variant: string;
  result: string;
  isWin: boolean | null;
  accuracy: number | null;
  blunders: number;
  mistakes: number;
  platform: 'lichess' | 'chesscom';
  played_at: string;
}

export interface TrainingTask {
  id: string;
  task_key: string;
  title: string;
  category: string;
  description?: string;
  estimated_time: string;
  completed: boolean;
  completed_at?: string | null;
  target_date: string;
  evidence_game_id?: string | null;
}

export interface DashboardOverviewResponse {
  success: boolean;
  accounts: AccountOverview[];
  selectedPlatform: string;
  stats: DashboardStats;
  coachInsight: CoachInsight | null;
  recentAnalyzedGames: AnalyzedGameSummary[];
  trainingTasks: TrainingTask[];
}

export class DashboardApiService {
  /**
   * Resolves auth headers from active session.
   */
  private static async getAuthHeaders(): Promise<Record<string, string>> {
    return await getAuthHeaders();
  }

  /**
   * Safe JSON parser that validates Content-Type.
   */
  private static async parseResponse<T>(res: Response, fallbackError: string): Promise<T> {
    const contentType = res.headers.get('content-type') || '';

    if (!contentType.includes('application/json')) {
      const rawText = await res.text();
      const preview = rawText.slice(0, 120).replace(/\r?\n/g, ' ');
      console.error(
        `[DashboardApiService] Expected JSON but received ${contentType || 'untyped'} (HTTP ${res.status}): ${preview}`
      );
      throw new Error(
        `Backend returned non-JSON response (HTTP ${res.status}). Ensure backend is running.`
      );
    }

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || fallbackError);
    }
    return data as T;
  }

  /**
   * GET /api/dashboard/overview?platform=...
   */
  public static async getOverview(platform: PlatformFilter = 'all'): Promise<DashboardOverviewResponse> {
    const headers = await this.getAuthHeaders();
    const res = await fetch(`/api/dashboard/overview?platform=${platform}`, { headers });
    return await this.parseResponse<DashboardOverviewResponse>(res, 'Failed to load dashboard data.');
  }

  /**
   * POST /api/dashboard/tasks/:id/toggle
   */
  public static async toggleTask(taskId: string, completed: boolean): Promise<TrainingTask> {
    const headers = await this.getAuthHeaders();
    const res = await fetch(`/api/dashboard/tasks/${encodeURIComponent(taskId)}/toggle`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ completed }),
    });

    const data = await this.parseResponse<{ success: boolean; task: TrainingTask }>(
      res,
      'Failed to toggle training task.'
    );
    return data.task;
  }
}

