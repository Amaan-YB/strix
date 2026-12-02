/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Chess } from 'chess.js';
import { supabaseAdmin, isServerSupabaseConfigured } from '../../lib/supabase';
import { RawLichessGame } from './lichessService';
import { RawChessComGame } from './chessComService';

export type SupportedPlatform = 'lichess' | 'chesscom';

export interface NormalizedGame {
  user_id: string;
  platform: SupportedPlatform;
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
  imported_at?: string;
}

export interface StoredGame extends NormalizedGame {
  id: string;
  imported_at: string;
}

export interface GameFilterParams {
  platform?: string;
  timeClass?: string;
  result?: string; // 'win' | 'loss' | 'draw'
  search?: string;
  from?: string;
  to?: string;
  sortBy?: 'played_at' | 'white_rating' | 'black_rating';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface ConnectedAccountData {
  id: string;
  user_id: string;
  platform: SupportedPlatform;
  external_username: string;
  external_user_id: string | null;
  access_token: string | null;
  connected_at: string;
  last_synced_at: string | null;
  sync_status: 'idle' | 'syncing' | 'completed' | 'error';
  sync_error: string | null;
  games_imported: number;
  avatar_url?: string | null;
  ratings?: Record<string, any>;
}

// In-memory fallback repository for local offline development / sandbox demo mode
const memoryGames = new Map<string, StoredGame>();
const memoryAccounts = new Map<string, ConnectedAccountData>();

export class GameImportService {
  /**
   * Normalizes a raw Lichess game object into our canonical data model.
   */
  public static normalizeLichessGame(
    raw: RawLichessGame,
    userId: string,
    userLichessUsername: string
  ): NormalizedGame {
    const whiteUser = raw.players?.white?.user?.name || 'White';
    const blackUser = raw.players?.black?.user?.name || 'Black';
    const cleanConnectedUser = userLichessUsername.trim().toLowerCase();

    const isWhite = whiteUser.toLowerCase() === cleanConnectedUser;
    const isBlack = blackUser.toLowerCase() === cleanConnectedUser;
    const userColor: 'white' | 'black' | null = isWhite ? 'white' : isBlack ? 'black' : null;

    // Result formatting
    let result = '*';
    if (raw.winner === 'white') result = '1-0';
    else if (raw.winner === 'black') result = '0-1';
    else if (raw.status === 'draw' || raw.status === 'stalemate') result = '1/2-1/2';

    // Construct or extract PGN
    let pgn = raw.pgn || '';
    if (!pgn && raw.moves) {
      pgn = `[Event "Lichess ${raw.perf || 'Game'}"]\n[Site "https://lichess.org/${raw.id}"]\n[Date "${new Date(raw.createdAt).toISOString().split('T')[0]}"]\n[White "${whiteUser}"]\n[Black "${blackUser}"]\n[Result "${result}"]\n\n${raw.moves}`;
    }

    // Determine final FEN via chess.js
    let finalFen: string | null = null;
    let startingFen = raw.initialFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    try {
      const chess = new Chess(startingFen);
      if (raw.moves) {
        const moves = raw.moves.split(' ');
        for (const m of moves) {
          if (m) chess.move(m);
        }
      } else if (pgn) {
        chess.loadPgn(pgn);
      }
      finalFen = chess.fen();
    } catch {
      // If moves parsing encounters custom variants, leave finalFen null
    }

    // Time control string
    let timeControl = raw.speed;
    if (raw.clock) {
      timeControl = `${raw.clock.initial}+${raw.clock.increment}`;
    }

    return {
      user_id: userId,
      platform: 'lichess',
      external_game_id: raw.id,
      external_game_url: `https://lichess.org/${raw.id}`,
      pgn,
      white_player: whiteUser,
      black_player: blackUser,
      white_rating: raw.players?.white?.rating || null,
      black_rating: raw.players?.black?.rating || null,
      user_color: userColor,
      result,
      played_at: new Date(raw.createdAt || Date.now()).toISOString(),
      time_control: timeControl,
      time_class: raw.speed || raw.perf || 'blitz',
      opening_name: raw.opening?.name || null,
      eco_code: raw.opening?.eco || null,
      is_rated: Boolean(raw.rated),
      variant: raw.variant || 'standard',
      termination: raw.status || null,
      starting_fen: startingFen,
      final_fen: finalFen,
    };
  }

  /**
   * Normalizes a raw Chess.com game object into our canonical data model.
   */
  public static normalizeChessComGame(
    raw: RawChessComGame,
    userId: string,
    userChessComUsername: string
  ): NormalizedGame {
    const whiteUser = raw.white?.username || 'White';
    const blackUser = raw.black?.username || 'Black';
    const cleanConnectedUser = userChessComUsername.trim().toLowerCase();

    const isWhite = whiteUser.toLowerCase() === cleanConnectedUser;
    const isBlack = blackUser.toLowerCase() === cleanConnectedUser;
    const userColor: 'white' | 'black' | null = isWhite ? 'white' : isBlack ? 'black' : null;

    // Result formatting
    let result = '*';
    if (raw.white?.result === 'win') {
      result = '1-0';
    } else if (raw.black?.result === 'win') {
      result = '0-1';
    } else if (['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(raw.white?.result)) {
      result = '1/2-1/2';
    }

    // Extract external game id from URL (e.g. https://www.chess.com/game/live/123456)
    const urlParts = (raw.url || '').split('/');
    const gameId = urlParts[urlParts.length - 1] || `cc_${raw.end_time}_${Math.random().toString(36).substring(7)}`;

    // Parse PGN headers for opening & termination if not explicitly provided
    let openingName: string | null = null;
    let ecoCode: string | null = raw.eco || null;
    let termination: string | null = raw.white?.result || null;
    let finalFen: string | null = raw.fen || null;
    let startingFen = raw.initial_setup || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

    if (raw.pgn) {
      const ecoMatch = raw.pgn.match(/\[ECO "([^"]+)"\]/);
      if (ecoMatch) ecoCode = ecoMatch[1];

      const openingMatch = raw.pgn.match(/\[ECOUrl "https:\/\/www\.chess\.com\/openings\/([^"]+)"\]/);
      if (openingMatch) {
        openingName = decodeURIComponent(openingMatch[1]).replace(/-/g, ' ');
      }

      const termMatch = raw.pgn.match(/\[Termination "([^"]+)"\]/);
      if (termMatch) termination = termMatch[1];

      if (!finalFen) {
        try {
          const chess = new Chess();
          chess.loadPgn(raw.pgn);
          finalFen = chess.fen();
        } catch {
          // ignore
        }
      }
    }

    return {
      user_id: userId,
      platform: 'chesscom',
      external_game_id: gameId,
      external_game_url: raw.url || `https://www.chess.com/game/live/${gameId}`,
      pgn: raw.pgn,
      white_player: whiteUser,
      black_player: blackUser,
      white_rating: raw.white?.rating || null,
      black_rating: raw.black?.rating || null,
      user_color: userColor,
      result,
      played_at: new Date((raw.end_time || Math.floor(Date.now() / 1000)) * 1000).toISOString(),
      time_control: raw.time_control || null,
      time_class: raw.time_class || 'rapid',
      opening_name: openingName,
      eco_code: ecoCode,
      is_rated: Boolean(raw.rated),
      variant: raw.rules === 'chess' ? 'standard' : raw.rules || 'standard',
      termination,
      starting_fen: startingFen,
      final_fen: finalFen,
    };
  }

  /**
   * Persists a batch of normalized games to the database, ensuring deduplication.
   */
  public static async saveGamesBatch(
    games: NormalizedGame[]
  ): Promise<{ inserted: number; duplicates: number }> {
    if (games.length === 0) return { inserted: 0, duplicates: 0 };

    if (!isServerSupabaseConfigured()) {
      // Memory persistence fallback
      let inserted = 0;
      let duplicates = 0;

      for (const g of games) {
        const key = `${g.user_id}_${g.platform}_${g.external_game_id}`;
        if (memoryGames.has(key)) {
          duplicates++;
        } else {
          const stored: StoredGame = {
            ...g,
            id: `mem_${Date.now()}_${Math.random().toString(36).substring(7)}`,
            imported_at: new Date().toISOString(),
          };
          memoryGames.set(key, stored);
          inserted++;
        }
      }

      return { inserted, duplicates };
    }

    try {
      // Upsert into Supabase with ON CONFLICT (user_id, platform, external_game_id) DO NOTHING
      const { data, error } = await supabaseAdmin
        .from('imported_games')
        .upsert(games, {
          onConflict: 'user_id,platform,external_game_id',
          ignoreDuplicates: true,
        })
        .select('id');

      if (error) {
        throw error;
      }

      const inserted = data ? data.length : 0;
      const duplicates = games.length - inserted;
      return { inserted, duplicates: Math.max(0, duplicates) };
    } catch (err: any) {
      console.warn('[GameImportService.saveGamesBatch] Supabase write failed, using fallback:', err.message);

      // Graceful fallback to memory repository
      let inserted = 0;
      let duplicates = 0;
      for (const g of games) {
        const key = `${g.user_id}_${g.platform}_${g.external_game_id}`;
        if (memoryGames.has(key)) {
          duplicates++;
        } else {
          memoryGames.set(key, {
            ...g,
            id: `mem_${Date.now()}_${Math.random().toString(36).substring(7)}`,
            imported_at: new Date().toISOString(),
          });
          inserted++;
        }
      }
      return { inserted, duplicates };
    }
  }

  /**
   * Retrieves paginated imported games for a specific user with rich filtering.
   */
  public static async getImportedGames(
    userId: string,
    filters: GameFilterParams = {}
  ): Promise<{ games: StoredGame[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.max(1, Math.min(Number(filters.limit) || 20, 100));
    const offset = (page - 1) * limit;

    if (!isServerSupabaseConfigured()) {
      return this.getImportedGamesFromMemory(userId, filters, page, limit);
    }

    try {
      let query = supabaseAdmin
        .from('imported_games')
        .select('*', { count: 'exact' })
        .eq('user_id', userId);

      if (filters.platform && filters.platform !== 'all') {
        query = query.eq('platform', filters.platform);
      }

      if (filters.timeClass && filters.timeClass !== 'all') {
        query = query.eq('time_class', filters.timeClass);
      }

      if (filters.result && filters.result !== 'all') {
        if (filters.result === 'win') {
          query = query.or('and(user_color.eq.white,result.eq.1-0),and(user_color.eq.black,result.eq.0-1)');
        } else if (filters.result === 'loss') {
          query = query.or('and(user_color.eq.white,result.eq.0-1),and(user_color.eq.black,result.eq.1-0)');
        } else if (filters.result === 'draw') {
          query = query.eq('result', '1/2-1/2');
        }
      }

      if (filters.search && filters.search.trim()) {
        const term = filters.search.trim();
        query = query.or(`white_player.ilike.%${term}%,black_player.ilike.%${term}%,opening_name.ilike.%${term}%`);
      }

      if (filters.from) {
        query = query.gte('played_at', filters.from);
      }

      if (filters.to) {
        query = query.lte('played_at', filters.to);
      }

      const sortBy = filters.sortBy || 'played_at';
      const ascending = filters.sortOrder === 'asc';
      query = query.order(sortBy, { ascending });
      query = query.range(offset, offset + limit - 1);

      const { data, count, error } = await query;
      if (error) throw error;

      return {
        games: (data || []) as StoredGame[],
        total: count || 0,
        page,
        limit,
      };
    } catch (err: any) {
      console.warn('[GameImportService.getImportedGames] Supabase query failed, falling back to memory:', err.message);
      return this.getImportedGamesFromMemory(userId, filters, page, limit);
    }
  }

  /**
   * Helper: Queries in-memory games with identical filtering.
   */
  private static getImportedGamesFromMemory(
    userId: string,
    filters: GameFilterParams,
    page: number,
    limit: number
  ) {
    let allUserGames = Array.from(memoryGames.values()).filter((g) => g.user_id === userId);

    if (filters.platform && filters.platform !== 'all') {
      allUserGames = allUserGames.filter((g) => g.platform === filters.platform);
    }

    if (filters.timeClass && filters.timeClass !== 'all') {
      allUserGames = allUserGames.filter((g) => g.time_class === filters.timeClass);
    }

    if (filters.result && filters.result !== 'all') {
      allUserGames = allUserGames.filter((g) => {
        const isWin = (g.user_color === 'white' && g.result === '1-0') || (g.user_color === 'black' && g.result === '0-1');
        const isLoss = (g.user_color === 'white' && g.result === '0-1') || (g.user_color === 'black' && g.result === '1-0');
        const isDraw = g.result === '1/2-1/2';
        if (filters.result === 'win') return isWin;
        if (filters.result === 'loss') return isLoss;
        if (filters.result === 'draw') return isDraw;
        return true;
      });
    }

    if (filters.search && filters.search.trim()) {
      const term = filters.search.trim().toLowerCase();
      allUserGames = allUserGames.filter(
        (g) =>
          g.white_player.toLowerCase().includes(term) ||
          g.black_player.toLowerCase().includes(term) ||
          (g.opening_name && g.opening_name.toLowerCase().includes(term))
      );
    }

    // Sort
    allUserGames.sort((a, b) => {
      const dateA = new Date(a.played_at).getTime();
      const dateB = new Date(b.played_at).getTime();
      return filters.sortOrder === 'asc' ? dateA - dateB : dateB - dateA;
    });

    const total = allUserGames.length;
    const offset = (page - 1) * limit;
    const paginated = allUserGames.slice(offset, offset + limit);

    return {
      games: paginated,
      total,
      page,
      limit,
    };
  }

  /**
   * Retrieves single imported game by ID, ensuring user ownership.
   */
  public static async getGameById(userId: string, gameId: string): Promise<StoredGame | null> {
    if (!isServerSupabaseConfigured()) {
      const found = Array.from(memoryGames.values()).find(
        (g) => (g.id === gameId || g.external_game_id === gameId) && g.user_id === userId
      );
      return found || null;
    }

    try {
      const { data, error } = await supabaseAdmin
        .from('imported_games')
        .select('*')
        .eq('id', gameId)
        .eq('user_id', userId)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (data) return data as StoredGame;

      // Try finding by external_game_id
      const { data: extData } = await supabaseAdmin
        .from('imported_games')
        .select('*')
        .eq('external_game_id', gameId)
        .eq('user_id', userId)
        .single();

      return (extData as StoredGame) || null;
    } catch {
      const found = Array.from(memoryGames.values()).find(
        (g) => (g.id === gameId || g.external_game_id === gameId) && g.user_id === userId
      );
      return found || null;
    }
  }

  /**
   * Deletes an imported game by ID.
   */
  public static async deleteGame(userId: string, gameId: string): Promise<boolean> {
    if (!isServerSupabaseConfigured()) {
      for (const [k, v] of memoryGames.entries()) {
        if ((v.id === gameId || v.external_game_id === gameId) && v.user_id === userId) {
          memoryGames.delete(k);
          return true;
        }
      }
      return false;
    }

    try {
      const { error } = await supabaseAdmin
        .from('imported_games')
        .delete()
        .eq('id', gameId)
        .eq('user_id', userId);

      return !error;
    } catch {
      return false;
    }
  }

  /**
   * Upserts a connected platform account record.
   */
  public static async upsertConnectedAccount(account: {
    user_id: string;
    platform: SupportedPlatform;
    external_username: string;
    external_user_id?: string | null;
    access_token?: string | null;
    avatar_url?: string | null;
    ratings?: Record<string, any>;
  }): Promise<ConnectedAccountData> {
    const record: ConnectedAccountData = {
      id: `conn_${account.user_id}_${account.platform}`,
      user_id: account.user_id,
      platform: account.platform,
      external_username: account.external_username,
      external_user_id: account.external_user_id || null,
      access_token: account.access_token || null,
      connected_at: new Date().toISOString(),
      last_synced_at: null,
      sync_status: 'idle',
      sync_error: null,
      games_imported: 0,
      avatar_url: account.avatar_url || null,
      ratings: account.ratings || {},
    };

    if (!isServerSupabaseConfigured()) {
      memoryAccounts.set(`${account.user_id}_${account.platform}`, record);
      return record;
    }

    try {
      const upsertPayload: Record<string, any> = {
        user_id: account.user_id,
        platform: account.platform,
        external_username: account.external_username,
        external_user_id: account.external_user_id || null,
        access_token: account.access_token || null,
        connected_at: new Date().toISOString(),
        sync_status: 'idle',
      };

      if (account.avatar_url !== undefined) {
        upsertPayload.avatar_url = account.avatar_url;
      }
      if (account.ratings !== undefined) {
        upsertPayload.ratings = account.ratings;
      }

      const { data, error } = await supabaseAdmin
        .from('connected_accounts')
        .upsert(
          upsertPayload,
          {
            onConflict: 'user_id,platform',
          }
        )
        .select()
        .single();

      if (error) throw error;
      return data as ConnectedAccountData;
    } catch (err) {
      console.warn('[GameImportService.upsertConnectedAccount] Falling back to memory:', err);
      memoryAccounts.set(`${account.user_id}_${account.platform}`, record);
      return record;
    }
  }

  /**
   * Retrieves connected account status for a platform.
   */
  public static async getConnectedAccount(
    userId: string,
    platform: SupportedPlatform
  ): Promise<ConnectedAccountData | null> {
    if (!isServerSupabaseConfigured()) {
      return memoryAccounts.get(`${userId}_${platform}`) || null;
    }

    try {
      const { data, error } = await supabaseAdmin
        .from('connected_accounts')
        .select('*')
        .eq('user_id', userId)
        .eq('platform', platform)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      return (data as ConnectedAccountData) || null;
    } catch {
      return memoryAccounts.get(`${userId}_${platform}`) || null;
    }
  }

  /**
   * Updates sync status and games count for a connected account.
   */
  public static async updateSyncStatus(
    userId: string,
    platform: SupportedPlatform,
    status: 'idle' | 'syncing' | 'completed' | 'error',
    errorMsg?: string | null,
    importedIncrement: number = 0
  ): Promise<void> {
    const memKey = `${userId}_${platform}`;
    const memAcct = memoryAccounts.get(memKey);
    if (memAcct) {
      memAcct.sync_status = status;
      memAcct.sync_error = errorMsg || null;
      if (status === 'completed') {
        memAcct.last_synced_at = new Date().toISOString();
      }
      memAcct.games_imported = (memAcct.games_imported || 0) + importedIncrement;
    }

    if (isServerSupabaseConfigured()) {
      try {
        const updatePayload: any = {
          sync_status: status,
          sync_error: errorMsg || null,
        };

        if (status === 'completed') {
          updatePayload.last_synced_at = new Date().toISOString();
        }

        if (importedIncrement > 0) {
          // Count total games in database
          const { count } = await supabaseAdmin
            .from('imported_games')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', userId)
            .eq('platform', platform);

          if (count !== null) {
            updatePayload.games_imported = count;
          }
        }

        await supabaseAdmin
          .from('connected_accounts')
          .update(updatePayload)
          .eq('user_id', userId)
          .eq('platform', platform);
      } catch (err) {
        console.warn('[GameImportService.updateSyncStatus] Update failed:', err);
      }
    }
  }

  /**
   * Slim rows for dashboard statistics. Does not load PGN and is not capped
   * at the library page size. Throws when Supabase is configured and the query fails.
   */
  public static async listGamesForDashboard(
    userId: string,
    platform?: string
  ): Promise<StoredGame[]> {
    if (!isServerSupabaseConfigured()) {
      return Array.from(memoryGames.values()).filter(
        (game) => game.user_id === userId && (!platform || platform === 'all' || game.platform === platform)
      );
    }

    const columns =
      'id,user_id,platform,external_game_id,white_player,black_player,white_rating,black_rating,user_color,result,played_at,time_control,time_class,opening_name,eco_code,termination,variant';
    const rows: StoredGame[] = [];
    const pageSize = 1000;

    for (let page = 0; page < 20; page++) {
      let query = supabaseAdmin
        .from('imported_games')
        .select(columns)
        .eq('user_id', userId)
        .order('played_at', { ascending: false })
        .range(page * pageSize, page * pageSize + pageSize - 1);

      if (platform && platform !== 'all') {
        query = query.eq('platform', platform);
      }

      const { data, error } = await query;
      if (error) throw error;
      const batch = (data || []) as StoredGame[];
      rows.push(...batch);
      if (batch.length < pageSize) break;
    }

    return rows;
  }

  /**
   * Recent PGNs used only to detect real clock trouble. Limited so the
   * dashboard does not pull an entire archive of move text.
   */
  public static async listRecentPgnSamples(
    userId: string,
    platform?: string,
    limit: number = 25
  ): Promise<Array<Pick<StoredGame, 'id' | 'pgn' | 'user_color' | 'opening_name' | 'platform'>>> {
    if (!isServerSupabaseConfigured()) {
      return Array.from(memoryGames.values())
        .filter((game) => game.user_id === userId && (!platform || platform === 'all' || game.platform === platform))
        .sort((a, b) => new Date(b.played_at).getTime() - new Date(a.played_at).getTime())
        .slice(0, limit)
        .map((game) => ({
          id: game.id,
          pgn: game.pgn,
          user_color: game.user_color,
          opening_name: game.opening_name,
          platform: game.platform,
        }));
    }

    let query = supabaseAdmin
      .from('imported_games')
      .select('id,pgn,user_color,opening_name,platform,played_at')
      .eq('user_id', userId)
      .order('played_at', { ascending: false })
      .limit(limit);

    if (platform && platform !== 'all') {
      query = query.eq('platform', platform);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as Array<Pick<StoredGame, 'id' | 'pgn' | 'user_color' | 'opening_name' | 'platform'>>;
  }

  /**
   * Disconnects a platform account.
   */
  public static async disconnectAccount(
    userId: string,
    platform: SupportedPlatform
  ): Promise<boolean> {
    memoryAccounts.delete(`${userId}_${platform}`);

    if (isServerSupabaseConfigured()) {
      try {
        const { error } = await supabaseAdmin
          .from('connected_accounts')
          .delete()
          .eq('user_id', userId)
          .eq('platform', platform);

        return !error;
      } catch {
        return false;
      }
    }

    return true;
  }
}

