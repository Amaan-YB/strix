/**
* @license
* SPDX-License-Identifier: Apache-2.0
*/

export interface BotOpeningMove {
  fenPrefix: string; // FEN prefix or normalized board state
  move: string;      // UCI or SAN move, e.g. "e4" or "e2e4"
  frequency?: number;// relative weight
}

export interface BotProfile {
  id: 'shelby' | 'kiefer' | 'be_real' | 'fikaru' | 'strix_myth';
  name: string;
  rating: number;
  title: string;
  avatar: string;
  tagline: string;
  styleDescription: string;
  styleTags: string[];
  repertoireSummary: {
    asWhite: string[];
    asBlack: string[];
  };
  personality: {
    aggression: number;       // 0 to 1 (1 = hyper-aggressive, 0 = passive)
    tacticalPreference: number;// 0 to 1 (1 = hunts tactical fireworks, sacrifices)
    positionalPatience: number;// 0 to 1 (1 = slow maneuvering, solid outposts)
    blunderProbability: number;// Chance to pick a sub-optimal/tactical slip
    pawnPushPreference: number;// Tendency to push pawns (e.g. Be Real's storms)
    queenTradePreference: number; // 0 = avoid queen trade, 1 = trade eagerly
  };
  engineConfig: {
    skillLevel: number; // 0 - 20 Stockfish skill level
    depth: number;      // Search depth limit
    moveTimeMs: number; // Simulated engine think time
    thinkingVarianceMs: [number, number]; // [min, max] human-like delay
  };
  /**
   * Extracted opening trees directly from the provided PGN files.
   * Maps current position FEN (first 4 fields: pieces turn castling enpassant) to favored candidate moves.
   */
  openingBook: Record<string, string[]>;
}

export type TimeControlOption = {
  id: string;
  label: string;
  minutes: number;
  increment: number; // seconds
};

export type PlayerColor = 'white' | 'black' | 'random';

export interface BotGameState {
  id: string;
  bot: BotProfile;
  playerColor: 'white' | 'black';
  timeControl: TimeControlOption;
  whiteTimeMs: number;
  blackTimeMs: number;
  isClockRunning: boolean;
  isBotThinking: boolean;
  gameStatus: 'active' | 'checkmate' | 'stalemate' | 'draw_agreement' | 'draw_repetition' | 'draw_50move' | 'draw_insufficient' | 'timeout' | 'resigned';
  winner: 'white' | 'black' | 'draw' | null;
  botComment?: string;
}

