/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Request, Response } from 'express';
import { LichessService } from '../services/integrations/lichessService';
import { ChessComService } from '../services/integrations/chessComService';
import {
  GameImportService,
  NormalizedGame,
} from '../services/integrations/gameImportService';
import { stockfishService } from '../services/stockfishService';
import { DashboardService } from '../services/dashboardService';

interface OAuthStateData {
  userId: string;
  codeVerifier: string;
  createdAt: number;
}

export interface SyncProgressData {
  platform: 'lichess' | 'chesscom';
  status: 'idle' | 'syncing' | 'completed' | 'error';
  totalFound: number;
  imported: number;
  duplicates: number;
  startedAt?: string;
  completedAt?: string;
  error?: string;
}

// In-memory state tracking for OAuth PKCE and Sync progress
const oauthStates = new Map<string, OAuthStateData>();
const userSyncProgress = new Map<string, SyncProgressData>();

// Periodic cleanup of stale OAuth states older than 15 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, val] of oauthStates.entries()) {
    if (now - val.createdAt > 15 * 60 * 1000) {
      oauthStates.delete(key);
    }
  }
}, 5 * 60 * 1000);

export class IntegrationController {
  private static getRedirectUri(req: Request): string {
    const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    return `${appUrl.replace(/\/$/, '')}/api/integrations/lichess/callback`;
  }

  /**
   * GET /api/integrations/accounts
   * Lists all connected accounts for the authenticated user
   */
  public static async getConnectedAccounts(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const platforms: ('lichess' | 'chesscom')[] = ['lichess', 'chesscom'];
      const results = [];

      for (const platform of platforms) {
        const account = await GameImportService.getConnectedAccount(userId, platform);
        if (account) {
          results.push({
            id: account.id,
            platform: account.platform,
            external_username: account.external_username,
            connected_at: account.connected_at,
            last_synced_at: account.last_synced_at,
            sync_status: account.sync_status,
            sync_error: account.sync_error,
            games_imported: account.games_imported || 0,
            avatar_url: account.avatar_url || null,
            ratings: account.ratings || {},
          });
        }
      }

      res.status(200).json({
        success: true,
        accounts: results,
      });
    } catch (err: any) {
      console.error('[IntegrationController.getConnectedAccounts Error]:', err);
      res.status(500).json({ success: false, error: err.message || 'Failed to fetch connected accounts.' });
    }
  }

  /**
   * POST /api/integrations/sync-all
   * Triggers manual synchronization for all connected accounts of the authenticated user
   */
  public static async syncAll(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const lichessAccount = await GameImportService.getConnectedAccount(userId, 'lichess');
      const chessComAccount = await GameImportService.getConnectedAccount(userId, 'chesscom');

      if (!lichessAccount && !chessComAccount) {
        res.status(400).json({
          success: false,
          error: 'No connected chess accounts found. Connect Chess.com or Lichess first.',
        });
        return;
      }

      const started: string[] = [];

      if (lichessAccount) {
        const progressKey = `${userId}_lichess`;
        if (userSyncProgress.get(progressKey)?.status !== 'syncing') {
          userSyncProgress.set(progressKey, {
            platform: 'lichess',
            status: 'syncing',
            totalFound: 0,
            imported: 0,
            duplicates: 0,
            startedAt: new Date().toISOString(),
          });
          IntegrationController.runLichessSync(
            userId,
            lichessAccount.external_username,
            lichessAccount.access_token || undefined,
            200
          ).catch((err) => console.error('[Background Lichess Sync Error]:', err));
          started.push('lichess');
        }
      }

      if (chessComAccount) {
        const progressKey = `${userId}_chesscom`;
        if (userSyncProgress.get(progressKey)?.status !== 'syncing') {
          userSyncProgress.set(progressKey, {
            platform: 'chesscom',
            status: 'syncing',
            totalFound: 0,
            imported: 0,
            duplicates: 0,
            startedAt: new Date().toISOString(),
          });
          IntegrationController.runChessComSync(userId, chessComAccount.external_username).catch(
            (err) => console.error('[Background Chess.com Sync Error]:', err)
          );
          started.push('chesscom');
        }
      }

      res.status(202).json({
        success: true,
        message: started.length > 0 ? `Sync started for: ${started.join(', ')}` : 'Sync already active for connected platforms.',
        started,
      });
    } catch (err: any) {
      console.error('[IntegrationController.syncAll Error]:', err);
      res.status(500).json({ success: false, error: err.message || 'Failed to start sync.' });
    }
  }

  // ============================================================================
  // LICHESS INTEGRATION
  // ============================================================================

  /**
   * GET /api/integrations/lichess/connect
   * Initiates Lichess OAuth 2.0 PKCE flow.
   */
  public static async connectLichess(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId || (req.query.userId as string) || 'grandmaster-demo-id';
      const clientId = process.env.LICHESS_CLIENT_ID || 'think64-grandmaster-ai';
      const redirectUri = IntegrationController.getRedirectUri(req);

      const codeVerifier = LichessService.generateCodeVerifier();
      const codeChallenge = LichessService.generateCodeChallenge(codeVerifier);
      const state = `${userId}_${Date.now()}_${Math.random().toString(36).substring(7)}`;

      oauthStates.set(state, {
        userId,
        codeVerifier,
        createdAt: Date.now(),
      });

      const authUrl = LichessService.getAuthorizationUrl(
        clientId,
        redirectUri,
        state,
        codeChallenge
      );

      // Support either browser redirection or JSON response for client-side routing
      if (req.query.format === 'json' || req.headers.accept?.includes('application/json')) {
        res.status(200).json({ success: true, url: authUrl });
      } else {
        res.redirect(authUrl);
      }
    } catch (err: any) {
      console.error('[IntegrationController.connectLichess Error]:', err);
      res.status(500).json({ success: false, error: err.message || 'Failed to start Lichess connection.' });
    }
  }

  /**
   * GET /api/integrations/lichess/callback
   * Handles OAuth 2.0 PKCE callback from Lichess.
   */
  public static async lichessCallback(req: Request, res: Response): Promise<void> {
    const { code, state, error, error_description } = req.query;

    if (error) {
      console.warn('[Lichess OAuth Callback Error]:', error, error_description);
      res.redirect(`/?lichess_error=${encodeURIComponent(String(error_description || error))}`);
      return;
    }

    if (!code || !state || typeof code !== 'string' || typeof state !== 'string') {
      res.redirect('/?lichess_error=missing_code_or_state');
      return;
    }

    const stateData = oauthStates.get(state);
    if (!stateData) {
      console.warn('[Lichess OAuth Callback] State expired or invalid:', state);
      res.redirect('/?lichess_error=invalid_or_expired_state');
      return;
    }

    oauthStates.delete(state);

    try {
      const clientId = process.env.LICHESS_CLIENT_ID || 'think64-grandmaster-ai';
      const clientSecret = process.env.LICHESS_CLIENT_SECRET;
      const redirectUri = IntegrationController.getRedirectUri(req);

      // Exchange code for token
      const tokenResult = await LichessService.exchangeCodeForToken(
        clientId,
        redirectUri,
        code,
        stateData.codeVerifier,
        clientSecret
      );

      // Fetch user profile from Lichess
      const profile = await LichessService.getProfile(tokenResult.accessToken);

      // Extract ratings from Lichess perfs
      const lichessRatings: Record<string, number> = {};
      if (profile.perfs) {
        if (profile.perfs.rapid?.rating) lichessRatings.rapid = profile.perfs.rapid.rating;
        if (profile.perfs.blitz?.rating) lichessRatings.blitz = profile.perfs.blitz.rating;
        if (profile.perfs.bullet?.rating) lichessRatings.bullet = profile.perfs.bullet.rating;
        if (profile.perfs.classical?.rating) lichessRatings.classical = profile.perfs.classical.rating;
      }

      // Persist connected account
      await GameImportService.upsertConnectedAccount({
        user_id: stateData.userId,
        platform: 'lichess',
        external_username: profile.username,
        external_user_id: profile.id,
        access_token: tokenResult.accessToken,
        ratings: lichessRatings,
      });

      console.log(`[Lichess OAuth] Successfully connected account "${profile.username}" for user "${stateData.userId}"`);

      // Trigger automatic initial sync in the background
      IntegrationController.runLichessSync(stateData.userId, profile.username, tokenResult.accessToken, 100).catch(
        (syncErr) => console.warn('[Lichess Initial Sync Error]:', syncErr)
      );

      res.redirect(`/?lichess_connected=true&username=${encodeURIComponent(profile.username)}`);
    } catch (err: any) {
      console.error('[Lichess OAuth Callback Exception]:', err);
      res.redirect(`/?lichess_error=${encodeURIComponent(err.message || 'oauth_exchange_failed')}`);
    }
  }

  /**
   * POST /api/integrations/lichess/disconnect
   */
  public static async disconnectLichess(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const account = await GameImportService.getConnectedAccount(userId, 'lichess');

      if (account?.access_token) {
        await LichessService.revokeToken(account.access_token);
      }

      await GameImportService.disconnectAccount(userId, 'lichess');

      res.status(200).json({
        success: true,
        message: 'Lichess account disconnected successfully.',
      });
    } catch (err: any) {
      console.error('[IntegrationController.disconnectLichess Error]:', err);
      res.status(500).json({ success: false, error: err.message || 'Failed to disconnect Lichess account.' });
    }
  }

  /**
   * GET /api/integrations/lichess/status
   */
  public static async getLichessStatus(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const account = await GameImportService.getConnectedAccount(userId, 'lichess');

      if (!account) {
        res.status(200).json({
          connected: false,
          account: null,
        });
        return;
      }

      // Hide access_token from response
      const safeAccount = {
        id: account.id,
        platform: account.platform,
        external_username: account.external_username,
        connected_at: account.connected_at,
        last_synced_at: account.last_synced_at,
        sync_status: account.sync_status,
        sync_error: account.sync_error,
        games_imported: account.games_imported,
      };

      res.status(200).json({
        connected: true,
        account: safeAccount,
      });
    } catch (err: any) {
      console.error('[IntegrationController.getLichessStatus Error]:', err);
      res.status(500).json({ success: false, error: err.message || 'Failed to fetch status.' });
    }
  }

  /**
   * POST /api/integrations/lichess/sync
   * Triggers manual synchronization of Lichess games.
   */
  public static async syncLichess(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const account = await GameImportService.getConnectedAccount(userId, 'lichess');

      if (!account) {
        res.status(400).json({
          success: false,
          error: 'No connected Lichess account found. Please connect your account first.',
        });
        return;
      }

      const progressKey = `${userId}_lichess`;
      if (userSyncProgress.get(progressKey)?.status === 'syncing') {
        res.status(409).json({
          success: false,
          error: 'Sync is already in progress for Lichess.',
          progress: userSyncProgress.get(progressKey),
        });
        return;
      }

      // Initialize progress
      userSyncProgress.set(progressKey, {
        platform: 'lichess',
        status: 'syncing',
        totalFound: 0,
        imported: 0,
        duplicates: 0,
        startedAt: new Date().toISOString(),
      });

      // Start async background import
      IntegrationController.runLichessSync(
        userId,
        account.external_username,
        account.access_token || undefined,
        200
      ).catch((err) => {
        console.error('[Background Lichess Sync Error]:', err);
      });

      res.status(202).json({
        success: true,
        message: 'Lichess synchronization initiated.',
        status: 'syncing',
      });
    } catch (err: any) {
      console.error('[IntegrationController.syncLichess Error]:', err);
      res.status(500).json({ success: false, error: err.message || 'Failed to initiate sync.' });
    }
  }

  private static async runLichessSync(
    userId: string,
    username: string,
    accessToken?: string,
    maxGames: number = 200
  ): Promise<void> {
    const progressKey = `${userId}_lichess`;
    await GameImportService.updateSyncStatus(userId, 'lichess', 'syncing');

    try {
      const batch: NormalizedGame[] = [];
      let totalCount = 0;
      let totalInserted = 0;
      let totalDuplicates = 0;

      for await (const rawGame of LichessService.exportUserGames(username, accessToken, { max: maxGames })) {
        totalCount++;
        const normalized = GameImportService.normalizeLichessGame(rawGame, userId, username);
        batch.push(normalized);

        // Batch save every 25 games
        if (batch.length >= 25) {
          const { inserted, duplicates } = await GameImportService.saveGamesBatch([...batch]);
          totalInserted += inserted;
          totalDuplicates += duplicates;
          batch.length = 0;

          userSyncProgress.set(progressKey, {
            platform: 'lichess',
            status: 'syncing',
            totalFound: totalCount,
            imported: totalInserted,
            duplicates: totalDuplicates,
          });
        }
      }

      // Save remaining batch
      if (batch.length > 0) {
        const { inserted, duplicates } = await GameImportService.saveGamesBatch(batch);
        totalInserted += inserted;
        totalDuplicates += duplicates;
      }

      await GameImportService.updateSyncStatus(userId, 'lichess', 'completed', null, totalInserted);

      userSyncProgress.set(progressKey, {
        platform: 'lichess',
        status: 'completed',
        totalFound: totalCount,
        imported: totalInserted,
        duplicates: totalDuplicates,
        completedAt: new Date().toISOString(),
      });

      console.log(`[Lichess Sync Finished] User ${userId}: ${totalInserted} new, ${totalDuplicates} duplicates out of ${totalCount}`);
    } catch (err: any) {
      console.error('[Lichess Sync Failed]:', err);
      await GameImportService.updateSyncStatus(userId, 'lichess', 'error', err.message);
      userSyncProgress.set(progressKey, {
        platform: 'lichess',
        status: 'error',
        totalFound: 0,
        imported: 0,
        duplicates: 0,
        error: err.message,
      });
    }
  }

  // ============================================================================
  // CHESS.COM INTEGRATION
  // ============================================================================

  /**
   * POST /api/integrations/chesscom/connect
   * Validates username via official Chess.com Published Data API and connects.
   */
  public static async connectChessCom(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const { username } = req.body;

      if (!username || typeof username !== 'string' || !username.trim()) {
        res.status(400).json({
          success: false,
          error: 'Missing or invalid Chess.com username.',
        });
        return;
      }

      const cleanUsername = username.trim();

      // Validate username against official Chess.com API
      const profile = await ChessComService.validateUser(cleanUsername);
      if (!profile) {
        res.status(404).json({
          success: false,
          error: `Chess.com user "${cleanUsername}" was not found. Please verify spelling.`,
        });
        return;
      }

      // Fetch live ratings for Chess.com user
      const liveRatings = await DashboardService.fetchChessComRatings(profile.username);

      // Persist connected account
      const account = await GameImportService.upsertConnectedAccount({
        user_id: userId,
        platform: 'chesscom',
        external_username: profile.username,
        external_user_id: profile.id,
        avatar_url: profile.avatarUrl || null,
        ratings: liveRatings,
      });

      console.log(`[Chess.com] Connected account "${profile.username}" for user ${userId}`);

      // Trigger initial async sync in the background
      IntegrationController.runChessComSync(userId, profile.username).catch((err) => {
        console.warn('[Chess.com Initial Sync Error]:', err);
      });

      res.status(200).json({
        success: true,
        message: 'Chess.com account connected successfully.',
        account,
        profile,
      });
    } catch (err: any) {
      console.error('[IntegrationController.connectChessCom Error]:', err);
      res.status(500).json({ success: false, error: err.message || 'Failed to connect Chess.com account.' });
    }
  }

  /**
   * POST /api/integrations/chesscom/disconnect
   */
  public static async disconnectChessCom(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      await GameImportService.disconnectAccount(userId, 'chesscom');

      res.status(200).json({
        success: true,
        message: 'Chess.com account disconnected successfully.',
      });
    } catch (err: any) {
      console.error('[IntegrationController.disconnectChessCom Error]:', err);
      res.status(500).json({ success: false, error: err.message || 'Failed to disconnect account.' });
    }
  }

  /**
   * GET /api/integrations/chesscom/status
   */
  public static async getChessComStatus(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const account = await GameImportService.getConnectedAccount(userId, 'chesscom');

      if (!account) {
        res.status(200).json({
          connected: false,
          account: null,
        });
        return;
      }

      res.status(200).json({
        connected: true,
        account,
      });
    } catch (err: any) {
      console.error('[IntegrationController.getChessComStatus Error]:', err);
      res.status(500).json({ success: false, error: err.message || 'Failed to fetch status.' });
    }
  }

  /**
   * POST /api/integrations/chesscom/sync
   * Triggers manual synchronization of Chess.com monthly game archives.
   */
  public static async syncChessCom(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const account = await GameImportService.getConnectedAccount(userId, 'chesscom');

      if (!account) {
        res.status(400).json({
          success: false,
          error: 'No connected Chess.com account found. Please connect your account first.',
        });
        return;
      }

      const progressKey = `${userId}_chesscom`;
      if (userSyncProgress.get(progressKey)?.status === 'syncing') {
        res.status(409).json({
          success: false,
          error: 'Sync is already in progress for Chess.com.',
          progress: userSyncProgress.get(progressKey),
        });
        return;
      }

      // Initialize progress
      userSyncProgress.set(progressKey, {
        platform: 'chesscom',
        status: 'syncing',
        totalFound: 0,
        imported: 0,
        duplicates: 0,
        startedAt: new Date().toISOString(),
      });

      // Start async background import
      IntegrationController.runChessComSync(userId, account.external_username).catch((err) => {
        console.error('[Background Chess.com Sync Error]:', err);
      });

      res.status(202).json({
        success: true,
        message: 'Chess.com synchronization initiated.',
        status: 'syncing',
      });
    } catch (err: any) {
      console.error('[IntegrationController.syncChessCom Error]:', err);
      res.status(500).json({ success: false, error: err.message || 'Failed to initiate sync.' });
    }
  }

  private static async runChessComSync(
    userId: string,
    username: string
  ): Promise<void> {
    const progressKey = `${userId}_chesscom`;
    await GameImportService.updateSyncStatus(userId, 'chesscom', 'syncing');

    try {
      const batch: NormalizedGame[] = [];
      let totalFound = 0;
      let totalInserted = 0;
      let totalDuplicates = 0;

      for await (const rawGame of ChessComService.exportUserGames(username, undefined, 4)) {
        totalFound++;
        const normalized = GameImportService.normalizeChessComGame(rawGame, userId, username);
        batch.push(normalized);

        if (batch.length >= 25) {
          const { inserted, duplicates } = await GameImportService.saveGamesBatch([...batch]);
          totalInserted += inserted;
          totalDuplicates += duplicates;
          batch.length = 0;

          userSyncProgress.set(progressKey, {
            platform: 'chesscom',
            status: 'syncing',
            totalFound,
            imported: totalInserted,
            duplicates: totalDuplicates,
          });
        }
      }

      if (batch.length > 0) {
        const { inserted, duplicates } = await GameImportService.saveGamesBatch(batch);
        totalInserted += inserted;
        totalDuplicates += duplicates;
      }

      await GameImportService.updateSyncStatus(userId, 'chesscom', 'completed', null, totalInserted);

      userSyncProgress.set(progressKey, {
        platform: 'chesscom',
        status: 'completed',
        totalFound,
        imported: totalInserted,
        duplicates: totalDuplicates,
        completedAt: new Date().toISOString(),
      });

      console.log(`[Chess.com Sync Finished] User ${userId}: ${totalInserted} new, ${totalDuplicates} duplicates out of ${totalFound}`);
    } catch (err: any) {
      console.error('[Chess.com Sync Failed]:', err);
      await GameImportService.updateSyncStatus(userId, 'chesscom', 'error', err.message);
      userSyncProgress.set(progressKey, {
        platform: 'chesscom',
        status: 'error',
        totalFound: 0,
        imported: 0,
        duplicates: 0,
        error: err.message,
      });
    }
  }

  /**
   * GET /api/integrations/sync-progress
   * Returns current sync progress for a platform.
   */
  public static async getSyncProgress(req: Request, res: Response): Promise<void> {
    const userId = req.userId!;
    const platform = (req.query.platform as string) || 'lichess';
    const progressKey = `${userId}_${platform}`;

    const progress = userSyncProgress.get(progressKey) || {
      platform: platform as any,
      status: 'idle',
      totalFound: 0,
      imported: 0,
      duplicates: 0,
    };

    res.status(200).json({ success: true, progress });
  }

  // ============================================================================
  // IMPORTED GAMES MANAGEMENT
  // ============================================================================

  /**
   * GET /api/games/imported
   * Returns user's imported games library with filtering and pagination.
   */
  public static async getImportedGames(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const {
        platform,
        timeClass,
        result,
        search,
        from,
        to,
        sortBy,
        sortOrder,
        page,
        limit,
      } = req.query;

      const resultData = await GameImportService.getImportedGames(userId, {
        platform: platform as string,
        timeClass: timeClass as string,
        result: result as string,
        search: search as string,
        from: from as string,
        to: to as string,
        sortBy: sortBy as any,
        sortOrder: sortOrder as any,
        page: page ? parseInt(String(page), 10) : 1,
        limit: limit ? parseInt(String(limit), 10) : 20,
      });

      res.status(200).json({
        success: true,
        ...resultData,
      });
    } catch (err: any) {
      console.error('[IntegrationController.getImportedGames Error]:', err);
      res.status(500).json({ success: false, error: err.message || 'Failed to fetch imported games.' });
    }
  }

  /**
   * GET /api/games/imported/:id
   * Retrieves single imported game details.
   */
  public static async getImportedGameById(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const gameId = req.params.id;

      const game = await GameImportService.getGameById(userId, gameId);
      if (!game) {
        res.status(404).json({
          success: false,
          error: 'Game not found or access denied.',
        });
        return;
      }

      res.status(200).json({
        success: true,
        game,
      });
    } catch (err: any) {
      console.error('[IntegrationController.getImportedGameById Error]:', err);
      res.status(500).json({ success: false, error: err.message || 'Failed to retrieve game.' });
    }
  }

  /**
   * DELETE /api/games/imported/:id
   * Removes an imported game from the user's library.
   */
  public static async deleteImportedGame(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const gameId = req.params.id;

      const deleted = await GameImportService.deleteGame(userId, gameId);
      if (!deleted) {
        res.status(404).json({
          success: false,
          error: 'Game not found or already deleted.',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Game deleted successfully.',
      });
    } catch (err: any) {
      console.error('[IntegrationController.deleteImportedGame Error]:', err);
      res.status(500).json({ success: false, error: err.message || 'Failed to delete game.' });
    }
  }

  /**
   * GET /api/games/imported/:id/analysis
   * Retrieves previously saved Stockfish analysis for an imported game.
   */
  public static async getImportedGameAnalysis(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const gameId = req.params.id;

      const cached = await DashboardService.getGameAnalysis(userId, gameId);
      if (!cached || !cached.summary) {
        res.status(404).json({
          success: false,
          error: 'No analysis found for this game.',
        });
        return;
      }

      const moves = cached.summary.moves || [];
      const summary = cached.summary.summary || cached.summary;
      const totalMoves = cached.summary.totalMoves || moves.length;

      res.status(200).json({
        success: true,
        gameId,
        analysis: {
          success: true,
          totalMoves,
          moves,
          summary,
        },
      });
    } catch (err: any) {
      console.error('[IntegrationController.getImportedGameAnalysis Error]:', err);
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to fetch game analysis.',
      });
    }
  }

  /**
   * POST /api/games/imported/:id/analyze
   * Dispatches imported game's PGN to existing Stockfish engine analysis service.
   */
  public static async analyzeImportedGame(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const gameId = req.params.id;
      const { depth = 12, force = false } = req.body;

      const game = await GameImportService.getGameById(userId, gameId);
      if (!game) {
        res.status(404).json({
          success: false,
          error: 'Game not found or access denied.',
        });
        return;
      }

      // Check for existing cached analysis if not forced
      if (!force) {
        const cached = await DashboardService.getGameAnalysis(userId, gameId);
        if (cached && cached.summary?.moves && cached.summary.moves.length > 0) {
          res.status(200).json({
            success: true,
            gameId: game.id,
            cached: true,
            analysis: {
              success: true,
              totalMoves: cached.summary.totalMoves || cached.summary.moves.length,
              moves: cached.summary.moves,
              summary: cached.summary.summary || cached.summary,
            },
          });
          return;
        }
      }

      if (!game.pgn || !game.pgn.trim()) {
        res.status(400).json({
          success: false,
          error: 'Game does not contain valid PGN moves to analyze.',
        });
        return;
      }

      const numDepth = Math.max(8, Math.min(Number(depth) || 12, 18));
      const analysis = await stockfishService.analyzeGame(game.pgn.trim(), numDepth);

      // Persist analysis results for dashboard aggregation and replay caching
      const userAccuracy = game.user_color === 'white'
        ? analysis.summary.whiteAccuracy
        : game.user_color === 'black'
        ? analysis.summary.blackAccuracy
        : Math.round((analysis.summary.whiteAccuracy + analysis.summary.blackAccuracy) / 2);

      const userCounts = game.user_color === 'white'
        ? analysis.summary.counts.white
        : game.user_color === 'black'
        ? analysis.summary.counts.black
        : {
            blunder: analysis.summary.counts.white.blunder + analysis.summary.counts.black.blunder,
            mistake: analysis.summary.counts.white.mistake + analysis.summary.counts.black.mistake,
            inaccuracy: analysis.summary.counts.white.inaccuracy + analysis.summary.counts.black.inaccuracy,
          };

      await DashboardService.saveAnalysis({
        user_id: userId,
        game_id: game.id,
        external_game_id: game.external_game_id,
        platform: game.platform as 'lichess' | 'chesscom',
        depth: numDepth,
        user_accuracy: userAccuracy,
        white_accuracy: analysis.summary.whiteAccuracy,
        black_accuracy: analysis.summary.blackAccuracy,
        white_acpl: analysis.summary.whiteAvgCentipawnLoss,
        black_acpl: analysis.summary.blackAvgCentipawnLoss,
        user_blunders: userCounts.blunder,
        user_mistakes: userCounts.mistake,
        user_inaccuracies: userCounts.inaccuracy,
        summary: {
          summary: analysis.summary,
          moves: analysis.moves,
          totalMoves: analysis.totalMoves,
        },
      });

      res.status(200).json({
        success: true,
        gameId: game.id,
        cached: false,
        analysis,
      });
    } catch (err: any) {
      console.error('[IntegrationController.analyzeImportedGame Error]:', err);
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to analyze game with Stockfish.',
      });
    }
  }

  /**
   * POST /api/games/save-bot-game
   * Saves a completed bot game to the user's game library.
   */
  public static async saveBotGame(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const {
        botName,
        botElo,
        playerColor,
        result,
        termination,
        pgn,
        timeControl,
        timeClass,
        variant,
      } = req.body;

      if (!pgn || !pgn.trim()) {
        res.status(400).json({ success: false, error: 'PGN is required to save game.' });
        return;
      }

      const externalGameId = `bot_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const isPlayerWhite = playerColor === 'white';

      const normalizedGame: NormalizedGame = {
        user_id: userId,
        platform: 'chesscom', // Store under standard platform so it integrates with existing game queries
        external_game_id: externalGameId,
        external_game_url: null,
        pgn: pgn.trim(),
        white_player: isPlayerWhite ? 'You' : `${botName} (Bot)`,
        black_player: isPlayerWhite ? `${botName} (Bot)` : 'You',
        white_rating: isPlayerWhite ? null : Number(botElo) || 1200,
        black_rating: isPlayerWhite ? Number(botElo) || 1200 : null,
        user_color: isPlayerWhite ? 'white' : 'black',
        result: result || '*',
        played_at: new Date().toISOString(),
        time_control: timeControl || '10+0',
        time_class: timeClass || 'rapid',
        opening_name: null,
        eco_code: null,
        is_rated: false,
        variant: variant || 'vs_bot',
        termination: termination || 'Normal',
        starting_fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        final_fen: null,
      };

      const saveRes = await GameImportService.saveGamesBatch([normalizedGame]);

      // Fetch the saved game record
      const savedGames = await GameImportService.getImportedGames(userId, {
        limit: 1,
        search: externalGameId,
      });

      const gameRecord = savedGames.games[0] || normalizedGame;

      res.status(201).json({
        success: true,
        message: 'Bot game saved successfully to Game Library.',
        game: gameRecord,
        inserted: saveRes.inserted,
      });
    } catch (err: any) {
      console.error('[IntegrationController.saveBotGame Error]:', err);
      res.status(500).json({ success: false, error: err.message || 'Failed to save bot game.' });
    }
  }
}


