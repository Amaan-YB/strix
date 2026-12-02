/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Request, Response } from 'express';
import { DashboardService } from '../services/dashboardService';

export class DashboardController {
  /**
   * GET /api/dashboard/overview?platform=all|lichess|chesscom
   * Returns the full dashboard data for the authenticated user.
   */
  public static async getOverview(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const platform = (req.query.platform as string) || 'all';

      if (!['all', 'lichess', 'chesscom'].includes(platform)) {
        res.status(400).json({
          success: false,
          error: 'Invalid platform filter. Use: all, lichess, or chesscom.',
        });
        return;
      }

      const overview = await DashboardService.getDashboardOverview(userId, platform);

      res.status(200).json({
        success: true,
        ...overview,
      });
    } catch (err: any) {
      console.error('[DashboardController.getOverview Error]:', err);
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to load dashboard overview.',
      });
    }
  }

  /**
   * POST /api/dashboard/tasks/:id/toggle
   * Toggles a training task's completed status.
   */
  public static async toggleTask(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const taskId = req.params.id;
      const { completed } = req.body;

      if (typeof completed !== 'boolean') {
        res.status(400).json({
          success: false,
          error: 'Missing required field: completed (boolean).',
        });
        return;
      }

      const task = await DashboardService.toggleTrainingTask(userId, taskId, completed);

      if (!task) {
        res.status(404).json({
          success: false,
          error: 'Training task not found.',
        });
        return;
      }

      res.status(200).json({
        success: true,
        task,
      });
    } catch (err: any) {
      console.error('[DashboardController.toggleTask Error]:', err);
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to toggle training task.',
      });
    }
  }
}

