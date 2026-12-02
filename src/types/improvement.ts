// src/types/improvement.ts
/**
 * Types for personalized chess improvement analysis.
 */
export interface OpeningStats {
  eco: string;
  name: string;
  gamesPlayed: number;
  winRate: number; // 0‑1
}

export interface MoveStats {
  total: number;
  blunders: number;
  mistakes: number;
  inaccuracies: number;
  acpl: number; // average centipawn loss
}

export interface TimeControlStats {
  control: string; // e.g. "blitz", "bullet", "rapid"
  games: number;
  acpl: number;
  winRate: number;
}

export interface ImprovementProfile {
  userId: string;
  generatedAt: string; // ISO timestamp
  strengths: string[];
  weaknesses: string[];
  topAreas: { area: string; evidenceGames: string[] }[]; // PGN ids
  openingStats: OpeningStats[];
  moveStats: MoveStats;
  timeControlStats: TimeControlStats[];
  weeklyPlan: string[]; // short description of training items
}

