/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { supabaseAdmin, isServerSupabaseConfigured } from '../lib/supabase';
import { GameImportService, StoredGame, SupportedPlatform } from './integrations/gameImportService';
import { ChessComService } from './integrations/chessComService';

// In-memory stores for fallback/sandbox mode
const memoryAnalyses = new Map<string, GameAnalysisRecord>();
const memoryTrainingTasks = new Map<string, TrainingTaskRecord>();
const memoryCoachingInsights = new Map<string, CoachingInsightRecord>();

export interface GameAnalysisRecord {
  id: string;
  user_id: string;
  game_id: string;
  external_game_id?: string;
  platform: SupportedPlatform;
  depth: number;
  user_accuracy: number | null;
  white_accuracy: number | null;
  black_accuracy: number | null;
  white_acpl: number | null;
  black_acpl: number | null;
  user_blunders: number;
  user_mistakes: number;
  user_inaccuracies: number;
  summary: any;
  analyzed_at: string;
}

export interface TrainingTaskRecord {
  id: string;
  user_id: string;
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

export interface CoachingInsightRecord {
  id: string;
  user_id: string;
  headline: string;
  advice: string;
  evidence: string;
  opening_name?: string | null;
  eco_code?: string | null;
  referenced_game_id?: string | null;
  analyzed_games_count: number;
  updated_at: string;
}

export interface PlatformRatings {
  rapid?: number;
  blitz?: number;
  bullet?: number;
  classical?: number;
}

export interface AccountOverview {
  platform: SupportedPlatform;
  username: string;
  avatar_url?: string | null;
  ratings: PlatformRatings;
  games_imported: number;
  connected_at: string;
}

export interface DashboardOverview {
  accounts: AccountOverview[];
  selectedPlatform: string;
  stats: {
    rating: { value: number | null; type: string; platform: string };
    accuracy: { value: number | null; gamesCount: number };
    gamesAnalyzed: number;
    winRate: { value: number | null; wins: number; draws: number; losses: number; total: number };
  };
  coachInsight: CoachingInsightRecord | null;
  recentAnalyzedGames: Array<{
    id: string;
    opponent: string;
    opponentRating: number | null;
    variant: string;
    result: string;
    isWin: boolean | null;
    accuracy: number | null;
    blunders: number;
    mistakes: number;
    platform: SupportedPlatform;
    played_at: string;
  }>;
  trainingTasks: TrainingTaskRecord[];
}

export class DashboardService {
  /**
   * Persists a Stockfish analysis result to the database.
   */
  public static async saveAnalysis(record: Omit<GameAnalysisRecord, 'id' | 'analyzed_at'>): Promise<GameAnalysisRecord> {
    const fullRecord: GameAnalysisRecord = {
      ...record,
      id: `analysis_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      analyzed_at: new Date().toISOString(),
    };

    // Store in memory cache (both by id and by game_id for fast lookup)
    memoryAnalyses.set(fullRecord.id, fullRecord);
    memoryAnalyses.set(`game_${record.user_id}_${record.game_id}`, fullRecord);

    if (!isServerSupabaseConfigured()) {
      return fullRecord;
    }

    try {
      const { data, error } = await supabaseAdmin
        .from('game_analyses')
        .upsert(
          {
            user_id: record.user_id,
            game_id: record.game_id,
            external_game_id: record.external_game_id || null,
            platform: record.platform,
            depth: record.depth,
            user_accuracy: record.user_accuracy,
            white_accuracy: record.white_accuracy,
            black_accuracy: record.black_accuracy,
            white_acpl: record.white_acpl,
            black_acpl: record.black_acpl,
            user_blunders: record.user_blunders,
            user_mistakes: record.user_mistakes,
            user_inaccuracies: record.user_inaccuracies,
            summary: record.summary,
          },
          { onConflict: 'user_id,game_id' }
        )
        .select()
        .single();

      if (error) throw error;
      return data as GameAnalysisRecord;
    } catch (err) {
      console.warn('[DashboardService.saveAnalysis] Falling back to memory:', err);
      return fullRecord;
    }
  }

  /**
   * Retrieves stored analysis for a specific game and user.
   */
  public static async getGameAnalysis(userId: string, gameId: string): Promise<GameAnalysisRecord | null> {
    // 1. Check in-memory store
    const memKey = `game_${userId}_${gameId}`;
    if (memoryAnalyses.has(memKey)) {
      return memoryAnalyses.get(memKey)!;
    }
    for (const a of memoryAnalyses.values()) {
      if (a.user_id === userId && (a.game_id === gameId || a.external_game_id === gameId)) {
        return a;
      }
    }

    if (!isServerSupabaseConfigured()) return null;

    try {
      const { data, error } = await supabaseAdmin
        .from('game_analyses')
        .select('*')
        .eq('user_id', userId)
        .or(`game_id.eq.${gameId},external_game_id.eq.${gameId}`)
        .maybeSingle();

      if (error) throw error;
      if (data) {
        memoryAnalyses.set(memKey, data as GameAnalysisRecord);
        return data as GameAnalysisRecord;
      }
      return null;
    } catch (err) {
      console.warn('[DashboardService.getGameAnalysis] Error:', err);
      return null;
    }
  }

  /**
   * Fetches live ratings from Chess.com stats API.
   */
  public static async fetchChessComRatings(username: string): Promise<PlatformRatings> {
    try {
      const res = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}/stats`, {
        headers: {
          'User-Agent': 'Grandmaster-AI-Chess-App/1.0 (Web Chess Analysis; support@grandmaster.ai)',
          Accept: 'application/json',
        },
      });

      if (!res.ok) return {};

      const data = await res.json();
      const ratings: PlatformRatings = {};

      if (data.chess_rapid?.last?.rating) ratings.rapid = data.chess_rapid.last.rating;
      if (data.chess_blitz?.last?.rating) ratings.blitz = data.chess_blitz.last.rating;
      if (data.chess_bullet?.last?.rating) ratings.bullet = data.chess_bullet.last.rating;

      return ratings;
    } catch (err) {
      console.warn('[DashboardService.fetchChessComRatings] Error:', err);
      return {};
    }
  }

  /**
   * Builds the full dashboard overview for a user with optional platform filter.
   */
  public static async getDashboardOverview(
    userId: string,
    platformFilter: string = 'all'
  ): Promise<DashboardOverview> {
    // 1. Fetch connected accounts
    const accounts: AccountOverview[] = [];
    const platforms: SupportedPlatform[] = ['lichess', 'chesscom'];

    for (const platform of platforms) {
      const account = await GameImportService.getConnectedAccount(userId, platform);
      if (account) {
        let ratings: PlatformRatings = account.ratings || {};

        // Try to fetch live ratings if not already cached
        if (platform === 'chesscom' && (!ratings || Object.keys(ratings).length === 0)) {
          ratings = await this.fetchChessComRatings(account.external_username);
        }

        accounts.push({
          platform,
          username: account.external_username,
          avatar_url: account.avatar_url || null,
          ratings,
          games_imported: account.games_imported || 0,
          connected_at: account.connected_at,
        });
      }
    }

    // 2. Fetch imported games with platform filter
    const gamesResult = await GameImportService.getImportedGames(userId, {
      platform: platformFilter !== 'all' ? platformFilter : undefined,
      limit: 1000,
      page: 1,
    });
    const allGames = gamesResult.games;

    // 3. Calculate win/loss/draw stats
    let wins = 0, losses = 0, draws = 0;
    for (const game of allGames) {
      const isWin =
        (game.user_color === 'white' && game.result === '1-0') ||
        (game.user_color === 'black' && game.result === '0-1');
      const isLoss =
        (game.user_color === 'white' && game.result === '0-1') ||
        (game.user_color === 'black' && game.result === '1-0');
      const isDraw = game.result === '1/2-1/2';

      if (isWin) wins++;
      else if (isLoss) losses++;
      else if (isDraw) draws++;
    }
    const totalDecided = wins + losses + draws;
    const winRate = totalDecided > 0 ? Math.round((wins / totalDecided) * 1000) / 10 : null;

    // 4. Fetch analyses
    const analyses = await this.getAnalysesForUser(userId, platformFilter);

    // 5. Calculate average accuracy
    let totalAccuracy = 0;
    let accuracyCount = 0;
    for (const a of analyses) {
      if (a.user_accuracy !== null && a.user_accuracy !== undefined) {
        totalAccuracy += a.user_accuracy;
        accuracyCount++;
      }
    }
    const avgAccuracy = accuracyCount > 0 ? Math.round((totalAccuracy / accuracyCount) * 10) / 10 : null;

    // 6. Determine best rating to display
    let displayRating: { value: number | null; type: string; platform: string } = {
      value: null,
      type: 'Rating',
      platform: '',
    };

    const targetAccounts = platformFilter !== 'all'
      ? accounts.filter((a) => a.platform === platformFilter)
      : accounts;

    for (const acct of targetAccounts) {
      const r = acct.ratings;
      // Prefer rapid, then blitz, then bullet, then classical
      const candidates: Array<{ val: number; type: string }> = [];
      if (r.rapid) candidates.push({ val: r.rapid, type: 'Rapid' });
      if (r.blitz) candidates.push({ val: r.blitz, type: 'Blitz' });
      if (r.bullet) candidates.push({ val: r.bullet, type: 'Bullet' });
      if (r.classical) candidates.push({ val: r.classical, type: 'Classical' });

      if (candidates.length > 0) {
        const best = candidates[0]; // prefer rapid first
        if (displayRating.value === null || best.val > displayRating.value) {
          displayRating = {
            value: best.val,
            type: best.type,
            platform: acct.platform === 'chesscom' ? 'Chess.com' : 'Lichess',
          };
        }
      }
    }

    // 7. Build recent analyzed games list
    const recentAnalyzed = await this.getRecentAnalyzedGames(userId, analyses, allGames);

    // 8. Get or generate coaching insight
    const coachInsight = await this.getCoachingInsight(userId, analyses, allGames);

    // 9. Get training tasks
    const trainingTasks = await this.getTrainingTasks(userId, analyses, allGames);

    return {
      accounts,
      selectedPlatform: platformFilter,
      stats: {
        rating: displayRating,
        accuracy: { value: avgAccuracy, gamesCount: accuracyCount },
        gamesAnalyzed: analyses.length,
        winRate: { value: winRate, wins, draws, losses, total: totalDecided },
      },
      coachInsight,
      recentAnalyzedGames: recentAnalyzed,
      trainingTasks,
    };
  }

  /**
   * Retrieves all analyses for a user, optionally filtered by platform.
   */
  private static async getAnalysesForUser(
    userId: string,
    platformFilter: string = 'all'
  ): Promise<GameAnalysisRecord[]> {
    if (!isServerSupabaseConfigured()) {
      let results = Array.from(memoryAnalyses.values()).filter((a) => a.user_id === userId);
      if (platformFilter !== 'all') {
        results = results.filter((a) => a.platform === platformFilter);
      }
      return results;
    }

    try {
      let query = supabaseAdmin
        .from('game_analyses')
        .select('*')
        .eq('user_id', userId)
        .order('analyzed_at', { ascending: false });

      if (platformFilter !== 'all') {
        query = query.eq('platform', platformFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as GameAnalysisRecord[];
    } catch {
      return Array.from(memoryAnalyses.values()).filter(
        (a) => a.user_id === userId && (platformFilter === 'all' || a.platform === platformFilter)
      );
    }
  }

  /**
   * Builds a list of recently analyzed games with their analysis details.
   */
  private static async getRecentAnalyzedGames(
    userId: string,
    analyses: GameAnalysisRecord[],
    allGames: StoredGame[]
  ): Promise<DashboardOverview['recentAnalyzedGames']> {
    const recentAnalyses = analyses.slice(0, 5);
    const result: DashboardOverview['recentAnalyzedGames'] = [];

    for (const analysis of recentAnalyses) {
      const game = allGames.find(
        (g) => g.id === analysis.game_id || g.external_game_id === analysis.game_id
      );

      if (game) {
        const opponent =
          game.user_color === 'white' ? game.black_player : game.white_player;
        const opponentRating =
          game.user_color === 'white' ? game.black_rating : game.white_rating;

        const isWin =
          (game.user_color === 'white' && game.result === '1-0') ||
          (game.user_color === 'black' && game.result === '0-1');
        const isLoss =
          (game.user_color === 'white' && game.result === '0-1') ||
          (game.user_color === 'black' && game.result === '1-0');

        let resultLabel = game.result;
        if (game.termination) {
          if (isWin) resultLabel = `Won — ${game.termination}`;
          else if (isLoss) resultLabel = `Lost — ${game.termination}`;
          else resultLabel = `Draw — ${game.termination}`;
        }

        result.push({
          id: game.id,
          opponent,
          opponentRating,
          variant: `${game.time_class || 'Standard'} (${game.time_control || '?'})`,
          result: resultLabel,
          isWin: isWin ? true : isLoss ? false : null,
          accuracy: analysis.user_accuracy,
          blunders: analysis.user_blunders || 0,
          mistakes: analysis.user_mistakes || 0,
          platform: game.platform as SupportedPlatform,
          played_at: game.played_at,
        });
      }
    }

    return result;
  }

  /**
   * Generates or retrieves a coaching insight grounded in real analysis data.
   */
  private static async getCoachingInsight(
    userId: string,
    analyses: GameAnalysisRecord[],
    allGames: StoredGame[]
  ): Promise<CoachingInsightRecord | null> {
    if (analyses.length < 1) {
      return null;
    }

    // Check cached insight
    const cached = await this.getCachedInsight(userId);
    if (cached && analyses.length <= cached.analyzed_games_count) {
      return cached;
    }

    // Generate insight from real data
    // Find the most common blunder patterns
    let totalBlunders = 0;
    let totalMistakes = 0;
    const openingBlunders = new Map<string, number>();

    for (const analysis of analyses) {
      totalBlunders += analysis.user_blunders || 0;
      totalMistakes += analysis.user_mistakes || 0;

      // Find the game to get its opening
      const game = allGames.find(
        (g) => g.id === analysis.game_id || g.external_game_id === analysis.game_id
      );

      if (game?.opening_name && (analysis.user_blunders || 0) > 0) {
        const count = openingBlunders.get(game.opening_name) || 0;
        openingBlunders.set(game.opening_name, count + (analysis.user_blunders || 0));
      }
    }

    // Determine top problematic opening
    let worstOpening: string | null = null;
    let worstOpeningBlunders = 0;
    let worstOpeningEco: string | null = null;
    let evidenceGameId: string | null = null;

    for (const [opening, count] of openingBlunders.entries()) {
      if (count > worstOpeningBlunders) {
        worstOpeningBlunders = count;
        worstOpening = opening;
      }
    }

    if (worstOpening) {
      // Find a specific game as evidence
      const evidenceGame = allGames.find(
        (g) => g.opening_name === worstOpening && analyses.some(
          (a) => (a.game_id === g.id || a.game_id === g.external_game_id) && (a.user_blunders || 0) > 0
        )
      );
      if (evidenceGame) {
        evidenceGameId = evidenceGame.id;
        worstOpeningEco = evidenceGame.eco_code || null;
      }
    }

    // Calculate average accuracy
    const accuracies = analyses
      .filter((a) => a.user_accuracy !== null)
      .map((a) => a.user_accuracy!);
    const avgAcc = accuracies.length > 0
      ? Math.round((accuracies.reduce((s, v) => s + v, 0) / accuracies.length) * 10) / 10
      : null;

    // Build insight
    let headline: string;
    let advice: string;
    let evidence: string;

    if (worstOpening && worstOpeningBlunders >= 2) {
      headline = `Recurring inaccuracies in the ${worstOpening}`;
      advice = `You've committed ${worstOpeningBlunders} blunders across games in this opening. Review the critical positions and consider studying the main line theory. Focus on understanding the key pawn breaks and piece placement before launching aggressive play.`;
      evidence = `Based on ${analyses.length} analyzed games. Your average accuracy is ${avgAcc ?? 'N/A'}%. The ${worstOpening} shows the highest error concentration.`;
    } else if (totalBlunders > 0) {
      headline = `${totalBlunders} blunders detected across ${analyses.length} analyzed games`;
      advice = `Focus on calculation before committing to forcing moves. Take an extra moment on critical positions to verify your opponent's threats. Consider practicing tactical puzzles targeting your typical error patterns.`;
      evidence = `${totalBlunders} blunders and ${totalMistakes} mistakes across ${analyses.length} analyzed games. Average accuracy: ${avgAcc ?? 'N/A'}%.`;
    } else if (analyses.length >= 3) {
      headline = 'Solid play detected — focus on converting advantages';
      advice = `Your games show clean play with minimal blunders. The next level of improvement comes from converting small advantages in the endgame. Study technique in positions where you have a slight edge.`;
      evidence = `${analyses.length} games analyzed with 0 blunders. Average accuracy: ${avgAcc ?? 'N/A'}%.`;
    } else {
      headline = 'Analyze more games to unlock personalized coaching';
      advice = `Import and analyze at least 3 games with Stockfish so Coach Alexei can identify your patterns, strengths, and areas for improvement.`;
      evidence = `${analyses.length} game(s) analyzed so far. More data is needed for meaningful pattern detection.`;
    }

    const insight: CoachingInsightRecord = {
      id: `insight_${userId}`,
      user_id: userId,
      headline,
      advice,
      evidence,
      opening_name: worstOpening,
      eco_code: worstOpeningEco,
      referenced_game_id: evidenceGameId,
      analyzed_games_count: analyses.length,
      updated_at: new Date().toISOString(),
    };

    // Cache the insight
    await this.cacheInsight(insight);

    return insight;
  }

  private static async getCachedInsight(userId: string): Promise<CoachingInsightRecord | null> {
    const memKey = `insight_${userId}`;
    if (memoryCoachingInsights.has(memKey)) {
      return memoryCoachingInsights.get(memKey)!;
    }

    if (!isServerSupabaseConfigured()) return null;

    try {
      const { data } = await supabaseAdmin
        .from('coaching_insights')
        .select('*')
        .eq('user_id', userId)
        .single();

      return data as CoachingInsightRecord | null;
    } catch {
      return null;
    }
  }

  private static async cacheInsight(insight: CoachingInsightRecord): Promise<void> {
    memoryCoachingInsights.set(`insight_${insight.user_id}`, insight);

    if (isServerSupabaseConfigured()) {
      try {
        await supabaseAdmin
          .from('coaching_insights')
          .upsert(
            {
              user_id: insight.user_id,
              headline: insight.headline,
              advice: insight.advice,
              evidence: insight.evidence,
              opening_name: insight.opening_name,
              eco_code: insight.eco_code,
              referenced_game_id: insight.referenced_game_id,
              analyzed_games_count: insight.analyzed_games_count,
              updated_at: insight.updated_at,
            },
            { onConflict: 'user_id' }
          );
      } catch (err) {
        console.warn('[DashboardService.cacheInsight] DB write failed:', err);
      }
    }
  }

  /**
   * Generates or retrieves daily training tasks grounded in real analysis.
   */
  private static async getTrainingTasks(
    userId: string,
    analyses: GameAnalysisRecord[],
    allGames: StoredGame[]
  ): Promise<TrainingTaskRecord[]> {
    const today = new Date().toISOString().split('T')[0];

    // Check for existing tasks for today
    const existing = await this.getTasksForDate(userId, today);
    if (existing.length > 0) {
      return existing;
    }

    // Generate tasks based on real data
    const tasks: TrainingTaskRecord[] = [];
    const taskBase = {
      user_id: userId,
      target_date: today,
      completed: false,
      completed_at: null,
    };

    // Count blunders and mistakes
    let totalBlunders = 0;
    let totalMistakes = 0;
    for (const a of analyses) {
      totalBlunders += a.user_blunders || 0;
      totalMistakes += a.user_mistakes || 0;
    }

    if (analyses.length === 0) {
      // No analyzed games — prompt to analyze
      tasks.push({
        ...taskBase,
        id: `task_${Date.now()}_1`,
        task_key: 'analyze_first_game',
        title: 'Analyze your first imported game with Stockfish',
        category: 'general',
        description: 'Open the Game Library, select an imported game, and run Stockfish analysis.',
        estimated_time: '5 min',
      });
      tasks.push({
        ...taskBase,
        id: `task_${Date.now()}_2`,
        task_key: 'play_rated_game',
        title: 'Play 1 rated game online and import it',
        category: 'general',
        description: 'Play a game on Chess.com or Lichess, then sync to import it.',
        estimated_time: '15 min',
      });
    } else {
      // Tactical training if blunders detected
      if (totalBlunders > 0) {
        tasks.push({
          ...taskBase,
          id: `task_${Date.now()}_1`,
          task_key: 'tactical_puzzles',
          title: `Solve tactical puzzles (${totalBlunders} blunders detected)`,
          category: 'tactics',
          description: `You had ${totalBlunders} blunders in your analyzed games. Practice tactical vision.`,
          estimated_time: '10 min',
        });
      }

      // Opening review if openings show errors
      const openingsWithErrors = new Set<string>();
      for (const a of analyses) {
        if ((a.user_blunders || 0) > 0) {
          const game = allGames.find(g => g.id === a.game_id || g.external_game_id === a.game_id);
          if (game?.opening_name) openingsWithErrors.add(game.opening_name);
        }
      }

      if (openingsWithErrors.size > 0) {
        const opening = Array.from(openingsWithErrors)[0];
        tasks.push({
          ...taskBase,
          id: `task_${Date.now()}_2`,
          task_key: 'opening_review',
          title: `Review ${opening} theory`,
          category: 'opening',
          description: `You had errors in this opening. Study the main line and key ideas.`,
          estimated_time: '15 min',
        });
      }

      // General analysis task
      const unanalyzedCount = allGames.length - analyses.length;
      if (unanalyzedCount > 0) {
        tasks.push({
          ...taskBase,
          id: `task_${Date.now()}_3`,
          task_key: 'analyze_more',
          title: `Analyze ${Math.min(unanalyzedCount, 3)} more imported games`,
          category: 'general',
          description: `${unanalyzedCount} imported game(s) haven't been analyzed yet.`,
          estimated_time: '8 min',
        });
      }

      // Endgame practice if accuracy is below threshold
      const accuracies = analyses.filter(a => a.user_accuracy !== null).map(a => a.user_accuracy!);
      const avgAcc = accuracies.length > 0 ? accuracies.reduce((s, v) => s + v, 0) / accuracies.length : 100;
      if (avgAcc < 85) {
        tasks.push({
          ...taskBase,
          id: `task_${Date.now()}_4`,
          task_key: 'endgame_practice',
          title: 'Practice fundamental endgame technique',
          category: 'endgame',
          description: `Your average accuracy is ${Math.round(avgAcc)}%. Endgame precision can raise this significantly.`,
          estimated_time: '12 min',
        });
      }
    }

    // Ensure at least 2 tasks
    if (tasks.length < 2) {
      tasks.push({
        ...taskBase,
        id: `task_${Date.now()}_5`,
        task_key: 'play_and_review',
        title: 'Play a game and review it afterward',
        category: 'general',
        description: 'Active play followed by self-review builds pattern recognition.',
        estimated_time: '20 min',
      });
    }

    // Save tasks
    for (const task of tasks) {
      await this.saveTrainingTask(task);
    }

    return tasks;
  }

  private static async getTasksForDate(userId: string, date: string): Promise<TrainingTaskRecord[]> {
    // Memory fallback
    const memTasks = Array.from(memoryTrainingTasks.values()).filter(
      (t) => t.user_id === userId && t.target_date === date
    );
    if (memTasks.length > 0) return memTasks;

    if (!isServerSupabaseConfigured()) return [];

    try {
      const { data, error } = await supabaseAdmin
        .from('daily_training_tasks')
        .select('*')
        .eq('user_id', userId)
        .eq('target_date', date)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return (data || []) as TrainingTaskRecord[];
    } catch {
      return memTasks;
    }
  }

  private static async saveTrainingTask(task: TrainingTaskRecord): Promise<void> {
    memoryTrainingTasks.set(task.id, task);

    if (isServerSupabaseConfigured()) {
      try {
        await supabaseAdmin.from('daily_training_tasks').upsert(
          {
            user_id: task.user_id,
            task_key: task.task_key,
            title: task.title,
            category: task.category,
            description: task.description,
            estimated_time: task.estimated_time,
            completed: task.completed,
            target_date: task.target_date,
            evidence_game_id: task.evidence_game_id,
          },
          { onConflict: 'user_id,task_key,target_date' }
        );
      } catch (err) {
        console.warn('[DashboardService.saveTrainingTask] DB write failed:', err);
      }
    }
  }

  /**
   * Toggles a training task's completed status.
   */
  public static async toggleTrainingTask(
    userId: string,
    taskId: string,
    completed: boolean
  ): Promise<TrainingTaskRecord | null> {
    // Memory update
    for (const [, task] of memoryTrainingTasks) {
      if ((task.id === taskId || task.task_key === taskId) && task.user_id === userId) {
        task.completed = completed;
        task.completed_at = completed ? new Date().toISOString() : null;
        return task;
      }
    }

    if (!isServerSupabaseConfigured()) return null;

    try {
      const { data, error } = await supabaseAdmin
        .from('daily_training_tasks')
        .update({
          completed,
          completed_at: completed ? new Date().toISOString() : null,
        })
        .eq('id', taskId)
        .eq('user_id', userId)
        .select()
        .single();

      if (error) throw error;
      return data as TrainingTaskRecord;
    } catch {
      return null;
    }
  }
}

