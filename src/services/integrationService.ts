/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { getAuthHeaders } from '../lib/authHelper';
import {
  ConnectedAccount,
  ImportedGame,
  PlatformType,
  SyncProgress,
  GameListResponse,
} from '../types/integration';
import { GameAnalysisResult } from '../types/engine';

export class IntegrationService {
  /**
   * Helper: Resolves authorization header from active Supabase session or demo storage.
   */
  private static async getAuthHeaders(): Promise<Record<string, string>> {
    return await getAuthHeaders();
  }

  /**
   * Safe parser that validates Content-Type before parsing JSON, preventing HTML syntax errors.
   */
  private static async parseResponse<T>(res: Response, defaultErrorMsg: string): Promise<T> {
    const contentType = res.headers.get('content-type') || '';

    if (!contentType.includes('application/json')) {
      const rawText = await res.text();
      const textPreview = rawText.slice(0, 120).replace(/\r?\n/g, ' ');
      console.error(
        `[IntegrationService] Expected JSON but received ${contentType || 'untyped'} (HTTP ${res.status}): ${textPreview}`
      );
      throw new Error(
        `Backend returned non-JSON response (HTTP ${res.status}, ${contentType || 'text/html'}). Please ensure backend server is running and restarted.`
      );
    }

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || defaultErrorMsg);
    }
    return data as T;
  }

  // ============================================================================
  // ACCOUNT AGGREGATION & SYNC-ALL METHODS
  // ============================================================================

  /**
   * Fetches all connected accounts for the current user.
   */
  public static async getConnectedAccounts(): Promise<ConnectedAccount[]> {
    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch('/api/integrations/accounts', { headers });
      const data = await this.parseResponse<{ accounts: ConnectedAccount[] }>(
        res,
        'Failed to fetch connected accounts.'
      );
      return data.accounts || [];
    } catch (err) {
      console.warn('[IntegrationService.getConnectedAccounts]:', err);
      return [];
    }
  }

  /**
   * Triggers manual synchronization for all connected accounts.
   */
  public static async syncAll(): Promise<{ started: string[]; message: string }> {
    const headers = await this.getAuthHeaders();
    const res = await fetch('/api/integrations/sync-all', {
      method: 'POST',
      headers,
    });
    return await this.parseResponse<{ started: string[]; message: string }>(
      res,
      'Failed to trigger synchronization.'
    );
  }

  // ============================================================================
  // LICHESS METHODS
  // ============================================================================

  /**
   * Gets Lichess connection status.
   */
  public static async getLichessStatus(): Promise<ConnectedAccount | null> {
    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch('/api/integrations/lichess/status', { headers });

      const data = await this.parseResponse<{ connected: boolean; account: ConnectedAccount | null }>(
        res,
        'Failed to get Lichess status.'
      );
      return data.connected ? data.account : null;
    } catch (err) {
      console.warn('[IntegrationService.getLichessStatus]:', err);
      return null;
    }
  }

  /**
   * Initiates Lichess OAuth connection by redirecting browser to authorization URL.
   */
  public static async connectLichess(): Promise<void> {
    const headers = await this.getAuthHeaders();
    const token = headers['Authorization']?.replace('Bearer ', '') || 'grandmaster-demo-id';

    try {
      const res = await fetch(`/api/integrations/lichess/connect?format=json&userId=${encodeURIComponent(token)}`, {
        headers,
      });

      if (res.headers.get('content-type')?.includes('application/json')) {
        const data = await res.json();
        if (data.url) {
          window.location.href = data.url;
          return;
        }
      }
    } catch {
      // Fallback to direct redirect
    }

    // Direct browser redirect fallback
    window.location.href = `/api/integrations/lichess/connect?userId=${encodeURIComponent(token)}`;
  }

  /**
   * Disconnects Lichess account and revokes tokens.
   */
  public static async disconnectLichess(): Promise<void> {
    const headers = await this.getAuthHeaders();
    const res = await fetch('/api/integrations/lichess/disconnect', {
      method: 'POST',
      headers,
    });

    await this.parseResponse(res, 'Failed to disconnect Lichess account.');
  }

  /**
   * Triggers manual synchronization of Lichess games.
   */
  public static async syncLichess(): Promise<void> {
    const headers = await this.getAuthHeaders();
    const res = await fetch('/api/integrations/lichess/sync', {
      method: 'POST',
      headers,
    });

    await this.parseResponse(res, 'Failed to start Lichess sync.');
  }

  // ============================================================================
  // CHESS.COM METHODS
  // ============================================================================

  /**
   * Gets Chess.com connection status.
   */
  public static async getChessComStatus(): Promise<ConnectedAccount | null> {
    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch('/api/integrations/chesscom/status', { headers });

      const data = await this.parseResponse<{ connected: boolean; account: ConnectedAccount | null }>(
        res,
        'Failed to get Chess.com status.'
      );
      return data.connected ? data.account : null;
    } catch (err) {
      console.warn('[IntegrationService.getChessComStatus]:', err);
      return null;
    }
  }

  /**
   * Connects a Chess.com account by validating username.
   */
  public static async connectChessCom(username: string): Promise<ConnectedAccount> {
    const headers = await this.getAuthHeaders();
    const res = await fetch('/api/integrations/chesscom/connect', {
      method: 'POST',
      headers,
      body: JSON.stringify({ username: username.trim() }),
    });

    const data = await this.parseResponse<{ account: ConnectedAccount }>(
      res,
      `Chess.com user "${username}" could not be verified.`
    );
    return data.account;
  }

  /**
   * Disconnects Chess.com account.
   */
  public static async disconnectChessCom(): Promise<void> {
    const headers = await this.getAuthHeaders();
    const res = await fetch('/api/integrations/chesscom/disconnect', {
      method: 'POST',
      headers,
    });

    await this.parseResponse(res, 'Failed to disconnect Chess.com account.');
  }

  /**
   * Triggers manual synchronization of Chess.com archives.
   */
  public static async syncChessCom(): Promise<void> {
    const headers = await this.getAuthHeaders();
    const res = await fetch('/api/integrations/chesscom/sync', {
      method: 'POST',
      headers,
    });

    await this.parseResponse(res, 'Failed to start Chess.com sync.');
  }

  // ============================================================================
  // SYNC PROGRESS
  // ============================================================================

  /**
   * Polls sync progress for a given platform.
   */
  public static async getSyncProgress(platform: PlatformType): Promise<SyncProgress> {
    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch(`/api/integrations/sync-progress?platform=${platform}`, { headers });

      const data = await this.parseResponse<{ success: boolean; progress: SyncProgress }>(
        res,
        'Failed to fetch sync progress.'
      );
      return data.progress;
    } catch {
      return {
        platform,
        status: 'idle',
        totalFound: 0,
        imported: 0,
        duplicates: 0,
      };
    }
  }

  // ============================================================================
  // IMPORTED GAMES LIBRARY (/api/games/...)
  // ============================================================================

  /**
   * Fetches paginated imported games matching filters.
   */
  public static async getImportedGames(params: {
    page?: number;
    limit?: number;
    platform?: string;
    timeClass?: string;
    result?: string;
    search?: string;
    sortBy?: string;
    sortOrder?: string;
  } = {}): Promise<GameListResponse> {
    const headers = await this.getAuthHeaders();
    const query = new URLSearchParams();

    if (params.page) query.append('page', params.page.toString());
    if (params.limit) query.append('limit', params.limit.toString());
    if (params.platform && params.platform !== 'all') query.append('platform', params.platform);
    if (params.timeClass && params.timeClass !== 'all') query.append('timeClass', params.timeClass);
    if (params.result && params.result !== 'all') query.append('result', params.result);
    if (params.search && params.search.trim()) query.append('search', params.search.trim());
    if (params.sortBy) query.append('sortBy', params.sortBy);
    if (params.sortOrder) query.append('sortOrder', params.sortOrder);

    const res = await fetch(`/api/games/imported?${query.toString()}`, { headers });
    return await this.parseResponse<GameListResponse>(res, 'Failed to fetch imported games library.');
  }

  /**
   * Fetches single imported game by ID.
   */
  public static async getImportedGame(gameId: string): Promise<ImportedGame> {
    const headers = await this.getAuthHeaders();
    const res = await fetch(`/api/games/imported/${gameId}`, { headers });

    const data = await this.parseResponse<{ game: ImportedGame }>(res, 'Failed to fetch game details.');
    return data.game;
  }

  /**
   * Deletes an imported game.
   */
  public static async deleteImportedGame(gameId: string): Promise<void> {
    const headers = await this.getAuthHeaders();
    const res = await fetch(`/api/games/imported/${gameId}`, {
      method: 'DELETE',
      headers,
    });

    await this.parseResponse(res, 'Failed to delete imported game.');
  }

  /**
   * Retrieves previously saved Stockfish analysis for an imported game.
   */
  public static async getGameAnalysis(gameId: string): Promise<GameAnalysisResult | null> {
    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch(`/api/games/imported/${gameId}/analysis`, { headers });
      if (res.status === 404) {
        return null;
      }
      const data = await this.parseResponse<{ analysis: GameAnalysisResult }>(
        res,
        'Failed to fetch game analysis.'
      );
      return data.analysis;
    } catch {
      return null;
    }
  }

  /**
   * Dispatches imported game to Stockfish engine for move-by-move analysis.
   */
  public static async analyzeImportedGame(
    gameId: string,
    depth: number = 12,
    force: boolean = false
  ): Promise<GameAnalysisResult> {
    const headers = await this.getAuthHeaders();
    const res = await fetch(`/api/games/imported/${gameId}/analyze`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ depth, force }),
    });

    const data = await this.parseResponse<{ analysis: GameAnalysisResult; cached?: boolean }>(
      res,
      'Stockfish game analysis failed.'
    );
    return data.analysis;
  }

  /**
   * Saves a completed vs-Bot game to the database so it appears in Game Library and can be reviewed.
   */
  public static async saveBotGame(gameData: {
    botName: string;
    botElo: number;
    playerColor: 'white' | 'black';
    result: string;
    termination: string;
    pgn: string;
    timeControl: string;
    timeClass: string;
    variant?: string;
  }): Promise<{ game: ImportedGame }> {
    const headers = await this.getAuthHeaders();
    const res = await fetch('/api/games/save-bot-game', {
      method: 'POST',
      headers,
      body: JSON.stringify(gameData),
    });

    return await this.parseResponse<{ game: ImportedGame }>(res, 'Failed to save bot game.');
  }
}
