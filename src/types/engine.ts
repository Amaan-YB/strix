/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface FormattedMove {
  uci: string;
  san: string;
  from: string;
  to: string;
  promotion?: string;
}

export interface EnginePVLine {
  rank: number;
  score: number | null; // Centipawns normalized to White's perspective (+ White, - Black)
  mate: number | null;  // Mate in N (+ White mates, - Black mates)
  relativeScore: number | null; // Side-to-move perspective
  relativeMate: number | null;
  bestMove: FormattedMove;
  pvUci: string[];
  pvSan: string[];
  depth: number;
  nodes: number;
  nps: number;
  timeMs: number;
}

export interface EngineEvaluation {
  fen: string;
  depth: number;
  nodes: number;
  timeMs: number;
  score: number | null; // White perspective (+ White, - Black)
  mate: number | null;  // White perspective (+ White, - Black)
  winProbability: number; // 0 - 100%
  bestMove: FormattedMove;
  pv: string[]; // SAN list
  pvUci: string[];
  lines: EnginePVLine[];
}

export interface BestMoveResponse {
  success: boolean;
  bestMove: FormattedMove;
  evaluation: {
    score: number | null;
    mate: number | null;
  };
  pv: string[];
}

export type MoveClassification =
  | 'Book'
  | 'Best'
  | 'Excellent'
  | 'Good'
  | 'Inaccuracy'
  | 'Mistake'
  | 'Blunder'
  | 'Forced';

export interface MoveAnalysis {
  moveIndex: number;
  moveNumber: number;
  turn: 'w' | 'b';
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  evalBefore: { score: number | null; mate: number | null };
  evalAfter: { score: number | null; mate: number | null };
  winProbabilityBefore?: number;
  winProbabilityAfter?: number;
  centipawnLoss: number;
  classification: MoveClassification;
  bestMove: { uci: string; san: string };
  comment?: string;
  explanation?: string;
}

export interface CriticalMoment {
  moveIndex: number;
  moveNumber: number;
  turn: 'w' | 'b';
  san: string;
  classification: string;
  description: string;
  evalChange: number;
}

export interface GameAnalysisResult {
  success: boolean;
  totalMoves: number;
  moves: MoveAnalysis[];
  summary: {
    whiteAccuracy: number;
    blackAccuracy: number;
    whiteAvgCentipawnLoss: number;
    blackAvgCentipawnLoss: number;
    counts: {
      white: { best: number; excellent: number; good: number; inaccuracy: number; mistake: number; blunder: number; book: number; forced: number };
      black: { best: number; excellent: number; good: number; inaccuracy: number; mistake: number; blunder: number; book: number; forced: number };
    };
    criticalMoments: CriticalMoment[];
  };
}
