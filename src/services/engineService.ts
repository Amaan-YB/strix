/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EngineEvaluation, BestMoveResponse, GameAnalysisResult } from '../types/engine';

export class EngineService {
  /**
   * Request live position evaluation from backend Stockfish.
   */
  public static async analyzePosition(
    fen: string,
    depth: number = 15,
    multiPV: number = 1,
    signal?: AbortSignal
  ): Promise<EngineEvaluation> {
    const res = await fetch('/api/engine/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fen, depth, multiPV }),
      signal,
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error || `Engine error: HTTP ${res.status}`);
    }

    const data = await res.json();
    return data.evaluation;
  }

  /**
   * Request single best move with skill level & thinking time.
   */
  public static async getBestMove(
    fen: string,
    skillLevel: number = 20,
    timeMs: number = 1000,
    depth?: number,
    signal?: AbortSignal
  ): Promise<BestMoveResponse> {
    const res = await fetch('/api/engine/best-move', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fen, skillLevel, time: timeMs, depth }),
      signal,
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error || `Engine error: HTTP ${res.status}`);
    }

    return await res.json();
  }

  /**
   * Request full move-by-move game analysis.
   */
  public static async analyzeGame(
    pgn: string,
    depth: number = 12,
    signal?: AbortSignal
  ): Promise<GameAnalysisResult> {
    const res = await fetch('/api/engine/analyze-game', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pgn, depth }),
      signal,
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error || `Engine game analysis error: HTTP ${res.status}`);
    }

    return await res.json();
  }
}
