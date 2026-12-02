/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Request, Response } from 'express';
import { Chess } from 'chess.js';
import { stockfishService } from '../services/stockfishService';

export class EngineController {
  /**
   * POST /api/engine/analyze
   */
  public static async analyzePosition(req: Request, res: Response): Promise<void> {
    try {
      const { fen, depth = 15, multiPV = 1 } = req.body;

      if (!fen || typeof fen !== 'string') {
        res.status(400).json({
          success: false,
          error: 'Missing or invalid "fen" parameter.',
        });
        return;
      }

      // Authoritative validation with chess.js
      try {
        new Chess(fen.trim());
      } catch (err: any) {
        res.status(400).json({
          success: false,
          error: `Invalid chess position FEN: ${err.message}`,
        });
        return;
      }

      const numDepth = Math.max(1, Math.min(Number(depth) || 15, 30));
      const numMultiPV = Math.max(1, Math.min(Number(multiPV) || 1, 5));

      const evaluation = await stockfishService.analyzePosition(
        fen.trim(),
        numDepth,
        numMultiPV
      );

      res.status(200).json({
        success: true,
        fen: fen.trim(),
        evaluation,
      });
    } catch (err: any) {
      console.error('[EngineController.analyzePosition Error]:', err);
      res.status(500).json({
        success: false,
        error: err.message || 'Engine analysis failed.',
      });
    }
  }

  /**
   * POST /api/engine/best-move
   */
  public static async getBestMove(req: Request, res: Response): Promise<void> {
    try {
      const { fen, skillLevel = 20, time = 1000, depth } = req.body;

      if (!fen || typeof fen !== 'string') {
        res.status(400).json({
          success: false,
          error: 'Missing or invalid "fen" parameter.',
        });
        return;
      }

      try {
        new Chess(fen.trim());
      } catch (err: any) {
        res.status(400).json({
          success: false,
          error: `Invalid chess position FEN: ${err.message}`,
        });
        return;
      }

      const numSkill = Math.max(0, Math.min(Number(skillLevel) ?? 20, 20));
      const numTime = Math.max(100, Math.min(Number(time) || 1000, 10000));
      const numDepth = depth ? Math.max(1, Math.min(Number(depth), 30)) : undefined;

      const result = await stockfishService.getBestMove(
        fen.trim(),
        numSkill,
        numTime,
        numDepth
      );

      res.status(200).json(result);
    } catch (err: any) {
      console.error('[EngineController.getBestMove Error]:', err);
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to determine best move.',
      });
    }
  }

  /**
   * POST /api/engine/analyze-game
   */
  public static async analyzeGame(req: Request, res: Response): Promise<void> {
    try {
      const { pgn, depth = 12 } = req.body;

      if (!pgn || typeof pgn !== 'string') {
        res.status(400).json({
          success: false,
          error: 'Missing or invalid "pgn" parameter.',
        });
        return;
      }

      // Check PGN with chess.js
      const tempGame = new Chess();
      try {
        tempGame.loadPgn(pgn.trim());
        if (tempGame.history().length === 0) {
          res.status(400).json({
            success: false,
            error: 'PGN does not contain any valid moves.',
          });
          return;
        }
      } catch (err: any) {
        res.status(400).json({
          success: false,
          error: `Invalid PGN format: ${err.message}`,
        });
        return;
      }

      const numDepth = Math.max(8, Math.min(Number(depth) || 12, 18));
      const gameAnalysis = await stockfishService.analyzeGame(pgn.trim(), numDepth);

      res.status(200).json(gameAnalysis);
    } catch (err: any) {
      console.error('[EngineController.analyzeGame Error]:', err);
      res.status(500).json({
        success: false,
        error: err.message || 'Full game analysis failed.',
      });
    }
  }
}
