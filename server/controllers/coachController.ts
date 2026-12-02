/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Request, Response } from 'express';
import { CoachChatService } from '../services/coachChatService';

export class CoachController {
  /**
   * GET /api/coach/history
   * Retrieve chat history for the authenticated user
   */
  public static async getHistory(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId || 'grandmaster-demo-id';
      const history = await CoachChatService.getHistory(userId);
      res.status(200).json({
        success: true,
        data: history,
      });
    } catch (error: any) {
      console.error('[CoachController.getHistory] Error:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch coach chat history',
      });
    }
  }

  /**
   * POST /api/coach/chat
   * Send a message to Mikhail Tal with optional FEN or gameId
   */
  public static async sendMessage(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId || 'grandmaster-demo-id';
      const { message, fen, gameId } = req.body;

      if (!message || typeof message !== 'string' || message.trim().length === 0) {
        res.status(400).json({
          success: false,
          error: 'Missing required field: message',
        });
        return;
      }

      const result = await CoachChatService.chat({
        userId,
        message: message.trim(),
        fen: typeof fen === 'string' && fen.trim().length > 0 ? fen.trim() : undefined,
        gameId: typeof gameId === 'string' && gameId.trim().length > 0 ? gameId.trim() : undefined,
      });

      res.status(200).json({
        success: true,
        data: result.reply,
        evaluation: result.evalResult || null,
      });
    } catch (error: any) {
      console.error('[CoachController.sendMessage] Error:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to generate coach response',
      });
    }
  }

  /**
   * DELETE /api/coach/history
   * Clear all chat history for the user
   */
  public static async clearHistory(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId || 'grandmaster-demo-id';
      await CoachChatService.clearHistory(userId);
      res.status(200).json({
        success: true,
        message: 'Chat history cleared successfully',
      });
    } catch (error: any) {
      console.error('[CoachController.clearHistory] Error:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to clear chat history',
      });
    }
  }
}

