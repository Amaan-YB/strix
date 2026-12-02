/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Pure dashboard calculations.
 *
 * Accuracy (per game, computed by Stockfish in stockfishService):
 *   playerAccuracy = clamp(100 × exp(−0.0035 × average centipawn loss), 10, 100)
 *   The player's color determines which side's accuracy is stored.
 *
 * Overall accuracy:
 *   arithmetic mean of playerAccuracy across games with a completed analysis.
 *   Games that were imported but never analyzed are excluded.
 *
 * Win rate:
 *   wins / (wins + draws + losses) × 100
 *   Unfinished games (result "*") are excluded from every term.
 */

export type Outcome = 'win' | 'loss' | 'draw' | 'unfinished';

export interface OutcomeGame {
  result: string | null;
  user_color: 'white' | 'black' | null;
}

export interface RecordSummary {
  wins: number;
  draws: number;
  losses: number;
  unfinished: number;
  total: number;
  /** Null when no decisive-or-drawn games are included. */
  winRate: number | null;
}

export interface RatingBucket {
  rapid?: number;
  blitz?: number;
  bullet?: number;
  classical?: number;
  daily?: number;
}

export interface RatedAccount {
  platform: 'lichess' | 'chesscom';
  ratings: RatingBucket;
}

export interface PrimaryRating {
  value: number | null;
  type: string;
  platform: string;
  /** A second connected platform's primary rating, when the filter is "all". */
  also: string | null;
}

const RATING_PREFERENCE: Array<{ key: keyof RatingBucket; type: string }> = [
  { key: 'rapid', type: 'Rapid' },
  { key: 'blitz', type: 'Blitz' },
  { key: 'bullet', type: 'Bullet' },
  { key: 'classical', type: 'Classical' },
  { key: 'daily', type: 'Daily' },
];

export function classifyOutcome(game: OutcomeGame): Outcome {
  const isWin =
    (game.user_color === 'white' && game.result === '1-0') ||
    (game.user_color === 'black' && game.result === '0-1');
  const isLoss =
    (game.user_color === 'white' && game.result === '0-1') ||
    (game.user_color === 'black' && game.result === '1-0');
  if (isWin) return 'win';
  if (isLoss) return 'loss';
  if (game.result === '1/2-1/2') return 'draw';
  return 'unfinished';
}

export function computeRecord(games: OutcomeGame[]): RecordSummary {
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let unfinished = 0;

  for (const game of games) {
    const outcome = classifyOutcome(game);
    if (outcome === 'win') wins++;
    else if (outcome === 'loss') losses++;
    else if (outcome === 'draw') draws++;
    else unfinished++;
  }

  const total = wins + draws + losses;
  const winRate = total > 0 ? Math.round((wins / total) * 1000) / 10 : null;
  return { wins, draws, losses, unfinished, total, winRate };
}

/**
 * Mean of completed per-game player accuracies.
 * Null accuracies are omitted and do not count as analyzed games.
 */
export function averageAccuracy(values: Array<number | null | undefined>): {
  value: number | null;
  gamesCount: number;
} {
  const usable = values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
  if (usable.length === 0) return { value: null, gamesCount: 0 };
  const mean = usable.reduce((sum, value) => sum + value, 0) / usable.length;
  return { value: Math.round(mean * 10) / 10, gamesCount: usable.length };
}

export function primaryRatingOf(ratings: RatingBucket | null | undefined): { value: number; type: string } | null {
  if (!ratings) return null;
  for (const pref of RATING_PREFERENCE) {
    const value = ratings[pref.key];
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      return { value, type: pref.type };
    }
  }
  return null;
}

export function platformLabel(platform: string): string {
  if (platform === 'chesscom') return 'Chess.com';
  if (platform === 'lichess') return 'Lichess';
  return platform;
}

/**
 * Chooses one real rating to show. Ratings are never averaged across platforms.
 * When several accounts are in view, the first account (in the given order)
 * that has a rating is primary, and the next one is reported alongside it.
 */
export function pickPrimaryRating(accounts: RatedAccount[]): PrimaryRating {
  const found: Array<{ value: number; type: string; platform: string }> = [];
  for (const account of accounts) {
    const primary = primaryRatingOf(account.ratings);
    if (primary) {
      found.push({ ...primary, platform: platformLabel(account.platform) });
    }
  }

  if (found.length === 0) {
    return { value: null, type: 'Rating', platform: '', also: null };
  }

  const [first, second] = found;
  return {
    value: first.value,
    type: first.type,
    platform: first.platform,
    also: second ? `${second.platform} ${second.type} ${second.value}` : null,
  };
}

export type TaskRule = 'review_game' | 'new_analyses' | 'new_imports';

export interface ParsedTaskKey {
  platform: string;
  rule: TaskRule;
  baseline: number;
  target: number;
  slug: string;
}

export function buildTaskKey(
  platform: string,
  rule: TaskRule,
  baseline: number,
  target: number,
  slug: string
): string {
  return `p=${platform}|rule=${rule}|base=${baseline}|target=${target}|slug=${slug}`;
}

export function parseTaskKey(taskKey: string): ParsedTaskKey | null {
  const match = /^p=([^|]+)\|rule=(review_game|new_analyses|new_imports)\|base=(\d+)\|target=(\d+)\|slug=(.+)$/.exec(
    taskKey
  );
  if (!match) return null;
  return {
    platform: match[1],
    rule: match[2] as TaskRule,
    baseline: Number(match[3]),
    target: Number(match[4]),
    slug: match[5],
  };
}

/**
 * Counts the connected player's clock annotations that are at or under 10 seconds.
 * Returns 0 when the PGN has no clock comments, so missing clock data never
 * becomes a time-management recommendation.
 */
export function countTimeScrambles(pgn: string | null | undefined, userColor: 'white' | 'black' | null): number {
  if (!pgn || !userColor) return 0;
  const clocks = pgn.match(/\[%clk\s+(\d+):(\d+):(\d+)\]/g);
  if (!clocks || clocks.length === 0) return 0;

  let low = 0;
  clocks.forEach((token, index) => {
    const parts = token.match(/(\d+):(\d+):(\d+)/);
    if (!parts) return;
    const seconds = Number(parts[1]) * 3600 + Number(parts[2]) * 60 + Number(parts[3]);
    const isWhiteMove = index % 2 === 0;
    const isUserMove = userColor === 'white' ? isWhiteMove : !isWhiteMove;
    if (isUserMove && seconds <= 10) low++;
  });
  return low;
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
